// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import type { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { type Lamps } from './light.ts';
import { random, tau } from './dimensions.ts';

type Vec=[number,number,number];
interface Skeleton {
  head: Record<string,Vec>; tail:Record<string,Vec>; bones:string[]; parent:Record<string,string|null>; scale:number;
}
type Outfit = 'bag'|'bob'|'cap'|'ponytail'|'pack'|'coat'|'tee';
type Pose = 'watch'|'pockets'|'photo'|'point'|'hold'|'phone'|'rest';
type Guest=[number,number,number,number,number,Pose,Outfit];

// The crowded groups are unevenly spaced with a clear sightline down the middle.
// Coordinates refer to feet on the level in front of the first stair.
const visitors:Guest[]=[
  [-10.4,1.64,1.61,1,-.61,'hold','coat'],[-9.63,2.07,1.76,3,-.47,'watch','cap'],
  [-8.73,1.7,1.79,0,-.5,'phone','pack'],[-8.21,1.68,1.21,3,-.55,'point','tee'],
  [-7.73,1.79,1.62,1,-.62,'rest','ponytail'],[-6.74,2.13,1.73,3,-.16,'photo','bag'],
  [-6.01,1.63,1.55,1,-.39,'hold','bob'],[-5.55,1.86,1.09,0,-.07,'watch','cap'],
  [-4.77,1.78,1.78,2,-.4,'pockets','pack'],[-4.13,1.73,1.61,1,-.51,'point','coat'],
  [-2.95,1.67,1.29,3,.07,'watch','pack'],[-2.52,1.81,1.70,1,.13,'hold','ponytail'],
  [-1.59,2.16,1.8,0,-.26,'phone','pack'],[-.98,2.03,1.62,1,-.24,'watch','bob'],
  [.82,1.7,1.13,3,.28,'point','tee'],[1.34,1.8,1.77,3,.16,'watch','tee'],
  [1.89,1.59,1.64,1,.32,'photo','coat'],[2.91,1.74,1.74,0,.44,'rest','bag'],
  [3.74,1.6,1.54,1,.03,'pockets','bob'],[4.31,2.14,1.68,3,.55,'hold','cap'],
  [5.57,1.73,1.78,2,.37,'watch','pack'],[6.09,1.69,1.58,1,.36,'phone','ponytail'],
  [6.64,1.91,1.04,0,.52,'watch','cap'],[7.39,1.62,1.75,3,.54,'photo','tee'],
  [8.47,1.8,1.69,1,.82,'rest','coat'],[9.43,1.87,1.8,0,.24,'point','tee'],
  [10.02,1.64,1.54,1,.21,'watch','pack'],[10.59,1.67,1.27,3,.56,'watch','cap'],
  [-8.22,3.35,1.74,3,-.29,'watch','pack'],[-7.61,3.52,1.61,1,-.34,'hold','bob'],
  [-5.39,3.12,1.55,1,-.48,'watch','coat'],[-2.21,3.59,1.76,3,-.11,'watch','cap'],
  [2.72,3.38,1.62,1,.38,'rest','ponytail'],[3.5,3.32,1.79,3,.28,'watch','tee'],
  [6.65,3.48,1.71,0,.67,'pockets','pack'],[7.45,3.81,1.56,1,.48,'hold','bob']
];
export const visitorCount=visitors.length;

