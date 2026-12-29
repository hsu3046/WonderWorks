// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { bounded, home, stations, type View } from './dimensions.ts';

export function navigation(index=0) {
  const eye={...stations[index]??home};
  const target={...eye};
  function move(dx:number,dy:number,approach:number) {
    target.x+=dx;
    target.y+=dy;
    target.approach+=approach;
    bounded(target);
  }
  const held=new Set<string>();
  function stop(){held.clear()}
  function walk(seconds:number) {
    const dx=Number(held.has('KeyD'))-Number(held.has('KeyA'));
    const dz=Number(held.has('KeyW'))-Number(held.has('KeyS'));
    if(!dx&&!dz)return false;
    const step=seconds/Math.hypot(dx,dz);
    move(dx*.46*step,0,dz*.33*step);
    return true;
  }
  function key(code:string,down:boolean){
    if(!/^Key[WASD]$/.test(code))return false;
    if(!down)held.delete(code);
    else if(!held.has(code)){
      held.add(code);
      // A tap between two animation frames must still move the eye.
      if(held.size===1)walk(.075);
    }
    return true;
  }
  function choose(v:View) {
    stop();
    Object.assign(target,v);
    bounded(target);
  }
  function snap(v:View) {
    choose(v);
    Object.assign(eye,target);
  }
  // Use wall time for the visitor, even if the exhibit clock is stopped.
  function ease(dt:number,direct:boolean) {
    const walking=held.size>0&&walk(dt);
    const k=direct ? 1 : 1-Math.exp(-dt*(walking?12:6.6));
    let moving=false;
    for(const key of ['x','y','approach'] as const){
      const delta=target[key]-eye[key];
      if(direct || Math.abs(delta)<.000045) eye[key]=target[key];
      else {eye[key]+=k*delta; moving=true;}
    }
    return moving||walking;
  }
  function station() {
    return stations.findIndex(v=>Math.abs(v.approach-target.approach)+Math.abs(v.x-target.x)+Math.abs(v.y-target.y)<.002);
  }
  return {eye,target,move,key,stop,choose,snap,ease,station};
}
export type Navigation = ReturnType<typeof navigation>;
