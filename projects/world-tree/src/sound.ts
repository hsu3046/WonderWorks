// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The air, water and small impacts are synthesized by Wonderworks' sound-effects mixer.
import type {ForestMixer} from './acoustics.ts';
import {chance,type Score} from '../runtime/sound.ts';

export interface Ear {
  z:number;
  wind:number;
  high:number;
  water:number;
  branch:number;
  footfalls:number;
  patter:number;
  thump:number;
  pan:number;
  beat:number;
  flutter:number;
  perched:number;
  from:number;
  calls:number;
  side:number;
}

export function compose(mixer:ForestMixer):Score<Ear> {
  const air=mixer.noise({filter:'lowpass',hz:360,q:.49});
  const tree=mixer.noise({filter:'bandpass',hz:534,q:1.34});
  const leaves=mixer.noise({filter:'bandpass',hz:1720,q:.85});
  const flow=mixer.noise({filter:'bandpass',hz:941,q:.67});
  const ice=mixer.noise({filter:'highpass',hz:2875,q:.55});
  return (now,before,dt)=>{
    const gust=Math.min(1,now.wind*.22);
    air.level(.057+.233*gust+.10*now.high,.6);air.tone(176+350*gust,.64);
    tree.level(.021+.09*gust*(1-now.high*.54),.37);tree.tone(322+148*gust,.57);
    leaves.level((.026+.107*now.branch)*gust,.35);leaves.tone(1360+475*gust,.4);
    flow.level(now.water*(.068+.041*gust),.51);flow.pan(-.27,.64);
    ice.level(.044*now.water,.5);ice.pan(.12,.81);
    if(chance(.46*now.water,dt)){
      const hz=530+Math.random()*660;
      mixer.strike({hz,to:hz*1.95,level:.025,length:.065,attack:.006,echo:.14,pan:-.54+Math.random()*.65});
    }
    if(chance(.21*now.branch,dt))
      mixer.burst({hz:1970,to:734,length:.46,level:.056,pan:Math.random()*1.5-.75,q:.38,attack:.071});
    if(now.footfalls>before.footfalls){
      // Heel impact, granular compression and the delayed scuff of the toe.
      // The alternation follows actual arc length, even when walking backwards.
      const pan=now.footfalls%2===0?-.19:.19;
      const colour=.72+Math.random()*.51,press=.71+Math.random()*.46;
      const heel=.011+Math.random()*.018+(pan>0?.008:.0);
      mixer.burst({hz:237*colour,to:106,attack:heel,length:.26*press,level:.118*press,pan,q:.74,echo:.042});
      mixer.burst({hz:762*colour,to:1760*press,attack:heel*1.81,length:.305*press,level:.071*colour,pan,q:.57,delay:heel});
      mixer.burst({hz:2371*colour,to:623*press,attack:.031,length:.271*colour,level:.065*press,pan,q:.73,delay:heel+.084*press});
      for(let k=0;k<7;k++){
        const grit=Math.random();
        mixer.burst({hz:1650+2240*grit,to:780+1240*grit,length:.023+.058*grit,
          level:(.073-.008*k)*press,pan,attack:.003,delay:.027*k+grit*.037,q:1.26+grit*3.13});
      }
    }
    if(now.patter>before.patter&&now.thump>.03){
      mixer.burst({hz:527,to:208,level:.16*now.thump,pan:now.pan,attack:.012,length:.132,q:.64});
      mixer.burst({hz:2423,to:729,level:.094*now.thump,pan:now.pan,attack:.009,length:.23,delay:.044,q:1.12});
    }
    if(now.flutter>.027&&now.beat!==before.beat){
      mixer.burst({hz:765,to:294,level:.21*now.flutter,attack:.032,length:.166,q:.52,pan:now.from});
      mixer.burst({hz:2765,to:862,level:.117*now.flutter,attack:.024,length:.147,delay:.032,q:.8,pan:now.from});
    }
    if(now.perched>.05&&chance(.51*now.perched,dt)){
      // A brief, non-musical contact call, localised at the nearest resting bird.
      const h=2200+Math.random()*780;
      mixer.strike({hz:h,to:h*1.47,length:.082,attack:.017,level:.026*now.perched,echo:.31,pan:now.from});
      mixer.strike({hz:h*1.21,to:h*.78,length:.127,delay:.099,attack:.01,level:.021*now.perched,echo:.37,pan:now.from});
    }
    if(now.calls>before.calls){
      // Glassy, inharmonic partials of one ice drop, scattered in space with the pollen.
      const root=681+Math.random()*140;
      for(const [i,hz] of [1,2.69,4.37,6.42].entries()){
        mixer.strike({hz:hz*root,level:.073/(1+i),length:2.07-i*.32,attack:.009,pan:now.side*.74,echo:.76});
      }
      mixer.burst({hz:2600,to:680,length:.79,attack:.084,level:.064,pan:now.side*.63,q:.79,echo:.56});
    }
  };
}
