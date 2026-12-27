// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Observe a real shot, including actual constraint offsets and contact impulses.
import R from '@dimforge/rapier3d-compat';
import {Machine,DT,angle,hinge} from '../src/machine.ts';
import { attempt } from './run.mjs';
import { forceFactor } from '../src/padding.ts';
import {Vector3} from 'three';
await R.init();
const [edition='mix',x='83',z='8',id='0',seed='27',interval='9',power='1']=process.argv.slice(2);
const m=new Machine(edition,+seed),w=m.world;m.grip=+power;
const orig=m.step.bind(m);let time=0;
const bodies=[m.head,...m.fingers.map(f=>f.body)];
const d=m.dolls[+id],other=m.dolls.find(t=>t.kind==='penguin'),colliders=new Map();
for(let i=0;i<d.body.numColliders();i++)colliders.set(d.body.collider(i).handle,i);
const cradled=new Set(['open','lower','close','lift','return','release']);
const jerks=[],gaps=[],bursts=[];
let maxSpeed=0;
let was=null;const results=[];
const vec=b=>new Vector3().copy(b),mm=x=>Math.round(x*1000);
m.step=()=>{
  orig();time++;
  if(!cradled.has(m.phase)||!d.active)return;
  const hits=[],joints=[],speeds=[],centers=[],loads=[0,0,0],loadSum=[0,0,0];
  const p=vec(d.body.translation()),v=vec(d.body.linvel()),q=d.body.rotation(),omega=vec(d.body.angvel());
  const head=vec(m.head.translation());
  for(const [j,b] of bodies.entries()) {
    if(j){
      const s=j===1?-1:1;
      const pos=vec(b.translation()),rot=b.rotation();
      const dev=pos.distanceTo(head.clone().add(new Vector3(s*hinge*m.scale,0,0).applyQuaternion(m.head.rotation())));
      joints.push(dev);
      centers.push(pos.clone().add(new Vector3(-s*.045,-.178,0).multiplyScalar(m.scale).applyQuaternion(rot)));
      speeds.push(b.angvel().z);
    }
    for(let i=0;i<b.numColliders();i++){
      const c=b.collider(i);
      w.contactPairsWith(c,o=>{
        let imp=0,dist=0;
        w.contactPair(c,o,contact=>{for(let a=0;a<contact.numContacts();a++){
          imp+=contact.contactImpulse(a)*forceFactor(w);dist=Math.min(dist,contact.contactDist(a));
        }});
        loadSum[j]+=imp;
        const index=colliders.get(o.handle);
        if(index==null)return;
        loads[j]+=imp;
        if(imp>.001)hits.push([j,i,index,mm(dist),+imp.toFixed(3)]);
      });
    }
  }
  const entry={t:time*DT,mode:m.phase,elapsed:m.elapsed,h:head.y,head,driver:[m.x,m.y,m.z],tilt:m.head.rotation(),vh:m.vy,angles:m.fingers.map(angle),v,p,omega,q,joints,speeds,centers,hits,loads,loadSum,neighbor:other?.body.translation()};
  const total=loads.reduce((a,b)=>a+b,0);
  if(was){
    const acceleration=v.clone().sub(was.v).length()/DT;
    entry.acceleration=acceleration;
    if(acceleration>15)jerks.push([time,m.phase,Math.round(acceleration),hits.map(row=>row[2])]);
    if(total>.005)maxSpeed=Math.max(maxSpeed,v.length());
    if(v.y>.04&&total<.002)gaps.push([time,m.phase,Math.round(v.y*1000)]);
    const delta=Math.max(...joints);
    if(delta>.00085)bursts.push([time,m.phase,+delta.toFixed(4)]);
  }
  if(time%(+interval)===0||m.phase!==was?.mode)console.log(time,m.phase,mm(m.y),...entry.angles.map(a=>Math.round(57.296*a)),...joints.map(x=>mm(x)),...Object.values(p).map(mm),mm(v.y),Math.round(omega.length()*57.3),...loads.map(x=>x.toFixed(1)),hits.map(row=>row.slice(0,3).join('')).join(' '));
  was=entry;results.push(entry);
};
const a=attempt(m,+x,+z);
console.log(a.wins,a.lift,'maxSpeed',maxSpeed,'peakJointError',Math.max(...results.flatMap(r=>r.joints)),'peakSpeed',Math.max(...results.flatMap(r=>r.speeds.map(Math.abs))));
console.log('jerks',jerks.length,JSON.stringify(jerks.slice(0,8)),'no-support upward',gaps.length,JSON.stringify(gaps.slice(0,5)),'disjointed',bursts.length);
for(const phase of ['lower','close','lift','return','release']){
  const rows=results.filter(r=>r.mode===phase);
  if(!rows.length)continue;
  const deviations=rows.map(({tilt:t,head:p,driver:[x,,z]})=>[
    1000*(p.x-x),1000*(p.z-z),Math.atan2(t.x,t.w)*360/Math.PI,Math.atan2(t.z,t.w)*360/Math.PI,
  ]);
  const spans=deviations[0].map((_,i)=>[Math.min,Math.max].map(fn=>fn(...deviations.map(row=>row[i])).toFixed(1)).join('..'));
  console.log(phase,'X mm, Z mm, pitch deg, roll deg',...spans);
}
if(process.env.OUT)(await import('node:fs')).writeFileSync(process.env.OUT,JSON.stringify(results));
m.dispose();
