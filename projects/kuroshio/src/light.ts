// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { random, tau } from './dimensions.ts';

// A periodic slope field concentrates rays from a curved water surface on a receiver.
// Each texel stores a light footprint, two wave slopes, and a smooth turbulent field.
function makeRipples() {
  const size = 512;
  const data = new Uint8Array(size*size*4);
  const density = new Float32Array(size*size);
  const rnd = random(5713);
  const waves = Array.from({length:21},(_,i)=>{
    const r = Math.round(1.5*Math.pow(1.16,i)), theta=rnd()*tau;
    const kx=Math.round(Math.cos(theta)*r), kz=Math.round(Math.sin(theta)*r);
    const phase=rnd()*tau, gain=1/Math.pow(r,.60);
    const xs=Float32Array.from({length:size},(_,x)=>Math.cos(phase+tau*x*kx/size));
    const xt=Float32Array.from({length:size},(_,x)=>Math.sin(phase+tau*x*kx/size));
    return {kx,kz,r,xs,xt,gain};
  });
  for (let z=0;z<size;z++) {
    const rows=waves.map(w=>({...w,s:Math.sin(tau*z*w.kz/size),c:Math.cos(tau*z*w.kz/size)}));
    for (let x=0;x<size;x++) {
      let sx=0,sz=0,f=0;
      for(const w of rows) {
        const c=w.xs[x]*w.c-w.xt[x]*w.s;
        const a=w.gain;
        sx+=c*w.kx*a/w.r; sz+=c*w.kz*a/w.r;
        f+=(w.xt[x]*w.c+w.xs[x]*w.s)*a;
      }
      const i=(x+z*size)*4;
      data[i+1]=T.MathUtils.clamp(128+sx*51,0,255);
      data[i+2]=T.MathUtils.clamp(128+sz*51,0,255);
      data[i+3]=T.MathUtils.clamp(128+f*44,0,255);
      const u=x+sx*10, v=z+sz*10;
      const x0=Math.floor(u), z0=Math.floor(v);
      const dx=u-x0, dz=v-z0;
      for(let b=0;b<2;b++) for(let a=0;a<2;a++)
        density[((x0+a)&511)+((z0+b)&511)*size]+=(a?dx:1-dx)*(b?dz:1-dz);
    }
  }
  for(let i=0;i<density.length;i++) data[i*4]=Math.min(255,46*density[i]);
  const map = new T.DataTexture(data,size,size);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.magFilter=T.LinearFilter;
  map.minFilter=T.LinearMipmapLinearFilter;
  map.generateMipmaps=true;
  map.needsUpdate=true;
  return map;
}

export function lighting() {
  return { uTime:{value:0}, uRipple:{value:makeRipples()},
    uShadow:{value:Array.from({length:9},()=>new T.Vector4(0,0,0,0))},
    uDirection:{value:Array.from({length:9},()=>new T.Vector2(1,0))} };
}
export type Lamps = ReturnType<typeof lighting>;

