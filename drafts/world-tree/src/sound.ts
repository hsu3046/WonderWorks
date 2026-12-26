// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The air, water and small impacts are synthesized by Wonderworks' sound-effects mixer.
import {chance,type Mixer,type Score} from '../runtime/sound.ts';

export interface Ear {
  wind:number;
  high:number;
  water:number;
  branch:number;
  calls:number;
  side:number;
}

export function compose(mixer:Mixer):Score<Ear> {
  const air=mixer.noise({filter:'lowpass',hz:360,q:.49});
  const tree=mixer.noise({filter:'bandpass',hz:534,q:1.34});
  const leaves=mixer.noise({filter:'bandpass',hz:1720,q:.85});
  const flow=mixer.noise({filter:'bandpass',hz:941,q:.67});
  const ice=mixer.noise({filter:'highpass',hz:2875,q:.55});
  return (now,before,dt)=>{
    const gust=Math.min(1,now.wind*.22);
    air.level(.09+.29*gust+.10*now.high,.6);air.tone(176+350*gust,.64);
    tree.level(.021+.09*gust*(1-now.high*.54),.37);tree.tone(322+148*gust,.57);
    leaves.level((.039+.17*now.branch)*gust,.35);leaves.tone(1360+475*gust,.4);
    flow.level(now.water*(.089+.051*gust),.51);flow.pan(-.27,.64);
    ice.level(.044*now.water,.5);ice.pan(.12,.81);
    if(chance(.46*now.water,dt)){
      const hz=530+Math.random()*660;
      mixer.strike({hz,to:hz*1.95,level:.025,length:.065,attack:.006,echo:.14,pan:-.54+Math.random()*.65});
    }
    if(chance(.21*now.branch,dt))
      mixer.burst({hz:1970,to:734,length:.46,level:.056,pan:Math.random()*1.5-.75,q:.38,attack:.071});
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
