// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// A book-opening construction of inside reverse folds. No final-pose substitution.
import {Vector3} from 'three';
import type {Operation,LessonStep,LayerHint} from './lesson.ts';
type Sample={points:Vector3[];hint?:LayerHint};
interface Mesh{points:Vector3[];uv:[number,number][];faces:number[][]}
const epsilon=1e-7;
const smooth=(t:number)=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
const zAxis=new Vector3(0,0,1);
function copy(mesh:Mesh):Mesh{return{points:mesh.points.map(p=>p.clone()),uv:mesh.uv.map(p=>[...p]),faces:mesh.faces.map(f=>[...f])};}
function split(mesh:Mesh,origin:Vector3,normal:Vector3){
 const crossings=new Map<string,number>(),faces:number[][]=[];
 for(const face of mesh.faces){
  const distances=face.map(i=>mesh.points[i]!.clone().sub(origin).dot(normal));
  if(!distances.some(d=>d>epsilon)||!distances.some(d=>d< -epsilon)){faces.push(face);continue;}
  const plus:number[]=[],minus:number[]=[];
  face.forEach((a,k)=>{
   const b=face[(k+1)%face.length]!,da=distances[k]!,db=distances[(k+1)%face.length]!;
   if(da>=-epsilon)plus.push(a);if(da<=epsilon)minus.push(a);
   if((da>epsilon&&db< -epsilon)||(da< -epsilon&&db>epsilon)){
    const key=[a,b].sort((a,b)=>a-b).join(':');let id=crossings.get(key);
    if(id===undefined){const t=da/(da-db);id=mesh.points.length;
     mesh.points.push(mesh.points[a]!.clone().lerp(mesh.points[b]!,t));
     mesh.uv.push([mesh.uv[a]![0]+(mesh.uv[b]![0]-mesh.uv[a]![0])*t,mesh.uv[a]![1]+(mesh.uv[b]![1]-mesh.uv[a]![1])*t]);crossings.set(key,id);
    }plus.push(id);minus.push(id);
   }
  });
  for(const polygon of [plus,minus])for(let k=1;k<polygon.length-1;k++)faces.push([polygon[0]!,polygon[k]!,polygon[k+1]!]);
 }
 mesh.faces=faces;
}
function component(mesh:Mesh,eligible:Set<number>,seed:number,barrier?:(a:number,b:number)=>boolean):Set<number>{
 const found=new Set<number>(),queue:number[]=[];
 mesh.faces.forEach((f,i)=>{if(eligible.has(i)&&f.includes(seed)&&(!barrier||!queue.length)){found.add(i);queue.push(i);}});
 // Faces join along edges, never just a vertex at a crease intersection.
 const edgeFaces=new Map<string,number[]>();
 mesh.faces.forEach((f,i)=>{if(!eligible.has(i))return;f.forEach((a,j)=>{const b=f[(j+1)%f.length]!;if(barrier?.(a,b))return;const key=[a,b].sort((a,b)=>a-b).join(':');edgeFaces.set(key,[...(edgeFaces.get(key)??[]),i]);});});
 for(let k=0;k<queue.length;k++){const f=mesh.faces[queue[k]!]!;
  f.forEach((a,j)=>{const key=[a,f[(j+1)%f.length]!].sort((a,b)=>a-b).join(':');for(const i of edgeFaces.get(key)??[])if(!found.has(i)){found.add(i);queue.push(i);}});
 }return found;
}
function corner(mesh:Mesh,u:number,v:number){const id=mesh.uv.findIndex(p=>Math.abs(p[0]-u)<epsilon&&Math.abs(p[1]-v)<epsilon);if(id<0)throw Error('종이 모서리를 찾을 수 없습니다.');return id;}
export function createFinishing(start:Operation){
 let mesh:Mesh={points:start.startPositionsMm!.map(p=>new Vector3(...p)),uv:start.uv.map(p=>[...p]),faces:start.faces.map(f=>[...f])};
 const operations:Operation[]=[],steps:LessonStep[]=[],samplers=new Map<string,(t:number)=>Sample>();
 const records:{id:string;type:string;materialTip:[number,number];moving:number[];openWidth:number}[]=[];
 function add(name:string,detail:string,shape:Mesh,sampler:(t:number)=>Vector3[],type:string){
  const id=`finish-${operations.length+1}`;
  // Every step carries the exact shared mesh at its own crease refinement.
  const op:Operation={id,kind:'custom',uv:shape.uv,faces:shape.faces,durationMs:3000};
  const sample=(t:number):Sample=>({points:sampler(smooth(t))});
  operations.push(op);steps.push({name,detail,operation:32+operations.length-1,from:0,to:1,approximate:false});samplers.set(id,sample);
  mesh={...copy(shape),points:sample(1).points};return{id,type};
 }
 function reverse(label:string,tipUV:[number,number],pivot:Vector3,foldDirection:Vector3,bookDirection:Vector3){
  const foldNormal=new Vector3(-foldDirection.y,foldDirection.x,0).normalize();
  const bookAxis=bookDirection.clone().normalize(),bookNormal=new Vector3(-bookAxis.y,bookAxis.x,0);
  split(mesh,pivot,foldNormal);split(mesh,pivot,bookNormal);
  const tip=corner(mesh,...tipUV),tipSide=Math.sign(mesh.points[tip]!.clone().sub(pivot).dot(foldNormal));
  const eligible=new Set(mesh.faces.map((f,i)=>f.some(v=>mesh.points[v]!.clone().sub(pivot).dot(foldNormal)*tipSide>epsilon)?i:-1).filter(i=>i>=0));
  const selected=component(mesh,eligible,tip),moving=new Set([...selected].flatMap(i=>mesh.faces[i]!));
  if(!moving.has(tip))throw Error('안쪽 접기에서 움직일 종이층을 찾을 수 없습니다.');
  const base=copy(mesh);
  const tipFace=base.faces.find(face=>face.includes(tip)&&face.some(v=>Math.abs(base.points[v]!.clone().sub(pivot).dot(bookNormal))>epsilon))!;
  const offAxis=tipFace.find(v=>Math.abs(base.points[v]!.clone().sub(pivot).dot(bookNormal))>epsilon)!;
  const bookSign=Math.sign(base.points[offAxis]!.clone().sub(pivot).dot(bookNormal));
  const bookEligible=new Set(base.faces.map((face,i)=>face.some(v=>bookSign*base.points[v]!.clone().sub(pivot).dot(bookNormal)>epsilon)?i:-1).filter(i=>i>=0));
  // Only turn the page connected to this tip. Turning all coincident pages also
  // pulls the opposite wing into the reversing flap's path.
  const bookFaces=component(base,bookEligible,tip,(a,b)=>Math.abs(base.points[a]!.clone().sub(pivot).dot(bookNormal))<epsilon&&Math.abs(base.points[b]!.clone().sub(pivot).dot(bookNormal))<epsilon);
  const openedSide=new Set([...bookFaces].flatMap(i=>base.faces[i]!));
  if(!bookFaces.size)throw Error('벌릴 종이 겹이 없습니다.');
  const rotate=(p:Vector3,angle:number)=>p.clone().sub(pivot).applyAxisAngle(bookAxis,angle).add(pivot);
  // The two root rays coincide only in the closed state. Their open plane defines
  // the reflection branch for BOTH sides of the inner flap, sharing its centre seam.
  const rayA=foldDirection.clone().normalize(),rayB=rayA.clone();
  function evaluate(angle:number,inside:boolean){
   const out=base.points.map((p,i)=>openedSide.has(i)?rotate(p,angle):p.clone());
   if(inside){
    let normal:Vector3;
    if(angle<1e-6)normal=foldNormal.clone();
    else normal=rayA.clone().applyAxisAngle(bookAxis,angle).cross(rayB).normalize();
    for(const i of moving){const p=out[i]!;p.addScaledVector(normal,-2*p.clone().sub(pivot).dot(normal));}
   }
   return out;
  }
  const r=add(`${label} · 겹 열기`,'겹을 책장처럼 넘겨 안쪽의 가느다란 끝을 드러냅니다.',base,t=>evaluate(Math.PI*t,false),'open');
  records.push({...r,materialTip:tipUV,moving:[...moving],openWidth:Math.PI});
  add(`${label} · 안으로 뒤집기`,'벌린 겹 사이에서 끝을 올립니다. 양쪽 면이 서로 다른 축으로 움직이며 가운데 선을 뒤집습니다.',base,t=>evaluate(Math.PI*(1-.65*t),true),'reverse');
  add(`${label} · 겹 닫기`,'끝을 안에 끼운 채 양쪽 겹을 다시 닫습니다.',base,t=>evaluate(Math.PI*.35*(1-t),true),'close');
 }
 // Re-leaf the back wing: the imported bird base has the two narrow points
 // stacked front/back. A page turn places their doubled sides left/right,
 // the layout required by the actual inside-reverse-fold instructions.
 for(const [sign,tipUV,label]of [[1,[-75,75],'뒤쪽 오른겹 넘기기'],[-1,[75,-75],'뒤쪽 왼겹 넘기기']] as const){
  const origin=new Vector3(),normal=new Vector3(1,0,0),axis=new Vector3(0,1,0);
  split(mesh,origin,normal);const base=copy(mesh),tip=corner(base,tipUV[0],tipUV[1]);
  const eligible=new Set(base.faces.map((f,i)=>f.some(v=>sign*base.points[v]!.x>epsilon)?i:-1).filter(i=>i>=0));
  const selected=component(base,eligible,tip,(a,b)=>Math.abs(base.points[a]!.x)<epsilon&&Math.abs(base.points[b]!.x)<epsilon);
  const moving=new Set([...selected].flatMap(i=>base.faces[i]!));
  add(label,'뒤쪽 겹을 책장처럼 넘겨 목과 꼬리가 될 가느다란 두 끝을 좌우로 구분합니다.',base,t=>base.points.map((p,i)=>moving.has(i)?p.clone().applyAxisAngle(axis,Math.PI*t):p.clone()),'page');
 }
 // 150 mm paper: root just below the narrowed packets, preserving the shared body.
 const root=20;
 reverse('목',[-75,75],new Vector3(0,root,0),new Vector3(1,.32,0),new Vector3(0,1,0));
 reverse('꼬리',[75,-75],new Vector3(0,root,0),new Vector3(1,-.33,0),new Vector3(0,1,0));
 // The beak is a small inside reverse fold on the SAME material tip as the neck.
 const neckTip=mesh.points[corner(mesh,-75,75)]!.clone(),neckRoot=new Vector3(0,root,0);
 const direction=neckTip.clone().sub(neckRoot).normalize();
 const headRoot=neckTip.clone().lerp(neckRoot,.20);
 const desired=new Vector3(-1,-.28,0).normalize();
 // Reflection of the tip direction about this bisector aims the beak down and out.
 const headHinge=direction.clone().add(desired).normalize();
 reverse('머리',[-75,75],headRoot,headHinge,direction);
 function wing(label:string,uv:[number,number],angle:number){
  const origin=new Vector3(0,53.033008589,0),normal=new Vector3(0,1,0),axis=new Vector3(1,0,0);
  split(mesh,origin,normal);
  const tip=corner(mesh,...uv),eligible=new Set(mesh.faces.map((f,i)=>f.some(v=>mesh.points[v]!.y>origin.y+epsilon)?i:-1).filter(i=>i>=0));
  const selected=component(mesh,eligible,tip),moving=new Set([...selected].flatMap(i=>mesh.faces[i]!)),base=copy(mesh);
  add(label,'목과 꼬리를 사이에 남기고 넓은 날개 한 겹을 펼칩니다.',base,t=>base.points.map((p,i)=>moving.has(i)?p.clone().sub(origin).applyAxisAngle(axis,angle*t).add(origin):p.clone()),'wing');
 }
 wing('앞쪽 날개 펼치기',[75,75],-Math.PI*.43);
 wing('뒤쪽 날개 펼치기',[-75,-75],Math.PI*.43);
 const before=copy(mesh),center=before.points.reduce((a,p)=>a.add(p),new Vector3()).divideScalar(before.points.length);
 add('학 세워 보기','접힌 형태를 유지한 채 전체를 세워 감상합니다.',before,t=>before.points.map(p=>p.clone().sub(center).applyAxisAngle(new Vector3(1,0,0),Math.PI/2*t).applyAxisAngle(zAxis,-Math.PI/12*t).add(center)),'presentation');
 const final=copy(mesh);add('완성 확인','목·꼬리와 두 날개, 안쪽으로 접힌 부리를 살펴보세요.',final,()=>final.points.map(p=>p.clone()),'hold');
 return{operations,steps,samplers,records};
}