const axis=(v:Vec)=>new T.Vector3(...v);
function poseBody(rig:Skeleton,base:T.BufferGeometry,pose:Pose,isSmall:boolean) {
  const at=(s:string)=>axis(rig.head[s]);
  const turns=new Map<string,T.Matrix4>();
  const scale=new T.Vector3(1,1,1);
  const point=(key:string)=>at(key).applyMatrix4(turns.get(rig.parent[key]!)!);
  const align=(id:string,goal:T.Vector3)=>{
    const old=axis(rig.tail[id]).sub(at(id)).normalize();
    const rotate=new T.Quaternion().setFromUnitVectors(old,goal.normalize());
    const m=new T.Matrix4().compose(point(id),rotate,scale);
    const a=at(id);
    turns.set(id,m.multiply(new T.Matrix4().makeTranslation(-a.x,-a.y,-a.z)));
  };
  rig.bones.forEach(name=>turns.set(name,new T.Matrix4()));
  const phones:{p:T.Vector3;wide:boolean}[]=[];
  for(const sign of [-1,1]){
    const suffix=sign<0?'R':'L';
    const arm='arm'+suffix, fore='fore'+suffix, hand='hand'+suffix;
    let a:Vec=[sign*.16,-1,.05], b:Vec=[sign*.09,-1,.32], c:Vec=[0,-1,.07];
    if(pose==='photo'){
      a=[sign*.49,.63,1]; b=[-sign*.84,1.12,.49]; c=[-sign,.25,.21];
    }else if(pose==='phone' && sign===1){
      a=[.28,-.13,1]; b=[-.32,1,.36]; c=[-.23,.93,.08];
    }else if(pose==='point'&&sign===-1){
      a=[-.83,.58,1];b=[-.51,.86,1.1];c=[-.46,.69,1];
    }else if(pose==='pockets'){
      a=[sign*.27,-1,-.25];b=[-sign*.37,-1,.63];c=[-sign*.69,-1,.19];
    }else if(pose==='hold'||(pose==='rest'&&sign===1)){
      a=[sign*.23,-1,.35];b=[-sign*.73,.12,1];c=[-sign,.56,.21];
    }
    align(arm,axis(a));align(fore,axis(b));align(hand,axis(c));
    if((pose==='phone'||pose==='photo')&&sign===1){
      const p=point(hand).addScaledVector(axis(c).normalize(),.102);
      if(pose==='photo')p.x=0;
      else {p.x+=.086;p.y+=.024;}
      phones.push({p,wide:pose==='photo'});
    }
  }
  const matrices=rig.bones.map(k=>turns.get(k)!);
  const position=base.getAttribute('position'), joints=base.getAttribute('_joints'), weights=base.getAttribute('_weights');
  const geo=new T.BufferGeometry();
  const xyz=new T.Float32BufferAttribute(new Float32Array(position.count*3),3);
  const p=new T.Vector3(),v=new T.Vector3(),target=new T.Vector3();
  for(let i=0;i<position.count;i++){
    p.fromBufferAttribute(position,i).multiplyScalar(rig.scale);
    target.set(0,0,0);
    for(let j=0;j<4;j++){
      const w=weights.getComponent(i,j);
      if(w)target.addScaledVector(v.copy(p).applyMatrix4(matrices[joints.getComponent(i,j)]),w);
    }
    // Shorter legs and a larger head-to-height ratio for the shorter figures.
    if(isSmall) {
      if(target.y<.9)target.y*=.86;
      else target.y-=.126;
      if(target.y>1.38)target.x*=1.12;
    }
    xyz.setXYZ(i,target.x,target.y,target.z);
  }
  geo.setAttribute('position',xyz);
  geo.setIndex(base.getIndex());
  geo.computeVertexNormals();
  return {geo,phones};
}

const vert=/* glsl */`
attribute vec4 guest;
attribute vec3 pivot;
varying vec3 n;
varying vec3 p;
varying float part;
varying float dye;
varying vec2 vUv;
uniform float uTime;
uniform float uMirror;
void main(){
  float t=uTime*(.83+.25*guest.y)+guest.x;
  float upper=smoothstep(.22,.82,position.y/pivot.y);
  float head=smoothstep(.81,.937,position.y/pivot.y);
  float turn=(smoothstep(-.4,.4,sin(t*.52))-.5)*.51*head;
  turn*=guest.w;
  mat2 rot=mat2(cos(turn),sin(turn),-sin(turn),cos(turn));
  p=position;
  p.xz=pivot.xz+rot*(p.xz-pivot.xz);
  p.x+=upper*.021*sin(t*.39);
  p.y+=upper*.0055*sin(t*1.74);
  n=normal;
  n.xz=rot*n.xz;
  part=guest.z;dye=guest.y;vUv=uv;
  if(uMirror>0.){
    p.x+=.009*sin(position.y*117.+position.x*85.);
    p.y=-p.y*.83;
  }
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`;
const frag=/* glsl */`
uniform float uTime;
uniform float uVisibility;
uniform float uMirror;
varying vec3 n;
varying vec3 p;
varying float part;
varying float dye;
varying vec2 vUv;
void main(){
  vec3 view=normalize(cameraPosition-p);
  vec3 N=normalize(n);
  float rim=pow(1.-abs(dot(N,view)),2.6);
  float spill=max(0.,dot(N,normalize(vec3(.29,1.,-.54))));
  float top=pow(max(0.,N.y),2.);
  vec3 c=mix(vec3(.004,.006,.012),vec3(.014,.028,.045),dye);
  c+=vec3(.020,.146,.233)*(rim*(.21+.74*spill)+.19*top+.162*spill);
  c*=.68+.33*smoothstep(.02,.82,p.y);
  if(part>1.5) {
    float g=smoothstep(.74,.92,fract(vUv.x*3.+uTime*.071));
    c=vec3(.20,.716,.96)*(.67+.24*g+.16*vUv.y);
    if(vUv.y<.16||vUv.y>.9)c*=.12;
    if(length(vUv-vec2(.5,.085))<.05)c=vec3(.94);
  }
  if(uMirror>0.)c=mix(c,vec3(.004,.013,.03),.56);
  gl_FragColor=vec4(c,uVisibility);
}
`;

