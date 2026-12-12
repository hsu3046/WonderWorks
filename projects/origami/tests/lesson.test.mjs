import test from 'node:test';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {Vector3,Ray} from 'three';
import {operations,sampleOperation,lessonSteps,locate,finishingRecords} from '../src/crane/lesson.ts';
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
test('52 instructions cover the same ordered operations, including four connected squash phases',()=>{
 assert.equal(lessonSteps.length,52);
 const base=lessonSteps.filter(s=>s.operation===11);
 assert.deepEqual(base.map(s=>[s.from,s.to]),[[0,.25],[.25,.55],[.55,.85],[.85,1],[1,1]]);
 assert.deepEqual([...new Set(lessonSteps.map(s=>s.operation))],operations.map((_,i)=>i));
 for(const [i,step] of lessonSteps.entries()){
  assert.equal(locate(i/lessonSteps.length).index,i);
  const previous=lessonSteps[i-1];
  assert.equal(step.from,previous?.operation===step.operation?previous.to:0);
  if(lessonSteps[i+1]?.operation!==step.operation)assert.equal(step.to,1);
 }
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
test('rigid panels stay within 0.2% strain and only the crown and pressed tips can flex',()=>{
 for(const op of operations)for(let k=0;k<=100;k++){
  const {points:surface,rigidPoints}=sampleOperation(op,k/100);
  const points=rigidPoints??surface;
  if(rigidPoints){
   assert.ok(op===operations.at(-2)||op===operations.at(-1));
   op.uv.forEach(([u,v],i)=>{
    if(Math.abs(u)+Math.abs(v)>20&&Math.abs(u-v)<93)assert.ok(surface[i].distanceTo(points[i])<1e-7,'flex outside the crown and tips');
   });
  }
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
 for(const oi of [11,18,26]){const op=operations[oi];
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

test('turning the folded bird and holding the final pose preserve every distance',()=>{
 for(const op of [operations[41],operations[45]]){
  const rest=sampleOperation(op,0).points;
  for(let k=0;k<=20;k++){
   const moved=sampleOperation(op,k/20).points;
   for(let a=0;a<rest.length;a++)for(let b=a+1;b<rest.length;b++)assert.ok(Math.abs(rest[a].distanceTo(rest[b])-moved[a].distanceTo(moved[b]))<1e-7);
  }
 }
});

function point(index,t,u,v){
 const op=operations[index];
 return atMaterial(op,sampleOperation(op,t).points,[u,v]);
}
test('the two side pockets close symmetrically, pairing adjacent edge midpoints on each side',()=>{
 for(let k=0;k<=20;k++){
  const left=point(11,k/20,75,-75),right=point(11,k/20,-75,75);
  assert.ok(left.x<=1e-7&&right.x>=-1e-7);
  assert.ok(left.clone().setX(-left.x).distanceTo(right)<1e-7);
  assert.ok(Math.abs(point(11,k/20,-75,-75).z)<1e-7);
 }
 for(const side of [-1,1]){
  const a=point(11,1,75*side,0),b=point(11,1,0,-75*side);
  assert.ok(a.distanceTo(b)<1e-7&&a.x*side< -50);
 }
});
test('both kite edges stay at centre while the top triangle folds and unfolds',()=>{
 for(const index of [14,15])for(const t of [0,.5,1]){
  for(const [u,v] of [[75,0],[0,75]])assert.ok(Math.abs(point(index,t,u,v).x)<1e-7);
 }
 assert.ok(point(14,1,0,0).y<0);
 assert.ok(point(15,1,0,0).y>50);
 assert.ok(point(17,1,75,0).x< -50&&point(17,1,0,75).x>50);
 assert.ok(Math.abs(point(21,1,-75,0).x)<1e-7&&Math.abs(point(21,1,0,-75).x)<1e-7);
 const line=paperFrame(18/lessonSteps.length).crease;
 assert.ok(line.length>0);
 for(let i=0;i<line.length;i+=3)assert.ok(Math.abs(line[i])<.91,'cap guide extends outside the sheet');
});
test('the completed petal stays upright while only the short cap folds on the second side',()=>{
 const turned=operations[19],fixed=sampleOperation(turned,1).points;
 const tip=turned.uv.findIndex(([u,v])=>u===75&&v===75);
 const petal=new Set(turned.faces.filter(face=>face.includes(tip)).flat());
 assert.ok(fixed[tip].y>96);
 for(let i=20;i<=26;i++)for(let k=0;k<=32;k++){
  const op=operations[i],points=sampleOperation(op,k/32).points;
  for(const j of petal)assert.ok(atMaterial(op,points,turned.uv[j]).distanceTo(fixed[j])<1e-6,op.id);
 }
 for(const i of [22,23])for(const [u,v] of [[-75,0],[0,-75]])assert.ok(Math.abs(point(i,.5,u,v).x)<1e-6);
 assert.ok(point(22,.5,0,0).z>30&&point(22,1,0,0).y<0&&point(23,1,0,0).y>53);
 assert.ok(point(26,1,-75,-75).distanceTo(fixed[tip])<1e-6);
});
test('each petal lifts one corner in two phases and leaves both lower tips in place',()=>{
 for(const [index,sign] of [[18,1],[26,-1]]){
  const phases=lessonSteps.filter(s=>s.operation===index);
  assert.deepEqual(phases.map(s=>[s.from,s.to]),[[0,.5],[.5,1]]);
  assert.ok(point(index,.5,75*sign,75*sign).z>74);
  assert.ok(point(index,1,75*sign,75*sign).y>96);
  for(const side of [-1,1])assert.ok(point(index,.5,75*side,-75*side).y< -53);
 }
});
test('fold marks accumulate only after pressing and follow the material through turns and scrubbing',()=>{
 const marks=phase=>paperFrame(phase/lessonSteps.length).marks;
 assert.deepEqual(marks(0),[]);
 assert.deepEqual(marks(1.5),[]);
 assert.deepEqual(marks(3).flat().sort((a,b)=>a[0]-b[0]),[[-75,-75],[75,75]]);
 const diagonals=marks(5);
 assert.equal(diagonals.length,3);
 assert.deepEqual(marks(6),diagonals);
 const full=marks(10);
 assert.equal(full.length,7);
 for(const [a,b] of full)assert.ok([a,b].every(([u,v])=>u===0||v===0||Math.abs(u)===Math.abs(v)));
 for(const phase of [11,12,14,15,16])assert.deepEqual(marks(phase),full);
 const kite=marks(19);
 assert.equal(kite.length,19);
 assert.deepEqual(marks(22),kite);
 assert.deepEqual(marks(25),kite);
 assert.equal(marks(31).length,23);
 assert.deepEqual(marks(33),[]);
 assert.deepEqual(marks(22),kite);
 assert.deepEqual(marks(0),[]);
});
test('the closed diamond shows only the perimeter and the next fold guide',()=>{
 for(const phase of [32.99,33,33.05]){
  const {edges,crease}=paperFrame(phase/lessonSteps.length);
  assert.ok(edges.length>=24);
  const halfWidth=Math.max(...edges.filter((_,i)=>i%3===0).map(Math.abs));
  const halfHeight=Math.max(...edges.filter((_,i)=>i%3===2).map(Math.abs));
  for(let i=0;i<edges.length;i+=6){
   const x=Math.abs(edges[i]+edges[i+3])/2,z=Math.abs(edges[i+2]+edges[i+5])/2;
   assert.ok(Math.abs(x/halfWidth+z/halfHeight-1)<1e-5,'edge inside the diamond');
  }
  if(phase>=33)assert.ok(crease.length>0,'missing fold guide');
 }
});
test('the first pair of folded edges stays behind the second face after turning',()=>{
 for(const [index,side] of [[27,-1],[28,-1],[30,1],[31,1]]){
  const op=operations[index],ranks=sampleOperation(op,0).hint.ranks;
  const front=[],back=[];
  op.faces.forEach((face,i)=>{
   const sign=face.reduce((sum,j)=>sum+op.uv[j][0]+op.uv[j][1],0);
   (side*sign>0?front:back).push(ranks[i]);
  });
  assert.ok(Math.min(...front)>Math.max(...back)+2);
 }
});
test('both plies open symmetrically and the point swings sideways through the paper plane',()=>{
 assert.deepEqual(finishingRecords.map(r=>r.materialTip),[[75,-75],[75,-75],[-75,75]]);
 for(const [index,side] of [[32,1],[38,-1]]){
  const op=operations[index],points=sampleOperation(op,.5).points;
  assert.ok(points.some(p=>p.z>10)&&points.some(p=>p.z< -10));
  points.forEach((p,i)=>{if(Math.abs(p.z)>1e-6)assert.ok(p.z*(op.uv[i][0]+op.uv[i][1])>0);});
  const arc=Array.from({length:51},(_,i)=>point(index+1,i/50,75*side,-75*side));
  assert.ok(arc.every(p=>Math.abs(p.z)<1e-6));
  assert.ok(arc.some(p=>side*p.x< -72&&Math.abs(p.y-20)<4));
  assert.ok(arc.every((p,i)=>i===0||p.y>=arc[i-1].y-1e-6));
 }
});
test('the beak folds inward just once, moving only the upper neck before the tail',()=>{
 const head=lessonSteps.filter(step=>step.operation>34&&step.operation<38);
 assert.deepEqual(head.map(step=>step.name),['Beak · Open','Beak · Reverse','Beak · Close']);
 const start=point(35,0,75,-75),end=point(37,1,75,-75);
 assert.ok(end.y<start.y-10&&end.x<start.x);
 // The tip should arrive at the beak only at the end of this one reversal.
 let arrived=false;
 for(let i=35;i<=37;i++){
  const op=operations[i],initial=sampleOperation(op,0).points;
  for(let k=0;k<=32;k++){
   const t=k/32,p=sampleOperation(op,t).points;
   initial.forEach((v,j)=>{if(v.y<53.1||v.x>0)assert.ok(v.distanceTo(p[j])<1e-6,'head moved the body');});
   assert.ok(point(i,t,-75,75).y< -53);
   const near=point(i,t,75,-75).distanceTo(end)<1;
   assert.ok(!arrived||near,'the beak unfolded again');
   arrived=near;
  }
 }
 assert.ok(arrived);
 for(let i=38;i<=40;i++)assert.ok(point(i,.5,75,-75).distanceTo(end)<1e-6);
});
test('both wings open from the shoulders below the raised back',()=>{
 const peak=point(41,1,0,0);
 let previous=0;
 for(const i of [42,43,44])for(const t of [.1,.5,1]){
  const a=point(i,t,75,75),b=point(i,t,-75,-75);
  assert.ok(a.distanceTo(b)>previous);
  previous=a.distanceTo(b);
  // The rigid centre stays put while the shaped surface rises on the last pull.
  const op=operations[i],sample=sampleOperation(op,t);
  assert.ok(peak.distanceTo(atMaterial(op,sample.rigidPoints??sample.points,[0,0]))<1e-6);
  assert.ok(Math.abs(a.distanceTo(peak)-b.distanceTo(peak))<1e-6);
  // The reverse folds tip outward slightly as the body gains depth.
  for(const side of [-1,1])assert.ok(point(i,t,75*side,-75*side).distanceTo(point(41,1,75*side,-75*side))<4);
 }
 assert.ok(previous>120&&previous<122,'keep the wings just above horizontal');
 const tips=point(44,1,75,75).add(point(44,1,-75,-75)).multiplyScalar(.5);
 assert.ok(tips.distanceTo(peak)>7&&tips.distanceTo(peak)<10);
});
test('the final pull opens the body and separates the back panels in three dimensions',()=>{
 const petal=75*(1-Math.SQRT1_2);
 const width=(i,t)=>point(i,t,petal,petal).distanceTo(point(i,t,-petal,-petal));
 assert.ok(width(41,1)<1e-6);
 let before=width(44,0);
 assert.ok(before<12);
 // Take a cross-section halfway up the back, away from the wings.
 const depth=t=>{
  const peak=point(44,t,0,0);
  const [a,b,c]=[[12,0],[0,12],[-12,0]].map(([u,v])=>point(44,t,u,v).sub(peak));
  return Math.abs(a.dot(b.cross(c)));
 };
 let volume=depth(0);
 for(let k=1;k<=24;k++){
  const t=k/24;
  assert.ok(width(44,t)>before&&depth(t)>volume);
  before=width(44,t);volume=depth(t);
 }
 assert.ok(before>16&&before<17&&volume>300);
 assert.ok(Math.abs(width(45,1)-before)<1e-6);
});
test('the neck and tail stay pressed together above their roots in the finished pose',()=>{
 const op=operations.at(-1),{points,rigidPoints}=sampleOperation(op,1);
 const axis=point(45,1,75,75).sub(point(45,1,-75,-75)).normalize();
 const peak=point(45,1,0,0);
 for(const side of [-1,1]){
  let checked=0;
  op.uv.forEach(([u,v],i)=>{
   if(side*(u-v)<112)return;
   const gap=points[i].clone().sub(peak).dot(axis);
   assert.ok(Math.abs(gap)<.1,'tip splayed open');
   const shift=points[i].clone().sub(rigidPoints[i]);
   assert.ok(shift.clone().cross(axis).length()<1e-6);
   if(shift.length()>.1)checked++;
  });
  assert.ok(checked>0);
 }
});
test('the shaped back opens into a broad continuous surface between the wing roots',()=>{
 const op=operations.at(-2);
 const seam=sampleOperation(op,0);
 assert.deepEqual(seam.points,seam.rigidPoints);
 const span=t=>{
  const {points}=sampleOperation(op,t);
  // Compare the two opposite ends of the same ring, excluding the centre.
  const ends=op.uv.flatMap(([u,v],i)=>Math.abs(u-v)<1e-6&&Math.abs(u)>9&&Math.abs(u)<10?[points[i]]:[]);
  assert.equal(ends.length,2);
  return ends[0].distanceTo(ends[1]);
 };
 assert.ok(span(0)<1e-6);
 assert.ok(span(.5)>14&&span(.5)<15);
 assert.ok(Math.abs(span(1)-29)<1e-6);
 const end=sampleOperation(op,1).points;
 assert.deepEqual(end,sampleOperation(operations.at(-1),0).points);
 for(const t of [.25,.5,.75,1]){
  const {points}=sampleOperation(op,t);
  for(const f of op.faces)assert.ok(area(...f.map(i=>points[i]))>1e-10,'collapsed surface');
 }
});
test('the final back rises to one peak with straight slopes and a fixed outer rim',()=>{
 const op=operations.at(-2),{points,rigidPoints}=sampleOperation(op,1);
 const centre=op.uv.findIndex(([u,v])=>u===0&&v===0);
 const up=points[centre].clone().sub(rigidPoints[centre]);
 assert.ok(Math.abs(up.length()-2.4)<1e-6);
 up.normalize();
 for(const side of [-1,1]){
  const ray=op.uv.flatMap(([u,v],i)=>Math.abs(u-v)<1e-6&&u*side>0&&u*side<10?[points[i]]:[]);
  assert.equal(ray.length,3);
  for(const p of ray){
   const slope=points[centre].clone().sub(p);
   const rise=slope.dot(up),run=slope.addScaledVector(up,-rise).length();
   assert.ok(Math.abs(rise/run-7.4/14.5)<1e-6);
  }
 }
});
test('each neck, tail and head reverse really opens a page before changing the tip',()=>{
 for(const start of [32,35,38]){
  const op=operations[start],a=sampleOperation(op,0).points,b=sampleOperation(op,.5).points;
  assert.ok(Math.max(...a.map((p,i)=>p.distanceTo(b[i])))>(start===35?2:10),`${op.id}: missing page opening`);
  const reverse=operations[start+1],mid=sampleOperation(reverse,.5).points;
  assert.ok(Math.max(...mid.map(p=>Math.abs(p.z)))>1,`${reverse.id}: no spatial reverse path`);
  const closed=sampleOperation(operations[start+2],1).points;
  assert.ok(closed.every(p=>Math.abs(p.z)<1e-6),`${op.id}: packet did not close`);
 }
});
test('completed neck, tail and wings occupy the correct distinct sides',()=>{
 const op=operations[40],points=sampleOperation(op,1).points;
 const tip=(u,v)=>points[op.uv.findIndex(p=>Math.abs(p[0]-u)<1e-7&&Math.abs(p[1]-v)<1e-7)];
 assert.ok(tip(75,-75).x< -20&&tip(75,-75).y>53,'beak must be above body and to the neck side');
 assert.ok(tip(-75,75).x>20&&tip(-75,75).y>53,'tail must rise on the opposite side');
 const centre=point(44,1,0,0);
 const a=point(44,1,75,75).sub(centre),b=point(44,1,-75,-75).sub(centre);
 assert.ok(a.normalize().dot(b.normalize())<-.85,'wings must open to opposite sides');
});
// A hinge resting on a flat layer can intersect that layer along the
// entire hinge edge. A transverse crossing requires both triangles to
// straddle each other's planes, not just one ray hitting a boundary.
function straddles(face,points,origin,normal){
 let above=false,below=false;
 for(const v of face){
  const d=normal.dot(points[v].clone().sub(origin));
  above ||= d>1e-7;
  below ||= d< -1e-7;
 }
 return above&&below;
}
test('kite, petal, narrowing and finishing steps have no transverse penetration at 31 interior samples',()=>{
 for(const op of operations.slice(12,-1))for(let k=1;k<32||k===32&&op===operations.at(-2);k++){
  const points=sampleOperation(op,k/32).points;
  const bounds=op.faces.map(f=>{const min=new Vector3(Infinity,Infinity,Infinity),max=new Vector3(-Infinity,-Infinity,-Infinity);f.forEach(i=>{min.min(points[i]);max.max(points[i]);});return{min,max};});
  const normals=op.faces.map(f=>points[f[1]].clone().sub(points[f[0]]).cross(points[f[2]].clone().sub(points[f[0]])).normalize());
  for(let a=0;a<op.faces.length;a++)for(let b=a+1;b<op.faces.length;b++){
   const aa=bounds[a],bb=bounds[b];if(['x','y','z'].some(axis=>aa.max[axis]<bb.min[axis]-1e-7||bb.max[axis]<aa.min[axis]-1e-7))continue;
   if(!straddles(op.faces[a],points,points[op.faces[b][0]],normals[b])||
      !straddles(op.faces[b],points,points[op.faces[a][0]],normals[a]))continue;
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

test('English lesson and controls retain the Japanese design text',()=>{
 const ui=['../index.html','../src/main.ts','../src/models.ts'].map(path=>readFileSync(new URL(path,import.meta.url),'utf8')).join(' ');
 assert.match(ui,/<html lang="en">/);
 assert.doesNotMatch(ui,/[가-힣]/);
 for(const word of ['折り鶴','一枚の紙から','折り紙のアトリエ','麻の葉','青海波','紙と、余白。'])assert.ok(ui.includes(word));
 for(const step of lessonSteps){
  assert.match(step.name,/^[A-Z]/);
  assert.match(step.detail,/^[A-Z]/);
  assert.doesNotMatch(step.name+step.detail,/[가-힣]/);
 }
});
