// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import type { Mixer } from '../runtime/sound.ts';

// The right axis comes from the rendered camera, including a lean through the glass.
export interface Listener {x:number;z:number;rightX:number;rightZ:number}
export const front:Listener={x:0,z:1.57,rightX:1,rightZ:0};
export function at(ear:Listener,x:number,z:number) {
  const dx=x-ear.x,dz=z-ear.z;
  const distance=Math.hypot(dx,dz);
  const side=(dx*ear.rightX+dz*ear.rightZ)/Math.max(.5,distance);
  return {pan:Math.max(-.88,Math.min(.88,side)),distance};
}

export type Levels={music:number;arcade:number;cabinet:number};
export const defaults:Readonly<Levels>={music:.7,arcade:.8,cabinet:.85};

// Draw all sounds in a group before refilling it. Don't put the last sound
// from the old group next to a repeat at the start of the next one.
function rotation<T>(all:T[]) {
  let left:T[]=[],last:T;
  return ()=>{
    if(!left.length)left=all.slice();
    // Introduce the room with an unmistakable coin clink and a game sound.
    let i=Math.floor(Math.random()*(last===undefined?Math.min(3,left.length):left.length));
    if(left[i]===last)i=(i+1)%left.length;
    last=left.splice(i,1)[0];
    return last;
  };
}

export function aisle(m:Mixer,levels:Levels) {
  const music=m.track('./sounds/parlor.m4a');
  // Half a second of matching material on either side keeps the AAC padding
  // outside the loop. Start the one continuous source just once per visit.
  music.play({from:.5,loop:[.5,90.5]});
  const room=m.loop('./sounds/hall.m4a',25);
  const booth=(file:string,x:number,z:number,gain:number,length:number)=>
    ({play:m.takes(file),x,z,gain,length});
  // The same rows of machines as arcade.ts. Each one stays in place as we walk.
  const game=rotation([
    booth('./sounds/shooter.mp3',-2.89, .89,.48,1.1),
    booth('./sounds/bubbles.mp3', 2.89,1.88,.45,1.1),
    booth('./sounds/bumpers.mp3',-1.56,-1.73,.58,.92),
    booth('./sounds/counter.mp3', 1.56,-1.73,.78,2),
    booth('./sounds/bonus.mp3', -2.89,2.87,.53,1.4),
    booth('./sounds/racer.mp3', 2.89,3.86,.39,2),
    booth('./sounds/hockey.mp3',-2.89,3.86,.46,2.65),
  ]);
  const coin=rotation([
    booth('./sounds/payout.mp3',2.89,2.87,.76,1.25),
    booth('./sounds/yen.mp3',2.89,.89,.89,.58),
    booth('./sounds/change.mp3',-2.89,.89,.95,.79),
    booth('./sounds/slot.mp3',-2.89,1.88,.74,.49),
    booth('./sounds/tokens.mp3',1.56,-1.73,.92,1.05),
    booth('./sounds/medals.mp3',-1.56,-1.73,.87,3.5),
  ]);
  let remaining=.85+Math.random()*.55,coins=true;
  return (ear:Listener,dt:number,focus:number)=>{
    const background=levels.arcade*focus;
    music.level(.39*levels.music*focus,levels.music===0?.02:focus<1?.08:.38);
    room.level(room.ready?.255*background:0,background===0?.02:.2);
    room.pan(-ear.rightZ*.13,.26);
    // Use active play time. A suspended tab accumulates no missed chimes.
    remaining-=dt;
    if(remaining>0||!background)return;
    const cue=coins?coin():game();
    const {pan,distance}=at(ear,cue.x,cue.z);
    const level=cue.gain*background/(1+(distance/4.1)**2);
    cue.play({level,pan,echo:.21});
    coins=!coins;
    remaining=cue.length+.65+Math.random()*1.47;
  };
}
