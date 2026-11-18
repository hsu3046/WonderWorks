// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {Vector3,Quaternion} from 'three';
import {lessonSteps,operations,sampleOperation,locate,smooth} from './lesson.ts';
export {foldCount,locate} from './lesson.ts';
export interface PaperFrame{positions:Float32Array;uv:Float32Array;depth:Float32Array;edges:Float32Array;crease:Float32Array;step:number;fraction:number}
const orientation=new Quaternion().setFromAxisAngle(new Vector3(1,0,0),-Math.PI/2);
export function paperFrame(progress:number):PaperFrame{
 const {index,fraction}=locate(progress),step=lessonSteps[index]!,op=operations[step.operation]!;
 const f=smooth((fraction-.08)/.84),t=step.from+(step.to-step.from)*f;
 const {points,hint}=sampleOperation(op,t);
 const positions:number[]=[],uv:number[]=[],depth:number[]=[],edges:number[]=[],crease:number[]=[];
 const min=new Vector3(Infinity,Infinity,Infinity),max=new Vector3(-Infinity,-Infinity,-Infinity);
 points.forEach(p=>{min.min(p);max.max(p);});const center=min.add(max).multiplyScalar(.5);
 // A uniform finishing zoom keeps the folded model readable without reshaping it.
 const scale=.023*(1+.22*smooth((progress-.88)/.10));
 const transform=(p:Vector3)=>p.clone().sub(center).multiplyScalar(scale).applyQuaternion(orientation);
 const world=points.map(transform);
 // Offsets resolve coincident zero-thickness faces; actual trajectory uses shared vertices.
 const layerAxis=new Vector3(...(hint?.axis??[0,0,1])).applyQuaternion(orientation);
 op.faces.forEach((face,fi)=>{
  const offset=layerAxis.clone().multiplyScalar((hint?.ranks[fi]??0)*.00015);
  const vertex=(id:number)=>world[id]!.clone().add(offset).toArray();
  for(let i=1;i<face.length-1;i++)for(const id of [face[0]!,face[i]!,face[i+1]!]){
   positions.push(...vertex(id));uv.push((op.uv[id]![0]+75)/150,(op.uv[id]![1]+75)/150);depth.push(0);
  }
 });
 // Show boundaries and actual dihedral creases, never the triangulation grid.
 const adjacency=new Map<string,{a:number;b:number;faces:number[]}>();
 op.faces.forEach((face,fi)=>face.forEach((a,j)=>{const b=face[(j+1)%face.length]!,key=[a,b].sort((a,b)=>a-b).join(':');
  const e=adjacency.get(key);if(e)e.faces.push(fi);else adjacency.set(key,{a,b,faces:[fi]});
 }));
 const normals=op.faces.map(face=>points[face[1]!]!.clone().sub(points[face[0]!]!).cross(points[face[2]!]!.clone().sub(points[face[0]!]!)).normalize());
 for(const e of adjacency.values())if(e.faces.length===1||normals[e.faces[0]!]!.dot(normals[e.faces[1]!]!)<.999)
  edges.push(...world[e.a]!.toArray(),...world[e.b]!.toArray());
 if(op.kind==='hinge'&&op.axisMm)for(const p of op.axisMm)crease.push(...transform(new Vector3(...p)).toArray());
 return{positions:new Float32Array(positions),uv:new Float32Array(uv),depth:new Float32Array(depth),edges:new Float32Array(edges),crease:new Float32Array(crease),step:index,fraction:f};
}
