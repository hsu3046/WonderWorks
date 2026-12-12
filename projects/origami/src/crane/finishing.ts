// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Symmetric inside reverse folds on a shared sheet. No final-pose substitution.
import {Quaternion,Vector3} from 'three';
import type {Operation,LessonStep,LayerHint} from './lesson.ts';
export type Sample={points:Vector3[];hint?:LayerHint;rigidPoints?:Vector3[]};
interface Mesh{points:Vector3[];uv:[number,number][];faces:number[][];folds:number[]}
const epsilon=1e-7;
const smooth=(t:number)=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
const zAxis=new Vector3(0,0,1);
function copy(mesh:Mesh):Mesh{return{points:mesh.points.map(p=>p.clone()),uv:mesh.uv.map(p=>[...p]),faces:mesh.faces.map(f=>[...f]),folds:[...mesh.folds]};}
function split(mesh:Mesh,origin:Vector3,normal:Vector3){
 splitAt(mesh,i=>mesh.points[i]!.clone().sub(origin).dot(normal));
}
function splitAt(mesh:Mesh,distance:(i:number)=>number){
 const crossings=new Map<string,number>(),faces:number[][]=[];
 for(const face of mesh.faces){
  const distances=face.map(distance);
  if(!distances.some(d=>d>epsilon)||!distances.some(d=>d< -epsilon)){faces.push(face);continue;}
  const plus:number[]=[],minus:number[]=[];
  face.forEach((a,k)=>{
   const b=face[(k+1)%face.length]!,da=distances[k]!,db=distances[(k+1)%face.length]!;
   if(da>=-epsilon)plus.push(a);if(da<=epsilon)minus.push(a);
   if((da>epsilon&&db< -epsilon)||(da< -epsilon&&db>epsilon)){
    const key=[a,b].sort((a,b)=>a-b).join(':');let id=crossings.get(key);
    if(id===undefined){const t=da/(da-db);id=mesh.points.length;
     // A new point on a previously reversed edge inherits its packet.
     mesh.folds.push(mesh.folds[a]! & mesh.folds[b]!);
     mesh.points.push(mesh.points[a]!.clone().lerp(mesh.points[b]!,t));
     mesh.uv.push([mesh.uv[a]![0]+(mesh.uv[b]![0]-mesh.uv[a]![0])*t,mesh.uv[a]![1]+(mesh.uv[b]![1]-mesh.uv[a]![1])*t]);crossings.set(key,id);
    }plus.push(id);minus.push(id);
   }
  });
  for(const polygon of [plus,minus])for(let k=1;k<polygon.length-1;k++)faces.push([polygon[0]!,polygon[k]!,polygon[k+1]!]);
 }
 mesh.faces=faces;
}
function component(mesh:Mesh,eligible:Set<number>,seed:number,page?:{side:1|-1;barrier:(a:number,b:number)=>boolean}):Set<number>{
 const found=new Set<number>(),queue:number[]=[];
 // The diagonal u+v=0 separates the front and rear packets at the tip.
 mesh.faces.forEach((face,i)=>{
  if(!eligible.has(i)||!face.includes(seed))return;
  // Seed every ply on this side. The inner ply can meet the outer
  // one only at the tip once the diagonal transition is subdivided.
  if(page&&!face.some(j=>page.side*(mesh.uv[j]![0]+mesh.uv[j]![1])>epsilon))return;
  found.add(i);queue.push(i);
 });
 // Faces join along edges, never just a vertex at a crease intersection.
 const edgeFaces=new Map<string,number[]>();
 mesh.faces.forEach((f,i)=>{if(!eligible.has(i))return;f.forEach((a,j)=>{const b=f[(j+1)%f.length]!;if(page?.barrier(a,b))return;const key=[a,b].sort((a,b)=>a-b).join(':');edgeFaces.set(key,[...(edgeFaces.get(key)??[]),i]);});});
 for(let k=0;k<queue.length;k++){const f=mesh.faces[queue[k]!]!;
  f.forEach((a,j)=>{const key=[a,f[(j+1)%f.length]!].sort((a,b)=>a-b).join(':');for(const i of edgeFaces.get(key)??[])if(!found.has(i)){found.add(i);queue.push(i);}});
 }return found;
}
function corner(mesh:Mesh,u:number,v:number){const id=mesh.uv.findIndex(p=>Math.abs(p[0]-u)<epsilon&&Math.abs(p[1]-v)<epsilon);if(id<0)throw Error('Sheet corner not found.');return id;}
export function createFinishing(start:Operation,offset:number){
 let mesh:Mesh={points:start.startPositionsMm!.map(p=>new Vector3(...p)),uv:start.uv.map(p=>[...p]),faces:start.faces.map(f=>[...f]),folds:start.uv.map(()=>0)};
 const operations:Operation[]=[],steps:LessonStep[]=[],samplers=new Map<string,(t:number)=>Sample>();
 const records:{id:string;type:string;materialTip:[number,number];moving:number[];openWidth:number}[]=[];
 function add(name:string,detail:string,shape:Mesh,sampler:(t:number)=>Vector3[],type:string,guide?:Set<number>,shapeBack?:(points:Vector3[],t:number)=>Vector3[]){
  const id=`finish-${operations.length+1}`;
  // Every step carries the exact shared mesh at its own crease refinement.
  const op:Operation={id,kind:'custom',uv:shape.uv,faces:shape.faces,durationMs:3000,movingFaces:guide?[...guide]:undefined};
  const sample=(t:number):Sample=>{
   const f=smooth(t),points=sampler(f);
   return shapeBack?{points:shapeBack(points,f),rigidPoints:points}:{points};
  };
  operations.push(op);steps.push({name,detail,operation:offset+operations.length-1,from:0,to:1,approximate:type==='inflate'});samplers.set(id,sample);
  mesh={...copy(shape),points:sampler(1)};return{id,type};
 }
 const hinges:{pivot:Vector3;normal:Vector3;bit:number}[]=[];
 function reverse(label:string,tipUV:[number,number],pivot:Vector3,foldDirection:Vector3,bookDirection:Vector3,beak=false){
  const foldNormal=new Vector3(-foldDirection.y,foldDirection.x,0).normalize();
  const bookAxis=bookDirection.clone().normalize(),bookNormal=new Vector3(-bookAxis.y,bookAxis.x,0);
  split(mesh,pivot,foldNormal);split(mesh,pivot,bookNormal);
  // A short diagonal fold on each side lets the beak open locally.
  // The rest of the neck and the wings stay on the table.
  const run=3.5;
  const anchor=beak?pivot.clone().addScaledVector(bookAxis,-20):pivot;
  if(beak){
   split(mesh,anchor,bookAxis);
   split(mesh,anchor,bookAxis.clone().addScaledVector(bookNormal,-run));
  }
  const tip=corner(mesh,...tipUV),tipSide=Math.sign(mesh.points[tip]!.clone().sub(pivot).dot(foldNormal));
  const eligible=new Set(mesh.faces.map((f,i)=>f.some(v=>mesh.points[v]!.clone().sub(pivot).dot(foldNormal)*tipSide>epsilon)?i:-1).filter(i=>i>=0));
  const selected=component(mesh,eligible,tip),moving=new Set([...selected].flatMap(i=>mesh.faces[i]!));
  if(!moving.has(tip))throw Error('No layers found for the reverse fold.');
  const bit=1<<hinges.length;
  hinges.push({pivot,normal:foldNormal,bit});
  for(const i of moving)mesh.folds[i]=mesh.folds[i]!|bit;
  const base=copy(mesh);
  const tipFace=base.faces.find(face=>face.includes(tip)&&face.some(v=>Math.abs(base.points[v]!.clone().sub(pivot).dot(bookNormal))>epsilon))!;
  const offAxis=tipFace.find(v=>Math.abs(base.points[v]!.clone().sub(pivot).dot(bookNormal))>epsilon)!;
  const bookSign=Math.sign(base.points[offAxis]!.clone().sub(pivot).dot(bookNormal));
  const bookEligible=new Set(base.faces.flatMap((face,i)=>{
   const local=face.map(v=>base.points[v]!.clone().sub(anchor));
   if(beak&&!local.some(p=>p.dot(bookAxis)>epsilon))return [];
   return local.some(p=>bookSign*p.dot(bookNormal)>epsilon)?[i]:[];
  }));
  // The two halves open away from the paper plane by equal angles.
  // Moving only one face would sweep the tip through the viewer instead
  // of out to the side. Exclude the opposite leg at the common centre seam.
  const onAxis=(v:number)=>Math.abs(base.points[v]!.clone().sub(pivot).dot(bookNormal))<epsilon;
  function page(side:1|-1){
   const faces=component(base,bookEligible,tip,{side,barrier:(a,b)=>onAxis(a)&&onAxis(b)});
   if(!faces.size)throw Error('Missing layer at the reverse fold.');
   return new Set([...faces].flatMap(i=>base.faces[i]!));
  }
  const front=page(1),back=page(-1);
  const rayA=foldDirection.clone().normalize();
  function evaluate(angle:number,inside:boolean){
   const tilt=angle*bookSign/2;
   // In the small triangular transition the outer edge stays fixed.
   // Solve run*sin(bend) + cos(tilt)*cos(bend) = 1 so the diagonal
   // meets the rotating tip exactly. The two pages share a single spine.
   const sine=Math.sin(tilt),cosine=Math.cos(tilt);
   const bend=beak?2*Math.atan((1-cosine)/(run+Math.sqrt(run*run-sine*sine))):0;
   const spine=bookAxis.clone().applyAxisAngle(zAxis,bend);
   const acrossSpine=bookNormal.clone().applyAxisAngle(zAxis,bend);
   const hinge=pivot.clone().sub(anchor).applyAxisAngle(zAxis,bend).add(anchor);
   const out=base.points.map((p,i)=>{
    const side=front.has(i)?1:back.has(i)?-1:0;
    if(!side)return p.clone();
    if(!beak)return p.clone().sub(pivot).applyAxisAngle(bookAxis,side*tilt).add(pivot);
    const local=p.clone().sub(anchor),height=local.dot(bookAxis),width=local.dot(bookNormal);
    if(height<run*width){
     const rise=height*(Math.cos(bend)-Math.sin(bend)*cosine/run);
     return anchor.clone().addScaledVector(bookAxis,rise).addScaledVector(bookNormal,width)
      .addScaledVector(zAxis,side*sine*height/run);
    }
    return anchor.clone().addScaledVector(spine,height).addScaledVector(acrossSpine,width*cosine)
     .addScaledVector(zAxis,side*sine*width);
   });
   if(inside){
    // Both hinge rays lie in the plane of the mean ray and the Z axis.
    // Reflect the inner flap in that plane. This also covers the two
    // flat limits without a cross product of nearly coincident rays.
    const along=rayA.dot(bookAxis),across=rayA.dot(bookNormal)*Math.cos(tilt);
    const normal=spine.clone().multiplyScalar(across).addScaledVector(acrossSpine,-along).normalize();
    for(const i of moving){const p=out[i]!;p.addScaledVector(normal,-2*p.clone().sub(hinge).dot(normal));}
   }
   return out;
  }
  // Equal changes in page angle exaggerate motion at full opening.
  // Parameterize the turn by the actual angle swept by the tip instead.
  const ratio=Math.abs(rayA.dot(bookAxis)/rayA.dot(bookNormal));
  const sweep=(fraction:number)=>fraction>=1?0:2*Math.acos(Math.min(1,ratio*Math.tan(fraction*Math.atan(1/ratio))));
  const open=beak?'Gently separate the two layers at the tip of the neck.':
   bookSign>0?'Separate the two layers of the lower left point. Leave the right point down.':
   'Open the two layers of the lower right point. Keep the head still.';
  const r=add(`${label} · Open`,open,base,t=>evaluate(Math.PI*t,false),'open');
  records.push({...r,materialTip:tipUV,moving:[...moving],openWidth:Math.PI});
  add(`${label} · Reverse`,beak?'Push the tip down between the layers to form the beak.':
   bookSign>0?'Swing the left point out and up between the layers. Reverse its centre crease.':
   'Swing the right point out and up between the layers to form the tail.',base,t=>evaluate(sweep(.75*t),true),'reverse',selected);
  add(`${label} · Close`,beak?'Pinch both sides of the neck to hold the beak in place.':
   'Bring the layers together and press the new crease at the base.',base,t=>evaluate(sweep(.75+.25*t),true),'close');
 }
 // 150 mm paper: root just below the narrowed packets, preserving the shared body.
 const root=20;
 reverse('Neck',[75,-75],new Vector3(0,root,0),new Vector3(1,.30,0),new Vector3(0,1,0));
 // The beak is a small inside reverse fold on the SAME material tip as the neck.
 const neckTip=mesh.points[corner(mesh,75,-75)]!.clone(),neckRoot=new Vector3(0,root,0);
 const direction=neckTip.clone().sub(neckRoot).normalize();
 const headRoot=neckTip.clone().lerp(neckRoot,.20);
 const desired=new Vector3(-1,-.28,0).normalize();
 // Reflection of the tip direction about this bisector aims the beak down and out.
 const headHinge=direction.clone().add(desired).normalize();
 reverse('Beak',[75,-75],headRoot,headHinge,direction,true);
 reverse('Tail',[-75,75],new Vector3(0,root,0),new Vector3(1,-.32,0),new Vector3(0,1,0));

 // Two extra rulings per packet keep the taper piecewise planar. Without
 // them coincident plies with different triangulations cut into each other.
 const pinchHeight=50;
 const remaining=(i:number)=>mesh.folds[i]?pinchHeight-mesh.points[i]!.y:pinchHeight;
 splitAt(mesh,remaining);
 splitAt(mesh,i=>{
  const bit=mesh.folds[i]!;
  if(!bit)return -pinchHeight;
  const h=hinges[bit&1?0:2]!,p=mesh.points[i]!;
  const run=p.x-2*h.normal.x*p.clone().sub(h.pivot).dot(h.normal);
  return Math.abs(run)-remaining(i);
 });

 // Hinge at the shoulders where the narrowing crease meets the body.
 // The centre of the original sheet is the peak of the back, not the hinge.
 const shoulders=mesh.points.filter((_,i)=>mesh.uv[i]![0]>0&&Math.abs(mesh.uv[i]![1])<epsilon);
 const shoulder=shoulders.sort((a,b)=>Math.abs(b.x)-Math.abs(a.x))[0];
 if(!shoulder)throw Error('Wing shoulder not found.');
 const origin=new Vector3(0,shoulder.y,0),axis=new Vector3(1,0,0);
 // Each wing bends along a shallow V. As the two packets part, the
 // hinge rays stay in a single plane and the wing rotates about both.
 // The reverse V below the shoulders bounds two pockets on the
 // original petal folds. Opening these pushes the body out on both sides.
 const slope=.42,rise=.95;
 for(const side of [-1,1]){
  split(mesh,origin,new Vector3(side*slope,1,0));
  split(mesh,origin,new Vector3(side,rise,0));
 }
 const apex=mesh.points[corner(mesh,0,0)]!.y;
 const clearance=(i:number)=>mesh.points[i]!.y-origin.y-slope*Math.abs(mesh.points[i]!.x);
 const aboveShoulders=()=>new Set(mesh.faces.flatMap((f,i)=>f.some(j=>clearance(j)>epsilon)?[i]:[]));
 const active=aboveShoulders();
 // Isolate the material around the centre of the square. The two wings
 // overlap it in the flat pose but belong to distinct connected regions.
 const peak=corner(mesh,0,0);
 const cap=component(mesh,active,peak);
 // Subdivide only the crown. Each ray uses the same material/position
 // ratio so the refinement is invisible while the bird is still flat.
 const ring:{x:number;z:number;r:number}[]=[];
 const sidePanels:number[][]=Array.from({length:8},()=>[]);
 const refined=mesh.faces.filter((_,i)=>!cap.has(i));
 const inner=new Map<number,number[]>();
 function spoke(i:number){
  if(inner.has(i))return inner.get(i)!;
  const [u,v]=mesh.uv[i]!;
  const x=(v-u)*Math.SQRT1_2,z=(u+v)*Math.SQRT1_2;
  const half=Math.max(Math.abs(x),Math.abs(z));
  const ids=[i];
  for(const r of [.79,.55,.29]){
   const index=mesh.uv.length;
   mesh.uv.push([u*r,v*r]);mesh.folds.push(0);
   mesh.points.push(mesh.points[peak]!.clone().lerp(mesh.points[i]!,r));
   ring[index]={x:x/half,z:z/half,r:r/.79};
   ids.push(index);
  }
  inner.set(i,ids);
  return ids;
 }
 ring[peak]={x:0,z:0,r:0};
 for(const fi of cap){
  const face=mesh.faces[fi]!;
  for(let k=0;k<3;k++){
   const a=face[k]!,b=face[(k+1)%3]!;
   if(Math.abs(clearance(a))>epsilon||Math.abs(clearance(b))>epsilon)continue;
   const l=spoke(a),r=spoke(b);
   for(let j=0;j<l.length-1;j++){
    if(j===0){
     // Keep the eight facets distinct but shade each flexible side as
     // one sheet, independent of how its long quads are triangulated.
     const u=mesh.uv[a]![0]+mesh.uv[b]![0],v=mesh.uv[a]![1]+mesh.uv[b]![1];
     const sector=Math.floor((Math.atan2(v,u)+Math.PI)*4/Math.PI);
     sidePanels[sector]!.push(refined.length,refined.length+1);
    }
    // Mirror the diagonals on adjacent sectors to keep the two sides
    // of a shared crease from crossing as the crown opens.
    if(Math.abs(mesh.points[a]!.x)<Math.abs(mesh.points[b]!.x)){
     refined.push([l[j]!,r[j]!,r[j+1]!],[l[j]!,r[j+1]!,l[j+1]!]);
    }else refined.push([l[j]!,r[j]!,l[j+1]!],[r[j]!,r[j+1]!,l[j+1]!]);
   }
   refined.push([l.at(-1)!,r.at(-1)!,peak]);
  }
 }
 // Remove interior vertices superseded by the concentric rings.
 const ids=[...new Set(refined.flat())];
 const map=new Map(ids.map((v,i)=>[v,i]));
 const panel=ids.map(i=>ring[i]);
 mesh={
  points:ids.map(i=>mesh.points[i]!),uv:ids.map(i=>mesh.uv[i]!),folds:ids.map(i=>mesh.folds[i]!),
  faces:refined.map(f=>f.map(i=>map.get(i)!))
 };
 const above=aboveShoulders();
 const middle=new Set(mesh.faces.flatMap((face,i)=>face.some(v=>{
  const p=mesh.points[v]!;
  return (origin.y-p.y)*rise>Math.abs(p.x)+epsilon;
 })?[i]:[]));
 const wings=copy(mesh);
 const petal=75*(1-Math.SQRT1_2);
 function packet(region:Set<number>,diagonal:number){
  const selected=component(wings,region,corner(wings,diagonal,diagonal));
  if(!selected.size)throw Error('Missing layer at the wing root.');
  return new Set([...selected].flatMap(i=>wings.faces[i]!));
 }
 const near=packet(middle,petal),far=packet(middle,-petal);
 const front=packet(above,75),back=packet(above,-75);
 // Turn the still-folded bird first so neither wing hides the other.
 const pose=new Quaternion().setFromAxisAngle(axis,-Math.PI*.14)
  .multiply(new Quaternion().setFromAxisAngle(zAxis,-Math.PI*.21))
  .multiply(new Quaternion().setFromAxisAngle(axis,Math.PI/2));
 add('Turn the crane','Turn the crane upright so you can see both folded wings.',wings,t=>{
  const rotation=new Quaternion().slerp(pose,t);
  return wings.points.map(p=>p.clone().sub(origin).applyQuaternion(rotation).add(origin));
 },'presentation');
 // Recover each vertex in the flat bird base once. When the packets
 // open, carry each inside reverse fold along with its parent crease.
 const reflect=(p:Vector3,pivot:Vector3,normal:Vector3)=>
  p.addScaledVector(normal,-2*p.clone().sub(pivot).dot(normal));
 const undo=[...hinges].reverse();
 const base=wings.points.map((p,i)=>{
  const q=p.clone();
  for(const h of undo)if(wings.folds[i]!&h.bit)reflect(q,h.pivot,h.normal);
  return q;
 });
 function spread(angle:number){
  // The two wing hinge rays span a plane tilted by half the wing
  // angle. Solve for the packet opening, keeping the crease lengths fixed.
  const sine=slope*Math.tan(angle/2),cosine=Math.sqrt(1-sine*sine);
  const opened:typeof hinges=[];
  for(const hinge of hinges){
   // The beak sits on the reversed neck. Transport its axis through
   // the neck fold before computing the reflection in the open pose.
   const parent=hinge===hinges[1]?hinges[0]:undefined;
   function transport(q:Vector3){
    if(parent)reflect(q,parent.pivot,parent.normal);
    q.x*=cosine;
    if(parent)reflect(q,opened[0]!.pivot,opened[0]!.normal);
    return q;
   }
   const pivot=transport(hinge.pivot.clone());
   const ray=transport(hinge.pivot.clone().add(new Vector3(hinge.normal.y,-hinge.normal.x,0))).sub(pivot);
   opened.push({pivot,normal:new Vector3(-ray.y,ray.x,0).normalize(),bit:hinge.bit});
  }
  const wingPlane=new Vector3(0,-sine,slope).normalize();
  const otherPlane=wingPlane.clone().setZ(-wingPlane.z);
  const nearPlane=new Vector3(0,rise*sine,1).normalize();
  const farPlane=new Vector3(0,rise*sine,-1).normalize();
  return base.map((p,i)=>{
   const [u,v]=wings.uv[i]!;
   const q=new Vector3(p.x*cosine,p.y,Math.sign(u+v)*Math.abs(p.x)*sine);
   for(const h of opened)if(wings.folds[i]!&h.bit)reflect(q,h.pivot,h.normal);
   if(near.has(i))reflect(q,origin,nearPlane);
   if(far.has(i))reflect(q,origin,farPlane);
   if(front.has(i))reflect(q,origin,wingPlane);
   if(back.has(i))reflect(q,origin,otherPlane);
   return q.sub(origin).applyQuaternion(pose).add(origin);
  });
 }
 // The final gentle pull rounds the back. This local surface is an
 // approximation of flexible paper, separate from the rigid crease
 // solution. Keep the rim fixed and taper the two ends around the neck
 // and tail. Dimensions in mm for a 150 mm square.
 const profile=panel.map(section=>{
  if(!section)return;
  const {r,x,z}=section;
  const width=10+3.3*Math.abs(z);
  // A straight slope into the centre keeps a distinct peak. Only the
  // interior rises, leaving the wing roots and the rim at their old height.
  const height=apex+2.4*(1-r)-r*(5+2.2*Math.abs(x*z));
  return new Vector3(x*r*width,height,z*r*14.5).sub(origin).applyQuaternion(pose).add(origin);
 });
 // A wing pull opens the shoulder pockets, but the distal reverse folds
 // are still pressed together. Pinch symmetrically about the bird's plane.
 const lateral=zAxis.clone().applyQuaternion(pose);
 const pinch=wings.points.map((p,i)=>wings.folds[i]&&Math.abs(base[i]!.x)>epsilon
  ?.98*Math.max(0,1-Math.max(0,pinchHeight-p.y)/Math.abs(base[i]!.x)):0);
 function inflate(points:Vector3[],t:number){
  return points.map((p,i)=>{
   if(profile[i])return p.clone().lerp(profile[i]!,t);
   if(!pinch[i])return p;
   const depth=p.clone().sub(origin).dot(lateral);
   return p.clone().addScaledVector(lateral,-depth*pinch[i]!*t);
  });
 }
 // Stop a little above horizontal so the wings retain a shallow V.
 const wingAngle=1.42;
 add('Separate the wings','Hold the two broad points above the body. Ease one forward and one back.',wings,t=>spread(.52*t),'wing');
 add('Spread the wings','Lower both wings evenly, holding them close to the shoulders.',wings,t=>spread(.52+.52*t),'wing');
 add('Puff up the back','Gently pull the wings apart near their bases. Let the folded back open out between them.',wings,t=>spread(1.04+(wingAngle-1.04)*t),'inflate',undefined,inflate);
 const final=copy(mesh);add('Finished crane','Rotate the crane to inspect the beak, the tail and the folds beneath the wings.',final,()=>final.points.map(p=>p.clone()),'hold',undefined,points=>inflate(points,1));
 for(const op of operations.slice(-2))op.sidePanels=sidePanels;
 return{operations,steps,samplers,records};
}
