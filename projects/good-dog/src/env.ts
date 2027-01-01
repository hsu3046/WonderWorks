// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. https://www.aib.vote
// One sun, one sky, one wind and one ground for every material in the meadow.
import * as T from 'three';

export const WORLD = 128;                 // metres covered by the ground maps
export const BEND = 14;                   // metres covered by the trampled-grass map

const v2 = (x = 0, y = 0) => new T.Vector2(x, y);
export const env = {
  uTime: { value: 0 },
  uSunDir: { value: new T.Vector3(0, .3, -1).normalize() },
  uSunCol: { value: new T.Vector3(1, 1, 1) },
  uSH: { value: Array.from({ length: 9 }, () => new T.Vector3()) },
  uSkyTex: { value: null as T.Texture | null },
  uNoise: { value: null as T.Texture | null },
  uLand: { value: null as T.Texture | null },     // height, normal x, normal z, metres from the shore of the pond
  uMask: { value: null as T.Texture | null },     // bare ground, grass height, flowers, pebble beach
  uBend: { value: null as T.Texture | null },     // push x, push z, flatten
  uBendAt: { value: v2() },
  uNear: { value: null as T.Texture | null },
  uNearRaw: { value: null as T.Texture | null },
  uFar: { value: null as T.Texture | null },
  uNearMat: { value: new T.Matrix4() },
  uFarMat: { value: new T.Matrix4() },
  uNearSpan: { value: 1 },                        // metres between the near and far plane of the near map
  uWind: { value: new T.Vector3(.86, .5, 1) },    // direction x, z and strength
  uHaze: { value: 1 },
  uDog: { value: new T.Vector3() },
  uEye: { value: new T.Vector3() },
  uView: { value: v2(1280, 720) },
  uPond: { value: new T.Vector4(0, 0, -99, 0) },  // middle x, z, water level, half the width of its maps
  uPool: { value: null as T.Texture | null },     // water surface: height, slope x, slope z
  uNest: { value: null as T.Texture | null },     // shade around the loose stones by the pond
  uWeb: { value: null as T.Texture | null },      // sunlight gathered by the ripples, 1 on average
  uSunIn: { value: new T.Vector3(0, 1, 0) },      // towards the sun, as seen from under water
  uSeen: { value: 1 },                            // 0 while a mirror or a shadow is drawn: no bending of light
  uDisc: { value: 1 },
};
export type Env = typeof env;

