// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';

export function seed(initial: number) {
  let s = initial;
  return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
}
export const day = { value: 0 };
export const clock = { value: 0 };
export const baking = { value: false };
const rng = seed(84);
const grain = new T.DataTexture(
  Uint8Array.from({ length: 512 * 512 * 4 }, () => rng() * 256),
  512,
  512,
);
grain.magFilter = T.LinearFilter;
grain.minFilter = T.LinearMipmapLinearFilter;
grain.wrapS = grain.wrapT = T.RepeatWrapping;
grain.generateMipmaps = true;
grain.needsUpdate = true;

const vertex = `
uniform bool bake;
varying vec3 world, direction;
varying vec2 tex;
void main(){
  mat4 model = modelMatrix;
  #ifdef USE_INSTANCING
    model *= instanceMatrix;
  #endif
  vec4 w = model * vec4(position,1.);
  world = w.xyz;
  tex = uv;
  // Inverse transpose for the rotation + non-uniform scale used by the lenses.
  mat3 basis=mat3(model);
  vec3 scale2=vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2]));
  direction=basis*(normal/max(scale2,vec3(1.e-10)));
  gl_Position = bake ? vec4(uv*2.-1.,0.,1.) : projectionMatrix*viewMatrix*w;
}`;

// Artwork and fitted light distributions use display RGB. Convert to linear before compositing.
const common = `
uniform sampler2D grain;
uniform float t, day;
uniform bool bake;
varying vec3 world, direction;
varying vec2 tex;
float sat(float x){return clamp(x,0.,1.);}
float sq(float x){return x*x;}
float soft(float d,float width){return exp(-sq(d/width));}
float pool(vec2 xy,vec2 r){vec2 d=xy/r;return exp(-dot(d,d));}
float hash(vec2 q){
  vec3 p=fract(q.xyx * vec3(.1031,.103,.0973));
  p+=dot(p,p.yzx+33.33);
  return fract((p.x+p.y)*p.z);
}
float n(vec2 q){
  vec2 f=fract(q);
  return texture2D(grain,(floor(q)+.5+f*f*(3.-2.*f))/512.).r;
}
float field(vec2 p){
  mat2 m=mat2(1.62,1.23,-1.23,1.62);
  return n(p)*.53+n(m*p)*.26+n(m*m*p)*.14+n(m*m*m*p)*.07;
}
float rough(vec2 q){return texture2D(grain,q/512.).g-.5;}
// World-space cloth detail. Filter the thread pattern as soon as a pixel
// spans more than half a thread so it never scintillates in distant shots.
float weave(vec2 metres){
  vec2 yarn=metres*vec2(216.,302.);
  vec2 keep=1.-smoothstep(vec2(.17),vec2(.52),fwidth(yarn));
  vec2 ribs=cos(yarn*6.2831853)*keep;
  return .016*(ribs.x+ribs.y)+.043*rough(yarn)+.029*rough(metres*vec2(87.,2.));
}
float mineral(vec2 q){
  float clouds=field(q*vec2(1.64,3.95))-.5;
  float pores=smoothstep(.295,.49,rough(q*173.));
  return .062*clouds+.049*rough(q*108.)-.046*pores;
}
float pile(vec2 q){
  float nap=field(q*vec2(2.1,6.5))-.5;
  return .061*rough(q*239.)+.035*rough(q*vec2(96.,30.))+.047*nap;
}
vec3 rgb(float r,float g,float b){return vec3(r,g,b)/255.;}
float coverage=1.;
vec3 calc(vec3 p,vec3 N,vec3 V,vec2 uv){
`;

export function surface(name: string, code: string, fallback: number, map?: T.Texture) {
  const mat = new T.ShaderMaterial({
    name,
    side: T.DoubleSide,
    vertexShader: vertex,
    uniforms: { t: clock, day, grain: { value: grain }, bake: baking, artwork: { value: map || null } },
    fragmentShader: `uniform sampler2D artwork;
    ${common}${code}
    }
    void main(){
      vec3 N=normalize(direction);
      vec3 V=bake ? N : normalize(cameraPosition-world);
      vec3 result=max(calc(world,N,V,tex),vec3(0.));
      gl_FragColor=vec4(pow(result,vec3(2.2)),coverage);
      #include <colorspace_fragment>
    }`,
  });
  mat.userData.fallback = fallback;
  return mat;
}

export function solid(color: number, roughness = 0.72, metalness = 0) {
  return new T.MeshStandardMaterial({ color, roughness, metalness });
}
export function lit(color: number) {
  return new T.MeshBasicMaterial({ color, side: T.DoubleSide });
}
export const ivory = solid(0xfff6ea);
export const trim = solid(0xc6bcb3, 0.35, 0.55);
export const chrome = solid(0xf4eee9, 0.105, 1);
export const brass = solid(0xe5ad63, 0.22, 0.92);
export const black = solid(0x141319, 0.51, 0.18);
export const bronze = solid(0x645147, 0.37, 0.78);
export const red = solid(0xc90020, 0.28, 0.23);
red.emissive.setHex(0x61020c);
// Keep emission separate from base colour so glTF retains emissive strength.
export function emitter(name: string, color: number, intensity: number) {
  return new T.MeshStandardMaterial({
    name,
    color: 0,
    metalness: 1,
    emissive: color,
    emissiveIntensity: intensity,
    side: T.DoubleSide,
  });
}
export const led = emitter('Warm white LED', 0xfff0d7, 2.45);
export const glow = emitter('Amber cove', 0xffcf86, 2.65);
export const glass = new T.MeshStandardMaterial({
  color: 0x9cbdce,
  metalness: 0.48,
  roughness: 0.09,
  transparent: true,
  opacity: 0.24,
  depthWrite: false,
  side: T.DoubleSide,
});

