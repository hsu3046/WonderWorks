import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createWildlife} from '../src/wildlife.ts';
import {whaleMotion,fishJump,WHALE_PERIOD} from '../src/wildlife-motion.ts';
const boat={x:3,z:16,speed:0,heading:0,turnRate:0};
function setup(){const scene=new T.Scene(),material=new T.ShaderMaterial({uniforms:{waterColor:{value:new T.Color('#224f48')},sunColor:{value:new T.Color('#ffcc88')}},fragmentShader:'gl_FragColor = vec4( outgoingLight, alpha );'}),water=new T.Mesh(new T.PlaneGeometry(1,1),material);scene.add(water);return {scene,water,wildlife:createWildlife(scene,water)};}
test('whale surfaces, breathes and submerges continuously at cycle boundary',()=>{
 assert.ok(whaleMotion(1).spout>0);assert.ok(whaleMotion(19).tailLift>.4);assert.ok(whaleMotion(15).pitch>0);assert.equal(whaleMotion(28).visible,false);
 const a=whaleMotion(WHALE_PERIOD-5-1e-5),b=whaleMotion(WHALE_PERIOD-5+1e-5);assert.ok(Math.abs(a.y-b.y)<1e-6);assert.ok(Math.hypot(a.x-b.x,a.z-b.z)<1e-4);
});
test('wildlife is repeatable when scene time pauses and reset returns original poses',()=>{
 const {scene,wildlife,water}=setup();wildlife.update(0,boat);const start=Array.from(scene.getObjectByName('HarborGulls').instanceMatrix.array);wildlife.update(19,boat);
 const tail=scene.getObjectByName('WhaleFlukes');assert.ok(new T.Vector3(0,0,-.8).applyMatrix4(tail.matrixWorld).y>.1,'diving flukes rise above the water');
 const matrices=Array.from(scene.getObjectByName('HarborShoals').instanceMatrix.array);wildlife.update(19,boat);assert.deepEqual(Array.from(scene.getObjectByName('HarborShoals').instanceMatrix.array),matrices);
 wildlife.update(0,boat);assert.deepEqual(Array.from(scene.getObjectByName('HarborGulls').instanceMatrix.array),start);assert.equal(water.renderOrder,-10);assert.equal(water.material.transparent,true);
});
test('all wildlife matrices remain finite throughout a full encounter',()=>{
 const {scene,wildlife}=setup();for(let t=0;t<50;t+=.25){wildlife.update(t,boat);scene.traverse(o=>{if(o.isInstancedMesh)assert.ok(Array.from(o.instanceMatrix.array).every(Number.isFinite));});}
});
test('fish jump returns to swimming continuously and has a landing ripple',()=>{
 const before=fishJump(8.999999,0),after=fishJump(9.000001,0);assert.ok(Math.abs(before.height-after.height)<1e-4);assert.ok(fishJump(9.6,0).height>1);assert.ok(fishJump(10.5,0).splash>0);assert.equal(fishJump(9.6,3).height,0);
});

test('giant whale breathes above water twice and its water effects remain at the surface after diving',()=>{
 const {scene,wildlife}=setup();
 for(const t of [1,10]){wildlife.update(t,boat);const animal=scene.getObjectByName('Humpback');assert.equal(animal.scale.x,3.75);assert.ok(animal.position.z<=-38);const spray=scene.getObjectByName('WhaleBreathAndSplash');assert.ok(spray.visible);assert.ok(spray.material.uniforms.blow.value.y>1);assert.ok(spray.material.uniforms.breath.value>0);}
 wildlife.update(24.6,boat);const spray=scene.getObjectByName('WhaleBreathAndSplash');assert.ok(spray.visible);assert.equal(spray.material.uniforms.impact.value.y,.08);assert.ok(scene.getObjectByName('WhaleDisplacementWaves').visible);
 const impact=spray.material.uniforms.impact.value.clone();wildlife.update(25,boat);assert.ok(impact.distanceTo(spray.material.uniforms.impact.value)<1e-8,'splash does not follow whale underwater');
});

test('harbor schools retain the Silver Current fins, eye parts and scale coordinates',()=>{
 const {scene}=setup();
 const school=scene.getObjectByName('HarborShoals');
 assert.equal(school.count,60);
 assert.deepEqual([...new Set(school.geometry.attributes.fishPart.array)],[0,1,2,3]);
 assert.equal(school.geometry.attributes.skinUV.count,school.geometry.attributes.position.count);
 school.geometry.computeBoundingBox();
 const box=school.geometry.boundingBox;
 assert.ok(box.min.z<-.58&&box.max.z>.40,'nose aligned with harbor travel');
});

test('gull poses bank into the flight path and stay clear of the water',()=>{
 const {scene,wildlife}=setup(),gulls=scene.getObjectByName('HarborGulls');
 const matrix=new T.Matrix4(),position=new T.Vector3(),heading=new T.Vector3();
 assert.equal(gulls.count,18);
 for(let t=0;t<38;t+=.5){
  wildlife.update(t,boat);
  for(let i=0;i<gulls.count;i++){
   gulls.getMatrixAt(i,matrix);
   position.setFromMatrixPosition(matrix);
   heading.set(0,0,1).transformDirection(matrix);
   assert.ok(position.y>1.2);
   assert.ok(Math.abs(heading.y)<.38);
  }
 }
});

test('spray begins across the animated flukes where each part crosses the surface',()=>{
 const {scene,wildlife}=setup();
 const spray=scene.getObjectByName('WhaleBreathAndSplash');
 const tail=scene.getObjectByName('WhaleFlukes');
 const {position,contact,seed}=spray.geometry.attributes;
 for(const start of [0,WHALE_PERIOD,2*WHALE_PERIOD,0]){
  wildlife.update(start+24,boat);
  const phases=[];
  for(let i=0;i<contact.count;i++){
   if(seed.getW(i)!==2)continue;
   const phase=contact.getW(i);
   assert.ok(phase>25&&phase<=31);
   phases.push(phase);
   if(i%83!==0)continue;
   wildlife.update(start+phase-5,boat);
   const p=new T.Vector3().fromBufferAttribute(position,i).applyMatrix4(tail.matrixWorld);
   assert.ok(Math.abs(p.y-.05)<.14,'spray must start near the waterline');
   assert.ok(Math.hypot(p.x-contact.getX(i),p.z-contact.getZ(i))<.15,'spray and fluke positions agree');
  }
  assert.ok(Math.max(...phases)-Math.min(...phases)>.35,'the whole tail should not splash at once');
  assert.ok(spray.material.uniforms.span.value>6.5);
 }
});
