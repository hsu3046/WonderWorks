// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import test from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera,Texture,Vector3} from 'three';
import {createFlight,flightDuration} from '../src/crane/flight.ts';
import {paperFrame} from '../src/crane/view.ts';

test('takeoff uses the finished sheet, the selected paper and the current inspection angle',()=>{
 const camera=new PerspectiveCamera(42,.75,.1,60);
 const origin=new Vector3(0,.2,0);
 camera.position.set(-2,3,6);
 camera.lookAt(origin);
 const flight=createFlight();
 const lead=flight.root.children[0],texture=new Texture();
 for(let run=0;run<2;run++){
  flight.start(camera,origin,texture);
  flight.update(camera,0);
  flight.root.updateMatrixWorld();
  assert.deepEqual(lead.geometry.getAttribute('position').array,paperFrame(1).positions);
  assert.equal(lead.material.map,texture);
  assert.deepEqual(lead.morphTargetInfluences,[0,0]);
  assert.ok(lead.localToWorld(new Vector3(1,0,0)).distanceTo(origin.clone().add(new Vector3(1,0,0)))<1e-6);
  assert.equal(flight.root.children.filter(b=>b.visible).length,1);
  flight.update(camera,flightDuration);
  assert.ok(flight.root.children.every(b=>!b.visible));
 }
});

test('the flock climbs with varied profiles, colours and independent wing strokes',()=>{
 const camera=new PerspectiveCamera(32,1.8,.1,60);
 camera.position.z=8;
 const flight=createFlight();
 flight.start(camera,new Vector3(),new Texture());
 flight.update(camera,4);
 const birds=flight.root.children.filter(b=>b.visible);
 assert.ok(birds.length>=10);
 assert.ok(new Set(birds.map(b=>b.material.color.getHex())).size>=8);
 assert.ok(new Set(birds.map(b=>Math.round(100*b.scale.x/b.scale.z))).size>=3);
 assert.ok(new Set(birds.map(b=>b.morphTargetInfluences.join(','))).size>=8);
 assert.ok(birds.every(b=>b.geometry===birds[0].geometry));
 const starts=birds.map(b=>b.position.y);
 flight.update(camera,5);
 assert.ok(birds.every((b,i)=>b.position.y>starts[i]));
 for(const attribute of birds[0].geometry.morphAttributes.position)assert.ok(attribute.array.every(Number.isFinite));
});