// Glints of the nearby lit wall and pendant lights in the glass. Keep the
// reflection continuous over both poles as the camera passes underneath.
export function crystal(name: string, tint: number, ripple = 0) {
  const c = new T.Color(tint).convertLinearToSRGB().toArray();
  return surface(
    name,
    `
    vec3 base=vec3(${c.map((k) => k.toFixed(3)).join(',')});
    vec2 q=vec2(p.x+p.z*.656,p.y+p.z*.43);
    N=normalize(N+${ripple.toFixed(3)}*(texture2D(grain,q*.054).rgb-.5));
    vec3 r=reflect(-V,N);
    float f=sq(1.-sat(abs(dot(V,N))));
    float phase=dot(p,vec3(1.81,3.7,2.13));
    float wave=sin(t*1.43+phase)+.49*sin(t*2.37-phase);
    float glint=pow(sat(dot(r,normalize(vec3(-.45,.63+.073*wave,.7)))),86.);
    float rim=soft(r.y-.37,.116)*smoothstep(-.64,.37,-r.z);
    vec3 sky=mix(rgb(57.,43.,36.),rgb(255.,238.,213.),smoothstep(-.51,.72,r.y));
    vec3 c=base*(.47+.34*soft(r.y+.29,.32)+.12*r.x);
    c=mix(c,sky,.19+.63*f);
    return c+vec3(1.,.86,.68)*((.7+.12*wave)*glint+.44*rim+.26*f);
  `,
    tint,
  );
}

export const stone = surface(
  'Honed marble',
  `
  // Intersect a warped family of mineral layers with the whole solid. The same
  // veins pass over the rim and continue on the top without a polar UV seam.
  vec3 q=p-vec3(4.4,.57,-25.9);
  vec2 u=vec2(q.z-.43*q.y+.24*q.x,q.y+.36*q.z-.49*q.x);
  vec2 v=vec2(q.x+.56*q.y,q.z+.82*q.y);
  float haze=field(u*vec2(1.6,4.2))-.5;
  float clouds=field(v*3.7+u.yx*.67)-.5;
  float fine=field(u*23.+v*12.)-.5;
  float dust=rough(v*310.+u.yx*197.);
  float warp=.325*haze+.148*clouds+.054*fine+.009*dust;
  float bed=u.y+.24*u.x+.13*q.x+warp;
  float band=fract(2.13*bed+.19)-.5;
  float d=abs(band)/2.13;
  float width=.0035+.008*smoothstep(-.25,.26,clouds+fine);
  float mask=smoothstep(-.24,.19,field(v*4.+u*1.5)-.45+.54*haze);
  float vein=soft(d,.047)*.116+soft(d,width)*.102+soft(d,.002+min(fwidth(bed),.008))*.095;
  float branch=soft(band+.16*sin(5.*u.x+clouds+.8)+.08*fine,.019);
  float seam=soft(fract(1.76*(q.y-.38*q.z+.43*q.x-warp)+.57)-.5,.014);
  vec3 stone=rgb(233.,222.,212.)+vec3(.095,.107,.114)*haze+.095*clouds+.047*fine;
  stone-=vec3(.94,.95,.91)*(vein*mask+.074*branch*mask);
  stone-=vec3(.052,.086,.109)*seam*smoothstep(-.13,.18,clouds);
  stone+=.043*dust+.043*soft(band-.048,.033)*mask-.042*smoothstep(.34,.48,dust);
  float ao=smoothstep(.045,1.16,p.y);
  float direct=max(0.,dot(N,normalize(vec3(-.77,.42,.6))));
  vec3 c=stone*(.293+.51*ao+.118*direct);
  c+=vec3(.134,.117,.104)*soft(p.y-.22,.33);
  c*=1.-.17*exp(-p.y*12.);
  if(!bake){
    vec3 R=reflect(-V,N);
    float sheen=soft(R.y-.49,.29)*(.58+.42*R.x)+.64*soft(R.y+.14,.39)*soft(R.z+.58,.24);
    c+=vec3(1.,.946,.903)*(.095*sheen+.075*pow(1.-sat(dot(N,V)),4.));
  }
  return c+.03*soft(p.y-1.084,.012);
`,
  0xe7d4c7,
);

export function paint(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  draw(ctx);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

export const shadow = new T.MeshBasicMaterial({
  map: paint(128, 128, (ctx) => {
    const radial = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    radial.addColorStop(0, 'rgba(20,8,4,.78)');
    radial.addColorStop(0.48, 'rgba(24,12,6,.45)');
    radial.addColorStop(1, 'rgba(29,12,8,0)');
    ctx.fillStyle = radial;
    ctx.fillRect(0, 0, 128, 128);
  }),
  transparent: true,
  depthWrite: false,
  polygonOffset: true,
  polygonOffsetFactor: -1,
});

export function flare() {
  return paint(256, 256, (c) => {
    const d = c.createImageData(256, 256);
    for (let i = 0; i < 65536; i++) {
      const u = ((i % 256) - 127.5) / 128,
        v = ((i >> 8) - 127.5) / 128,
        r = Math.hypot(u, v);
      const a =
        (0.64 * Math.exp(-r * r * 83) + 0.18 * Math.exp(-r * r * 13) + 0.035 * Math.exp(-r * r * 4)) *
        (1 - Math.min(r, 1) ** 2);
      // Split the falloff between RGB and alpha to prevent rings in the dimmest tail.
      const alpha = Math.sqrt(Math.min(1, a));
      const gain = alpha ** (1 / 2.2);
      d.data.set([255 * gain, 209 * gain, 155 * gain, 255 * alpha], i * 4);
    }
    c.putImageData(d, 0, 0);
  });
}
