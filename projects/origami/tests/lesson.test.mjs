import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3,Ray} from 'three';
import {operations,sampleOperation,lessonSteps} from '../src/crane/lesson.ts';
import {paperFrame} from '../src/crane/view.ts';
const material=(op,i)=>new Vector3(...op.uv[i],0);
function area(a,b,c){return b.clone().sub(a).cross(c.clone().sub(a)).length()/2;}
function atMaterial(op,points,uv){
 for(const f of op.faces){
  const [a,b,c]=f.map(i=>op.uv[i]),[x,y]=uv;
  const det=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);
  if(Math.abs(det)<1e-9)continue;
  const u=((b[1]-c[1])*(x-c[0])+(c[0]-b[0])*(y-c[1]))/det;
  const v=((c[1]-a[1])*(x-c[0])+(a[0]-c[0])*(y-c[1]))/det;
  if(u>=-1e-7&&v>=-1e-7&&u+v<=1+1e-7)return points[f[0]].clone().multiplyScalar(u).addScaledVector(points[f[1]],v).addScaledVector(points[f[2]],1-u-v);
 }
 throw Error('Material point missing');
}
test('51 instructions cover the same ordered operations, including four connected squash phases',()=>{
 assert.equal(lessonSteps.length,51);
 const base=lessonSteps.filter(s=>s.operation===11);
 assert.deepEqual(base.map(s=>[s.from,s.to]),[[0,.18],[.18,.55],[.55,.88],[.88,1],[1,1]]);
 for(let i=1;i<lessonSteps.length;i++)assert.ok(lessonSteps[i].operation>=lessonSteps[i-1].operation);
});
test('every topology is one uncut square disk with original area and shared seams',()=>{
 for(const op of operations){
  const edges=new Map();let sum=0;
  for(const f of op.faces){sum+=area(...f.map(i=>material(op,i)));f.forEach((a,j)=>{const b=f[(j+1)%f.length],key=[a,b].sort((a,b)=>a-b).join(':');edges.set(key,(edges.get(key)??0)+1);});}
  assert.ok(Math.abs(sum-22500)<1e-5,op.id);
  assert.equal(op.uv.length-edges.size+op.faces.length,1,`${op.id}: disk Euler characteristic`);
  for(const [key,count]of edges){assert.ok(count===1||count===2);if(count===1){const [a,b]=key.split(':').map(Number).map(i=>op.uv[i]);assert.ok((Math.abs(a[0])===75&&a[0]===b[0])||(Math.abs(a[1])===75&&a[1]===b[1]),`${op.id}: interior tear`);}}
 }
});
test('all intermediate panels remain within 0.2% edge strain of the source square',()=>{
 for(const op of operations)for(let k=0;k<=100;k++){
  const {points}=sampleOperation(op,k/100);
  for(const f of op.faces)f.forEach((a,j)=>{const b=f[(j+1)%f.length],rest=material(op,a).distanceTo(material(op,b));assert.ok(Math.abs(points[a].distanceTo(points[b])/rest-1)<.002,`${op.id}: stretched edge`);});
 }
});
test('analytic squash preserves sector lengths exactly, including between source keyframes',()=>{
 const op=operations[11];
 for(let k=0;k<=500;k++){
  const {points}=sampleOperation(op,k/500);
  for(const f of op.faces)f.forEach((a,j)=>{const b=f[(j+1)%f.length];assert.ok(Math.abs(points[a].distanceTo(points[b])-material(op,a).distanceTo(material(op,b)))<1e-7);});
 }
});
test('operation boundaries preserve material points across subdivision changes',()=>{
 for(let i=0;i<operations.length-1;i++){
  const a=operations[i],b=operations[i+1],end=sampleOperation(a,1).points,start=sampleOperation(b,0).points;
  b.uv.forEach((uv,j)=>assert.ok(atMaterial(a,end,uv).distanceTo(start[j])<1e-6,`${a.id} -> ${b.id}: position jump`));
 }
});
test('squash and petals have no transverse face penetration at 99 interior samples',()=>{
 for(const oi of [11,18,24]){const op=operations[oi];
  for(let k=1;k<100;k++){const {points}=sampleOperation(op,k/100);
   for(let a=0;a<op.faces.length;a++)for(let b=a+1;b<op.faces.length;b++){
    const fa=op.faces[a],fb=op.faces[b];
    // Shared vertices do not exempt the remaining edges from penetration checks.
    for(const [edgeFace,target]of [[fa,fb],[fb,fa]])for(let e=0;e<3;e++){
     const start=points[edgeFace[e]],end=points[edgeFace[(e+1)%3]],direction=end.clone().sub(start),length=direction.length();
     const [p,q,r]=target.map(i=>points[i]),normal=q.clone().sub(p).cross(r.clone().sub(p)).normalize();
     // Coincident flat layers are allowed; only opposite sides of the plane penetrate.
     const d0=normal.dot(start.clone().sub(p)),d1=normal.dot(end.clone().sub(p));
     if(d0*d1>=-1e-8)continue;
     const hit=new Ray(start,direction.normalize()).intersectTriangle(...target.map(i=>points[i]),false,new Vector3());
     if(hit){const distance=hit.distanceTo(start);assert.ok(distance<1e-6||distance>=length-1e-6,`${op.id} t=${k/100}: transverse penetration`);}
    }
   }
  }
 }
});
test('rendering is finite, deterministic and reversible through all instruction boundaries',()=>{
 for(let i=0;i<=440;i++){const f=paperFrame(i/440);assert.ok(f.positions.length>0);assert.ok(f.positions.every(Number.isFinite));assert.equal(f.positions.length/3,f.uv.length/2);}
 const f=paperFrame(.291);paperFrame(.95);assert.deepEqual(paperFrame(.291),f);
});