export async function audience(scene:T.Scene,lamps:Lamps,loader:GLTFLoader) {
  const models=await Promise.all([0,1,2,3].map(i=>loader.loadAsync('./people/visitor-'+i+'.glb')));
  const list:T.BufferGeometry[]=[], rnd=random(1123);
  for(const [x,z,height,body,yaw,pose,style] of visitors){
    const model=models[body].scene,raw=model.children[0];
    if(!(raw instanceof T.Mesh))throw Error('Missing visitor mesh');
    const small=height<1.4, size=height/(small?1.659:1.78);
    const {geo,phones}=poseBody(model.userData as Skeleton,raw.geometry,pose,small);
    const root=new T.Matrix4().makeRotationY(Math.PI+yaw).scale(new T.Vector3(
      size*(.89+.16*rnd()),size,size)).setPosition(x,-.012,z);
    const seed=rnd()*tau, dye=rnd(), motion=phones.length?.16:1;
    function add(g:T.BufferGeometry,part=0) {
      if(!g.getAttribute('uv'))g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(g.getAttribute('position').count*2),2));
      g.applyMatrix4(root);
      const count=g.getAttribute('position').count;
      const gs=new T.Float32BufferAttribute(new Float32Array(count*4),4);
      const piv=new T.Float32BufferAttribute(new Float32Array(count*3),3);
      for(let i=0;i<count;i++){
        gs.setXYZW(i,seed,dye,part,motion);
        piv.setXYZ(i,x,height,z);
      }
      g.setAttribute('guest',gs);g.setAttribute('pivot',piv);
      list.push(g);
    }
    function bulb(pos:Vec,rad:Vec,tilt=0){
      add(new T.SphereGeometry(1,12,9).scale(...rad).rotateX(tilt).translate(...pos),1);
    }
    add(geo);
    const h=small?1.54:1.666;
    if(style==='cap') {
      bulb([0,h+.043,-.018],[.124,.091,.145]);
      bulb([0,h+.031,.124],[.116,.014,.128],-.21);
    } else if(style==='bob'||style==='coat') {
      bulb([0,h-.062,-.062],[.138,.182,.134],.18);
    } else if(style==='ponytail') {
      bulb([0,h+.013,-.135],[.064,.068,.065]);
      bulb([0,h-.1,-.171],[.053,.148,.056],.23);
    } else if(style==='pack'){
      bulb([0,h-.517,-.206],[.214,.287,.135],-.03);
      bulb([0,h-.603,-.297],[.169,.142,.065]);
      for(const side of [-1,1])bulb([.142*side,h-.358,-.115],[.039,.159,.095],.46);
    } else if(style==='bag') {
      bulb([.227,.82,-.109],[.159,.202,.113]);
      add(new T.BoxGeometry(.034,.796,.024).rotateZ(.49).translate(.021,1.179,-.187),1);
    }
    if(style==='coat')add(new T.CylinderGeometry(.185,.288,.573,18).scale(1,.99,.67).translate(0,.85,-.021),1);
    for(const {p,wide} of phones) {
      const w=wide?.178:.079,h=wide?.088:.156;
      const pos:Vec=[p.x,p.y+(wide?.027:.018),p.z-.007];
      add(new T.BoxGeometry(w,h,.019).translate(...pos),1);
      add(new T.PlaneGeometry(w*.92,h*.92).rotateY(Math.PI).translate(pos[0],pos[1],pos[2]-.014),2);
    }
  }
  const merged=mergeGeometries(list);
  list.forEach(g=>g.dispose());
  for(const asset of models)asset.scene.traverse(o=>{if(o instanceof T.Mesh){o.geometry.dispose();o.material.dispose()}});
  const visibility={value:1};
  function layer(mirror:boolean) {
    const mat=new T.ShaderMaterial({vertexShader:vert,fragmentShader:frag,side:T.DoubleSide,
      uniforms:{uTime:lamps.uTime,uMirror:{value:mirror?1:0},uVisibility:visibility}});
    const group=new T.Mesh(merged,mat);
    group.frustumCulled=false;
    scene.add(group);
    return group;
  }
  const people=layer(false),reflection=layer(true);
  // During the step down to the rail, fade only the closest surface of
  // each figure. A depth prepass prevents hands or backs showing through.
  // Reflections blend before the transparent floor and fade with their owners.
  reflection.material.transparent=true;
  reflection.material.forceSinglePass=true;
  reflection.renderOrder=-1;
  const nearest=layer(false);
  nearest.material.transparent=true;
  nearest.material.colorWrite=false;
  nearest.material.forceSinglePass=true;
  nearest.renderOrder=5;
  people.material.transparent=true;
  people.material.forceSinglePass=true;
  people.renderOrder=6;
  return (approach:number,opacity:number)=>{
    visibility.value=opacity;
    people.visible=visibility.value>0;
    reflection.visible=people.visible&&approach<.24;
    nearest.visible=people.visible&&visibility.value<1;
  };
}
