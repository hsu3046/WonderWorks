// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {bindPanels,FingerFrames} from '../src/contact.ts';
import {hinge,links} from '../src/machine.ts';
import {kinds,prizes,editions} from '../src/prizes.ts';

test('each sewn triangle folds toward one piece of stuffing in all eight patterns',async()=>{
  const buffer=await readFile(new URL('../public/friends.glb',import.meta.url));
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const {scene}=await loader.parseAsync(buffer.buffer.slice(buffer.byteOffset,buffer.byteOffset+buffer.length),'');
  scene.updateMatrixWorld(true);
  for(const kind of kinds){
    const mesh=scene.getObjectByName(kind),pos=mesh.geometry.getAttribute('position');
    const expanded=new T.BufferAttribute(new Float32Array(pos.count*3),3),p=new T.Vector3();
    for(let i=0;i<pos.count;i++){
      p.fromBufferAttribute(pos,i).applyMatrix4(mesh.matrixWorld);
      expanded.setXYZ(i,p.x,p.y,p.z);
    }
    const g=new T.BufferGeometry().setAttribute('position',expanded).setIndex(mesh.geometry.index);
    bindPanels(g,kind);
    const backing=g.getAttribute('backing'),ids=g.index.array,parts=new Set();
    const centres=prizes[kind].parts.map(([x,y,z])=>new T.Vector3(x,y,z).multiplyScalar(.001));
    for(let i=0;i<ids.length;i+=3){
      p.fromBufferAttribute(backing,ids[i]);
      const part=centres.findIndex(c=>c.distanceToSquared(p)<1e-14);
      assert.ok(part>=0,kind+' has an unbound panel');
      parts.add(part);
      for(let j=1;j<3;j++)for(let k=0;k<3;k++){
        assert.equal(backing.array[ids[i+j]*3+k],backing.array[ids[i]*3+k],kind+' straddles a blade');
      }
    }
    assert.ok(parts.has(0)&&parts.has(1),kind+' needs separate head and body');
    if(kind==='rabbit'||kind==='cat')assert.equal(parts.size,centres.length,kind+' ears, feet and trim');
    g.dispose();
  }
});

test('both mirrored finger frames follow a swinging hinge at every tray scale',()=>{
  const frames=new FingerFrames();
  for(const {span:scale} of Object.values(editions)){
    const fingers=[-1,1].map(side=>{
      const pose=new T.Quaternion().setFromEuler(new T.Euler(.073,-.048,.39*side));
      const origin=new T.Vector3(-.11+side*hinge*scale,.392,.218);
      return {side,body:{translation:()=>origin,rotation:()=>pose}};
    });
    frames.update({scale,fingers});
    fingers.forEach(({side,body},i)=>{
      for(const [,,x,y,,width] of links){
        const local=new T.Vector3((x-hinge)*side,y,width*.5);
        const world=local.multiplyScalar(scale).applyQuaternion(body.rotation()).add(body.translation());
        const point=world.applyMatrix4(frames.inverse[i]);
        assert.ok(point.distanceTo(new T.Vector3(x,y,width*.5))<1e-8);
      }
    });
  }
});