export const COMMON = /* glsl */`
precision highp float;
precision highp sampler2DShadow;
#define PI 3.14159265359
uniform float uTime,uNearSpan,uHaze;
uniform vec3 uSunDir,uSunCol,uSH[9],uWind,uDog,uEye;
uniform sampler2D uSkyTex,uNoise,uLand,uMask,uBend,uNearRaw;
uniform sampler2DShadow uNear,uFar;
uniform mat4 uNearMat,uFarMat;
uniform vec2 uBendAt,uView;
uniform vec4 uPond;uniform vec3 uSunIn;uniform sampler2D uPool,uWeb;uniform float uDisc;
float hash12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 hash22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
float sq(float x){return x*x;}

// ---- wind: gusts travel over the meadow, small flutter rides on them -------------------------
vec3 windAt(vec2 p){
  vec2 q=p-uWind.xy*uTime*3.1;
  float a=textureLod(uNoise,q*.021,0.).r,b=textureLod(uNoise,q*.083+.37,0.).g;
  float gust=smoothstep(.36,.78,a)*.85+b*.35;
  float side=textureLod(uNoise,q*.05+vec2(uTime*.013,0.),0.).b-.5;
  vec2 d=uWind.xy*(.22+gust)+vec2(-uWind.y,uWind.x)*side*.7*gust;
  return vec3(d,gust)*uWind.z;
}

// ---- ground ----------------------------------------------------------------------------------
vec2 landUv(vec2 p){return p/${WORLD.toFixed(1)}+.5;}
float landY(vec2 p){return textureLod(uLand,landUv(p),0.).r;}
vec3 landN(vec2 p){vec2 n=textureLod(uLand,landUv(p),0.).gb;return normalize(vec3(n.x,1.,n.y));}

// ---- sky -------------------------------------------------------------------------------------
vec2 skyUv(vec3 d){return vec2(atan(d.z,d.x)/(2.*PI)+.5,asin(clamp(d.y,-1.,1.))/PI+.5);}
vec3 sky(vec3 d,float lod){return textureLod(uSkyTex,skyUv(d),lod).rgb;}
vec3 irradiance(vec3 n){
  return max(vec3(0.),uSH[0]*.886227+2.*.511664*(uSH[1]*n.y+uSH[2]*n.z+uSH[3]*n.x)
    +2.*.429043*(uSH[4]*n.x*n.y+uSH[5]*n.y*n.z+uSH[7]*n.x*n.z)
    +uSH[6]*(.743125*n.z*n.z-.247708)+.429043*uSH[8]*(n.x*n.x-n.y*n.y));
}

// ---- shadow: a fine map around the dog, a wide one for the whole meadow ------------------------
float farShadow(vec3 p){
  vec4 c=uFarMat*vec4(p,1.);vec3 q=c.xyz*.5+.5;
  if(any(lessThan(q.xy,vec2(.005)))||any(greaterThan(q.xy,vec2(.995))))return 1.;
  q.z-=.0009;float s=0.;const float r=1.3/2048.;
  s+=texture(uFar,q+vec3(-.6,-1.,0.)*r)+texture(uFar,q+vec3(1.,-.6,0.)*r)+texture(uFar,q+vec3(.6,1.,0.)*r)+texture(uFar,q+vec3(-1.,.6,0.)*r);
  return s*.25;
}
float nearShadow(vec3 p,float bias,float spin){
  vec4 c=uNearMat*vec4(p,1.);vec3 q=c.xyz*.5+.5;
  vec2 e=abs(c.xy);float edge=1.-smoothstep(.82,.98,max(e.x,e.y));if(edge<=0.)return 1.;
  q.z-=bias;float s=0.,a=spin*6.2831853;mat2 m=mat2(cos(a),sin(a),-sin(a),cos(a));const float r=2.4/2048.;
  s+=texture(uNear,vec3(q.xy+m*vec2(.25,.0)*r,q.z))+texture(uNear,vec3(q.xy+m*vec2(-.35,.55)*r,q.z))+texture(uNear,vec3(q.xy+m*vec2(-.3,-.7)*r,q.z))
    +texture(uNear,vec3(q.xy+m*vec2(.8,.45)*r,q.z))+texture(uNear,vec3(q.xy+m*vec2(.55,-.8)*r,q.z))+texture(uNear,vec3(q.xy+m*vec2(-1.,-.05)*r,q.z));
  return mix(1.,s/6.,edge);
}
/** Metres of fur or grass between a point and the sun, averaged over a few rays. */
float sunDepth(vec3 p,float spin,float spread){
  vec4 c=uNearMat*vec4(p,1.);vec3 q=c.xyz*.5+.5;
  if(any(lessThan(q.xy,vec2(.01)))||any(greaterThan(q.xy,vec2(.99))))return 0.;
  float z=q.z*uNearSpan,s=0.,a=spin*6.2831853;mat2 m=mat2(cos(a),sin(a),-sin(a),cos(a));
  s+=max(0.,z-textureLod(uNearRaw,q.xy+m*vec2(.3,.1)*spread,0.).r*uNearSpan);
  s+=max(0.,z-textureLod(uNearRaw,q.xy+m*vec2(-.5,.5)*spread,0.).r*uNearSpan);
  s+=max(0.,z-textureLod(uNearRaw,q.xy+m*vec2(-.2,-.8)*spread,0.).r*uNearSpan);
  s+=max(0.,z-textureLod(uNearRaw,q.xy+m*vec2(.9,-.3)*spread,0.).r*uNearSpan);
  return s*.25;
}
/** Share of sunlight that comes through what sunDepth measures. Each ray fades on its own: one blade of grass must not darken all four. */
vec3 sunThrough(vec3 p,float spin,float spread,float skip,vec3 loss){
  vec4 c=uNearMat*vec4(p,1.);vec3 q=c.xyz*.5+.5;
  if(any(lessThan(q.xy,vec2(.01)))||any(greaterThan(q.xy,vec2(.99))))return vec3(1.);
  float z=q.z*uNearSpan-skip,a=spin*6.2831853;mat2 m=mat2(cos(a),sin(a),-sin(a),cos(a));vec3 s=vec3(0.);
  s+=exp(-loss*max(0.,z-textureLod(uNearRaw,q.xy+m*vec2(.3,.1)*spread,0.).r*uNearSpan));
  s+=exp(-loss*max(0.,z-textureLod(uNearRaw,q.xy+m*vec2(-.5,.5)*spread,0.).r*uNearSpan));
  s+=exp(-loss*max(0.,z-textureLod(uNearRaw,q.xy+m*vec2(-.2,-.8)*spread,0.).r*uNearSpan));
  s+=exp(-loss*max(0.,z-textureLod(uNearRaw,q.xy+m*vec2(.9,-.3)*spread,0.).r*uNearSpan));
  return s*.25;
}
float sunShadow(vec3 p,vec3 n,float spin){return min(farShadow(p+n*.06),nearShadow(p+n*.004,.0006,spin));}

// ---- air: low golden haze that thickens with distance and glows towards the sun ----------------
float phase(float c,float g){float g2=g*g;return (1.-g2)/(4.*PI*pow(max(1e-4,1.+g2-2.*g*c),1.5));}
vec3 air(vec3 col,vec3 p){
  vec3 d=p-cameraPosition;float l=length(d);d/=max(l,1e-4);
  float h=exp(-max(0.,(p.y+cameraPosition.y)*.5)*.045);
  float t=1.-exp(-l*(.0005+.0014*h)*uHaze*smoothstep(1.5,26.,l));
  float c=dot(d,uSunDir);
  vec3 glow=uSunCol*(phase(c,.72)*.27+phase(c,.25)*.25)*vec3(1.16,.93,.56);
  vec3 dome=sky(normalize(vec3(d.x,max(d.y,.03)+.05,d.z)),5.)*.62;
  return mix(col,dome+glow,t);
}

// ---- light -----------------------------------------------------------------------------------
float ggx(float nh,float a){float a2=a*a,d=nh*nh*(a2-1.)+1.;return a2/(PI*d*d);}
float smithV(float nv,float nl,float a){float k=a*.5;return .25/((nv*(1.-k)+k)*(nl*(1.-k)+k));}
/** Opaque or thin surface. thin = light that passes through the sheet from behind. */
vec3 shade(vec3 alb,vec3 n,vec3 p,float rough,float f0,float ao,float sun,vec3 thin){
  vec3 v=normalize(cameraPosition-p),h=normalize(v+uSunDir);
  float nl=dot(n,uSunDir),nv=max(.02,abs(dot(n,v))),a=max(.045,rough*rough);
  vec3 c=alb/PI*uSunCol*max(nl,0.)*sun;
  c+=thin/PI*uSunCol*max(-nl,0.)*sun;
  c+=alb/PI*irradiance(n)*ao;
  c+=thin/PI*irradiance(-n)*ao*.6;
  float f=f0+(1.-f0)*pow(1.-max(0.,dot(v,h)),5.);
  c+=uSunCol*sun*max(nl,0.)*ggx(max(0.,dot(n,h)),a)*smithV(nv,max(nl,.01),a)*f;
  float fr=f0+(max(1.-rough,f0)-f0)*pow(1.-nv,5.);
  c+=sky(reflect(-v,n),2.+rough*6.)*fr*ao*(1.-rough*.6);
  return c;
}

// ---- water -----------------------------------------------------------------------------------
/** Metres below the water. Negative above it and everywhere outside the pond. */
float under(vec3 p){vec2 q=abs(p.xz-uPond.xy);return max(q.x,q.y)<uPond.w?uPond.z-p.y:-1.;}
/** Where the sunlight that reaches this place came through the surface. */
vec3 entry(vec3 p,float h){return p+uSunIn*(h/uSunIn.y);}
/** Moving lines of light, and what the surface keeps back. */
float webAt(vec3 at,float h){float w=texture(uWeb,(at.xz-uPond.xy)/(2.*uPond.w)+.5).r;return .86*mix(1.,clamp(1.+(w-1.)*1.5,.25,5.),smoothstep(.0,.07,h)*exp(-h*1.1));}
/** Water takes red first, and gives a little green-brown light of its own. */
vec3 sunk(vec3 c,vec3 p,float h){
  vec3 d=p-cameraPosition;float s=length(d.xz)/max(length(d),1e-4)/1.333,l=h/sqrt(max(.05,1.-s*s));const vec3 k=vec3(3.1,1.75,2.0);
  vec3 murk=(irradiance(vec3(0.,1.,0.))+uSunCol*uSunDir.y*.8)/PI*vec3(.012,.026,.021);
  return c*exp(-k*(l+h*.75))+murk*(1.-exp(-k*l*1.1));
}
/** 1 where the ground beside the water is soaked. */
float wetAt(vec3 p){float a=-under(p);return a>.4?0.:1.-smoothstep(.004,.022+.05*texture(uNoise,p.xz*.37).r,a);}
`;

