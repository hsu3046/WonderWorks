// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. https://www.aib.vote
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CLEARANCE,LIFT_LIMIT,SINK_LIMIT,STEER_LIMIT,advanceGlide,calmFor,clearGround,createGlideState,floating,nudgeGlide} from '../src/gliding.ts';

const DT=1/60;

test('pressing, holding and releasing a key never changes the speed of the glide at once, not even at the limits',()=>{
  const state=createGlideState();let steer=0,lift=0,steerSpeed=0,liftSpeed=0,fastest=0;
  const keys:Array<[number,number,number]>=[[1,0,1.2],[0,0,1],[-1,1,5],[0,0,.1],[1,-1,9],[0,-1,6],[0,1,9],[0,0,4]];
  for(const [right,up,seconds] of keys)for(let i=0;i<seconds*60;i++){
    advanceGlide(state,right,up,DT);const across=(state.steer-steer)/DT,rise=(state.lift-lift)/DT;
    assert.ok(Math.abs(across-steerSpeed)<1&&Math.abs(rise-liftSpeed)<.65,`speed jumps by ${across-steerSpeed} and ${rise-liftSpeed}`);
    assert.ok(Math.abs(state.steer)<=STEER_LIMIT&&state.lift<=LIFT_LIMIT&&state.lift>=-SINK_LIMIT);
    fastest=Math.max(fastest,Math.abs(across));steer=state.steer;lift=state.lift;steerSpeed=across;liftSpeed=rise;
  }
  assert.ok(fastest>8,'a held key still carries the squirrel briskly aside');
});

test('the glide answers a key within a quarter of a second, and a tap too short for a frame still counts',()=>{
  const held=createGlideState();for(let i=0;i<15;i++)advanceGlide(held,1,0,DT);assert.ok(held.steerSpeed>3);
  const tapped=createGlideState();nudgeGlide(tapped,0,1);for(let i=0;i<60;i++)advanceGlide(tapped,0,0,DT);assert.ok(tapped.lift>.3&&tapped.lift<1.2,`${tapped.lift}`);assert.ok(Math.abs(tapped.liftSpeed)<.3,'and dies away again');
});

test('a hill ahead is met early with a smooth climb that keeps the gap to the ground',()=>{
  const state=createGlideState(),speed=12.5,ground=(x:number)=>30+14/(1+Math.exp(-(x-90)/6)),path=36;let y=NaN,rate=0;
  for(let i=0;i<14*60;i++){
    const x=i*DT*speed,now=path+clearGround(state,ahead=>ground(x+ahead*speed),()=>path,DT);
    assert.ok(now-ground(x)>=CLEARANCE-1.5-1e-9,`gap ${now-ground(x)} at ${x}`);
    if(i>1){const next=(now-y)/DT;assert.ok(Math.abs(next-rate)<.5,`the climb jerks by ${next-rate} at ${x}`);rate=next;}
    y=now;
  }
  assert.ok(y-ground(14*speed)>CLEARANCE,'full gap over the plateau');
});

test('the squirrel floats: it rises and sinks, sways and rolls without a jerk, never quite the same way twice',()=>{
  const at=(t:number)=>({...floating(t,1)});let high=-Infinity,low=Infinity,wide=0;
  for(let t=0;t<60;t+=DT){
    const a=at(t-DT),b=at(t),c=at(t+DT);high=Math.max(high,b.up);low=Math.min(low,b.up);wide=Math.max(wide,Math.abs(b.side));
    assert.ok(Math.abs(c.up-2*b.up+a.up)/DT<.05&&Math.abs(c.side-2*b.side+a.side)/DT<.05,'a swell, not a shiver');assert.ok(Math.abs(b.roll)<.22&&Math.abs(b.pitch)<.12);
  }
  assert.ok(high-low>.9&&high-low<1.6,`rise and fall ${high-low}`);assert.ok(wide>.3&&wide<.6);
  assert.ok(Object.values(floating(3,0)).every(v=>v===0),'and lies still when told to');assert.equal(calmFor(.5),0);assert.equal(calmFor(5),1);
});
