// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. https://www.aib.vote
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import {SCENERY_SITES,LOCAL_MODELS} from '../src/local-scenery-layout.ts';
import {CLEARINGS,ROUTE} from '../src/landscape.ts';
import {renderedTerrainHeight} from '../src/terrain-surface.ts';
import {woodlandRillGeometry} from '../src/woodland-rill.ts';
import {BALLOONS,BOATS,orbitAt} from '../src/life.ts';
import {SEA} from '../src/water-layout.ts';
import {auditSceneryScale} from '../scripts/audit-scenery-scale.mjs';

const BUILDINGS=SCENERY_SITES.filter(s=>s.model!=='tree');

test('every building keeps its measured size, stands on its ground and stays inside the disc that walking avoids',async()=>{
 const {report,group,chimneys}=await auditSceneryScale();group.updateMatrixWorld(true);
 assert.equal(report.placements.length,BUILDINGS.length);
 const models=group.children.filter(o=>o.name.startsWith('Supplied ')),path=new T.CatmullRomCurve3(ROUTE.map(p=>new T.Vector3(...p)),false,'centripetal');
 const flight=Array.from({length:2001},(_,j)=>path.getPointAt(j/2000));
 for(let i=0;i<BUILDINGS.length;i++){
  const site=BUILDINGS[i],result=report.placements[i],model=models[i],name=`${site.model} at ${site.x}, ${site.z}`;
  assert.equal(model.name,`Supplied ${site.model}`);
  assert.ok(Math.abs((site.axis==='x'?result.dimensions.width:result.dimensions.height)-site.size)<.00001);
  const bounds=new T.Box3().setFromObject(model,true);
  assert.ok(Math.abs(bounds.max.y-bounds.min.y-result.dimensions.height)<.00001);
  const foot=Math.min(1,result.dimensions.height*.05),v=new T.Vector3();
  model.traverse(o=>{if(!(o instanceof T.Mesh))return;const p=o.geometry.attributes.position;for(let j=0;j<p.count;j++){
   v.fromBufferAttribute(p,j).applyMatrix4(o.matrixWorld);const reach=Math.hypot(v.x-site.x,v.z-site.z);
   if(p.getY(j)<=foot){assert.ok(v.y-renderedTerrainHeight(v.x,v.z)>=-.081,`${name}: a foot enters the ground`);assert.ok(reach<=site.radius,`${name}: walls reach past the walking obstacle`);}
  }});
  for(const v of flight)if(Math.hypot(v.x-site.x,v.z-site.z)<site.radius+2)assert.ok(v.y>bounds.max.y+2,`Flight intersects ${name}`);
 }
 assert.equal(chimneys.length,BUILDINGS.filter(s=>s.kind==='home').length+group.children.filter(o=>o.name==='Cliff home').length);
});

test('the walking obstacles of the first village have not moved',()=>{
 // Radii measured from the first set of models; walking, landing and the flight path were tuned against them.
 const RADIUS={gazebo:4.417,bridge:5.978,home:7.645,castle:27.158} as const;
 for(const s of SCENERY_SITES)if(s.kind!=='blossom')assert.ok(Math.abs(s.radius-RADIUS[s.kind])<.001,`${s.kind} ${s.radius}`);
 for(let i=0;i<SCENERY_SITES.length;i++)for(let j=i+1;j<SCENERY_SITES.length;j++){const a=SCENERY_SITES[i],b=SCENERY_SITES[j];assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>a.radius+b.radius+1.5,`${a.model} and ${b.model} overlap`);}
});

test('cliff homes, balloons and boats stay clear of the guided flight, the ground and the shore',async()=>{
 const {group}=await auditSceneryScale();group.updateMatrixWorld(true);
 const path=new T.CatmullRomCurve3(ROUTE.map(p=>new T.Vector3(...p)),false,'centripetal'),flight=Array.from({length:1201},(_,j)=>path.getPointAt(j/1200)),at=new T.Vector3();
 for(const home of group.children.filter(o=>o.name==='Cliff home')){const c=new T.Box3().setFromObject(home).getCenter(new T.Vector3());for(const v of flight)assert.ok(v.distanceTo(c)>14,`Flight passes a cliff home at ${c.toArray()}`);assert.ok(c.y>SEA.level+4);}
 for(const o of BALLOONS)for(let i=0;i<96;i++){orbitAt(o,o.period*i/96,at);assert.ok(at.y-renderedTerrainHeight(at.x,at.z)>12,'a balloon touches the land');for(const v of flight)assert.ok(v.distanceTo(at)>o.size,'a balloon crosses the flight');}
 for(const o of BOATS)for(let i=0;i<96;i++){orbitAt(o,o.period*i/96,at);assert.ok(renderedTerrainHeight(at.x,at.z)<SEA.level-.4,'a boat runs aground');}
});

