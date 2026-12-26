// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Camera-relative wrapping from Whiteout, extended to altitude, world wind and lens blur.
import {AdditiveBlending, BufferAttribute,BufferGeometry,Float32BufferAttribute,Points,ShaderMaterial,
  type Scene} from 'three';
import {air} from './light';
import {random,TAU} from './land';
import type {Uniforms,V} from './model';

const flakes = air + /* glsl */`
attribute vec4 weather;
varying vec4 vFlake;
varying vec3 vHue;
void main(){
  float size=weather.x, speed=weather.y, seed=weather.z, L=weather.w;
  float driftTime=uTime*(.9+.11*speed)+seed;
  vec3 p=position;
  float gust=gustAt(p.xz);
  p.y+=-uTime*speed+.28*cos(driftTime*1.26);
  p.xz+=uWindTravel*(.63+.25*size)+vec2(.77*sin(driftTime),.55*cos(driftTime*.7))*gust;
  p=cameraPosition+mod(p-cameraPosition+L*.5,L)-L*.5;
  float r=length(p-cameraPosition);
  vec4 mv=viewMatrix*vec4(p,1.);
  gl_Position=projectionMatrix*mv;
  float focus=1.-smoothstep(.8,6.6,r);
  float raw=uPixels.y*projectionMatrix[1][1]*(.015+.047*size)/max(1.,-mv.z);
  float px=max(.0009*uPixels.y,min(raw,.014*uPixels.y))+focus*uPixels.y*.014;
  gl_PointSize=max(1.25,px);
  float opacity=(.32+.57*size)*(.86+.14*sin(seed+uTime*3.2))*(1.-.83*focus);
  opacity*=1.-smoothstep(.35,.5,r/L);
  opacity*=smoothstep(.36,1.45,r)*smoothstep(-.03,.33,p.y);
  if(opacity<.0005){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;}
  vFlake=vec4(opacity,focus,driftTime,px);
  vHue=vec3(.66,.83,1.)*mix(.83,.52,smoothstep(15.,90.,r))+gold*(resin(p)*.87+.38*pulse(p));
}`;
const crystal=/* glsl */`
varying vec4 vFlake;varying vec3 vHue;
void main(){
  vec2 q=gl_PointCoord*2.-1.;
  q.x+=q.y*.31;
  q.y*=.86;
  float r=length(q);
  if(r>=1.07)discard;
  float arms=vFlake.w>2.?.082*cos(6.*atan(q.y,q.x)+vFlake.z):0.;
  float a=1.-smoothstep(.21,.98,r+arms*smoothstep(2.,9.,vFlake.w));
  a=mix(a,exp(-r*r*3.5),vFlake.y);
  gl_FragColor=vec4(vHue,vFlake.x*a);
}`;
export function snow(scene:Scene,uniforms:Uniforms) {
  const rng=random(2612);
  const pos:number[]=[], extra:number[]=[];
  for(const [count,span] of [[5300,26],[12600,76],[32000,203]]){
    for(let i=0;i<count;i++){
      const size=rng()**1.4;
      pos.push(rng()*span,rng()*span,rng()*span);
      extra.push(size,rng(.85,1.81)+size*.62,rng(0,TAU*9),span);
    }
  }
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(pos,3));
  geometry.setAttribute('weather',new Float32BufferAttribute(extra,4));
  const material=new ShaderMaterial({uniforms,vertexShader:flakes,fragmentShader:crystal,transparent:true,depthWrite:false});
  const mesh=new Points(geometry,material);
  mesh.layers.set(1);mesh.frustumCulled=false; mesh.renderOrder=88;
  mesh.name='Snow · three weather fronts';
  scene.add(mesh);
  return pos.length/3;
}

