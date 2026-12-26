// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. https://www.aib.vote
import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import {createHeroTree} from '../src/hero-tree.ts';
import {CLIMB_TRUNK,RUN_BRANCH,TOP_BRANCH} from '../src/landscape.ts';

test('the bark of the oak trunk has no open edge between the roots and the crown',()=>{
  const wood=createHeroTree(new T.MeshBasicMaterial(),new T.MeshBasicMaterial()).getObjectByName('Continuous oak limbs')!;wood.updateMatrixWorld(true);
  // Corners in the same place are one corner; an edge that belongs to a single triangle is open.
  const corners=new Map<string,T.Vector3>(),edges=new Map<string,number>();
  wood.traverse(object=>{
    if(!(object instanceof T.Mesh))return;
    const p=object.geometry.attributes.position as T.BufferAttribute,index=object.geometry.index as T.BufferAttribute|null;
    const names=Array.from({length:p.count},(_,i)=>{const v=new T.Vector3().fromBufferAttribute(p,i).applyMatrix4(object.matrixWorld),name=v.toArray().map(n=>Math.round(n*1000)).join();corners.set(name,v);return name;});
    for(let i=0;i<(index?.count??p.count);i+=3){
      const [a,b,c]=[0,1,2].map(k=>names[index?index.getX(i+k):i+k]!) as [string,string,string];if(a===b||b===c||c===a)continue;
      for(const pair of [[a,b],[b,c],[c,a]]){const edge=pair.sort().join('|');edges.set(edge,(edges.get(edge)??0)+1);}
    }
  });
  const line=[[-11.5,63,67.9],[-12.1,72,65.9],CLIMB_TRUNK.a,CLIMB_TRUNK.b].map(p=>new T.Vector3(...p as [number,number,number]));
  /** Distance from the heart of the trunk as a share of its radius: 1 is the bark. */
  const depth=(v:T.Vector3)=>{
    const near=line.slice(1).map((end,i)=>new T.Line3(line[i]!,end).closestPointToPoint(v,true,new T.Vector3()).distanceTo(v)),radius=T.MathUtils.mapLinear(Math.max(v.y,78),78,106,CLIMB_TRUNK.rootRadius,CLIMB_TRUNK.tipRadius);
    return Math.min(...near)/radius;
  };
  // Boughs start open, but well inside the trunk.
  const open=[...edges].filter(([,uses])=>uses===1).flatMap(([edge])=>edge.split('|').map(name=>corners.get(name)!)).filter(v=>v.y>64&&v.y<100&&depth(v)>.8&&depth(v)<1.25);
  assert.ok(corners.size>1000);assert.deepEqual(open.map(v=>v.toArray().map(n=>n.toFixed(2)).join()),[]);
});

test('the bark runs on without a step where a straight limb begins to bend',()=>{
  const wood=createHeroTree(new T.MeshBasicMaterial({side:T.DoubleSide}),new T.MeshBasicMaterial()).getObjectByName('Continuous oak limbs')!;wood.updateMatrixWorld(true);
  const ray=new T.Raycaster();
  for(const branch of [RUN_BRANCH,TOP_BRANCH]){
    const a=new T.Vector3(...branch.a),b=new T.Vector3(...branch.b),axis=b.clone().sub(a).normalize(),side=new T.Vector3(0,1,0).cross(axis).normalize(),up=axis.clone().cross(side);
    for(let k=0;k<12;k++){
      const out=side.clone().multiplyScalar(Math.cos(k/6*Math.PI)).addScaledVector(up,Math.sin(k/6*Math.PI));let before:number|undefined;
      // Feel along the bark, from half a unit before the end of the beam to half a unit after it.
      for(let s=-.5;s<=.5;s+=.04){
        ray.set(b.clone().addScaledVector(axis,s).addScaledVector(out,1),out.clone().negate());ray.far=1;
        const hit=ray.intersectObject(wood,true)[0];assert.ok(hit,`no bark at ${s.toFixed(2)}`);
        const radius=1-hit.distance;if(before!==undefined)assert.ok(Math.abs(radius-before)<.02,`a step of ${(radius-before).toFixed(3)} at ${s.toFixed(2)}`);
        if(s<=0)assert.ok(Math.abs(radius-(branch.tipRadius-(branch.rootRadius-branch.tipRadius)*s/a.distanceTo(b)))<.02,'the beam keeps the shape the paws rely on');
        before=radius;
      }
    }
  }
});