/** For vertex shaders: the place on the screen, with the bend that light takes at the surface of the water. */
const SEEN = /* glsl */`
uniform float uSeen;
vec4 clip(vec3 p){
  #ifndef CASTER
  float h=under(p),H=cameraPosition.y-uPond.z;
  if(h>0.&&H>0.&&uSeen>.5){
    vec2 e=p.xz-cameraPosition.xz;float D=max(length(e),1e-4),x=D*H/(H+h*.75);
    for(int i=0;i<4;i++){float a=x*x+H*H,y=D-x,b=y*y+h*h;x=clamp(x-(x/sqrt(a)-1.333*y/sqrt(b))/(H*H/(a*sqrt(a))+1.333*h*h/(b*sqrt(b))),0.,D);}
    vec3 X=vec3(cameraPosition.x+e.x/D*x,uPond.z,cameraPosition.z+e.y/D*x);p=X+normalize(X-cameraPosition)*distance(X,p);
  }
  #endif
  return projectionMatrix*viewMatrix*vec4(p,1.);
}
`;

const uniformsOf = (own: Record<string, T.IUniform>) => ({ ...env, ...own });

export interface MatterOptions {
  name: string;
  vertex: string;
  fragment: string;
  uniforms?: Record<string, T.IUniform>;
  side?: T.Side;
  defines?: Record<string, string | number>;
  coverage?: boolean;
}

