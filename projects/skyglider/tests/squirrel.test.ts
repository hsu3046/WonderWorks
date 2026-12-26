// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. https://www.aib.vote
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {STILL,createGlider} from '../src/glider.ts';
import type {GliderMotion} from '../src/glider.ts';
import {BOUND_STRIDE,GLIDER_SCALE,SOLE,HOP_STRIDE,boundPose,footPhase} from '../src/glider-pose.ts';
import {FOOT_HEIGHT} from '../src/landing.ts';
import {LIMB_BIND,SQUIRREL_BONES} from '../src/squirrel-rig.ts';
import {createPatagium,patagiumPoint} from '../src/squirrel-patagium.ts';
import {BRANCH_CLEARANCE,CLIMB_BASE,PERCH,runBranchTop,CLIMB_TRUNK,CLIMB_DURATION,RUN_BRANCH,TOP_BRANCH} from '../src/landscape.ts';
import {renderedTerrainHeight} from '../src/terrain-surface.ts';
import {CLIMB_SIDE_AT,CLIMB_TOP_AT,GRIP_AT,departureMotion,departurePosition,departureOrientation} from '../src/departure.ts';
import {advanceWalk,createWalkState} from '../src/walking.ts';
import {CLEARINGS} from '../src/landscape.ts';

// GLTFLoader decodes embedded pictures through browser globals; geometry, skin and materials load without them.
Object.assign(globalThis,{self:globalThis});

async function load(){
  const file=await readFile(new URL('../public/assets/squirrel-v4.glb',import.meta.url));
  const model=await new GLTFLoader().parseAsync(file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength),'');
  let skin:T.SkinnedMesh|undefined;model.scene.traverse(object=>{if(object instanceof T.SkinnedMesh)skin=object;});
  assert.ok(skin);return {model,skin};
}

test('the squirrel is one closed skin, with valid normalized influences and feet matching landing clearance',async()=>{
  const {skin}=await load(),geometry=skin.geometry,index=geometry.index!,p=geometry.getAttribute('position');
  // Texture seams split vertices, so the surface is judged by position.
  const welded=new Map<string,number>(),surface=Array.from({length:p.count},(_,i)=>{const key=`${p.getX(i)}:${p.getY(i)}:${p.getZ(i)}`;if(!welded.has(key))welded.set(key,welded.size);return welded.get(key)!;});
  const parents=Array.from({length:welded.size},(_,i)=>i),edges=new Map<string,number>();
  const root=(i:number):number=>parents[i]===i?i:parents[i]=root(parents[i]);
  for(let i=0;i<index.count;i+=3){
    const triangle=[surface[index.getX(i)],surface[index.getX(i+1)],surface[index.getX(i+2)]];assert.equal(new Set(triangle).size,3);
    for(let j=0;j<3;j++){const a=triangle[j],b=triangle[(j+1)%3];parents[root(a)]=root(b);const key=`${Math.min(a,b)}:${Math.max(a,b)}`;edges.set(key,(edges.get(key)??0)+1);}
  }
  assert.equal(new Set(parents.map((_,i)=>root(i))).size,1,'shoulders, neck and hips must remain connected');
  for(const count of edges.values())assert.equal(count,2,'skin must have no boundary or non-manifold edges');
  assert.equal(skin.skeleton.bones.length,SQUIRREL_BONES);
  const weights=geometry.getAttribute('skinWeight'),joints=geometry.getAttribute('skinIndex');
  for(let i=0;i<p.count;i++){
    let total=0;for(let j=0;j<4;j++){const weight=weights.getComponent(i,j);assert.ok(Number.isFinite(weight)&&weight>=0);assert.ok(joints.getComponent(i,j)<SQUIRREL_BONES);total+=weight;}
    assert.ok(Math.abs(total-1)<1e-6);
  }
  const box=new T.Box3().setFromBufferAttribute(p as T.BufferAttribute);
  assert.ok(Math.abs(-box.min.y*GLIDER_SCALE-FOOT_HEIGHT)<.025,'landing placement must meet the new feet');
});

