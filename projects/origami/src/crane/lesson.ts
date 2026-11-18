// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Resolved trajectories: FoldLab contributors, MIT; see SOURCE_NOTICE.md.
import {Vector3} from 'three';
import raw from './lesson.json' with {type:'json'};
import instructions from './instructions.json' with {type:'json'};
import {createFinishing} from './finishing.ts';
import {squareBasePositions} from './square-base.ts';
type Point=[number,number,number];
export interface LayerHint{axis:Point;ranks:number[]}
interface Key{at:number;positionsMm:Point[];layerHint?:LayerHint}
export interface Operation{
 id:string;kind:'sampled'|'hinge'|'rigid'|'custom';uv:[number,number][];faces:number[][];
 durationMs:number;keys?:Key[];startPositionsMm?:Point[];axisMm?:[Point,Point];
 angleDeg?:number;movingFaces?:number[];startLayerHint?:LayerHint;endLayerHint?:LayerHint;
 translationMm?:Point;liftMm?:number;
}
// JSON inference cannot express fixed-length tuples. Validate the bundled asset before casting.
function decode(data:unknown):Operation[]{
 if(!Array.isArray(data))throw Error('접기 데이터의 형식이 올바르지 않습니다.');
 for(const item of data){
  const o=item as Record<string,unknown>;
  if(!['sampled','hinge','rigid'].includes(String(o.kind))||!Array.isArray(o.uv)||!Array.isArray(o.faces))throw Error('접기 동작 데이터가 손상되었습니다.');
  const tuple=(p:unknown,n:number)=>Array.isArray(p)&&p.length===n&&p.every(v=>typeof v==='number'&&Number.isFinite(v));
  if(!o.uv.every(p=>tuple(p,2)))throw Error('종이 좌표가 올바르지 않습니다.');
  const count=o.uv.length;
  if(!o.faces.every(f=>Array.isArray(f)&&f.length>=3&&f.every(i=>Number.isInteger(i)&&i>=0&&i<count)))throw Error('종이 면 연결이 올바르지 않습니다.');
  const faceCount=o.faces.length;
  if(o.kind==='hinge'&&(!Array.isArray(o.movingFaces)||!o.movingFaces.every(i=>Number.isInteger(i)&&i>=0&&i<faceCount)))throw Error('움직이는 종이층이 올바르지 않습니다.');
  const validPositions=(p:unknown)=>Array.isArray(p)&&p.length===count&&p.every(v=>tuple(v,3));
  if(o.kind==='sampled'){
   if(!Array.isArray(o.keys)||o.keys.length<2||!o.keys.every(k=>validPositions(k.positionsMm)&&typeof k.at==='number'))throw Error('중간 접기 경로가 올바르지 않습니다.');
  }else if(!validPositions(o.startPositionsMm)||!Array.isArray(o.axisMm)||o.axisMm.length!==2||!o.axisMm.every(p=>tuple(p,3))||typeof o.angleDeg!=='number')throw Error('회전축이 올바르지 않습니다.');
 }
 return data as Operation[];
}
const sourceOperations=decode(raw);
const finishing=createFinishing(sourceOperations[32]!);
export const operations=[...sourceOperations.slice(0,32),...finishing.operations];
export const finishingRecords=finishing.records;
export interface LessonStep{name:string;detail:string;operation:number;from:number;to:number;approximate:boolean}
export const lessonSteps:LessonStep[]=[...instructions.slice(0,36),...finishing.steps];
export const foldCount=lessonSteps.length;
export const durationSeconds=lessonSteps.length*3;
export const clamp=(x:number)=>Math.max(0,Math.min(1,x));
export const smooth=(x:number)=>{const t=clamp(x);return t*t*(3-2*t);};
export function locate(progress:number){const p=clamp(progress)*foldCount;return{index:Math.min(foldCount-1,Math.floor(p)),fraction:p>=foldCount?1:p%1};}
export function sampleOperation(operation:Operation,progress:number):{points:Vector3[];hint?:LayerHint}{
 const t=clamp(progress);
 if(operation.kind==='custom')return finishing.samplers.get(operation.id)!(t);
 if(operation.id==='op-12')return{points:squareBasePositions(operation.uv,t),hint:{axis:[0,0,1],ranks:operations[12]!.startLayerHint!.ranks.map(rank=>rank*smooth((t-.85)/.15))}};
 if(operation.kind==='sampled'){
  const keys=operation.keys!;
  // Material-attached dense trajectories encode coupled creases, not final-shape morphs.
  let hi=keys.findIndex(k=>k.at>=t);if(hi<0)hi=keys.length-1;
  const b=keys[hi]!,a=keys[Math.max(0,hi-1)]!;
  const f=b.at===a.at?0:(t-a.at)/(b.at-a.at);
  const points=a.positionsMm.map((p,i)=>new Vector3(...p).lerp(new Vector3(...b.positionsMm[i]!),f));
  return{points,hint:interpolateHint(a.layerHint,b.layerHint,f)};
 }
 const points=operation.startPositionsMm!.map(p=>new Vector3(...p));
 const axisOrigin=new Vector3(...operation.axisMm![0]);
 const axis=new Vector3(...operation.axisMm![1]).sub(axisOrigin).normalize();
 const f=smooth(t),angle=operation.angleDeg!*Math.PI/180*f;
 const moving=operation.kind==='rigid'?new Set(points.map((_,i)=>i)):new Set(operation.movingFaces!.flatMap(i=>operation.faces[i]!));
 for(const i of moving)points[i]!.sub(axisOrigin).applyAxisAngle(axis,angle).add(axisOrigin);
 if(operation.kind==='rigid'){
  const translation=new Vector3(...(operation.translationMm??[0,0,0])).multiplyScalar(f);
  translation.z+=(operation.liftMm??0)*Math.sin(Math.PI*f);points.forEach(p=>p.add(translation));
 }
 return{points,hint:interpolateHint(operation.startLayerHint,operation.endLayerHint,f)};
}
function interpolateHint(a:LayerHint|undefined,b:LayerHint|undefined,t:number):LayerHint|undefined{
 if(!a)return b;if(!b)return a;
 return{axis:new Vector3(...a.axis).lerp(new Vector3(...b.axis),t).toArray() as Point,ranks:a.ranks.map((v,i)=>v+((b.ranks[i]??v)-v)*t)};
}
