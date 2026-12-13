// © 2026 AIB Inc. GPL-3.0-only.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {canInterleave, RenderGate, WorldPassBudget} from '../src/core/realtime.js';
import {clusterIndex} from '../src/core/geometry-lod.js';
import {clipShaftSlices} from '../src/world/interior-fx.js';

test('only steady free-camera playback in Balanced can interleave passes', () => {
  assert.equal(canInterleave(true, true, -1, false), true);
  assert.equal(canInterleave(true, true, -1, true), false);
  assert.equal(canInterleave(false, true, -1, false), false);
  assert.equal(canInterleave(true, false, -1, false), false);
  for (let shot=0; shot<10; shot++) assert.equal(canInterleave(true, true, shot, false), false);
});

test('steady passes alternate but a changed shadow volume or mirror view draws immediately', () => {
  const shadow = new RenderGate(50), mirror = new RenderGate(50);
  for (let frame=0; frame<5; frame++) {
    const shadowTurn = frame%2 === 0;
    assert.equal(shadow.needs(frame*90, frame/10, frame>=3 ? 'pan' : 'start', shadowTurn),
      shadowTurn || frame===3);
    assert.equal(mirror.needs(frame*90, frame/10, frame===4 ? 'zoom' : 'start', !shadowTurn),
      frame===0 || frame===4 || !shadowTurn);
  }
});

test('shaft clipping retains every intersecting plane including jitter, and skips distant exteriors', () => {
  const geo = new THREE.BufferGeometry();
  for (const [min,max] of [[-8,-1],[-1,.4],[.4,1.2],[2,9],[13,19],[36,58]]) {
    const box = new THREE.Box3(new THREE.Vector3(-1,-1,-max), new THREE.Vector3(1,1,-min));
    for (const jitter of [-.5,0,.5]) {
      clipShaftSlices(geo,box,.4,34,32,jitter);
      const {start,count} = geo.drawRange;
      assert.ok(start>=0 && count>=0 && start+count<=32*6);
      if (min>34 || max<.4) assert.equal(count,0);
      for (let i=0; i<32; i++) {
        const d = .4 * Math.pow(34/.4, Math.max(0, (i+jitter)/32));
        if (d>=min && d<=max) assert.ok(i*6>=start && i*6<start+count);
      }
    }
  }
});

test('clustering preserves seams and categorical attributes for coincident vertices', () => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0, 1,0,0, 0,1,0, 0,0,0, 0,0,0, 0,0,0],3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute([0,0, 1,0, 0,1, 0,0, 1,1, 0,0],2));
  g.setAttribute('aTag',new THREE.Float32BufferAttribute([0,0,0,1,0,0],1));
  g.setIndex([0,1,2, 3,1,2, 4,1,2, 5,1,2, 0,5,2]);
  assert.deepEqual([...clusterIndex(g,.05).array],[0,1,2, 3,1,2, 4,1,2, 0,1,2]);
});

test('only a slow steady view reuses both maps and a cut restores them immediately',()=>{
  const passes = new WorldPassBudget();
  const cycle = ms => Array.from({length:4},()=>passes.next(true,ms));
  assert.deepEqual(cycle(33),['shadow','mirror','shadow','mirror']);
  assert.deepEqual(cycle(85),['shadow','reuse','mirror','reuse']);
  assert.deepEqual(cycle(55),['shadow','reuse','mirror','reuse']);
  assert.deepEqual(cycle(40),['shadow','mirror','shadow','mirror']);
  assert.equal(passes.next(true,90),'shadow');
  assert.equal(passes.next(false,90),'both');
  assert.equal(passes.next(true,55),'shadow');
});

test('stationary architecture replays only at the same view and keeps all lights',async()=>{
  const {Pipeline}=await import('../src/core/post.js');
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera();
  const hall=new THREE.Mesh(new THREE.BoxGeometry()),leaf=new THREE.Mesh(),sun=new THREE.DirectionalLight();
  hall.name='hall';scene.add(hall,leaf,sun);
  const calls=[];
  const pipeline=Object.create(Pipeline.prototype);
  pipeline.cacheStill=true;
  pipeline.w=pipeline.h=32;
  pipeline.r={shadowMap:{needsUpdate:false},autoClear:true,setRenderTarget(){},render(s,c){
    assert.ok(sun.layers.test(c.layers));
    calls.push([hall,leaf].filter(o=>o.layers.test(c.layers)).map(o=>o===hall?'hall':'leaf').join('+'));
  }};
  pipeline._pass=()=>calls.push('depth');
  const draw=()=>{
    calls.length=0;
    pipeline.drawWorld(scene,camera);
    assert.equal(camera.layers.mask,1);
    assert.equal(pipeline.r.autoClear,true);
    return calls.slice();
  };
  assert.deepEqual(draw(),['hall','depth','leaf']);
  assert.deepEqual(draw(),['depth','leaf']);
  camera.zoom=2;camera.updateProjectionMatrix();
  assert.deepEqual(draw(),['hall','depth','leaf']);
  camera.position.x=1;camera.updateMatrixWorld();
  assert.deepEqual(draw(),['hall','depth','leaf']);
  pipeline.r.shadowMap.needsUpdate=true;
  assert.deepEqual(draw(),['hall+leaf']);
  pipeline.r.shadowMap.needsUpdate=false;
  pipeline.cacheStill=false;
  assert.deepEqual(draw(),['hall+leaf']);
  pipeline.baseRT.dispose();pipeline.replay.dispose();
});