test('the resting glider faces along the bough with each paw planted on its curved surface',async()=>{
  const {model,skin}=await load(),glider=createGlider(model.scene),point=new T.Vector3();
  glider.group.scale.setScalar(GLIDER_SCALE);
  glider.group.position.set(PERCH.x,PERCH.y,PERCH.z);
  glider.group.rotation.y=Math.atan2(PERCH.x-CLIMB_BASE.x,PERCH.z-CLIMB_BASE.z);
  glider.update(0,0,0,0,0,0,1,0,.29,true,runBranchTop);
  glider.group.updateMatrixWorld(true);
  for(const limb of LIMB_BIND){
    skin.skeleton.bones[limb.paw].getWorldPosition(point);
    assert.ok(Math.abs(point.y-runBranchTop(point.x,point.z)-.07)<.001);
  }
  glider.dispose();
});

test('climbing and wing deployment keep skin finite, bounded, and attached to the shared fur skeleton',async()=>{
  const {model,skin}=await load(),glider=createGlider(model.scene),geometry=skin.geometry,index=geometry.index!,p=geometry.getAttribute('position');
  const layers:T.SkinnedMesh[]=[];glider.group.traverse(object=>{if(object instanceof T.SkinnedMesh)layers.push(object);});
  const named=(name:string)=>layers.find(layer=>layer.name===name)!;
  assert.equal(layers.length,4);assert.equal(named('Body groom').skeleton,skin.skeleton);assert.equal(named('Tail groom').skeleton,named('Tail skin').skeleton);
  const vertices=Array.from({length:p.count},()=>new T.Vector3());
  for(let phase=0;phase<=16;phase++)for(const spread of [0,.25,.5,.75,1]){
    glider.update(phase/8,spread,0,1,1-spread,BOUND_STRIDE*phase/16,0);glider.group.updateMatrixWorld(true);skin.skeleton.update();
    const bounds=new T.Box3();
    for(let i=0;i<p.count;i++){const v=vertices[i].fromBufferAttribute(p,i);skin.applyBoneTransform(i,v);assert.ok(Number.isFinite(v.x+v.y+v.z));bounds.expandByPoint(v);}
    assert.ok(bounds.min.x>-1.6&&bounds.max.x<1.6&&bounds.min.y>-.8&&bounds.max.y<1.5);
    for(let i=0;i<index.count;i+=3)for(let j=0;j<3;j++)assert.ok(vertices[index.getX(i+j)].distanceTo(vertices[index.getX(i+(j+1)%3)])<.4,'no elongated skin spikes at joint transitions');
    for(const leg of LIMB_BIND)assert.ok(skin.skeleton.bones[leg.paw].position.distanceTo(new T.Vector3())<1.65);
  }
  glider.dispose();
});

test('bounding gathers and stretches the back, has a suspended phase, and repeats without a seam',()=>{
  const flight=boundPose(.77);assert.ok(flight.height>.17);for(const front of [true,false])assert.ok(footPhase(.77,front,1).release>0);
  assert.ok(boundPose(.27).flex>.4&&flight.flex<-.1,'the back curls over the landing hind feet and stretches in the air');
  assert.ok(boundPose(.56).pitch>.1&&boundPose(0).pitch<-.1,'nose up on leaving the ground, down on returning');
  const before=boundPose(1-1e-6),after=boundPose(1+1e-6);
  for(const key of ['height','pitch','tail','flex'] as const)assert.ok(Math.abs(before[key]-after[key])<1e-5);
});

test('running keeps feet above the contact plane and the deforming skin finite',async()=>{
  const {model,skin}=await load(),glider=createGlider(model.scene),p=skin.geometry.getAttribute('position'),point=new T.Vector3();
  let airborneFrames=0;
  for(let frame=0;frame<=60;frame++){
    const travel=BOUND_STRIDE*(1+frame/60);glider.update(travel/4.7,0,0,1,0,travel,0);glider.group.updateMatrixWorld(true);skin.skeleton.update();
    let airborneFeet=0;
    for(const leg of LIMB_BIND){skin.skeleton.bones[leg.paw].getWorldPosition(point);assert.ok(point.y>=-.466-1e-6);if(point.y>-.40)airborneFeet++;}
    if(airborneFeet===4)airborneFrames++;
    for(let i=0;i<p.count;i++){point.fromBufferAttribute(p,i);skin.applyBoneTransform(i,point);assert.ok(Number.isFinite(point.x+point.y+point.z));assert.ok(Math.abs(point.x)<1.4&&point.y>-1&&point.y<1.6&&Math.abs(point.z)<1.6);}
  }
  assert.ok(airborneFrames>10,'running must visibly leave the ground, not just shuffle the limbs');glider.dispose();
});

