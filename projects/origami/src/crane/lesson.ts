// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Resolved trajectories: FoldLab contributors, MIT; see SOURCE_NOTICE.md.
import {Vector3} from 'three';
import raw from './lesson.json' with {type:'json'};
import instructions from './instructions.json' with {type:'json'};
import {createSequence} from './sequence.ts';
import {createFinishing,type Sample} from './finishing.ts';
import {squareBasePositions} from './square-base.ts';
type Point=[number,number,number];
export interface LayerHint{axis:Point;ranks:number[]}
interface Key{at:number;positionsMm:Point[];layerHint?:LayerHint}
export interface Operation{
 id:string;kind:'sampled'|'hinge'|'rigid'|'custom';uv:[number,number][];faces:number[][];
 sidePanels?:number[][];
 durationMs:number;keys?:Key[];startPositionsMm?:Point[];axisMm?:[Point,Point];
 angleDeg?:number;movingFaces?:number[];startLayerHint?:LayerHint;endLayerHint?:LayerHint;
 translationMm?:Point;liftMm?:number;
}
// JSON inference cannot express fixed-length tuples. Validate the bundled asset before casting.
function decode(data:unknown):Operation[]{
 if(!Array.isArray(data))throw Error('Invalid folding data format.');
 for(const item of data){
  const o=item as Record<string,unknown>;
  if(!['sampled','hinge','rigid'].includes(String(o.kind))||!Array.isArray(o.uv)||!Array.isArray(o.faces))throw Error('Invalid folding operation.');
  const tuple=(p:unknown,n:number)=>Array.isArray(p)&&p.length===n&&p.every(v=>typeof v==='number'&&Number.isFinite(v));
  if(!o.uv.every(p=>tuple(p,2)))throw Error('Invalid paper coordinates.');
  const count=o.uv.length;
  if(!o.faces.every(f=>Array.isArray(f)&&f.length>=3&&f.every(i=>Number.isInteger(i)&&i>=0&&i<count)))throw Error('Invalid paper mesh.');
  const faceCount=o.faces.length;
  if(o.kind==='hinge'&&(!Array.isArray(o.movingFaces)||!o.movingFaces.every(i=>Number.isInteger(i)&&i>=0&&i<faceCount)))throw Error('Invalid moving layer.');
  const validPositions=(p:unknown)=>Array.isArray(p)&&p.length===count&&p.every(v=>tuple(v,3));
  if(o.kind==='sampled'){
   if(!Array.isArray(o.keys)||o.keys.length<2||!o.keys.every(k=>validPositions(k.positionsMm)&&typeof k.at==='number'))throw Error('Invalid folding path.');
  }else if(!validPositions(o.startPositionsMm)||!Array.isArray(o.axisMm)||o.axisMm.length!==2||!o.axisMm.every(p=>tuple(p,3))||typeof o.angleDeg!=='number')throw Error('Invalid fold axis.');
 }
 return data as Operation[];
}
const sourceOperations=decode(raw);
const sequence=createSequence(sourceOperations);
const finishing=createFinishing(sequence.end,sequence.operations.length);
export const operations=[...sequence.operations,...finishing.operations];
export const finishingRecords=finishing.records;
export interface LessonStep{name:string;detail:string;operation:number;from:number;to:number;approximate:boolean}
export const lessonSteps:LessonStep[]=[...instructions,...finishing.steps];
export const foldCount=lessonSteps.length;
export const durationSeconds=lessonSteps.length*3;
export const clamp=(x:number)=>Math.max(0,Math.min(1,x));
export const smooth=(x:number)=>{const t=clamp(x);return t*t*(3-2*t);};
export function locate(progress:number){const raw=clamp(progress)*foldCount;const p=Math.abs(raw-Math.round(raw))<1e-10?Math.round(raw):raw;return{index:Math.min(foldCount-1,Math.floor(p)),fraction:p>=foldCount?1:p%1};}
export function sampleOperation(operation:Operation,progress:number):Sample{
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
 // Shared hinge vertices belong to the fixed panel too. The imported axis
 // is rounded to nine decimal places. Rotating its endpoints by even that
 // residual can put a crease just through a coplanar layer.
 if(operation.kind==='hinge'){
  const active=new Set(operation.movingFaces);
  operation.faces.forEach((face,i)=>{if(!active.has(i))for(const v of face)moving.delete(v);});
 }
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