test('finishing motion preserves the completed crane instead of inflating its layers',()=>{
 for(const op of operations.slice(-2)){
  const rest=sampleOperation(op,0).points;
  for(let k=0;k<=20;k++){
   const moved=sampleOperation(op,k/20).points;
   for(let a=0;a<rest.length;a++)for(let b=a+1;b<rest.length;b++)assert.ok(Math.abs(rest[a].distanceTo(rest[b])-moved[a].distanceTo(moved[b]))<1e-7);
  }
 }
});

test('the accepted first 36 instructions and their ending sheet are unchanged',async()=>{
 const {default:source}=await import('../src/crane/lesson.json',{with:{type:'json'}});
 const {default:instructions}=await import('../src/crane/instructions.json',{with:{type:'json'}});
 assert.deepEqual(lessonSteps.slice(0,36),instructions.slice(0,36));
 const op=operations[32],points=sampleOperation(op,0).points;
 source[32].uv.forEach((uv,i)=>assert.ok(atMaterial(op,points,uv).distanceTo(new Vector3(...source[32].startPositionsMm[i]))<1e-7));
});
test('each neck, tail and head reverse really opens a page before changing the tip',()=>{
 for(const start of [34,37,40]){
  const op=operations[start],a=sampleOperation(op,0).points,b=sampleOperation(op,.5).points;
  assert.ok(Math.max(...a.map((p,i)=>p.distanceTo(b[i])))>10,`${op.id}: missing page opening`);
  const reverse=operations[start+1],mid=sampleOperation(reverse,.5).points;
  assert.ok(Math.max(...mid.map(p=>Math.abs(p.z)))>1,`${reverse.id}: no spatial reverse path`);
  const closed=sampleOperation(operations[start+2],1).points;
  assert.ok(closed.every(p=>Math.abs(p.z)<1e-6),`${op.id}: packet did not close`);
 }
});
test('completed neck, tail and wings occupy the correct distinct sides',()=>{
 const op=operations.at(-3),points=sampleOperation(op,1).points;
 const tip=(u,v)=>points[op.uv.findIndex(p=>Math.abs(p[0]-u)<1e-7&&Math.abs(p[1]-v)<1e-7)];
 assert.ok(tip(-75,75).x< -20&&tip(-75,75).y>53,'beak must be above body and to the neck side');
 assert.ok(tip(75,-75).x>20&&tip(75,-75).y>53,'tail must rise on the opposite side');
 assert.ok(tip(75,75).z< -30&&tip(-75,-75).z>30,'wings must open to opposite sides');
});
test('new page turns and reverse folds have no transverse penetration at 31 interior samples',()=>{
 for(const op of operations.slice(32,-2))for(let k=1;k<32;k++){
  const points=sampleOperation(op,k/32).points;
  const bounds=op.faces.map(f=>{const min=new Vector3(Infinity,Infinity,Infinity),max=new Vector3(-Infinity,-Infinity,-Infinity);f.forEach(i=>{min.min(points[i]);max.max(points[i]);});return{min,max};});
  const normals=op.faces.map(f=>points[f[1]].clone().sub(points[f[0]]).cross(points[f[2]].clone().sub(points[f[0]])).normalize());
  for(let a=0;a<op.faces.length;a++)for(let b=a+1;b<op.faces.length;b++){
   const aa=bounds[a],bb=bounds[b];if(['x','y','z'].some(axis=>aa.max[axis]<bb.min[axis]-1e-7||bb.max[axis]<aa.min[axis]-1e-7))continue;
   for(const [edge,target,normal]of [[op.faces[a],op.faces[b],normals[b]],[op.faces[b],op.faces[a],normals[a]]])for(let e=0;e<3;e++){
    const start=points[edge[e]],end=points[edge[(e+1)%3]],p=points[target[0]];
    const d0=normal.dot(start.clone().sub(p)),d1=normal.dot(end.clone().sub(p));if(d0*d1>=-1e-8)continue;
    const direction=end.clone().sub(start),length=direction.length();
    const hit=new Ray(start,direction.normalize()).intersectTriangle(...target.map(i=>points[i]),false,new Vector3());
    if(hit){const d=hit.distanceTo(start);assert.ok(d<1e-5||d>=length-1e-5,`${op.id} sample ${k}: crossed faces ${a}/${b}`);}
   }
  }
 }
});
