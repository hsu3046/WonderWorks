// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { type Lamps, pane } from './light.ts';
import { random, tau } from './dimensions.ts';

const point=/* glsl */`
attribute vec4 flow;
uniform float uTime;
uniform float uScreen;
varying float strength;
varying float aerated;
void main(){
  vec3 p=position;
  float phase=flow.x;
  float t=uTime*flow.y;
  aerated=flow.w;
  float shimmer=.61+.39*sin(t*1.46+phase);
  if(aerated>0.){
    // Two diffusers towards the side walls. Water spreads a plume with height.
    p.y=.47+mod(p.y+t*.31,9.46);
    float widening=.075+.038*p.y;
    float drift=sin(p.y*1.78-uTime*.5+position.x);
    p.x+=.10*drift+widening*(cos(phase)+.36*sin(phase+4.2*t));
    p.z+=widening*(sin(phase)+.23*cos(2.73*t+phase));
    strength=(.085+.35*flow.z)*shimmer*smoothstep(.49,2.1,p.y);
  } else {
    p.x+=.34*cos(phase+.41*t)+.23*sin(.47*t+position.z);
    p.y+=.23*sin(phase+.36*t);
    p.z+=.26*sin(phase+.64*t);
    strength=(.061+.223*flow.z)*shimmer*exp(.133*p.z);
  }
  gl_Position=throughPane(p);
  float diameter=(.009+.031*flow.z)*uScreen*projectionMatrix[1][1]*.5/max(1.,gl_Position.w);
  gl_PointSize=clamp(diameter,1.18,5.3);
  strength*=min(1.,.55+diameter*.32);
}`;
const scatter=/* glsl */`
varying float strength;
varying float aerated;
void main(){
  vec2 q=gl_PointCoord-.5;
  float d=dot(q,q);
  float a=1.-smoothstep(.001,.25,d);
  if(aerated>.5)a=mix(a,1.-smoothstep(.004,.08,abs(d-.097)),.19);
  gl_FragColor=vec4(mix(vec3(.44,.80,.93),vec3(.69,.94,1.),aerated),a*strength);
}`;

export function suspension(scene:T.Scene,lamps:Lamps) {
  const rng=random(5813);
  const anchors:number[]=[],flow:number[]=[];
  for(let i=0;i<4400;i++){
    const bubbles=i>=2200;
    if(bubbles)anchors.push(i%2?10.49:-10.7,rng()*9.46,i%2?-6.47:-4.52);
    else anchors.push((rng()-.5)*27,.65+rng()*8.95,-.85-rng()*14.8);
    flow.push(rng()*tau,.46+rng()*1.25,rng()**2.8,Number(bubbles));
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(anchors,3));
  geo.setAttribute('flow',new T.Float32BufferAttribute(flow,4));
  const height={value:800};
  const mat=new T.ShaderMaterial({vertexShader:pane+point,fragmentShader:scatter,
    uniforms:{uTime:lamps.uTime,uScreen:height},depthWrite:false,transparent:true,blending:T.AdditiveBlending});
  const cloud=new T.Points(geo,mat);
  cloud.frustumCulled=false;
  cloud.renderOrder=1;
  scene.add(cloud);
  return (pixels:number)=>{height.value=pixels};
}