const sparkVertex=air+/* glsl */`
attribute vec4 fire;
attribute vec3 hue;
varying vec3 vHue;
varying vec2 vType;
void main(){
  float size=fire.x, phase=fire.y, gain=fire.z, free=fire.w;
  float age=phase+uTime*(.54+.28*sin(phase*68.));
  vec3 p=position;
  float response=pulse(p);
  // Bring the pearl to the near face of the crown when seen edge-on from
  // below. It is still depth-tested against every intervening limb.
  if(free<0.&&size>30.){
    vec3 ray=normalize(cameraPosition-p);
    float beneath=smoothstep(.91,.989,-ray.y);
    p+=ray*(5.14*beneath);
    gain*=1.+1.32*beneath;
    size*=1.+.47*beneath;
  }
  if(free>0.){
    p+=free*vec3(sin(age*1.11)+.4*sin(age*1.89),.65*cos(age*1.97)+.23*cos(age*4.7),sin(age*.91));
    p.y+=response*1.4;
    p.xz+=uWind.xy*gustAt(p.xz)*.43*free;
  }
  vec4 mv=viewMatrix*vec4(p,1.);
  gl_Position=projectionMatrix*mv;
  float scale=uPixels.y*projectionMatrix[1][1]*.5/max(1.,-mv.z);
  float px=size*scale;
  // The actual insect is a point. Its halo cannot grow into a metre-wide disc at close range.
  float altitude=smoothstep(76.,154.,p.y);
  if(free>=0.)px=min(px*(.86-.46*altitude),uPixels.y*.073+size*.6);
  else px=min(px,uPixels.y*.40);
  float pixelFloor=clamp(4.4*uPixels.y/800.,3.,9.);
  float pulse=.50+.5*sin(phase*3.16+uTime*(1.45+.67*cos(phase*4.))-p.y*.15);
  float breathing=.18+.52*pulse+.65*pow(pulse,4.);
  if(free<0.)breathing=.84+.19*pulse;
  gl_PointSize=clamp(px*(1.+.48*response),pixelFloor,390.);
  vHue=hue*(gain*breathing*(1.+response*1.76)*(free<0.?1.:mix(.62,.40,altitude)))*clamp(px/pixelFloor,.18,1.);
  vType=vec2(free,phase);
}`;
const sparkPixel=/* glsl */`
varying vec3 vHue;varying vec2 vType;
void main(){
  vec2 q=gl_PointCoord*2.-1.;
  float r=length(q);
  if(r>1.)discard;
  float aura=exp(-r*6.3)*.18;
  float core=exp(-r*r*198.);
  float spike=0.;
  if(vType.x<0.||vType.y>5.71){
    vec2 f=abs(q);
    spike=exp(-min(f.x,f.y)*84.-r*4.1)*.43;
    vec2 t=vec2(abs(q.x+q.y),abs(q.x-q.y));
    spike+=exp(-min(t.x,t.y)*80.-r*5.)*.21;
  }
  gl_FragColor=vec4(vHue*(core+aura+spike)*(1.-smoothstep(.73,1.,r)),1.);
}`;
export type Hue = readonly [number,number,number];
export const honey:Hue=[1,.388,.067], pearl:Hue=[1,.72,.32], glacier:Hue=[.24,.81,1], mint:Hue=[.19,1,.62];

export class Glow {
  private readonly position:number[]=[];
  private readonly flicker:number[]=[];
  private readonly tint:number[]=[];
  private readonly rng=random(24);
  get count(){return this.position.length/3}
  add(p:V,size:number,hue:Hue=honey,gain=4,drift=0){
    this.position.push(p.x,p.y,p.z);
    this.flicker.push(size,this.rng(0,TAU),gain,drift);
    this.tint.push(...hue);
  }
  build(scene:Scene,uniforms:Uniforms,name:string){
    const geo=new BufferGeometry();
    const pos=new BufferAttribute(Float32Array.from(this.position),3);
    geo.setAttribute('position',pos);
    geo.setAttribute('fire',new Float32BufferAttribute(this.flicker,4));
    geo.setAttribute('hue',new Float32BufferAttribute(this.tint,3));
    const mat=new ShaderMaterial({uniforms,vertexShader:sparkVertex,fragmentShader:sparkPixel,transparent:true,blending:AdditiveBlending,depthWrite:false});
    const mesh=new Points(geo,mat);
    mesh.frustumCulled=false; mesh.renderOrder=81;mesh.name=name;
    scene.add(mesh);
    return pos;
  }
}
