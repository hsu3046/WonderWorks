// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. https://www.aib.vote
import * as T from 'three';
import {CLIMB_TRUNK,RUN_BRANCH,TOP_BRANCH,terrainHeight} from './landscape.ts';
import type {Coordinate} from './squirrel-rig.ts';
import {crownGeometry} from './forest.ts';
import {batchStaticMeshes} from './world-batches.ts';

/** Whole repeats of the bark picture around a limb, about four metres each on the trunk. */
const barkTurns=(radius:number)=>Math.max(1,Math.round(Math.PI*2*radius/4.4));
function curvedBranch(points:ReadonlyArray<Coordinate>,r0:number,r1:number,material:T.Material){
  const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),length=path.getLength(),rings=Math.max(12,Math.ceil(length*2)),sides=12,frames=path.computeFrenetFrames(rings,false);
  const p:number[]=[],uv:number[]=[],index:number[]=[],center=new T.Vector3(),v=new T.Vector3(),turns=barkTurns(r0),tile=Math.PI*2*r0/turns;
  for(let i=0;i<=rings;i++){
    const t=i/rings,r=T.MathUtils.lerp(r0,r1,t);path.getPointAt(t,center);
    for(let j=0;j<=sides;j++){
      const a=j/sides*Math.PI*2;v.copy(center).addScaledVector(frames.normals[i]!,Math.cos(a)*r).addScaledVector(frames.binormals[i]!,Math.sin(a)*r*.94);
      p.push(v.x,v.y,v.z);uv.push(j/sides*turns,t*length/tile);
      if(i<rings&&j<sides){const q=i*(sides+1)+j,b=q+sides+1;index.push(q,q+1,b,b,q+1,b+1);}
    }
  }
  const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(p,3));geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geometry.setIndex(index);geometry.computeVertexNormals();
  return new T.Mesh(geometry,material);
}
interface Beam {a:Coordinate|readonly [number,number,number];b:Coordinate|readonly [number,number,number];rootRadius:number;tipRadius:number;from?:number}
/**
 * A limb that the paws hold on to. Between `a` and `b` it is exactly the straight, tapering beam that the squirrel's
 * path is computed from. What bends before it (`root`) and after it (`tip`) belongs to the same skin, so that no ring
 * of bark ends in plain sight. The root may take over part of the beam, up to `from`, where no paw stands.
 */