test('supplied landmarks leave landing pads open and the whole guided flight above their volumes',()=>{
 const path=new T.CatmullRomCurve3(ROUTE.map(p=>new T.Vector3(...p)),false,'centripetal');
 for(const s of SCENERY_SITES){
  assert.ok(renderedTerrainHeight(s.x,s.z)>10,`${s.model} must stand on land`);
  for(const c of CLEARINGS)assert.ok(Math.hypot(s.x-c.x,s.z-c.z)>s.radius+14,`${s.model} obstructs ${c.name}`);
  const height=s.model==='bridge'?s.size*.55:s.size,top=renderedTerrainHeight(s.x,s.z)+height+4;
  for(let i=0;i<=2000;i++){const p=path.getPointAt(i/2000);if(Math.hypot(p.x-s.x,p.z-s.z)<s.radius+2)assert.ok(p.y>top,`Flight intersects ${s.model}`);}
 }
});

test('prepared models are light, reference valid vertices and carry their own picture',()=>{
 let total=0,bytesTotal=0;
 for(const name of LOCAL_MODELS){
  const bytes=fs.readFileSync(new URL(`../public/assets/local/${name}.glb`,import.meta.url));bytesTotal+=bytes.length;
  assert.equal(bytes.readUInt32LE(0),0x46546c67);assert.equal(bytes.readUInt32LE(8),bytes.length);
  const length=bytes.readUInt32LE(12),j=JSON.parse(bytes.subarray(20,20+length).toString()),binary=bytes.subarray(28+length);
  assert.deepEqual(j.extensionsRequired,['EXT_texture_webp']);assert.ok(j.nodes.every((n:{name:string})=>n.name===name));
  for(const image of j.images){assert.equal(image.mimeType,'image/webp');const v=j.bufferViews[image.bufferView];assert.ok(v.byteOffset+v.byteLength<=binary.length);assert.equal(binary.subarray(v.byteOffset+8,v.byteOffset+12).toString(),'WEBP');}
  for(const m of j.meshes)for(const p of m.primitives){
   const a=j.accessors[p.indices],v=j.bufferViews[a.bufferView],count=j.accessors[p.attributes.POSITION].count,wide=a.componentType===5125?4:a.componentType===5123?2:1,start=(v.byteOffset??0)+(a.byteOffset??0);total+=a.count/3;
   for(let i=0;i<a.count;i++)assert.ok(binary.readUIntLE(start+i*wide,wide)<count,`${name} has invalid indices`);
  }
 }
 assert.ok(total<50000,`Scenery exceeds its shared-geometry budget: ${total}`);assert.ok(bytesTotal<4.5e6,`Scenery download grew to ${bytesTotal}`);
});

test('the shallow bridge stream faces upward and clears the terrain through every triangle interior',()=>{
 const g=woodlandRillGeometry(),p=g.attributes.position!,indices=g.index!;
 for(let i=0;i<indices.count;i+=3){const a=new T.Vector3().fromBufferAttribute(p,indices.getX(i)),b=new T.Vector3().fromBufferAttribute(p,indices.getX(i+1)),c=new T.Vector3().fromBufferAttribute(p,indices.getX(i+2));assert.ok(b.clone().sub(a).cross(c.clone().sub(a)).y>0);for(let u=0;u<=10;u++)for(let v=0;v<=10-u;v++){const q=a.clone().multiplyScalar(1-(u+v)/10).addScaledVector(b,u/10).addScaledVector(c,v/10);assert.ok(Math.abs(q.y-renderedTerrainHeight(q.x,q.z)-.12)<.00003);}}
 g.dispose();
});
