// SPDX-License-Identifier: GPL-3.0-only
// Polygon splitting/selection adapted from Origami Editor 3D, Attila Bágyoni,
// and the TypeScript port by Georgios Kaleadis. See vendor/ and SOURCE_NOTICE.md.
// Continuous hinge animation and rendering data © 2026 AIB Inc.
import {Vector3} from 'three';
import commands from './commands.json' with {type:'json'};
export interface FoldCommand{command:string;ppoint:number[];pnormal:number[];polygonIndex?:number;phi?:number}
export interface FoldStep{before:Vector3[];after:Vector3[];paper:Vector3[];polygons:number[][];moving:Set<number>;origin:Vector3;axis:Vector3;angle:number;name:string;offsets:Vector3[];afterOffsets:Vector3[]}
const vec=(a:number[])=>new Vector3(a[0],a[1],a[2]);
const names=['대각선으로 반 접기','겹친 종이를 반 접기','반대쪽 층 접기','오른쪽 가장자리를 중심으로','왼쪽 가장자리를 중심으로','앞쪽 꽃잎 접기','뒤쪽 꽃잎 접기','새의 기본형 펼치기','오른쪽 다리 좁히기','왼쪽 다리 좁히기','목을 위로 접기','꼬리를 위로 접기','부리를 안으로 접기','첫 번째 날개 펼치기','반대쪽 날개 펼치기'];
export class PaperEngine{
 tolerance=1;
 offsets=new Map<number[],Vector3>();
 vertices=[new Vector3(0,0,0),new Vector3(400,0,0),new Vector3(400,400,0),new Vector3(0,400,0)];
 paper=this.vertices.map(v=>v.clone());polygons:number[][]=[[0,1,2,3]];
 pairs:{a:number;b:number;old:number[]}[]=[];
 split(point:Vector3,normal:Vector3){
  this.polygons=this.polygons.filter(p=>p.length>0);this.pairs=[];const crossings=new Map<string,number>();
  const count=this.polygons.length;
  const distance=(i:number)=>this.vertices[i]!.clone().sub(point).dot(normal);
  for(let index=0;index<count;index++){
   const polygon=this.polygons[index]!;const d=polygon.map(distance);
   if(!d.some(x=>x>1e-8)||!d.some(x=>x< -1e-8))continue;
   const positive:number[]=[],negative:number[]=[];
   polygon.forEach((a,k)=>{
    const b=polygon[(k+1)%polygon.length]!,da=distance(a),db=distance(b);
    if(Math.abs(da)<this.tolerance){positive.push(a);negative.push(a);return;}
    (da>0?positive:negative).push(a);
    if(da*db<0&&Math.abs(db)>=this.tolerance){
     const key=[a,b].sort((x,y)=>x-y).join(':');let id=crossings.get(key);
     if(id===undefined){const t=da/(da-db);id=this.vertices.length;this.vertices.push(this.vertices[a]!.clone().lerp(this.vertices[b]!,t));this.paper.push(this.paper[a]!.clone().lerp(this.paper[b]!,t));crossings.set(key,id);}
     positive.push(id);negative.push(id);
    }
   });
   this.offsets.set(positive,(this.offsets.get(polygon)??new Vector3()).clone());this.offsets.set(negative,(this.offsets.get(polygon)??new Vector3()).clone());
   this.pairs.push({a:index,b:this.polygons.length,old:polygon});this.polygons[index]=positive;this.polygons.push(negative);
  }
 }
 select(point:Vector3,normal:Vector3,index:number):Set<number>{
  if(!this.polygons[index])throw Error(`Invalid fold layer ${index}/${this.polygons.length}`);
  const selection=new Set([index]);const queue=[index];
  for(let k=0;k<queue.length;k++){
   const polygon=this.polygons[queue[k]!]!;
   this.polygons.forEach((p,i)=>{if(selection.has(i))return;
    if(p.some(v=>polygon.includes(v)&&Math.abs(this.vertices[v]!.clone().sub(point).dot(normal))>=this.tolerance)){selection.add(i);queue.push(i);}
   });
  }return selection;
 }
 merge(selection:Set<number>,index:number){
  for(const pair of this.pairs)if(!selection.has(pair.a)&&!selection.has(pair.b)){this.polygons[pair.a]=pair.old;this.polygons[pair.b]=[];}
  this.pairs=[];const preserved=this.polygons.splice(index,1)[0]!;this.polygons=this.polygons.filter(p=>p.length>0);while(index>this.polygons.length)this.polygons.push([]);this.polygons.splice(index,0,preserved);
 }
 run(command:FoldCommand,stepNumber:number):FoldStep|null{
  const point=vec(command.ppoint),normal=vec(command.pnormal).normalize();const partial=command.polygonIndex!==undefined;
  if(!partial)this.split(point,normal);
  if(command.command==='FOLD_CREASE')return null;
  const selection=partial?this.select(point,normal,command.polygonIndex!):new Set(this.polygons.map((_p,i)=>i));
  const moving=new Set<number>();
  if(partial)for(const i of selection)for(const v of this.polygons[i]!)moving.add(v);
  else this.vertices.forEach((v,i)=>{if(v.clone().sub(point).dot(normal)>1e-8)moving.add(i);});
  let axis=new Vector3(-normal.y,normal.x,0).normalize(),origin=point.clone();
  // Lift the selected packet above the stationary sheet; the endpoint is unchanged.
  const side=[...moving].reduce((sum,i)=>sum+this.vertices[i]!.clone().sub(point).dot(normal),0);
  const selectedOffsets=this.polygons.filter((_p,i)=>selection.has(i)).map(p=>(this.offsets.get(p)??new Vector3()).z);
  const otherOffsets=this.polygons.filter((_p,i)=>!selection.has(i)).map(p=>(this.offsets.get(p)??new Vector3()).z);
  const mean=(a:number[])=>a.reduce((sum,v)=>sum+v,0)/Math.max(1,a.length);
  const above=!partial||mean(selectedOffsets)>=mean(otherOffsets);
  let angle=(side>=0?-Math.PI:Math.PI)*(above?1:-1);
  if(command.command==='FOLD_ROTATION_P'){
   const onPlane=[...moving].sort((a,b)=>a-b).filter(i=>Math.abs(this.vertices[i]!.clone().sub(point).dot(normal))<this.tolerance);
   origin=this.vertices[onPlane[0]!]!.clone();let far=origin;
   for(const id of onPlane)if(this.vertices[id]!.distanceToSquared(origin)>far.distanceToSquared(origin))far=this.vertices[id]!;
   axis=origin.clone().sub(far).normalize();angle=(command.phi??0)*Math.PI/180;
  }
  const before=this.vertices.map(v=>v.clone());
  const snapshot:FoldStep={before,after:[],paper:this.paper.map(v=>v.clone()),polygons:this.polygons.map(p=>[...p]),moving,origin,axis,angle,offsets:this.polygons.map(p=>(this.offsets.get(p)??new Vector3()).clone()),afterOffsets:[],name:names[stepNumber]??'접기'};
  // Reflection is the exact flat endpoint of a 180° hinge turn.
  for(const id of moving){
   const v=this.vertices[id]!;
   if(command.command.startsWith('FOLD_REFLECTION'))v.addScaledVector(normal,-2*v.clone().sub(point).dot(normal));
   else v.sub(origin).applyAxisAngle(axis,angle).add(origin);
  }
  snapshot.after=this.vertices.map(v=>v.clone());
  const movingFaces=this.polygons.map(p=>p.some(i=>moving.has(i)&&before[i]!.clone().sub(origin).cross(axis).length()>1e-6));
  const top=above?Math.max(0,...snapshot.offsets.map(v=>v.z))+.02:Math.min(0,...snapshot.offsets.map(v=>v.z))-.02;
  const afterOffsets=snapshot.offsets.map((v,i)=>movingFaces[i]?v.clone().applyAxisAngle(axis,angle).add(new Vector3(0,0,command.command.startsWith('FOLD_REFLECTION')?2*top:0)):v.clone());
  if(command.command.startsWith('FOLD_REFLECTION')){
   const order=afterOffsets.map((_v,i)=>i).sort((a,b)=>afterOffsets[a]!.z-afterOffsets[b]!.z);
   order.forEach((i,rank)=>afterOffsets[i]!.set(0,0,(rank-order.length/2)*.012));
  }
  snapshot.afterOffsets=afterOffsets;this.polygons.forEach((p,i)=>this.offsets.set(p,afterOffsets[i]!.clone()));
  if(partial)this.merge(selection,command.polygonIndex!);
  return snapshot;
 }
}
export function foldPositions(step:FoldStep,fraction:number):Vector3[]{
 const t=Math.max(0,Math.min(1,fraction));return step.before.map((v,i)=>step.moving.has(i)?v.clone().sub(step.origin).applyAxisAngle(step.axis,step.angle*t).add(step.origin):v.clone());
}