// Shaders share the same metre coordinates and work in display-referred colour.
// Optical distance stops at the acrylic. Moving back through the hall adds no blue fog.
export const water = /* glsl */`
uniform float uTime;
uniform sampler2D uRipple;
float sq(float x){return x*x;}
float sat(float x){return clamp(x,0.,1.);}
float grain(vec2 p) {
  return fract(52.982 * fract(dot(p,vec2(.06711056,.00583715))));
}
float ripple(vec2 p) {
  vec2 uv=p*.149;
  vec2 drift=vec2(.018,-.011)*uTime;
  vec2 dis=texture2D(uRipple,uv*.42-drift*.63).gb-.5;
  float a=texture2D(uRipple,uv+drift+.042*dis).r;
  float b=texture2D(uRipple,.78*uv.yx-drift*.9-.024*dis).r;
  return (.17+a)*(.19+b)*4.;
}
float pool(vec2 xz) {
  vec2 d=(xz-vec2(-4.6,-4.7))*vec2(.30,.23);
  vec2 e=(xz-vec2(4.1,-8.9))*vec2(.36,.24);
  vec2 f=(xz-vec2(-1.2,-16.))*vec2(.19,.31);
  return .16+.94*exp(-dot(d,d))+.92*exp(-dot(e,e))+.54*exp(-dot(f,f));
}
vec3 haze(vec3 lit, vec3 w) {
  vec3 ray=w-cameraPosition;
  float d=max(0.,-w.z)*length(ray)/max(.1,-ray.z);
  float h=clamp(w.y*.10,0.,1.);
  float depth=sat(d*.041);
  vec3 fog=mix(vec3(.003,.144,.432),vec3(.007,.323,.68),smoothstep(.0,1.,h));
  fog+=vec3(.001,.09,.081)*smoothstep(.67,1.,h);
  fog*=1.-.26*smoothstep(9.,17.,abs(w.x));
  fog*=.88+.105*texture2D(uRipple,w.xy*vec2(.033,.016)).a;
  vec3 trans=exp(-vec3(.172,.096,.084)*d);
  vec3 col=mix(fog,lit,trans);
  // Short quadrature through the light shafts under the inspection deck.
  vec3 atWindow=w-ray*(min(w.z,0.)/min(ray.z,-.001));
  float scattering=0.;
  for(int i=0;i<5;i++){
    vec3 p=mix(atWindow,w,(float(i)+.5)*.2);
    vec2 q=p.xz+vec2(.095,-.026)*(10.-p.y);
    vec2 uv=q*vec2(.078,.047);
    float n=texture2D(uRipple,uv+vec2(.008,-.003)*uTime).a;
    float m=texture2D(uRipple,uv*vec2(2.9,1.1)-vec2(.005,.012)*uTime).a;
    float f=pool(q);
    scattering+=f*(.27+n*n*1.38+sq(m)*.64)*(.23+.77*sq(p.y*.1));
  }
  col+=vec3(.039,.346,.37)*scattering*min(.14,d*.0098);
  // Pools of light seen edge-on. Sample where the eye ray intersects each bank
  // of skylights. Only accumulate the part in front of the current surface.
  for(int i=0;i<3;i++){
    float zLight=-3.85-float(i)*4.12;
    float beyond=smoothstep(-1.1,2.45,zLight-w.z);
    vec3 hit=cameraPosition+(zLight-cameraPosition.z)*ray/min(-.01,ray.z);
    float height=sat(hit.y*.10);
    float axis=hit.x-(10.-hit.y)*(.028*float(i)-.091);
    float column=exp(-sq((axis+5.07-3.74*float(i))*(.58+.079*float(i))));
    column+=.65*exp(-sq((axis-6.14+2.39*float(i))*.89));
    vec2 uv=vec2(axis*.098,.22*float(i)+.004*uTime);
    float rays=texture2D(uRipple,uv+vec2(.012*uTime,hit.y*.00087)).a;
    float strands=texture2D(uRipple,uv*3.-vec2(.007*uTime,-hit.y*.0021)).a;
    float glow=(.23+1.34*rays*rays+.79*strands*strands);
    col+=vec3(.082,.282,.327)*beyond*column*glow*(.21+.86*height*height);
  }
  col+=vec3(.002,.03,.045)*depth;
  col+=(grain(gl_FragCoord.xy)-.5)*.008;
  // Roll the blue highlights off before they saturate the colour buffer.
  vec3 knee=max(col-.64,vec3(0.));
  return col-knee+knee/(1.+knee*2.88);
}
vec3 lightAnimal(vec3 pigment, vec3 w, vec3 n, float silver) {
  vec3 V=normalize(cameraPosition-w);
  vec3 L=normalize(vec3(-.26,1.,.16));
  vec2 atLight=w.xz+vec2(.095,-.026)*(10.-w.y);
  float k=pool(atLight);
  float top=sat(dot(n,L)*.85+.15);
  float c=ripple(atLight);
  float rim=pow(max(0.,1.-abs(dot(n,V))),3.);
  float light=(.71+.85*k)*(.59+.62*c)*(.78+w.y*.047);
  float diff=light*top;
  vec3 bounced=mix(vec3(.13,.44,.62),vec3(.135,.73,1.03),sat(-n.y));
  vec3 body=pigment*(bounced+vec3(.92,.76,.64)*diff);
  float sheen=pow(sat(dot(n,normalize(L+V))),14.);
  float flash=pow(sat(dot(n,normalize(V+vec3(.17,.28,.06)))),18.);
  body+=vec3(.57,.90,1.)*(.09*rim+.18*sheen*light+.04*top*light);
  body+=silver*(vec3(.27,.42,.50)*flash+vec3(.56,.75,.78)*sheen)*(.5+.5*k);
  vec3 lit=haze(body,w);
  float reflection=sq(max(0.,top-.17))*k*sat(1.45*sheen+.82*flash);
  return lit+vec3(.65,.519,.30)*silver*reflection*exp(.14*w.z);
}
`;

// Apparent depth across plane interfaces at small incident angles.
export const pane = /* glsl */`vec4 throughPane(vec3 world) {
  vec3 projected=world;
  projected.z=world.z<0.?world.z*.752+.18:world.z+.30*max(.0,.60-world.z);
  return projectionMatrix*viewMatrix*vec4(projected,1.);
}
`;

export const worldVertex = /* glsl */`
varying vec3 vWorld;
varying vec3 vNormal;
varying vec2 vUV;
void main() {
  vec4 p=modelMatrix*vec4(position,1.);
  vWorld=p.xyz; vNormal=normalize(mat3(modelMatrix)*normal); vUV=uv;
  gl_Position=throughPane(vWorld);
}
`;

export function surface(lamps:Lamps, fragment:string, params:T.ShaderMaterialParameters={}) {
  return new T.ShaderMaterial({
    fragmentShader:water+'varying vec3 vWorld; varying vec3 vNormal; varying vec2 vUV;\n'+fragment,
    ...params, vertexShader:pane+(params.vertexShader??worldVertex), uniforms:{...lamps,...params.uniforms}
  });
}
