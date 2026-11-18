import test from 'node:test';
import assert from 'node:assert/strict';
import {craneSteps,foldPositions} from '../src/crane/engine.ts';
import {paperFrame} from '../src/crane/view.ts';
function area(points,polygon){let sum=0;for(let i=1;i<polygon.length-1;i++)sum+=points[polygon[i]].clone().sub(points[polygon[0]]).cross(points[polygon[i+1]].clone().sub(points[polygon[0]])).length()/2;return sum;}
test('all 15 folds preserve every panel edge and area at 21 intermediate angles',()=>{
 assert.equal(craneSteps.length,15);
 for(const step of craneSteps)for(let i=0;i<=20;i++){
  const points=foldPositions(step,i/20);let sum=0;
  for(const f of step.polygons){
   const expected=area(step.paper,f),actual=area(points,f);assert.ok(Math.abs(actual-expected)<1e-6,`${step.name}: panel area drift ${actual-expected}`);sum+=actual;
   for(let j=0;j<f.length;j++){
    const a=f[j],b=f[(j+1)%f.length];assert.ok(Math.abs(points[a].distanceTo(points[b])-step.paper[a].distanceTo(step.paper[b]))<1e-7,`${step.name}: edge stretched`);
   }
  }
  assert.ok(Math.abs(sum-160000)<1e-6,`${step.name}: sheet lost area`);
 }
});
test('every moving/stationary seam lies on the hinge axis and remains connected',()=>{
 for(const step of craneSteps){const moving=new Set(),fixed=new Set();
  for(const f of step.polygons){const target=f.some(i=>step.moving.has(i)&&step.before[i].clone().sub(step.origin).cross(step.axis).length()>1e-6)?moving:fixed;f.forEach(i=>target.add(i));}
  for(const i of moving)if(fixed.has(i))assert.ok(step.before[i].clone().sub(step.origin).cross(step.axis).length()<1e-6,`${step.name}: torn seam ${i}`);
 }
});
test('hinge endpoints match next step without vertex interpolation or geometry swaps',()=>{
 for(let i=0;i<craneSteps.length;i++){
  const s=craneSteps[i],end=foldPositions(s,1);end.forEach((p,j)=>assert.ok(p.distanceTo(s.after[j])<1e-6));
  if(i+1<craneSteps.length)end.forEach((p,j)=>assert.ok(p.distanceTo(craneSteps[i+1].before[j])<1e-6));
 }
});
test('rendered frames stay finite, have persistent paper UVs and support reverse scrubbing',()=>{
 for(let i=0;i<=150;i++){const frame=paperFrame(i/150);assert.ok(frame.positions.length>0);assert.equal(frame.positions.length/3,frame.uv.length/2);assert.ok(frame.positions.every(Number.isFinite));assert.ok(frame.uv.every(v=>v>=-1e-6&&v<=1+1e-6));}
 const frame=paperFrame(.37);paperFrame(.89);assert.deepEqual(paperFrame(.37),frame);
});