test('both patagia open to the wrist and ankle, stay domed and rounded, and drape along the flank when folded',()=>{
  const point=new T.Vector3();
  for(const sign of [-1,1]){
    const fore=new T.Vector3(sign*1.13,-.022,-.83),hind=new T.Vector3(sign*1.08,-.022,.8),elbow=new T.Vector3(sign*.225,-.16,-.33),knee=new T.Vector3(sign*.35,-.17,.23),rootZ=new T.Vector2(-.47,.49),patch=createPatagium(sign);
    const pose={sign,spread:1,fore,hind,elbow,knee,rootZ,time:.4};
    assert.ok(patagiumPoint(1,0,pose,point).distanceTo(fore)<1e-10);assert.ok(patagiumPoint(1,1,pose,point).distanceTo(hind)<1e-10);
    assert.ok(Math.abs(patagiumPoint(1,.5,pose,point).x)>1.13,'the free edge is convex, never a scalloped bat wing');assert.ok(patagiumPoint(.5,.5,pose,point).y>.05,'air fills the membrane from below');
    for(const v of [0,.5,1]){patagiumPoint(1,v,{...pose,spread:0},point);assert.ok(Math.abs(point.x)<.5&&point.y>-.30,'the folded membrane stays against the body, clear of the ground');}
    for(const spread of [0,.2,.55,1]){
      patch.update(.4,spread,fore,hind,elbow,knee,rootZ.x,rootZ.y);
      const mesh=patch.group.getObjectByName('Patagium skin') as T.Mesh,positions=mesh.geometry.getAttribute('position'),normals=mesh.geometry.getAttribute('normal');
      for(let i=0;i<positions.count;i++){point.fromBufferAttribute(positions,i);assert.ok(Number.isFinite(point.x+point.y+point.z));assert.ok(spread<.3||normals.getY(i)>0);}
    }
  }
});

test('the actual skinned head stays outside the tapered trunk during approach, climbing and push-off',async()=>{
  const {model,skin}=await load(),glider=createGlider(model.scene),p=skin.geometry.getAttribute('position'),point=new T.Vector3(),motion:GliderMotion={...STILL};
  glider.group.scale.setScalar(GLIDER_SCALE);
  const start=new T.Vector3(...CLIMB_TRUNK.a),axis=new T.Vector3(...CLIMB_TRUNK.b).sub(start),length=axis.length();axis.normalize();
  for(let frame=0;frame<=136;frame++){
    const time=1.4+(CLIMB_DURATION-1.4)*frame/136,pose=departurePosition(time);
    glider.group.position.set(pose.x,pose.y,pose.z);departureOrientation(time,glider.group.quaternion);
    glider.update(time,pose.spread,0,pose.gait,pose.climbing,pose.travel,pose.ground,pose.launch,pose.tailLift,true,undefined,departureMotion(pose,motion));
    glider.group.updateMatrixWorld(true);skin.skeleton.update();
    for(let i=0;i<p.count;i++){
      if(p.getZ(i)>-.74)continue;
      point.fromBufferAttribute(p,i);skin.applyBoneTransform(i,point);skin.localToWorld(point);point.sub(start);
      const along=point.dot(axis);if(along<0||along>length)continue;
      const radius=CLIMB_TRUNK.rootRadius+(CLIMB_TRUNK.tipRadius-CLIMB_TRUNK.rootRadius)*along/length,clearance=point.addScaledVector(axis,-along).length()-radius;
      assert.ok(clearance>.04,`head vertex ${i} enters bark at ${time}s (${clearance})`);
    }
  }
  glider.dispose();
});