function beamLimb(beam:Beam,material:T.Material,root:{path:(start:T.Vector3,axis:T.Vector3)=>T.Curve<T.Vector3>;share?:number;radius:number;swell:number},tip:{bend:Coordinate;end:Coordinate}){
  const foot=new T.Vector3(...beam.a),b=new T.Vector3(...beam.b),axis=b.clone().sub(foot),whole=axis.length(),taper=(beam.tipRadius-beam.rootRadius)/whole,from=beam.from??0;axis.normalize();
  const a=foot.clone().addScaledVector(axis,whole*from),radius=beam.rootRadius+taper*whole*from,straight=whole*(1-from);
  const rings:Array<{at:T.Vector3;along:T.Vector3;radius:number;taper:number}>=[],sides=32,below=48,path=root.path(a,axis),share=root.share??1;
  // A closed end, deep inside the wood.
  rings.push({at:path.getPoint(0),along:path.getTangent(0),radius:0,taper:0});
  for(let i=0;i<below;i++){const t=i/below*share;rings.push({at:path.getPoint(t),along:path.getTangent(t),radius:radius+(root.radius-radius)*(1-i/below)**root.swell,taper:0});}
  const steps=Math.max(8,Math.ceil(straight/1.75));
  for(let i=0;i<=steps;i++)rings.push({at:a.clone().addScaledVector(axis,straight*i/steps),along:axis,radius:T.MathUtils.lerp(radius,beam.tipRadius,i/steps),taper});
  // The bend leaves the beam in the beam's own direction.
  const end=new T.Vector3(...tip.end),onward=new T.CubicBezierCurve3(b,b.clone().addScaledVector(axis,b.distanceTo(end)*.4),new T.Vector3(...tip.bend),end),length=onward.getLength(),beyond=Math.max(12,Math.ceil(length*3)),thin=.025;
  for(let i=1;i<=beyond;i++)rings.push({at:onward.getPointAt(i/beyond),along:onward.getTangentAt(i/beyond),radius:T.MathUtils.lerp(beam.tipRadius,thin,i/beyond),taper:(thin-beam.tipRadius)/length});
  const p:number[]=[],n:number[]=[],uv:number[]=[],index:number[]=[],turns=barkTurns(beam.rootRadius),tile=Math.PI*2*beam.rootRadius/turns,normal=new T.Vector3(1,0,0),binormal=new T.Vector3(),out=new T.Vector3(),shade=new T.Vector3();let run=0;
  rings.forEach((ring,i)=>{
    if(i)run+=ring.at.distanceTo(rings[i-1]!.at);
    normal.addScaledVector(ring.along,-normal.dot(ring.along)).normalize();binormal.crossVectors(ring.along,normal);
    for(let j=0;j<=sides;j++){
      const a=j/sides*Math.PI*2;out.copy(normal).multiplyScalar(Math.cos(a)).addScaledVector(binormal,Math.sin(a));shade.copy(out).addScaledVector(ring.along,-ring.taper).normalize();
      p.push(ring.at.x+out.x*ring.radius,ring.at.y+out.y*ring.radius,ring.at.z+out.z*ring.radius);n.push(shade.x,shade.y,shade.z);uv.push(j/sides*turns,run/tile);
      if(i<rings.length-1&&j<sides){const q=i*(sides+1)+j,b=q+sides+1;index.push(q,q+1,b,b,q+1,b+1);}
    }
  });
  const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(p,3));geometry.setAttribute('normal',new T.Float32BufferAttribute(n,3));geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geometry.setIndex(index);
  return new T.Mesh(geometry,material);
}

/** A curve that rises inside the trunk, leaves it at a slant and arrives in the direction of the beam. */
const bendFrom=(within:Coordinate,through:Coordinate,ease:number)=>(start:T.Vector3,axis:T.Vector3)=>new T.CubicBezierCurve3(new T.Vector3(...within),new T.Vector3(...through),start.clone().addScaledVector(axis,-ease),start);

