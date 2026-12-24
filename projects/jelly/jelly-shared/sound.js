// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Wet rubber on a plate. The gallery turns shared/runtime/sound.ts into the module below.
// Opened on its own, without that step, the study has no sound button and stays silent.
import {nativeMode} from './native.js';
const engine='../../shared/runtime/sound.js';

/**
 * Each frame describes the jelly: hands on it, how hard it shakes, how far its highest point
 * is off the plate, and counts of its pieces, bounces and resets.
 */
export function compose(mixer){
 const skin=mixer.noise({filter:'bandpass',hz:480,q:4.5});
 const wobble=mixer.drone({wave:'triangle',hz:170,cutoff:1300});
 const slap=(level)=>{
  mixer.burst({filter:'lowpass',hz:1500,to:210,length:.11,attack:.002,level});
  mixer.strike({wave:'triangle',hz:230,to:118,length:.13,level:level*.7});
 };
 let calm=0,fall=0;
 return (now,before,seconds)=>{
  const motion=Math.min(1,now.motion/1.6),rise=seconds?(now.lift-before.lift)/seconds:0;
  skin.level(now.held?motion*.42:0,.06);
  skin.tone(380+Math.min(1.5,now.lift)*620,.06);
  // The body hums with its own shaking, and the pitch bends with its height.
  wobble.level(now.held?motion*.05:Math.min(.24,motion*.42),.05);
  wobble.tone(165+Math.max(0,Math.min(1.6,now.lift))*150+motion*70,.05);

  if(now.resets!==before.resets){mixer.strike({hz:260,to:520,length:.12,attack:.008,level:.2});return;}
  if(now.pieces>before.pieces){
   // The blade goes through the skin, the flesh, and then meets the board.
   mixer.burst({filter:'bandpass',hz:2600,to:5200,q:.8,length:.14,attack:.02,level:.36});
   mixer.burst({filter:'lowpass',hz:1700,to:260,length:.2,attack:.012,level:.5,delay:.05});
   mixer.strike({wave:'triangle',hz:390,to:205,length:.08,level:.34,delay:.15});
   mixer.burst({hz:900,to:320,length:.05,level:.3,delay:.15});
   return;
  }
  if(now.bounces!==before.bounces)mixer.strike({hz:210,to:520,length:.17,attack:.012,level:.32});
  if(now.held>before.held){
   mixer.burst({filter:'lowpass',hz:900,to:280,length:.12,attack:.006,level:.42});
   mixer.strike({hz:290,to:180,length:.1,attack:.006,level:.2});
  }
  if(now.held<before.held){
   const pull=Math.min(1,before.lift/1.3+before.motion*.12);
   mixer.strike({wave:'triangle',hz:300+pull*300,to:150,length:.26,attack:.004,level:.1+pull*.24});
   mixer.burst({hz:1500,to:420,q:1.2,length:.09,level:.12+pull*.24});
  }
  // It meets the plate when a fall ends, not on every ripple.
  calm=Math.max(0,calm-seconds);
  if(now.held||rise>0)fall=0;
  else if(rise<fall)fall=rise;
  else if(!calm&&fall<-.7&&rise>fall*.3){slap(Math.min(.6,.1-fall*.12));calm=.16;fall=0;}
 };
}

/**
 * How hard these bodies shake, and how far their highest point is off the plate. Falling or
 * sliding as a whole is not shaking, so each body's own average speed is left out.
 */
export function stir(bodies){
 let energy=0,count=0,lift=0;
 for(const {p,v,rest} of bodies){
  const nodes=p.length/3;let x=0,y=0,z=0,speed=0;
  for(let i=0;i<p.length;i+=3){
   x+=v[i];y+=v[i+1];z+=v[i+2];speed+=v[i]*v[i]+v[i+1]*v[i+1]+v[i+2]*v[i+2];
   lift=Math.max(lift,p[i+1]-rest[i+1]);
  }
  count+=nodes;energy+=Math.max(0,speed-(x*x+y*y+z*z)/nodes);
 }
 return {motion:Math.sqrt(energy/Math.max(1,count)),lift};
}

/** Add the sound button once its module has loaded. The result is safe to call before then. */
export function jellySound(host){
 let sound;
 if(!nativeMode)import(engine).then(({createSound})=>{
  const button=document.createElement('button');
  button.id='sound';button.type='button';button.textContent='Sound';
  sound=createSound(button,compose,{onDemand:true});
  host.append(button);
 }).catch(()=>{});
 return {update:read=>sound?.update(true,read)};
}