test('climbing keeps the actual tail volume above ground and outside the departure bough and trunk',async()=>{
  const {model}=await load(),glider=createGlider(model.scene),point=new T.Vector3(),delta=new T.Vector3(),motion:GliderMotion={...STILL};
  glider.group.scale.setScalar(GLIDER_SCALE);
  const branches=[RUN_BRANCH,CLIMB_TRUNK,TOP_BRANCH].map(branch=>{
    const a=new T.Vector3(...branch.a),axis=new T.Vector3(...branch.b).sub(a),length=axis.length();
    return {a,axis:axis.divideScalar(length),length,r0:branch.rootRadius,r1:branch.tipRadius};
  });
  const skin=glider.group.getObjectByName('Tail skin') as T.SkinnedMesh,groom=glider.group.getObjectByName('Tail groom') as T.SkinnedMesh;
  for(let frame=0;frame<=96;frame++)for(const clockOffset of [0,2,5]){
    const time=.9+frame*.1,pose=departurePosition(time);
    glider.group.position.set(pose.x,pose.y,pose.z);departureOrientation(time,glider.group.quaternion);
    glider.update(time+clockOffset,pose.spread,0,pose.gait,pose.climbing,pose.travel,pose.ground,pose.launch,pose.tailLift,true,undefined,departureMotion(pose,motion));
    glider.group.updateMatrixWorld(true);skin.skeleton.update();
    for(const mesh of [skin,groom]){
      const p=mesh.geometry.getAttribute('position');
      // Test every solid vertex and every guard-hair tip. Soft hair tips may brush bark by up to15cm.
      for(let i=mesh===skin?0:4;i<p.count;i+=mesh===skin?1:5){
        point.fromBufferAttribute(p,i);mesh.applyBoneTransform(i,point);point.applyMatrix4(mesh.matrixWorld);assert.ok(point.y-renderedTerrainHeight(point.x,point.z)>1);
        for(const branch of branches){
          delta.copy(point).sub(branch.a);const along=delta.dot(branch.axis);if(along<0||along>branch.length)continue;
          const radius=branch.r0+(branch.r1-branch.r0)*along/branch.length,clearance=delta.addScaledVector(branch.axis,-along).length()-radius;
          assert.ok(clearance>(mesh===skin?.02:-.15),`${mesh.name} enters wood at ${time}s (clearance ${clearance})`);
        }
      }
    }
  }
  glider.dispose();
});


for(const fast of [false,true])test(`${fast?'running bounds with the whole body':'walking sets one foot after the other'} on the actual terrain while keeping the membrane folded`,async()=>{
  const {model,skin}=await load(),glider=createGlider(model.scene),point=new T.Vector3();
  glider.group.scale.setScalar(GLIDER_SCALE);let planted=0,lifted=0,time=0,low=Infinity,high=-Infinity,fewest=4;
  for(const site of CLEARINGS){
    const position={x:site.x,y:site.y+FOOT_HEIGHT,z:site.z},state=createWalkState(),before=LIMB_BIND.map(()=>({x:0,z:0,down:false}));time+=1;
    const paws=(moving:boolean)=>{
      advanceWalk(state,position,moving?1:0,moving?.35:0,.7+(moving?Math.floor(time*1.1)*.9:0),1/60,false,[],fast);time+=1/60;
      glider.group.position.set(position.x,position.y,position.z);glider.group.rotation.set(state.pitch,state.yaw,state.roll,'YXZ');
      glider.update(time,0,0,state.gait,0,state.phase*state.stride,1,0,0,true,renderedTerrainHeight,{...STILL,stride:state.stride,bounding:state.bounding,push:state.push,lean:state.lean,turn:state.turn,aim:state.aim,flare:0,sink:0,hind:1,front:1});glider.group.updateMatrixWorld(true);skin.skeleton.update();
      if(state.gait>.9){const height=skin.skeleton.bones[0].position.y;low=Math.min(low,height);high=Math.max(high,height);fewest=Math.min(fewest,LIMB_BIND.filter(leg=>{skin.skeleton.bones[leg.paw].getWorldPosition(point);return point.y-renderedTerrainHeight(point.x,point.z)<.0705;}).length);}
      LIMB_BIND.forEach((leg,i)=>{
        skin.skeleton.bones[leg.paw].getWorldPosition(point);const was=before[i],clearance=point.y-renderedTerrainHeight(point.x,point.z);
        assert.ok(clearance>-.02,`paw penetrates ground ${JSON.stringify({clearance,site,position,state,foot:point.toArray(),leg:leg.paw})}`);
        if(clearance<.13)planted++;if(clearance>.2)lifted++;
        // Two frames on the ground mean the same spot, through starts, turns and stops alike.
        const down=clearance<.0705;if(down&&was.down)assert.ok(Math.hypot(point.x-was.x,point.z-was.z)<.002,`planted paw slides ${Math.hypot(point.x-was.x,point.z-was.z)}`);
        Object.assign(was,{x:point.x,z:point.z,down});
      });
    };
    for(let i=0;i<150;i++)paws(true);for(let i=0;i<(fast?100:70);i++)paws(false);
    // Standing again: all four paws home under the body.
    for(const leg of LIMB_BIND){skin.skeleton.bones[leg.paw].getWorldPosition(point);assert.ok(Math.abs(point.y-renderedTerrainHeight(point.x,point.z)-.07)<.004);glider.group.worldToLocal(point);assert.ok(Math.hypot(point.x-leg.foot[0],point.z-leg.foot[2])<.10,'stray paws step home');}
  }
  assert.ok(planted>0&&lifted>0,'stance and lifted recovery feet are both visible');if(fast)assert.ok(high-low>.15&&fewest===0,'the body itself rises and falls with every bound');
  else assert.ok(high-low<.10&&fewest>=2,`a walk is level and never leaves the ground (${(high-low).toFixed(3)}, ${fewest})`);glider.dispose();
});