/** A material that shares sun, sky, shadow, wind and air. `fragment` writes `outColor`. */
export function matter({ name, vertex, fragment, uniforms = {}, side = T.FrontSide, defines, coverage = false }: MatterOptions): T.ShaderMaterial {
  const material = new T.ShaderMaterial({
    name, uniforms: uniformsOf(uniforms), side, defines: defines ?? {}, glslVersion: T.GLSL3,
    vertexShader: COMMON + SEEN + vertex,
    fragmentShader: COMMON + 'layout(location=0) out vec4 outColor;\n' + fragment,
  });
  material.alphaToCoverage = coverage;
  return material;
}

/** The same vertex code writing depth for the two shadow maps. `cut` may discard. */
export function caster(name: string, vertex: string, cut = '', uniforms: Record<string, T.IUniform> = {}, defines?: Record<string, string | number>): T.ShaderMaterial {
  return new T.ShaderMaterial({
    name: name + '-shadow', uniforms: uniformsOf(uniforms), side: T.DoubleSide, defines: { ...(defines ?? {}), CASTER: 1 }, glslVersion: T.GLSL3,
    vertexShader: COMMON + SEEN + vertex,
    fragmentShader: COMMON + 'layout(location=0) out vec4 outColor;\n' + cut + '\nvoid main(){' + (cut ? 'cut();' : '') + 'outColor=vec4(gl_FragCoord.z,0.,0.,1.);}',
  });
}

