// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {createSound,near} from '../runtime/sound';
import {SEAT_ENTRY,type Flight} from './flight';
import {clamp,isLake,smooth} from './relief';
import {ferrySound} from './routes';
import type {View} from './view';

interface SoundState {
  speed:number; gust:number; climb:number; turn:number; pull:number; height:number; first:boolean; vario:boolean;
  lake:boolean; time:number; range:number; pan:number; waterTime:number; landTime:number; steps:number;
  groundSpeed:number; settleDuration:number;
}

export function windSound(button:HTMLButtonElement,view:View){
  const sound=createSound<SoundState>(button,mixer=>{
    const left=mixer.noise({filter:'lowpass',hz:352,q:.65});
    const right=mixer.noise({filter:'lowpass',hz:369,q:.65});
    const fabric=mixer.noise({filter:'bandpass',hz:911,q:.83});
    const line=mixer.noise({filter:'bandpass',hz:1442,q:4.1});
    const trees=mixer.noise({filter:'bandpass',hz:577,q:.62});
    const wake=mixer.noise({filter:'bandpass',hz:152,q:1.32});
    const water=mixer.noise({filter:'bandpass',hz:1660,q:.51});
    const propeller=mixer.drone({wave:'sawtooth',hz:42.6,cutoff:280});
    const hull=mixer.noise({filter:'bandpass',hz:148,q:3.6});
    const foam=mixer.noise({filter:'bandpass',hz:754,q:.47});
    const ferry=[propeller,hull,foam];
    left.pan(-.73);right.pan(.73);
    let until=0;
    return (s,prev,dt)=>{
      const speed=clamp((s.speed-5)/10);
      const age=s.waterTime+s.landTime;
      const fade=1-smooth(s.settleDuration-1.7,s.settleDuration,age);
      const air=(.3+speed)*Math.exp(-age*2.8);
      if(s.waterTime>0&&!prev.waterTime){
        mixer.burst({level:.26,filter:'lowpass',hz:520,to:160,length:.48,pan:0});
        for(const pan of [-.58,.58])mixer.burst({level:.23,filter:'bandpass',hz:1960,to:360,length:.96,pan});
      }
      if(s.waterTime>=SEAT_ENTRY&&prev.waterTime<SEAT_ENTRY){
        mixer.burst({level:.42,filter:'lowpass',hz:435,to:94,length:.72,pan:0});
      }
      if(s.landTime>0&&(!prev.landTime||s.steps!==prev.steps)){
        const level=prev.landTime?.035+.056*smooth(0,6,s.groundSpeed):.18;
        const pan=s.steps%2?.25:-.25;
        mixer.burst({level,filter:'lowpass',hz:314,to:86,length:.16,pan});
        mixer.burst({level:level*.54,filter:'bandpass',hz:1650,to:497,length:.105,pan});
      }
      const ears=s.first?1:.78;
      const pressure=(.111+.044*s.gust)*air*ears;
      const curl=.46*clamp(s.turn,-1,1);
      left.level(pressure*(1+curl));
      right.level(pressure*(1-curl));
      left.tone(243+speed*246+s.gust*52);
      right.tone(266+speed*251+s.gust*43);
      line.level(.028*air**2);
      line.tone(771+speed*1120+109*s.turn);
      line.pan(s.turn*.57);
      fabric.level(.042*air+.017*Math.abs(s.climb));
      fabric.tone(533+397*speed);
      trees.level(s.lake?0:.062*near(s.height,68)*fade,.25);
      const swell=.84+.12*Math.sin(s.time*2.31)+.09*Math.sin(s.time*3.8+2.);
      water.level(s.waterTime>0?(.13+.23*Math.exp(-s.waterTime*1.5))*swell*fade:s.lake?.084*swell*near(s.height,32):0,.18);
      water.tone(1660+308*(swell-.8),.12);
      // Use simulated closing speed so the pitch stays in scale at 4x.
      const elapsed=s.time-prev.time;
      const closing=elapsed>0?clamp((prev.range-s.range)/elapsed,-25,25):0;
      const doppler=343/(343-closing);
      const proximity=near(s.range,78)*clamp((550-s.range)/270)*fade;
      const pulse=1+.1*Math.sin(s.time*7.31)+.06*Math.sin(s.time*10.13);
      propeller.tone(42.6*doppler*(1+.003*Math.sin(s.time*3.4)),.14);
      propeller.level(.087*proximity*pulse);
      hull.tone(148*doppler,.18);
      hull.level(.235*proximity*pulse);
      foam.level(.295*near(s.range,49)*swell*proximity);
      foam.tone(580+445*proximity*swell,.18);
      for(const layer of ferry)layer.pan(s.pan*.92,.075);
      wake.level(.036*Math.abs(s.turn)+.021*Math.abs(s.climb));
      wake.pan(-s.turn*.54);
      if(Math.abs(s.pull-prev.pull)>.063){
        mixer.burst({level:.023,filter:'bandpass',hz:628+Math.random()*135,to:210,length:.18,pan:s.turn});
      }
      // Rising air is a faster, higher instrument pulse. It remains
      // independent of the noise mix and can be turned off separately.
      until-=dt;
      if(s.vario&&s.climb>.19&&until<=0){
        const amount=clamp(s.climb/3.2);
        until=.56-.414*amount;
        mixer.strike({level:.042,hz:669+485*amount,length:until*.56,attack:.012,wave:'sine'});
      }
    };
  },{volume:.72,toggleFade:.16});
  return (f:Flight,running:boolean,vario:boolean)=>sound.update(running,()=>({
    speed:f.airspeed,groundSpeed:f.groundspeed,settleDuration:f.settleDuration,gust:Math.hypot(f.windX,f.windZ)/2.4,
    climb:f.vario,turn:f.steer,pull:f.bar+Math.abs(f.steer)*.67,height:f.clearance,first:view.first,vario,
    lake:isLake(f.x,f.z,f.y-f.clearance),time:f.time,waterTime:f.waterTime,landTime:f.landTime,steps:Math.floor(f.strides*2),
    ...ferrySound(view.world.position,view.world.matrixWorld.elements,f.time),
  }));
}
