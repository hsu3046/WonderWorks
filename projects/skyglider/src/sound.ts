// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Air, feet and falling water, heard from the camera that follows the glider, and its theme.
import {birds,crickets,gusts} from '../../shared/runtime/nature';
import {createSound,near,type Mixer,type Part,type Score} from '../../shared/runtime/sound';
import type {FlightMode} from './scene';

/** A small waltz and a rest while the squirrel is on its feet. The strings open when it leaps. */
export const OAK:Part={from:0,loop:[0,31]},FLIGHT:Part={from:32,loop:[35,97.5]};

/** The guided glide covers its route at about this many metres a second. */
const CRUISE=12.5;
/** Steady air and water hiss across the whole range of the strings, so they stay behind the theme. */
const BEHIND=.42;
/** How loud the recorded waterfall is, so that it takes the place of the one made in code. */
const WATER=1.35;
export interface FlightMoment {
 time:number;mode:FlightMode;night:boolean;
 /** Metres a second through the air, or over the ground. */
 speed:number;
 /** From the moment the hind feet leave the tree until they meet the grass. */
 airborne:boolean;bank:number;
 /** Paw falls so far, and whether they land on bark or on grass. */
 steps:number;bark:boolean;
 falls:readonly {distance:number;side:number;width:number}[];
}
export function compose(mixer:Mixer):Score<FlightMoment>{
 const theme=mixer.track(new URL('./theme.mp3',import.meta.url).href);
 const breeze=mixer.noise({hz:420}),leaves=mixer.noise({filter:'bandpass',hz:2900,q:.5});
 const rush=mixer.noise({filter:'bandpass',hz:420,q:.6}),edge=mixer.noise({filter:'bandpass',hz:2400,q:.8});
 // Until the recorded water has loaded, two bands of noise stand in for it.
 const water=mixer.loop(new URL('./sounds/waterfall.m4a',import.meta.url).href,8);
 const thunder=mixer.noise({hz:240}),spray=mixer.noise({filter:'bandpass',hz:1500,q:.45});
 const sing=birds(mixer),chirp=crickets(mixer);
 return (now,before,seconds)=>{
  const aloft=now.airborne&&(now.mode==='journey'||now.mode==='landing');
  // The leap cuts the waltz short. After a landing the flight has time to die away.
  if(aloft)theme.play(FLIGHT,{fade:.7});else theme.play(OAK,{fade:3.2,delay:3.6});
  theme.level(now.night?.72:.9,1.2);theme.tone(now.night?2600:20000,1.2);
  const gust=gusts(now.time),pace=now.airborne?Math.min(1.6,now.speed/CRUISE):0;
  breeze.level(BEHIND*(.12+gust*.18),.5);leaves.level(BEHIND*(now.airborne?.02:.03+gust*gust*.18),.4);
  // Air rises in pitch with speed, and the outer wing hisses in a turn.
  rush.level(BEHIND*pace*(.44+gust*.26),.3);rush.tone(240+pace*380+Math.abs(now.bank)*260,.3);
  edge.level(BEHIND*pace*(.03+Math.abs(now.bank)*.24),.2);edge.pan(-now.bank*1.6,.3);
  let level=0,side=0;
  for(const fall of now.falls){const loud=near(fall.distance,38)*fall.width/13;level+=loud;side+=loud*fall.side;}
  if(level>0)side/=level;
  // Air takes the hiss of a far fall away before its roar.
  water.level(water.ready?BEHIND*WATER*Math.min(1,level*.94):0,.3);water.tone(2400+Math.min(1,level)*11000,.4);water.pan(side*.6,.3);
  const made=water.ready?0:BEHIND;
  thunder.level(made*Math.min(.8,level*.75),.3);spray.level(made*Math.min(.34,level*.30),.3);
  thunder.pan(side*.5,.3);spray.pan(side*.8,.3);
  if(now.night)chirp(.016,seconds);else sing(now.airborne?.018:.05,seconds,now.airborne?.12:.3);
  if(now.steps!==before.steps&&!now.airborne){
   const foot=now.steps%2?-.18:.18;
   mixer.burst(now.bark?{hz:1250+Math.random()*500,to:480,q:1.6,length:.05,level:.5,pan:foot}:{hz:700+Math.random()*300,to:300,q:.7,length:.075,attack:.012,level:.42,pan:foot});
   if(now.bark)mixer.strike({hz:210+Math.random()*40,to:130,length:.045,level:.12,pan:foot});
  }
  if(now.airborne&&!before.airborne)mixer.burst({hz:300,to:1500,q:.7,length:.95,attack:.24,level:.50});
  // The hind feet meet the grass; a few hops still follow before the squirrel stands.
  if(now.mode==='landing'&&before.airborne&&!now.airborne){
   mixer.burst({filter:'lowpass',hz:620,to:120,length:.26,attack:.008,level:.55});
   mixer.burst({hz:2600,q:.6,length:.34,attack:.03,level:.08,delay:.03});
  }
 };
}
export const createFlightSound=(button:HTMLButtonElement)=>createSound(button,compose,{room:1.8});
export type FlightSound=ReturnType<typeof createFlightSound>;
