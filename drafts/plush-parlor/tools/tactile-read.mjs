// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Probe the liner and the displacement grid independently during the lift.
import { Machine,DT } from '../src/machine.ts';
import { play } from './trial.mjs';
import { attempt } from './run.mjs';
import { Stuffing } from '../src/stuffing.ts';
import { hold,slip } from './plan.mjs';
for(const [e,id,x,z] of [['mix',0,...hold],['mix',0,...slip],['mini',4],['mini',0],['big',24]]){
 const m=new Machine(e),d=m.dolls[id],p=d.body.collider(0).translation(),start=m.dolls.map(t=>t.body.translation());
 const fill=new Stuffing(),orig=m.step.bind(m),rad=()=>Array.from({length:d.body.numColliders()},(_,i)=>d.body.collider(i).roundRadius()),initial=rad();
 let max=0,contacts=0,loft=0,off=0,frame=0,high=0;
 function delta(){let n=0;for(let i=0;i<fill.image.length;i+=4)n=Math.max(n,.25*Math.hypot(fill.image[i]-128,fill.image[i+1]-128,fill.image[i+2]-128));return n}
 fill.fit(d,m,0);const rest=delta();
 m.step=()=>{orig();if(d.active)high=Math.max(high,d.body.translation().y-start[id].y);
 if(++frame%2||!d.active)return;
 fill.fit(d,m,DT*2);
 if(m.phase==='lift'){
   max=Math.max(max,...rad().map((r,i)=>initial[i]-r));loft=Math.max(loft,delta());
   if(d.body.translation().y>.13){
    if(fill.supported>0)contacts++;else off++;
   }
 }
 };
 if(x)attempt(m,x,z);else play(m,p.x,p.z);
 const movement=m.dolls.map((t,i)=>{const q=t.body.translation(),s=start[i];return Math.hypot(q.x-s.x,q.z-s.z)});
 console.log(e,id,x,JSON.stringify({max,loft,rest,contacts,off,high,shift:movement[id],furthest:Math.max(...movement),winner:m.wins}));
 fill.texture.dispose();m.dispose();
}
