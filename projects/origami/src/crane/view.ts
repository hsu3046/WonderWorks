// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {Vector3,Quaternion} from 'three';
import {lessonSteps,operations,sampleOperation,locate,smooth} from './lesson.ts';
import {pressMarks,type PressMark} from './creases.ts';
export {foldCount,locate} from './lesson.ts';
export interface PaperFrame{positions:Float32Array;normals:Float32Array;uv:Float32Array;depth:Float32Array;edges:Float32Array;crease:Float32Array;marks:readonly PressMark[];step:number;fraction:number}
const orientation=new Quaternion().setFromAxisAngle(new Vector3(1,0,0),-Math.PI/2);
// In the closed bird base the four material borders meet inside the
// packets. The short cap and petal roots are underneath the visible sheet.
// Identify these seams on the original square, independently of camera
// angle and of any extra subdivisions inserted for narrowing.
const petalRoot=150*(1-Math.SQRT1_2);
function insideBirdBase([u,v]:[number,number],[x,y]:[number,number]){
 const near=(a:number,b=0)=>Math.abs(a-b)<1e-6;
 if(near(u,x)&&near(Math.abs(u),75)||near(v,y)&&near(Math.abs(v),75))return true;
 if(near(u+v)&&near(x+y))return true;
 if(near(Math.abs(u+v),petalRoot)&&near(u+v,x+y))return true;
 return (near(u)&&near(x)||near(v)&&near(y))&&Math.max(Math.abs(u+v),Math.abs(x+y))<=petalRoot+1e-6;
}
export function paperFrame(progress:number):PaperFrame{
 const {index,fraction}=locate(progress),step=lessonSteps[index]!,op=operations[step.operation]!;
 const f=smooth((fraction-.08)/.84),t=step.from+(step.to-step.from)*f;
 const {points,hint}=sampleOperation(op,t);
 const positions:number[]=[],shading:number[]=[],uv:number[]=[],depth:number[]=[],edges:number[]=[],crease:number[]=[];
 const min=new Vector3(Infinity,Infinity,Infinity),max=new Vector3(-Infinity,-Infinity,-Infinity);
 points.forEach(p=>{min.min(p);max.max(p);});const center=min.add(max).multiplyScalar(.5);
 // Leave room for the diamond, then bring the smaller base into view.
 const phase=index+fraction;
 const scale=.018+.011*smooth((phase-12)/2.6)-.005*smooth((phase-22)/2)+.013*smooth((phase-47)/3);
 const transform=(p:Vector3)=>p.clone().sub(center).multiplyScalar(scale).applyQuaternion(orientation);
 const world=points.map(transform);
 // Offsets resolve coincident zero-thickness faces; actual trajectory uses shared vertices.
 const layerAxis=new Vector3(...(hint?.axis??[0,0,1])).applyQuaternion(orientation);
 const normals=op.faces.map(face=>world[face[1]!]!.clone().sub(world[face[0]!]!).cross(world[face[2]!]!.clone().sub(world[face[0]!]!)));
 const panels=new Map<number,Map<number,Vector3>>();
 for(const faces of op.sidePanels??[]){
  const sums=new Map<number,Vector3>();
  for(const fi of faces){
   panels.set(fi,sums);
   for(const id of op.faces[fi]!)sums.set(id,(sums.get(id)??new Vector3()).add(normals[fi]!));
  }
  sums.forEach(n=>n.normalize());
 }
 normals.forEach(n=>n.normalize());
 op.faces.forEach((face,fi)=>{
  const offset=layerAxis.clone().multiplyScalar((hint?.ranks[fi]??0)*.00015);
  const vertex=(id:number)=>world[id]!.clone().add(offset).toArray();
  for(let i=1;i<face.length-1;i++)for(const id of [face[0]!,face[i]!,face[i+1]!]){
   shading.push(...(panels.get(fi)?.get(id)??normals[fi]!).toArray());
   positions.push(...vertex(id));uv.push((op.uv[id]![0]+75)/150,(op.uv[id]![1]+75)/150);depth.push(0);
  }
 });
 // Show boundaries and actual dihedral creases, never the triangulation grid.
 const adjacency=new Map<string,{a:number;b:number;faces:number[]}>();
 op.faces.forEach((face,fi)=>face.forEach((a,j)=>{const b=face[(j+1)%face.length]!,key=[a,b].sort((a,b)=>a-b).join(':');
  const e=adjacency.get(key);if(e)e.faces.push(fi);else adjacency.set(key,{a,b,faces:[fi]});
 }));
 const moving=new Set(op.movingFaces);
 const closedBase=(op.id==='op-25'&&t>=.5)||['op-27','op-28','op-29','op-30','op-31'].includes(op.id);
 for(const e of adjacency.values()){
  // Draw only the hinge segments shared by stationary and moving panels.
  if(e.faces.length===2&&moving.has(e.faces[0]!)!==moving.has(e.faces[1]!))
   crease.push(...world[e.a]!.toArray(),...world[e.b]!.toArray());
  if(e.faces.length===2&&normals[e.faces[0]!]!.dot(normals[e.faces[1]!]!)>=.999)continue;
  if(e.faces.length===2&&panels.has(e.faces[0]!)&&panels.get(e.faces[0]!)===panels.get(e.faces[1]!))continue;
  if(closedBase&&insideBirdBase(op.uv[e.a]!,op.uv[e.b]!))continue;
  // Keep outlines on the displayed layer, including the two folded kite edges.
  const rank=Math.max(...e.faces.map(fi=>hint?.ranks[fi]??0));
  const offset=layerAxis.clone().multiplyScalar(rank*.00015+.00025);
  for(const id of [e.a,e.b])edges.push(...world[id]!.clone().add(offset).toArray());
 }
 return{normals:new Float32Array(shading),positions:new Float32Array(positions),uv:new Float32Array(uv),depth:new Float32Array(depth),edges:new Float32Array(edges),crease:new Float32Array(crease),marks:pressMarks(step.operation,t),step:index,fraction:f};
}
