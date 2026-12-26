// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. https://www.aib.vote
import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {batchStaticMeshes} from '../src/world-batches.ts';
import {createStand,firGeometry,type Tree} from '../src/forest.ts';
import {bodyShade,castShadow,liftShadow,SHADOW,shadowFall} from '../src/shade.ts';
import {inAir,mood,setMood} from '../src/mood.ts';
import {lit} from '../src/local-scenery.ts';
import {createGroundDetailLOD} from '../src/prop-lod.ts';

test('static material batching preserves the world bounds and triangles of transformed architecture',()=>{
  const group=new T.Group(),a=new T.MeshStandardMaterial(),b=new T.MeshStandardMaterial();group.position.set(13,4,-22);group.rotation.y=.6;
  for(let i=0;i<3;i++){const sub=new T.Group();sub.position.set(i*5,i,0);sub.rotation.y=i*.3;const box=new T.Mesh(new T.BoxGeometry(2,4,3),i===2?b:a);box.position.z=3;sub.add(box);group.add(sub);}
  // Precise vertex bounds avoid conservative AABB inflation when rotated meshes are merged.
  group.updateMatrixWorld(true);const before=new T.Box3().setFromObject(group,true);let triangles=0;group.traverse(o=>{if(o instanceof T.Mesh)triangles+=o.geometry.index!.count/3;});
  batchStaticMeshes(group);group.updateMatrixWorld(true);const after=new T.Box3().setFromObject(group,true);
  assert.ok(before.min.distanceTo(after.min)<1e-6&&before.max.distanceTo(after.max)<1e-6);assert.equal(group.children.length,2);
  assert.equal(group.children.reduce((sum,o)=>sum+(o as T.Mesh).geometry.index!.count/3,0),triangles);
});

test('ground details cull with hysteresis and restore their authored transforms',()=>{
  const mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial(),3),a=new T.Matrix4().makeTranslation(0,0,0),b=new T.Matrix4().makeTranslation(120,0,0);
  mesh.setMatrixAt(0,a);mesh.setMatrixAt(1,b);mesh.setMatrixAt(2,new T.Matrix4().makeScale(0,0,0));const update=createGroundDetailLOD(mesh),camera=new T.Vector3(),matrix=new T.Matrix4();
  update(camera);assert.equal(mesh.count,1);const version=mesh.instanceMatrix.version;
  update(camera.set(10,0,0));assert.equal(mesh.instanceMatrix.version,version);
  update(camera.set(45,0,0));assert.equal(mesh.count,1);
  update(camera.set(50,0,0));assert.equal(mesh.count,0);
  update(camera.set(45,0,0));assert.equal(mesh.count,0);
  update(camera.set(120,0,0));assert.equal(mesh.count,1);mesh.getMatrixAt(0,matrix);assert.deepEqual(matrix.elements,b.elements);
  update(camera.set(0,0,0));mesh.getMatrixAt(0,matrix);assert.deepEqual(matrix.elements,a.elements);assert.equal(mesh.count,1);
});

test('tree stands draw both shapes across the exchange, keep every tree and upload only when membership changes',()=>{
  const tree=(x:number):Tree=>({x,y:0,z:0,s:1,rot:.3,stretch:1,colour:new T.Color(1,.5,.5)}),geometry=new T.BoxGeometry(1,2,1);
  const stand=createStand([tree(0),tree(300)],geometry,geometry.clone(),new T.MeshLambertMaterial(),76,104,'Test stand',{near:geometry.clone(),far:geometry.clone(),material:new T.MeshLambertMaterial()}),camera=new T.Vector3(0,3,0);
  stand.updateView(camera);assert.deepEqual(stand.counts(),{near:1,crossing:0,far:1});
  const meshes=stand.group.children as T.InstancedMesh[],version=meshes[0]!.instanceMatrix.version;assert.equal(meshes.length,8);
  stand.updateView(camera.set(5,3,0));assert.equal(meshes[0]!.instanceMatrix.version,version,'stable membership needs no buffer upload');
  // Before the first pixel changes both shapes are already there, and the near one stays until the last pixel has gone.
  for(let x=5;x<=140;x+=.5){
    stand.updateView(camera.set(x,3,0));const {near,crossing,far}=stand.counts();assert.equal(near+crossing+far,2,'no tree is lost');
    if(x>=76&&x<=104)assert.equal(crossing,1,`both shapes at ${x} m`);
  }
  assert.deepEqual(stand.counts(),{near:0,crossing:0,far:2});
  stand.updateView(camera.set(20,3,0));assert.deepEqual(stand.counts(),{near:1,crossing:0,far:1});
});

