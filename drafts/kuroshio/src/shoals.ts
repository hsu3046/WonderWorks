// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import type { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { random, clamp, tau } from './dimensions.ts';
import { Circuit } from './tracks.ts';
import { surface, type Lamps } from './light.ts';

const bend=/* glsl */`
uniform float uTime;
attribute vec4 stroke;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vBody;
varying vec2 vUV;
varying float vFlash;
void main(){
  float cycle=stroke.x+stroke.y*uTime;
  float aft=.5-position.x;
  float angle=cycle-5.26*aft;
  float amp=.009-.053*aft+.142*aft*aft;
  vec3 q=position;
  q.z+=sin(angle)*amp*stroke.z;
  q.x+=.019*aft*aft*stroke.z*cos(angle)*cos(angle);
  vec3 n=normal;
  n.x+=(-.053+.284*aft)*sin(angle)*n.z;
  n.x-=5.26*amp*cos(angle)*n.z;
  vNormal=normalize(mat3(instanceMatrix)*n);
  vWorld=(instanceMatrix*vec4(q,1.)).xyz;
  vBody=position; vUV=uv;
  vFlash=stroke.w;
  gl_Position=throughPane(vWorld);
}`;
// Centre and iris radius in the local side view, normalized by total length.
const eyes:Record<string,T.Vector3>={
  aji:new T.Vector3(.405,.016,.031),shimaaji:new T.Vector3(.410,.002,.022),
  kihada:new T.Vector3(.415,.009,.017),kanpachi:new T.Vector3(.402,.014,.014),
  tsubameuo:new T.Vector3(.404,.018,.024),kue:new T.Vector3(.373,.046,.016),
  isaki:new T.Vector3(.411,.011,.028),saba:new T.Vector3(.411,.009,.021),
  katsuo:new T.Vector3(.418,.017,.017),buri:new T.Vector3(.407,.013,.015)
};
const silver = /* glsl */`
uniform sampler2D uColour;
uniform vec3 uEye;
varying vec3 vBody;
varying float vFlash;
void main(){
  vec3 n=normalize(vNormal);
  vec3 v=normalize(cameraPosition-vWorld);
  vec3 col;
  #ifdef SMALL_FRY
    float back=smoothstep(.01,.084,vBody.y);
    col=mix(vec3(.74,.85,.89),vec3(.155,.305,.393),back);
    float r=length(vBody.xy-vec2(.38,.013));
    float aa=clamp(fwidth(r),.003,.055);
    col*=.43+.57*smoothstep(.017-aa*.5,.019+aa*.5,r);
    if(vBody.x<-.31)col*=vec3(.90,.85,.64);
  #else
    vec4 raw=texture2D(uColour,vUV);
    if(raw.a<.36)discard;
    col=pow(max(raw.rgb,vec3(0.)),vec3(.455));
  #endif
  #ifdef GOLDEN
    float spine=smoothstep(-.137,.12,vBody.y);
    float bars=abs(fract((vBody.x+vBody.y*.28)*10.7+.04)-.5);
    float stripe=(1.-smoothstep(.041,.18,bars))*smoothstep(-.31,-.15,vBody.x)*(1.-smoothstep(.25,.34,vBody.x));
    float fin=max(1.-smoothstep(-.36,-.275,vBody.x),smoothstep(.115,.149,abs(vBody.y)));
    col=mix(col*vec3(1.15,1.,.93),vec3(1.08,.76,.19),fin+.31*spine*(1.-fin));
    col*=1.-(.15+.53*spine)*stripe;
  #endif
  float facing=abs(dot(n,v));
  float shimmer=pow(sat(dot(n,normalize(v+vec3(.07,.57,.25)))),6.);
  float side=smoothstep(.38,.98,facing);
  col*=vFlash*(.74+.27*side);
  #ifdef SMALL_FRY
    float light=.77+.39*sat(n.y)+1.3*shimmer;
    vec3 lit=haze(col*vec3(.76,1.,1.09)*light,vWorld);
  #else
    // Painted eyes must not catch the silver flashing across the scales.
    float r=length((vBody.xy-uEye.xy)*vec2(.955,1.));
    float edge=max(.26*uEye.z,.58*fwidth(r));
    float iris=1.-smoothstep(uEye.z-edge,uEye.z+edge,r);
    float pupil=1.-smoothstep(.48*uEye.z-edge,.48*uEye.z+edge,r);
    vec3 muted=col*vec3(.59,.62,.63)+vec3(.055,.052,.046);
    col=mix(col,muted,iris);
    col=mix(col,vec3(.064,.074,.079),.63*pupil);
    vec3 lit=lightAnimal(col*1.23,vWorld,n,.85*(1.-.94*iris));
  #endif
  #ifdef GOLDEN
    lit+=col*vec3(.42,.239,.043)*exp(vWorld.z*.22);
  #endif
  gl_FragColor=vec4(lit,1.);
}`;

