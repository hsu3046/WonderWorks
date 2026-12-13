// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene,PerspectiveCamera} from 'three';
import {createEnvironment} from '../src/environment.ts';

test('changing breeze preserves wave phase and rain tracks the camera without rewriting geometry',()=>{
 const scene=new Scene(),camera=new PerspectiveCamera();
 const env=createEnvironment(scene),phase=env.water.material.uniforms.time;
 env.update(100,camera);
 const before=phase.value;
 env.set('rain',.5,1);
 env.update(100,camera);
 assert.equal(phase.value,before);
 const rain=scene.children.find(object=>object.isLineSegments);
 assert.equal(rain.visible,true);
 const version=rain.geometry.attributes.position.version;
 camera.position.set(-3,10,7);
 env.update(101,camera);
 assert.ok(Math.abs(phase.value-before-.4)<1e-6);
 assert.deepEqual(rain.position.toArray(),[-3,0,7]);
 assert.equal(rain.geometry.attributes.position.version,version);
 env.set('dawn',.5,.3);
 assert.equal(rain.visible,false);
});