// ---------------------------------------------------------------------------------------------
/** Repeating noise in four channels: soft hills, finer hills, cells and grain. The CPU keeps a copy. */
export class Noise {
  readonly size = 256;
  readonly data = new Uint8Array(256 * 256 * 4);
  readonly texture: T.DataTexture;
  constructor() {
    const n = this.size;
    const lattice = (cells: number, seed: number) => {
      const g = new Float32Array(cells * cells);
      let s = seed;
      for (let i = 0; i < g.length; i++) { s = (s * 1664525 + 1013904223) >>> 0; g[i] = s / 4294967296; }
      return (x: number, y: number) => {
        const fx = x * cells, fy = y * cells, ix = Math.floor(fx), iy = Math.floor(fy);
        let u = fx - ix, v = fy - iy; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
        const at = (a: number, b: number) => g[((b % cells + cells) % cells) * cells + (a % cells + cells) % cells]!;
        return (at(ix, iy) * (1 - u) + at(ix + 1, iy) * u) * (1 - v) + (at(ix, iy + 1) * (1 - u) + at(ix + 1, iy + 1) * u) * v;
      };
    };
    const fbm = (base: number, octaves: number, seed: number) => {
      const layers = Array.from({ length: octaves }, (_, i) => lattice(base << i, seed + i * 977));
      const total = 2 - 2 ** (1 - octaves);
      return (x: number, y: number) => layers.reduce((sum, layer, i) => sum + layer(x, y) * 2 ** -i, 0) / total;
    };
    const channels = [fbm(4, 5, 11), fbm(8, 4, 5023), fbm(6, 3, 90017), lattice(256, 777)];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) for (let c = 0; c < 4; c++)
      this.data[(y * n + x) * 4 + c] = Math.round(255 * Math.min(1, Math.max(0, c === 3 ? channels[c]!(x / n, y / n) : (channels[c]!(x / n, y / n) - .5) * 1.7 + .5)));
    this.texture = new T.DataTexture(this.data, n, n, T.RGBAFormat);
    this.texture.wrapS = this.texture.wrapT = T.RepeatWrapping;
    this.texture.magFilter = T.LinearFilter; this.texture.minFilter = T.LinearMipmapLinearFilter;
    this.texture.generateMipmaps = true; this.texture.needsUpdate = true;
  }
  at(u: number, v: number, channel: number): number {
    const n = this.size, x = (u - Math.floor(u)) * n - .5, y = (v - Math.floor(v)) * n - .5, ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
    const g = (a: number, b: number) => this.data[(((b + n) % n) * n + (a + n) % n) * 4 + channel]! / 255;
    return (g(ix, iy) * (1 - fx) + g(ix + 1, iy) * fx) * (1 - fy) + (g(ix, iy + 1) * (1 - fx) + g(ix + 1, iy + 1) * fx) * fy;
  }
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** The wind of the shaders, for things moved by the CPU. */
export function windOn(noise: Noise, x: number, z: number, out: T.Vector3): number {
  const w = env.uWind.value, t = env.uTime.value, qx = x - w.x * t * 3.1, qz = z - w.y * t * 3.1;
  const gust = smooth(.36, .78, noise.at(qx * .021, qz * .021, 0)) * .85 + noise.at(qx * .083 + .37, qz * .083 + .37, 1) * .35;
  const side = noise.at(qx * .05 + t * .013, qz * .05, 2) - .5;
  out.set((w.x * (.22 + gust) - w.y * side * .7 * gust) * w.z, 0, (w.y * (.22 + gust) + w.x * side * .7 * gust) * w.z);
  return gust;
}

// ---------------------------------------------------------------------------------------------
const FULL = 'out vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}';
const triangle = new T.BufferGeometry();
triangle.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
const flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);

/** One full-screen draw. */
export class Pass {
  readonly mesh: T.Mesh;
  readonly scene = new T.Scene();
  constructor(readonly material: T.ShaderMaterial) {
    this.mesh = new T.Mesh(triangle, material);
    this.mesh.frustumCulled = false; this.scene.add(this.mesh); this.scene.matrixWorldAutoUpdate = false;
  }
  static of(fragment: string, uniforms: Record<string, T.IUniform>, defines: Record<string, string | number> = {}): Pass {
    return new Pass(new T.ShaderMaterial({
      uniforms, defines, glslVersion: T.GLSL3, depthTest: false, depthWrite: false,
      vertexShader: FULL, fragmentShader: 'precision highp float;layout(location=0) out vec4 outColor;in vec2 vUv;\n' + fragment,
    }));
  }
  draw(renderer: T.WebGLRenderer, target: T.WebGLRenderTarget | null): void { renderer.setRenderTarget(target); renderer.render(this.scene, flat); }
}

