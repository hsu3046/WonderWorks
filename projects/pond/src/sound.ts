// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// What the garden sounds like from where the camera is: above the water or beneath it.
import {birds,crickets,drop,gusts} from '../../shared/runtime/nature';
import {chance,createSound,type Mixer} from '../../shared/runtime/sound';

export interface PondMoment {
 time:number;breeze:number;rain:boolean;day:number;
 /** After five in the evening the birds hand over to the crickets. */
 evening:boolean;under:boolean;
 /** Touches on the water so far, and where the last one was: -1 is left, 1 is right. */
 touches:number;touchSide:number;
 hops:number;jumping:boolean;frogSide:number;
}
function splash(mixer:Mixer,level:number,pan:number){
 mixer.burst({filter:'lowpass',hz:1500,to:260,length:.24,attack:.006,level:level*.9,pan,echo:.2});
 mixer.strike({hz:190,to:430,length:.16,attack:.008,level,pan,echo:.2});
 for(let i=0;i<3;i++)drop(mixer,level*(.34-i*.08),pan+(Math.random()-.5)*.3,.12+i*.09+Math.random()*.04);
}
function croak(mixer:Mixer,pan:number){
 for(let i=0;i<9;i++)mixer.burst({hz:i<5?620:900,q:5,length:.032,level:.5*(i<5?.7+i*.07:1),pan,delay:i*.026,echo:.15});
}
export const createPondSound=(button:HTMLButtonElement)=>createSound<PondMoment>(button,mixer=>{
 const air=mixer.noise({hz:380}),leaves=mixer.noise({filter:'bandpass',hz:3000,q:.5});
 const lapping=mixer.noise({filter:'bandpass',hz:430,q:1.1}),deep=mixer.noise({hz:130});
 const rain=mixer.noise({filter:'highpass',hz:2300,q:.5}),surface=mixer.noise({filter:'bandpass',hz:950,q:.6});
 const sing=birds(mixer),chirp=crickets(mixer);
 return (now,before,seconds)=>{
  const wind=now.breeze*(.35+gusts(now.time)*.9),above=now.under?0:1;
  air.level(.16+wind*.55,.5);air.tone(300+wind*320,.5);
  leaves.level(.02+wind*wind*.5,.4);
  // Two slow swells, so the water never laps in time.
  const swell=.5+.3*Math.sin(now.time*1.13)+.2*Math.sin(now.time*1.91+2);
  lapping.level((.17+now.breeze*.18)*swell+(now.under?.10:0),.2);
  deep.level(now.under?.6:0,.35);
  rain.level(now.rain?.20*above+.02:0,.7);surface.level(now.rain?.16:0,.7);
  mixer.muffle(now.under?460:20000);
  if(now.rain&&chance(15,seconds))drop(mixer,.012+Math.random()*.03,Math.random()*1.8-.9);
  if(!now.rain&&chance(.5,seconds))drop(mixer,.03+Math.random()*.03,Math.random()*1.4-.7);
  // Bubbles that rise past the listener.
  if(now.under&&chance(1.7,seconds)){const side=Math.random()*1.6-.8;for(let i=0;i<4;i++)drop(mixer,.10,side,i*(.05+Math.random()*.05),.5+Math.random()*.5);}
  if(!now.rain){if(now.evening)chirp(.018*above,seconds);else sing(.05*above*now.day,seconds,.24);}
  if(now.touches!==before.touches)splash(mixer,.32,now.touchSide);
  if(now.hops!==before.hops)croak(mixer,now.frogSide);
  if(before.jumping&&!now.jumping)splash(mixer,.13,now.frogSide);
 };
},{room:1.6});
export type PondSound=ReturnType<typeof createPondSound>;