/** Seven roots that leave the trunk, lie along the turf and end below it. */
export const OAK_ROOTS:readonly Coordinate[][]=Array.from({length:7},(_,i)=>{
  const a=i/7*Math.PI*2,c=Math.cos(a),s=Math.sin(a);
  return ([[2.9,1.5],[4.6,.25],[6.4,-.12],[8.6,-.75]] as const).map(([far,up]):Coordinate=>{const x=-11+c*far,z=69+s*far;return [x,terrainHeight(x,z)+up,z];});
});
export function createHeroTree(material:T.Material,foliage:T.Material){
  const tree=new T.Group(),wood=new T.Group();wood.name='Continuous oak limbs';tree.add(wood);
  const runTip:Coordinate=[7,83.7,61],topTip:Coordinate=[-6.8,107.2,54.2],leader:Coordinate=[-15.9,109.7,65.4];
  wood.add(beamLimb(CLIMB_TRUNK,material,{path:(foot,axis)=>new T.CatmullRomCurve3([[-11,55,69],[-11.5,63,67.9],[-12.1,72,65.9]].map(p=>new T.Vector3(...p as [number,number,number])).concat(foot,foot.clone().addScaledVector(axis,6))),share:.75,radius:2.9,swell:1},{bend:[-12.6,109.2,64.6],end:leader}),
    // Both boughs grow out of the trunk at a slant, from below, and only then level out under the paws.
    beamLimb(RUN_BRANCH,material,{path:bendFrom([-11.9,68.5,66.6],[-11,73.5,65.9],3.6),radius:2.3,swell:1.15},{bend:[6,80.4,61.5],end:runTip}),
    beamLimb(TOP_BRANCH,material,{path:bendFrom([-10.63,102.7,64],[-10.5,104.8,63.5],.9),radius:.7,swell:1.4},{bend:[-7.5,107.2,54.9],end:topTip}));
  const boughs:Array<{points:Coordinate[];r:number}>= [
    {points:[[-12,80,65],[-18,82,70],[-24,86,75],[-29,92,78]],r:1.35},
    {points:[[-11.6,85.5,64.7],[-16,87,59],[-20,91,52],[-22,96,49]],r:1.12},
    {points:[[-11.4,89,64.5],[-11,91,72],[-2,95,77],[6,99,78]],r:.92},
    {points:[[-10.9,97,64.2],[-16,99,67],[-20,102,71],[-23,103,73]],r:.66},
    {points:[[-10.8,99,64],[-14,100.6,58],[-18,103,53],[-21,104,50]],r:.58},
  ];
  const crowns:Array<{point:Coordinate;size:number}>=[{point:leader,size:4.6}];
  // Fork away from the climbing side, leaving the launch and the camera path clear.
  for(const points of [
    [[-11.1,107.6,63.8],[-13,108.2,62.6],[-14.3,109,61.3]],
    [[-9,106.7,58.5],[-10.7,106.4,57.6],[-11.8,107.4,56.4]],
    [[-.5,78.98,64.1],[1.1,79.2,61.7],[4.5,79.9,59.2]],
    [[1.1,79.2,61.7],[2,80.2,62.1],[4.2,80.2,61.7]]
  ] as Coordinate[][]){
    wood.add(curvedBranch(points,.2,.017,material));
    crowns.push({point:points.at(-1)!,size:3.1});
  }
  boughs.forEach(branch=>{
    wood.add(curvedBranch(branch.points,branch.r,.025,material));
    const end=branch.points.at(-1)!;crowns.push({point:end,size:6.8});
    const root=new T.Vector3(...branch.points[2]!);
    for(let twig=0;twig<3;twig++){
      const sign=twig%2?1:-1,tip=root.clone().add(new T.Vector3(sign*(2.4+twig),2.7+twig*.25,-3+twig*2.6));
      wood.add(curvedBranch([root.toArray() as Coordinate,root.clone().lerp(tip,.6).add(new T.Vector3(0,-.35,0)).toArray() as Coordinate,tip.toArray() as Coordinate],branch.r*.24,.012,material));
      crowns.push({point:tip.toArray() as Coordinate,size:4.8});
    }
  });
  crowns.push({point:runTip,size:2.5},{point:topTip,size:2.8});
  for(const root of OAK_ROOTS)wood.add(curvedBranch([[-11,59,69],...root],1.4,.10,material));
  batchStaticMeshes(wood);
  // Each twig ends in a round puff of leaves that shares one light, instead of separate leaf planes.
  const shapes=[0,1,2].map(k=>crownGeometry([[0,0,0,.42],[.44,-.06,.10,.29],[-.42,.00,-.14,.31],[.07,.20,-.32,.27],[-.10,-.05,.42,.28],[.22,.24,.16,.24]],22,140+k,1,.70)),dummy=new T.Object3D(),greens=[[.62,.66,.13],[.74,.70,.14],[.52,.60,.12],[.95,.74,.17]];
  shapes.forEach((geometry,k)=>{
    const mine=crowns.filter((_,i)=>i%shapes.length===k),leaves=new T.InstancedMesh(geometry,foliage,mine.length);
    mine.forEach((c,i)=>{dummy.position.set(...c.point);dummy.rotation.set(0,(i*3+k)*.83,0);dummy.scale.set(c.size*.92,c.size*.62,c.size*.80);dummy.updateMatrix();leaves.setMatrixAt(i,dummy.matrix);const g=greens[(i+k)%greens.length]!;leaves.setColorAt(i,new T.Color().setRGB(g[0]!,g[1]!,g[2]!,T.LinearSRGBColorSpace));});
    leaves.castShadow=true;leaves.receiveShadow=true;leaves.name='Oak crown';leaves.computeBoundingSphere();tree.add(leaves);
  });
  return tree;
}