const AIR = /* glsl */`
#define PI 3.14159265359
uniform vec3 uSun;uniform sampler2D uNoise;uniform float uClouds,uDust;
const float RG=6360e3,RT=6420e3;const vec3 BR=vec3(5.802,13.558,33.1)*1e-6,BO=vec3(.650,1.881,.085)*1e-6;
float shell(vec3 o,vec3 d,float r){float b=dot(o,d),c=dot(o,o)-r*r,h=b*b-c;return h<0.?-1.:-b+sqrt(h);}
vec3 dens(float h){return vec3(exp(-h/8e3),exp(-h/1.2e3),max(0.,1.-abs(h-25e3)/15e3));}
vec3 ext(vec3 s){return BR*s.x+vec3(4.44e-6*uDust)*s.y+BO*s.z;}
vec3 depthTo(vec3 p){float l=shell(p,uSun,RT);vec3 s=vec3(0.);for(int i=0;i<10;i++){vec3 q=p+uSun*l*(float(i)+.5)/10.;s+=dens(max(0.,length(q)-RG))*l/10.;}return s;}
float hg(float c,float g){return (1.-g*g)/(4.*PI*pow(1.+g*g-2.*g*c,1.5));}
vec3 scatter(vec3 d,out vec3 through){
  vec3 o=vec3(0.,RG+60.,0.);float l=shell(o,d,RT);
  if(d.y<0.){float b=dot(o,d),c=dot(o,o)-RG*RG,h=b*b-c;if(h>0.)l=min(l,-b-sqrt(h));}
  float c=dot(d,uSun),pr=3./(16.*PI)*(1.+c*c),pm=hg(c,.78)*.85+hg(c,.2)*.15;vec3 sum=vec3(0.),s=vec3(0.);const int N=32;float last=0.;
  for(int i=0;i<N;i++){float t=l*pow((float(i)+1.)/float(N),2.),ds=t-last;vec3 p=o+d*(last+ds*.5);last=t;
    vec3 q=dens(max(0.,length(p)-RG));s+=q*ds;vec3 T=exp(-ext(s)),S=exp(-ext(depthTo(p)));
    vec3 single=BR*q.x*pr+vec3(3.996e-6*uDust)*q.y*pm,many=(BR*q.x+vec3(3.996e-6*uDust)*q.y)/(4.*PI);
    sum+=T*(S*single+(.25*S+.06)*many*1.1)*ds;}
  through=exp(-ext(s));return sum;
}`;

/** Single scattering through a real atmosphere, drawn once into a panorama. */
export class Sky {
  readonly target = new T.WebGLRenderTarget(2048, 1024, { type: T.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, wrapS: T.RepeatWrapping });
  private readonly small = new T.WebGLRenderTarget(64, 32, { type: T.FloatType, depthBuffer: false, minFilter: T.NearestFilter, magFilter: T.NearestFilter });
  private readonly uniforms = { uSun: env.uSunDir, uNoise: env.uNoise, uClouds: { value: 1 }, uDust: { value: 1.0 }, uBounce: { value: new T.Vector3() } };
  private readonly pass: Pass;
  private readonly sunPass: Pass;
  constructor() {
    const head = AIR + 'uniform vec3 uBounce;';
    this.pass = Pass.of(head + /* glsl */`
      float puff(vec2 p){return texture(uNoise,p).r*.52+texture(uNoise,p*2.7+.2).g*.28+texture(uNoise,p*7.1).r*.14+texture(uNoise,p*17.).g*.06;}
      void main(){
        float a=(vUv.x-.5)*2.*PI,e=(vUv.y-.5)*PI;vec3 d=vec3(cos(e)*cos(a),sin(e),cos(e)*sin(a)),T;
        vec3 c=scatter(normalize(vec3(d.x,max(d.y,.0015),d.z)),T)*${(24).toFixed(1)};
        if(d.y>.015&&uClouds>0.){
          vec2 p=d.xz/(d.y+.09);vec2 w=p*.052+vec2(.13,.41);
          float n=puff(w),cover=smoothstep(.475,.62,n+.05*smoothstep(.5,.08,d.y))*uClouds;
          vec2 s=normalize(uSun.xz)*.013;float lit=exp(-max(0.,puff(w+s)-.42)*5.5),thin=1.-smoothstep(.0,.65,cover);
          float cs=dot(d,uSun);vec3 E=24.*exp(-ext(depthTo(vec3(0.,RG+1800.,0.))));
          vec3 cl=E*(lit*(.055+hg(cs,.65)*.30)+thin*hg(cs,.86)*.10)+c*.55;
          c=mix(c,cl,cover*.86*smoothstep(.015,.12,d.y));
        }
        if(d.y<0.)c=mix(c*.8,uBounce,smoothstep(0.,.12,-d.y));
        outColor=vec4(min(c,vec3(60.)),1.);
      }`, this.uniforms);
    this.sunPass = Pass.of(head + 'void main(){outColor=vec4(24.*exp(-ext(depthTo(vec3(0.,RG+60.,0.)))),1.);}', this.uniforms);
  }
  update(renderer: T.WebGLRenderer): void {
    const keep = renderer.getRenderTarget(), one = new Float32Array(4);
    this.sunPass.draw(renderer, this.small);
    renderer.readRenderTargetPixels(this.small, 0, 0, 1, 1, one);
    const sun = env.uSunCol.value.set(one[0]!, one[1]!, one[2]!);
    // The meadow throws a warm green light back up.
    const up = Math.max(.02, env.uSunDir.value.y);
    this.uniforms.uBounce.value.set(.115, .135, .045).multiplyScalar(1 / Math.PI).multiply(sun).multiplyScalar(up).addScalar(.02);
    this.pass.draw(renderer, this.small);
    const w = 64, h = 32, px = new Float32Array(w * h * 4);
    renderer.readRenderTargetPixels(this.small, 0, 0, w, h, px);
    const sh = env.uSH.value; for (const c of sh) c.set(0, 0, 0);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const a = ((x + .5) / w - .5) * 2 * Math.PI, e = ((y + .5) / h - .5) * Math.PI, dx = Math.cos(e) * Math.cos(a), dy = Math.sin(e), dz = Math.cos(e) * Math.sin(a);
      const dw = Math.cos(e) * (2 * Math.PI / w) * (Math.PI / h), i = (y * w + x) * 4;
      const basis = [.282095, .488603 * dy, .488603 * dz, .488603 * dx, 1.092548 * dx * dy, 1.092548 * dy * dz, .315392 * (3 * dz * dz - 1), 1.092548 * dx * dz, .546274 * (dx * dx - dy * dy)];
      basis.forEach((b, k) => { const c = sh[k]!; c.x += Math.min(12, px[i]!) * b * dw; c.y += Math.min(12, px[i + 1]!) * b * dw; c.z += Math.min(12, px[i + 2]!) * b * dw; });
    }
    this.pass.draw(renderer, this.target);
    env.uSkyTex.value = this.target.texture;
    renderer.setRenderTarget(keep);
  }
}

