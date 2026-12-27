// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import type { PerspectiveCamera } from 'three';
import type { Mixer, Score } from '../runtime/sound.ts';
import type { Machine, Phase } from './machine.ts';
import { home } from './bay.ts';
import { aisle, at, defaults, front, type Listener, type Levels } from './aisle-sound.ts';

interface Motion {
  belt:number; drum:number; x:number; presses:number; knocks:number; wins:number; phase:Phase;
  ear:Listener; impactPan:number; force:number; chute:number;
}
export function sample(m:Machine,camera:PerspectiveCamera):Motion {
  const right=camera.matrixWorld.elements;
  const ear={x:camera.position.x,z:camera.position.z,rightX:right[0],rightZ:right[2]};
  return {
    belt:Math.min(1.35,Math.hypot(m.vx,m.vz)/.25),
    drum:Math.min(1.35,Math.abs(m.vy)/.23),
    x:at(ear,m.x,m.z).pan,presses:m.clicks,knocks:m.impacts,wins:m.wins.length,phase:m.phase,
    ear,impactPan:at(ear,m.impact.x,m.impact.z).pan,force:m.impact.force,
    chute:at(ear,home.x,home.z).pan,
  };
}

export function compose(m:Mixer,levels:Levels=defaults):Score<Motion> {
  const belt=m.drone({wave:'triangle',hz:134,cutoff:650});
  const gearing=m.drone({wave:'sawtooth',hz:245,cutoff:680});
  const whirr=m.noise({filter:'bandpass',hz:750,q:1.6});
  const cable=m.noise({filter:'bandpass',hz:1640,q:2.7});
  const winch=m.drone({wave:'triangle',hz:160,cutoff:940});
  const motor=m.loop('./sounds/winch.m4a',5);
  const button=m.takes('./sounds/press-a.mp3','./sounds/press-b.mp3');
  const claw=m.takes('./sounds/grip-a.mp3','./sounds/grip-b.mp3');
  const brake=m.takes('./sounds/brake.mp3');
  const pillow=m.takes('./sounds/puff-a.mp3','./sounds/puff-b.mp3');
  const chute=m.takes('./sounds/catch.mp3'),flap=m.takes('./sounds/flap.mp3');
  const jackpot=m.takes('./sounds/spark.mp3');
  const background=aisle(m,levels);
  let won=0,settle=0;
  return (v,before,dt)=>{
    const {belt:s,drum:w,x,ear=front}=v;
    const level=levels.cabinet;
    const opening=v.phase==='open'||v.phase==='release'||v.phase==='reset';
    const servo=opening||v.phase==='close';
    const prize=v.wins>before.wins;
    won=prize?.94:Math.max(0,won-dt);
    settle=Math.max(0,settle-dt);
    background(ear,dt,level===0?1:won>0?.54:v.phase==='close'?.76:1);

    // Keep the low, speed-dependent bearings under the recorded gear teeth.
    // With no decoder the original synthetic motor can still run on its own.
    const hum=level*(motor.ready?.52:1);
    belt.tone(74+106*s,.04); belt.level(.082*s*hum,.035);
    gearing.tone(155+335*s,.048); gearing.level(.024*s*hum,.05);
    whirr.tone(555+460*s); whirr.level((.052*s+.033*w)*hum);
    winch.tone((v.phase==='lift'?138:215)+101*w,.045); winch.level(.06*w*hum,.043);
    cable.tone(servo?(opening?980:690):1360+430*w); cable.level((servo?.054:.04*w)*hum,.057);
    motor.speed(servo?(opening?1.23:.92):.68+.23*s+(v.phase==='lift'?.24:.34)*w,.06);
    motor.level(motor.ready?level*(servo?.17:.17*s+.21*w):0,.045);
    for(const layer of [belt,gearing,whirr,cable,winch,motor])layer.pan(x,.05);
    if(!level)return;

    if(v.presses>before.presses){
      const pan=at(ear,before.phase==='right'?-.17:.17,.53).pan;
      if(!button({level:.76*level,pan,echo:.07})){
        m.burst({hz:2700,q:1.5,level:.21*level,length:.055,pan});
        m.burst({hz:920,level:.18*level,length:.036,delay:.018,pan});
      }
      m.strike({hz:500,to:280,level:.056*level,length:.062,pan});
    }
    // Don't turn one toy rattling the whole heap into a volley of thumps.
    if(v.knocks>before.knocks&&!settle){
      const pan=v.impactPan??x,force=.38+.62*(v.force??.7);
      settle=.16;
      if(!pillow({level:.74*level*force,speed:1.12-.21*force,pan,echo:.06})){
        m.burst({hz:320,q:1,level:.19*level*force,length:.16,pan});
      }
      m.strike({hz:111,to:57,level:.07*level*force,length:.12,pan});
    }
    const change=v.phase!==before.phase;
    if(change&&(v.phase==='lower'||v.phase==='lift'||v.phase==='release')){
      claw({level:.58*level,speed:v.phase==='lift'?.89:1.08,pan:x,echo:.09});
    }else if(s+w===0&&before.belt+before.drum>0&&v.phase!=='close'){
      if(!brake({level:.36*level,pan:x}))m.burst({hz:1160,level:.115*level,length:.072,pan:x});
      m.strike({hz:266,to:195,level:.046*level,length:.05,pan:x});
    }
    if(prize){
      const pan=v.chute??-.36;
      chute({level:.79*level,pan,echo:.09});
      // The speaker responds to the exit sensor, well after the fingers open.
      // The bell catches the top of the upward sweep, or rings alone if it's missing.
      const sweep=jackpot({level:.72*level,pan,delay:.075,echo:.12});
      for(const [hz,gain,length] of [[918,.102,.83],[2110,.044,.46],[3106,.015,.22]]){
        m.strike({hz,level:gain*level,length,pan,delay:sweep?.49:.066,echo:.17});
      }
      if(!flap({level:.46*level,delay:.23,pan,echo:.1})){
        m.burst({hz:417,q:2.8,level:.28*level,length:.13,delay:.12,pan});
        m.burst({hz:880,q:1.8,level:.13*level,length:.086,delay:.28,pan});
      }
    }
  };
}