test('the two shapes of a crossing tree share the pixels between them',()=>{
  const stand=createStand([{x:0,y:0,z:0,s:1,rot:0,stretch:1,colour:new T.Color()}],new T.BoxGeometry(),new T.BoxGeometry(),new T.MeshLambertMaterial(),76,104,'Pair');
  const keys=new Set((stand.group.children as T.Mesh[]).map(m=>(m.material as T.Material).customProgramCacheKey()));assert.ok(keys.size>=2,'a crossing shape compiles its own program');
  assert.equal((stand.group.children as T.Mesh[]).filter(m=>m.receiveShadow).length,1,'only close trees lie inside the shadow map');
  assert.ok(66>Math.SQRT2*SHADOW.half+11,'the exchange starts beyond the shadow map');
});

test('a distant fir keeps the outline of the near one',()=>{
  const near=firGeometry(6,12),far=firGeometry(6,12,true);near.computeBoundingBox();far.computeBoundingBox();
  assert.ok(near.boundingBox!.min.distanceTo(far.boundingBox!.min)<.02&&near.boundingBox!.max.distanceTo(far.boundingBox!.max)<.02);
  const size=(g:T.BufferGeometry)=>(g.index?.count??g.getAttribute('position').count)/3;assert.ok(size(far)<size(near)*.6);
});

test("the animal's shadow is whole on the ground, wide and faint above it, and gone when it flies high",()=>{
  assert.equal(castShadow(0).strength,1);assert.equal(castShadow(2).strength,1);
  let last=castShadow(0);for(let m=1;m<=80;m++){const now=castShadow(m);assert.ok(now.strength<=last.strength&&now.blur>=last.blur);last=now;}
  assert.ok(castShadow(12).strength>.5);assert.ok(castShadow(35).strength<.22&&castShadow(35).blur>1.4);assert.ok(castShadow(70).strength<.05);
  const plain=new T.MeshLambertMaterial(),body=new T.Group();body.add(new T.Mesh(new T.BoxGeometry(),plain));const before=plain.customProgramCacheKey(),box=body.children[0]!;box.castShadow=true;bodyShade(body);assert.notEqual(plain.customProgramCacheKey(),before);
  // Straight down on level ground, and along a slanted light the fall is longer than the height.
  assert.equal(shadowFall(new T.Vector3(0,12,0),new T.Vector3(0,1,0),()=>0),12);assert.ok(shadowFall(new T.Vector3(0,12,0),new T.Vector3(.8,.6,0),()=>0)>=20);assert.equal(shadowFall(new T.Vector3(0,500,0),new T.Vector3(0,1,0),()=>0),48);
  // High up it is no longer computed at all, and it is back before the paws touch the ground.
  for(let i=0;i<90;i++)liftShadow(1,48,1/60);assert.equal(box.castShadow,false);for(let i=0;i<90;i++)liftShadow(1,10,1/60);assert.equal(box.castShadow,true);
  for(let i=0;i<90;i++)liftShadow(1,48,1/60);liftShadow(0,0,1/60);assert.equal(box.castShadow,true,'standing always throws a shadow');
});

test('day and night share one set of light uniforms and meet their own ends exactly',()=>{
  const lights={key:new T.DirectionalLight(),fill:new T.HemisphereLight(),fog:new T.FogExp2(0,0),scene:new T.Scene(),keyDirection:new T.Vector3()};
  const read=()=>JSON.stringify([lights.key.color.getHex(),lights.key.intensity,lights.fill.color.getHex(),lights.fill.intensity,lights.fog.color.getHex(),lights.fog.density,lights.scene.environmentIntensity,lights.keyDirection.toArray().map(v=>v.toFixed(5)),mood.uMist.value]);
  setMood(0,lights);const day=read();setMood(1,lights);const night=read();assert.notEqual(day,night);
  // The animal stays readable: neither end loses its key light or its fill.
  for(const t of [0,.25,.5,.75,1]){setMood(t,lights);assert.equal(mood.uNight.value,t);assert.ok(lights.key.intensity>=1.5&&lights.fill.intensity>=1.4);assert.ok(Math.abs(lights.keyDirection.length()-1)<1e-6&&lights.keyDirection.y>.4);}
  setMood(3,lights);assert.equal(read(),night);setMood(-1,lights);assert.equal(read(),day);
  // Materials that customise themselves after `inAir` still compile their own programs.
  const plain=inAir(new T.MeshLambertMaterial()),shining=inAir(new T.MeshLambertMaterial());lit(shining,'test','vec3(1.)');
  assert.notEqual(plain.customProgramCacheKey(),shining.customProgramCacheKey());
});