/** The dome behind everything, with the disc of the sun. */
export function skyDome(ridges: T.Texture | null): T.Mesh {
  if (ridges) {
    ridges.colorSpace = T.SRGBColorSpace;
    ridges.wrapS = T.MirroredRepeatWrapping;
  }
  const material = matter({
    name: 'sky', side: T.BackSide, uniforms: { uRidges: { value: ridges } },
    vertex: 'out vec3 vDir;void main(){vDir=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p.xyww;}',
    fragment: /* glsl */`in vec3 vDir;uniform sampler2D uRidges;
    void main(){vec3 d=normalize(vDir);vec3 c=sky(d,0.);c=max(vec3(0.),mix(vec3(dot(c,vec3(.25,.6,.15))),c,1.32));
      float s=dot(d,uSunDir);c+=uSunCol*(smoothstep(.99990,.99997,s)*60.+exp(-(1.-s)*900.)*1.4)*uDisc;
      float h=1.-smoothstep(.0,.20,d.y);vec3 g=uSunCol*(phase(s,.72)*.27+phase(s,.25)*.30)*vec3(1.16,.93,.60);
      c=mix(c,c*.5+g*.8+sky(normalize(vec3(d.x,.08,d.z)),5.)*.3,h*h*.55*min(1.,uHaze));
      // Two mirrored half-turns close the panorama. Level 2 softens the treetops
      // before the lens pass, without blurring the live canopy or the sun.
      if(d.y<.24){
        vec2 uv=vec2(atan(d.z,d.x)/PI+.37,(d.y+.035)/.36);
        vec4 hills=textureLod(uRidges,uv,2.);
        float veil=exp(-.60*uHaze)*(1.-.75*smoothstep(.84,.99,s));
        vec3 rock=hills.rgb*(vec3(.50,.68,.85)+uSunCol*(.043+.10*uSunDir.y));
        c=mix(c,rock,veil*hills.a);
      }
      outColor=vec4(c,1.);}`,
  });
  material.depthWrite = false; material.depthFunc = T.LessEqualDepth;
  const mesh = new T.Mesh(new T.SphereGeometry(1, 32, 16), material);
  mesh.frustumCulled = false; mesh.renderOrder = 50; return mesh;
}