test('both leaps up the tree crouch first, keep every resting paw on its hold and stretch the body between them',async()=>{
  const {model,skin}=await load(),glider=createGlider(model.scene),point=new T.Vector3(),motion:GliderMotion={...STILL};
  glider.group.scale.setScalar(GLIDER_SCALE);
  const fore=LIMB_BIND.filter(leg=>leg.foot[2]<0),hind=LIMB_BIND.filter(leg=>leg.foot[2]>0);assert.ok(fore.length===2&&hind.length===2);
  // From the middle of the bough and from places nearer the trunk, where the run-up is shorter.
  for(const back of [0,1.6,3.1]){
    const x=PERCH.x-back,start={...PERCH,x,y:back?runBranchTop(x,PERCH.z)+BRANCH_CLEARANCE:PERCH.y};
    const last=new Map<number,T.Vector3>();let slip=0,stretch=0,crouch=0,rest=0;
    for(let i=0;i<=Math.round(CLIMB_TOP_AT*60);i++){
      const time=i/60,pose=departurePosition(time,start);glider.group.position.set(pose.x,pose.y,pose.z);departureOrientation(time,glider.group.quaternion);
      glider.update(time,pose.spread,0,pose.gait,pose.climbing,pose.travel,pose.ground,pose.launch,pose.tailLift,true,undefined,departureMotion(pose,motion));
      glider.group.updateMatrixWorld(true);skin.skeleton.update();
      if(!pose.leap){last.clear();continue;}
      crouch=Math.max(crouch,pose.leap.crouch);
      const middle=(legs:typeof fore)=>legs.reduce((sum,leg)=>sum.add(skin.skeleton.bones[leg.paw]!.getWorldPosition(new T.Vector3())),new T.Vector3()).multiplyScalar(.5);
      const span=middle(fore).distanceTo(middle(hind));if(!pose.leap.fore.held&&!pose.leap.hind.held)stretch=Math.max(stretch,span);else rest=Math.max(rest,0);
      for(const leg of LIMB_BIND){
        const pair=leg.foot[2]<0?pose.leap.fore:pose.leap.hind;skin.skeleton.bones[leg.paw]!.getWorldPosition(point);
        if(!pair.held||pair.contact<1){last.delete(leg.paw);continue;}
        const before=last.get(leg.paw);if(before)slip=Math.max(slip,before.distanceTo(point));last.set(leg.paw,point.clone());
      }
    }
    assert.ok(crouch>.9,`gather before the drive: ${crouch}`);assert.ok(slip<.02,`a paw on its hold stays there: ${slip}`);
    assert.ok(stretch>2.6,`fore and hind paws part widely in the air: ${stretch}`);
  }
  assert.ok(GRIP_AT<CLIMB_SIDE_AT&&CLIMB_SIDE_AT<CLIMB_TOP_AT&&SOLE>0);glider.dispose();
});
