// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {operations,type Operation} from './lesson.ts';

type UV=[number,number];
export type PressMark=readonly [UV,UV];

// The material edge between moving and stationary faces is the actual
// hinge. Keeping these in sheet coordinates also handles turns and new
// triangulations without projecting the marks through other layers.
function hingeEdges(op:Operation):PressMark[]{
 const moving=new Set(op.movingFaces);
 const neighbours=new Map<string,boolean>();
 const marks:PressMark[]=[];
 op.faces.forEach((face,i)=>face.forEach((a,j)=>{
  const b=face[(j+1)%face.length]!;
  const key=a<b?a+':'+b:b+':'+a;
  const previous=neighbours.get(key);
  if(previous!==undefined&&previous!==moving.has(i))marks.push([op.uv[a]!,op.uv[b]!]);
  neighbours.set(key,moving.has(i));
 }));
 return marks;
}

// Only the folds made to be reopened leave a trace on the exposed sheet.
// A second pass over the short cap reuses its original crease.
const press=new Set(['op-02','op-04','op-07','op-09','op-13','op-15','op-17','op-21','op-23']);
const blank:PressMark[]=[];
let marks=blank;
const history=operations.map(op=>{
 const before=marks;
 if(press.has(op.id))marks=[...marks,...hingeEdges(op)];
 // The second petal closes the marked faces inside the bird base.
 if(op.id==='op-25')marks=blank;
 return {before,after:marks};
});

export function pressMarks(operation:number,t:number):readonly PressMark[]{
 const state=history[operation]!;
 return t>=1?state.after:state.before;
}