function polygonArea(ids:number[],points:Vector3[]):number{
 let a=0;for(let i=1;i<ids.length-1;i++)a+=points[ids[i]!]!.clone().sub(points[ids[0]!]!).cross(points[ids[i+1]!]!.clone().sub(points[ids[0]!]!)).length()/2;return a;
}
function inside(point:Vector3,ids:number[],paper:Vector3[]):boolean{
 let result=false;for(let i=0,j=ids.length-1;i<ids.length;j=i++){
 const a=paper[ids[i]!]!,b=paper[ids[j]!]!;
 if((a.y>point.y)!==(b.y>point.y)&&point.x<(b.x-a.x)*(point.y-a.y)/(b.y-a.y)+a.x)result=!result;
 }return result;
}
export function buildPreciseCrane():FoldStep[]{
 const old=new PaperEngine(),engine=new PaperEngine();engine.tolerance=1e-7;
 const result:FoldStep[]=[];let stepIndex=0;
 for(let ci=0;ci<commands.length;ci++){
  const raw=commands[ci]!;let anchor:Vector3|undefined;
  if(raw.polygonIndex!==undefined){
   const selection=old.select(vec(raw.ppoint),vec(raw.pnormal).normalize(),raw.polygonIndex);
   const polygon=[...selection].map(i=>old.polygons[i]!).sort((a,b)=>polygonArea(b,old.paper)-polygonArea(a,old.paper))[0]!;
   anchor=polygon.reduce((sum,i)=>sum.add(old.paper[i]!),new Vector3()).divideScalar(polygon.length);
  }
  old.run(raw,stepIndex);
  const command:FoldCommand={...raw,ppoint:[...raw.ppoint],pnormal:[...raw.pnormal]};
  const r=Math.SQRT2;
  if(ci===3||ci===4){const a=ci===3?-3*Math.PI/8:7*Math.PI/8;command.ppoint=[0,0,0];command.pnormal=[Math.cos(a),Math.sin(a),0];}
  if(ci>=5&&ci<=10){command.ppoint=[100*r,100*r,0];command.pnormal=[1,1,0];}
  if(ci===11||ci===12){const a=ci===11?11*Math.PI/16:-3*Math.PI/16;command.ppoint=[200*r,200*r,0];command.pnormal=[Math.cos(a),Math.sin(a),0];}
  if(ci>=13&&ci<=16){command.ppoint=[100*r,100*r,0];}
  if(ci>=19){command.ppoint=[116,116,0];command.pnormal=[1,1,0];}
  if(anchor){
   const id=engine.polygons.findIndex(p=>p.length>=3&&inside(anchor!,p,engine.paper));
   if(id<0)throw Error(`Lost paper layer at command ${ci}`);command.polygonIndex=id;
  }
  const step=engine.run(command,stepIndex);if(step){result.push(step);stepIndex++;}
 }
 return result;
}
export const craneSteps=buildPreciseCrane();