// Distant shoals use solid, fork-tailed bodies. One material and one instanced
// draw serve the entire school, including the strokes of each individual tail.
function forageFish() {
  const pos:number[]=[], idx:number[]=[];
  const circles=[[.50,.009,.006],[.38,.064,.052],[.16,.106,.067],[-.04,.093,.056],[-.28,.037,.018],[-.35,.016,.011]];
  for(const [i,[x,h,w]] of circles.entries()){
    for(let j=0;j<6;j++){
      const a=tau*j/6;
      pos.push(x,h*Math.cos(a),w*Math.sin(a));
      if(!i)continue;
      const k=(i-1)*6+j, b=(i-1)*6+(j+1)%6;
      idx.push(k,k+6,b,b,k+6,b+6);
    }
  }
  const fin=(a:number[],b:number[],c:number[],d:number[])=>{
    const base=pos.length/3;
    pos.push(...a, ...b, ...c, ...d);
    idx.push(base,base+1,base+2,base,base+2,base+3);
  };
  for(const sign of [1,-1]){
    fin([-.31,.021*sign,0],[-.49,.105*sign,0],[-.394,.007*sign,0],[-.33,0,0]);
    fin([.08,.08*sign,0],[-.017,.152*sign,0],[-.057,.10*sign,0],[-.16,.053*sign,0]);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geometry.setIndex(idx);
  geometry.computeVertexNormals();
  return geometry;
}

// Precompute the arc-length lookup so all fish can use the same metre scale.
class Lane {
  samples: T.Vector3[];
  length:number;
  constructor(course:Circuit) {
    this.length=course.length;
    this.samples=Array.from({length:720},(_,i)=>course.at(this.length*i/720,new T.Vector3()));
  }
  at(d:number, p:T.Vector3) {
    const t=T.MathUtils.euclideanModulo(d/this.length,1)*720;
    const i=Math.floor(t);
    return p.copy(this.samples[i%720]).lerp(this.samples[(i+1)%720],t-i);
  }
}
interface School {
  via:Lane; count:number; size:number; speed:number;
  // A zero span disperses a population around a whole circuit.
  span:number; height:number; width:number; start:number;
}
const ribbon=new Lane(new Circuit([[-4.84,6.62,-8.64],[1.04,7.25,-7.27],[6.81,6.72,-6.79],[10.71,5.48,-11.48],
  [6.7,4.63,-17.11],[.42,4.69,-18.81],[-5.85,4.83,-14.51],[-8.39,5.16,-11.12]]));
const curl=new Lane(new Circuit([[-2.7,2.68,-9.64],[1.03,2.29,-7.88],[4.91,3.15,-9.02],[6.03,4.74,-13.81],
  [2.17,5.77,-17.06],[-3.26,4.38,-16.87],[-6.61,4.09,-13.85],[-6.41,2.77,-10.51]]));
const bank=new Lane(new Circuit([[6.1,5.6,-10.78],[9.44,3.68,-7.24],[8.63,2.06,-4.48],[5.2,2.29,-4.35],
  [.4,2.01,-5.19],[-5.31,4.01,-6.63],[-4.71,4.69,-9.81],[-.08,5.26,-12]]));
const slope=new Lane(new Circuit([[-6.58,3.14,-3.81],[-.64,2.82,-5.29],[5.68,3.98,-6.14],[11.81,6.36,-8.63],
  [12.11,6.19,-12.35],[7.83,4.27,-17.44],[-2.51,3.12,-19.19],[-7.98,2.13,-14.41],[-8.11,2.69,-7.31]]));
const light=new Lane(new Circuit([[5.56,7.75,-4.34],[.03,7.86,-4.66],[-6.49,7.48,-4.51],[-12.51,6.9,-5.49],
  [-10.83,6.65,-16.54],[-.21,6.33,-19.81],[9.73,6.45,-15.21],[12.86,7.08,-7.08]]));
const crossing=new Lane(new Circuit([[1.96,3.99,-7.97],[-3.73,5.21,-8.64],[-7.81,6.11,-10.63],
  [-8.67,3.97,-17.95],[-2.52,2.64,-20.76],[4.13,2.65,-17.97],[9.97,2.57,-7.49],[6.72,3.42,-5.47]]));
const low=new Lane(new Circuit([[-2.48,.98,-5.85],[-6.56,1.39,-4.41],[-8.09,1.16,-9.16],[-5.21,.93,-15.63],
  [3.12,1.34,-20.67],[12.3,1.62,-11.74],[9.11,1.8,-3.83],[2.51,1.08,-3.86]]));
function school(via:Lane,count:number,size:number,speed:number,span=0,height=1.05,width=1.4,start=0):School{
  return {via,count,size,speed,span,height,width,start};
}
const library:Record<string,School[]>={
  aji:[school(crossing,36,.36,.72,6,.83,.93,1),school(bank,21,.32,.49,4,.51,.69,3.6)],
  saba:[school(ribbon,32,.42,.82,8,1.02,1.07,-4.2)],
  shimaaji:[school(slope,22,.60,.64,8,1.09,1.7,-.52),school(curl,14,.52,.66,5,.43,1.11,9)],
  kanpachi:[school(light,21,.79,1.04,0,1.02,1.51),school(slope,8,.77,.88)],
  buri:[school(crossing,15,.89,1.04,0,1.38,2.46)],
  kihada:[school(light,9,1.26,1.28,0,.79,1.83,2.9),school(slope,7,1.14,1.31,0,1,2.1)],
  katsuo:[school(bank,17,.70,.97,0,.79,1.2)],
  isaki:[school(low,16,.38,.42,0,.45,.81),school(slope,15,.40,.58,5,.62,1,6)],
  tsubameuo:[school(crossing,11,.39,.38,0,.85,1.41),school(curl,9,.37,.39,3.12,.78,.89,-1.9)],
  kue:[school(low,9,.78,.25,0,.42,1.41)],
  fry:[school(ribbon,547,.242,.85,9.41,.96,1.44),school(curl,452,.283,.78,9.6,.86,1.16,-.33),
    school(bank,248,.206,.96,6.33,.78,1.02,.5),school(light,265,.196,1.06,8.58,.69,1.27,-1.6)]
};
export const population=Object.values(library).flat().reduce((sum,f)=>sum+f.count,0);
type Whale={spine:T.Matrix4[]};

// Golden trevallies weave around the snout and swim in the slipstream of the
// shoulder. Their stations are relative to the whale's moving body, in metres.
export const escorts=[
  [0,0,-.40,.10,-.27,.174],[0,0,-.26,.09,.25,.115],
  [0,4,-.25,-.52,-1.18,.38],[0,6,-.07,-.79,-.93,.406],
  [0,6,.19,-.91,-.55,.29],[0,8,.34,-.98,-1.23,.329],
  [0,11,-.08,-1.12,-.98,.412],[0,10,-.23,-1.27,-.32,.336],
  [0,6,.26,-.61,1.11,.374],[0,2,-.18,-.31,.954,.275],
  [1,0,-.31,-.02,.17,.15],[1,2,.07,-.26,-1.05,.32],
  [1,4,-.12,-.54,-1.25,.41],[1,5,.19,-.88,-.74,.38]
] as const;
function follow(scene:T.Scene,lamps:Lamps,shape:T.BufferGeometry,map:T.Texture|null,whales:Whale[]) {
  const geometry=shape.clone();
  const stroke=new Float32Array(escorts.length*4);
  for(let i=0;i<escorts.length;i++)stroke.set([i*2.432,tau*(1.72+(i%5)*.176),1,.97],i*4);
  geometry.setAttribute('stroke',new T.InstancedBufferAttribute(stroke,4));
  const mat=surface(lamps,silver,{vertexShader:bend,side:T.DoubleSide,
    defines:{GOLDEN:1},uniforms:{uColour:{value:map},uEye:{value:eyes.shimaaji}}});
  const net=new T.InstancedMesh(geometry,mat,escorts.length);
  net.name='golden trevallies';
  net.frustumCulled=false;
  net.instanceMatrix.setUsage(T.DynamicDrawUsage);
  scene.add(net);
  const m=new T.Matrix4(),s=new T.Vector3(),a=new T.Euler();
  return (t:number)=>{
    for(let i=0;i<escorts.length;i++){
      const [host,row,x,y,z,length]=escorts[i];
      const phase=t*(1.6-.19*(i%4))+2.39*i;
      const down=Math.sin(phase)*.086;
      const across=Math.cos(phase*.91)*.14;
      // The whale's local X runs from its nose to its tail.
      m.makeRotationFromEuler(a.set(.19*Math.sin(phase),Math.PI+.17*Math.sin(.84*phase),-.14*Math.cos(phase)));
      m.scale(s.set(length,length*1.08,length));
      m.setPosition(x+Math.sin(phase*.72)*(row?.19:.07),y+down,z+across);
      m.premultiply(whales[host].spine[row]);
      net.setMatrixAt(i,m);
    }
    net.instanceMatrix.needsUpdate=true;
  };
}
export async function shoals(scene:T.Scene,lamps:Lamps,loader:GLTFLoader,whales:Whale[]) {
  const obstacle=whales.flatMap(()=>Array.from({length:4},()=>new T.Vector3()));
  const batches=await Promise.all(Object.entries(library).map(async([id,groups],species)=>{
    const rnd=random(129+species*37);
    const small=id==='fry';
    let geometry:T.BufferGeometry,colour:T.Texture|null=null;
    if(small) geometry=forageFish();
    else {
      const model=(await loader.loadAsync('./fish/'+id+'.glb')).scene.children[0];
      if(!(model instanceof T.Mesh)) throw Error('No mesh for '+id);
      const length=Number(model.userData.swim?.length);
      if(!(length>0)) throw Error('Unknown fish length '+id);
      geometry=model.geometry;
      geometry.scale(1/length,1/length,1/length);
      colour=(model.material as T.MeshStandardMaterial).map;
      if(!colour)throw Error('No texture for '+id);
      model.material.dispose();
    }
    const fish=groups.flatMap(g=>Array.from({length:g.count},(_,i)=>{
      const along=(i+.84*rnd())/g.count-.5;
      const theta=2.3999632*i+rnd()*1.3;
      const radius=Math.sqrt(rnd())*(g.span?Math.sqrt(1-3.83*along*along):1);
      const span=(g.span||g.via.length);
      return {g,offset:g.start+along*span,speed:g.speed*(g.span?1:.85+.35*rnd()),
        h:radius*Math.cos(theta)*g.height, z:radius*Math.sin(theta)*g.width,
        length:g.size*(.79+.40*rnd()),phase:rnd()*tau,spin:.71+.54*rnd(),flash:.89+.28*rnd()};
    }));
    const escort=id==='shimaaji'?follow(scene,lamps,geometry,colour,whales):null;
    const mat=surface(lamps,silver,{vertexShader:bend,side:T.DoubleSide,
      defines:small?{SMALL_FRY:1}:{},uniforms:{uColour:{value:colour},uEye:{value:eyes[id]??null}}});
    const batch=new T.InstancedMesh(geometry,mat,fish.length);
    batch.name=id;batch.frustumCulled=false;
    batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
    geometry.setAttribute('stroke',new T.InstancedBufferAttribute(new Float32Array(fish.flatMap(f=>
      [f.phase,tau*f.spin*(small?2.2:1.29),.68+.29*rnd(),f.flash])),4));
    scene.add(batch);
    const p=new T.Vector3(),next=new T.Vector3(),side=new T.Vector3(),up=new T.Vector3();
    const m=new T.Matrix4(),scale=new T.Vector3(),rel=new T.Vector3();
    return (t:number)=>{
      for(let i=0;i<fish.length;i++) {
        const f=fish[i],{g}=f;
        const clock=f.phase+t*.56*f.spin;
        const d=f.speed*t+f.offset+.27*Math.sin(clock);
        const y=f.h+.23*Math.sin(clock)+.21*Math.cos(.83*d-t*.74);
        const z=f.z+.20*Math.cos(clock*.79)+.17*Math.sin(d*.93-t*.63);
        g.via.at(d,p);
        g.via.at(d+.14,next).sub(p).normalize();
        side.set(-next.z,0,next.x).normalize();
        p.y+=y;
        p.addScaledVector(side,z);
        // Steering pressure ahead of each large body. No state accumulates when seeking.
        for(const centre of obstacle) {
          if(Math.abs(centre.x-p.x)>2.2||Math.abs(centre.y-p.y)>2.1)continue;
          rel.subVectors(p,centre);
          const r=rel.lengthSq();
          if(r>=4.41)continue;
          const w=(2.1-Math.sqrt(r))*.74;
          rel.normalize();
          p.addScaledVector(rel,w);
          next.addScaledVector(rel,w*.53);
        }
        p.y=clamp(p.y,.47+f.length*.22,9.61);
        p.z=Math.min(-.54,p.z);
        next.y+=.124*Math.cos(clock)+.12*Math.sin(d*1.47-t*.98);
        next.addScaledVector(side,.12*Math.sin(clock*.91)+.108*Math.sin(clock*1.85));
        next.normalize();
        const bank=.16*Math.sin(clock*1.52)+.24*Math.cos(.93*d-t*.37);
        side.set(-next.z,bank,next.x).normalize();
        up.crossVectors(side,next).normalize();
        side.crossVectors(next,up);
        m.makeBasis(next,up,side).scale(scale.setScalar(f.length)).setPosition(p);
        batch.setMatrixAt(i,m);
      }
      batch.instanceMatrix.needsUpdate=true;
      escort?.(t);
    };
  }));
  return (time:number)=>{
    whales.forEach((w,i)=>{for(let j=0;j<4;j++)obstacle[4*i+j].setFromMatrixPosition(w.spine[2+6*j])});
    for(const run of batches)run(time);
  };
}