// ---------------------------------------------------------------------------------------------
export const NEAR_CAST = 1, FAR_CAST = 2;
/** Things that the water mirrors live. */
export const MIRROR = 3;
interface Cast { mesh: T.Mesh; look: T.Material | T.Material[]; depth: T.Material }

/** Two maps of the same sun: seven metres around the dog, ninety for the meadow. */
export class Shadows {
  private readonly casts: Cast[] = [];
  readonly near: T.WebGLRenderTarget;
  readonly far: T.WebGLRenderTarget;
  private readonly nearCamera = new T.OrthographicCamera(-1, 1, 1, -1, .1, 24);
  private readonly farCamera = new T.OrthographicCamera(-1, 1, 1, -1, 1, 260);
  constructor(readonly scene: T.Scene, readonly nearHalf = 3.4, readonly farHalf = 46) {
    const make = (size: number, raw: boolean) => {
      const depthTexture = new T.DepthTexture(size, size, T.UnsignedIntType);
      depthTexture.compareFunction = T.LessEqualCompare; depthTexture.magFilter = depthTexture.minFilter = T.LinearFilter;
      return new T.WebGLRenderTarget(size, size, { depthTexture, type: raw ? T.HalfFloatType : T.UnsignedByteType, format: raw ? T.RedFormat : T.RGBAFormat, generateMipmaps: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter });
    };
    this.near = make(2048, true); this.far = make(2048, false);
    this.nearCamera.layers.set(NEAR_CAST); this.farCamera.layers.set(FAR_CAST);
    env.uNear.value = this.near.depthTexture; env.uNearRaw.value = this.near.texture; env.uFar.value = this.far.depthTexture;
    env.uNearSpan.value = this.nearCamera.far - this.nearCamera.near;
  }
  add(mesh: T.Mesh, depth: T.Material, near = true, far = true): void {
    if (near) mesh.layers.enable(NEAR_CAST);
    if (far) mesh.layers.enable(FAR_CAST);
    this.casts.push({ mesh, look: mesh.material, depth });
  }
  private aim(camera: T.OrthographicCamera, at: T.Vector3, half: number, back: number, size: number): void {
    camera.left = camera.bottom = -half; camera.right = camera.top = half; camera.updateProjectionMatrix();
    camera.up.set(0, 1, 0); camera.position.copy(env.uSunDir.value); camera.lookAt(0, 0, 0); camera.updateMatrixWorld();
    // Whole texels only, or the edges of shadows crawl while the dog walks.
    const texel = 2 * half / size, p = at.clone().applyQuaternion(camera.quaternion.clone().invert());
    p.x = Math.round(p.x / texel) * texel; p.y = Math.round(p.y / texel) * texel;
    camera.position.copy(p.applyQuaternion(camera.quaternion)).addScaledVector(env.uSunDir.value, back); camera.updateMatrixWorld();
  }
  private draw(renderer: T.WebGLRenderer, camera: T.OrthographicCamera, target: T.WebGLRenderTarget, slot: T.Matrix4): void {
    for (const c of this.casts) c.mesh.material = c.depth;
    const sample = [env.uNear.value, env.uFar.value, env.uNearRaw.value] as const, keep = renderer.getRenderTarget(), colour = renderer.getClearColor(new T.Color()), alpha = renderer.getClearAlpha();
    env.uNear.value = env.uFar.value = env.uNearRaw.value = null;   // a map must not read itself
    renderer.setRenderTarget(target); renderer.setClearColor(0xffffff, 1); renderer.clear(); renderer.render(this.scene, camera);
    renderer.setClearColor(colour, alpha); renderer.setRenderTarget(keep);
    [env.uNear.value, env.uFar.value, env.uNearRaw.value] = sample;
    for (const c of this.casts) c.mesh.material = c.look;
    slot.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  }
  updateNear(renderer: T.WebGLRenderer, at: T.Vector3): void { this.aim(this.nearCamera, at, this.nearHalf, 12, 2048); this.draw(renderer, this.nearCamera, this.near, env.uNearMat.value); }
  updateFar(renderer: T.WebGLRenderer, at: T.Vector3): void { this.aim(this.farCamera, at, this.farHalf, 130, 2048); this.draw(renderer, this.farCamera, this.far, env.uFarMat.value); }
}
export { mix };
