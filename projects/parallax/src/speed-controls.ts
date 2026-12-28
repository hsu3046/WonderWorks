// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {constrain,railSpeed,railPosition,stops,presets,readSpeed} from './throttle';
import type {Pilot} from './pilot';

const el=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;
export function speedControls(pilot:Pilot){
  const dial=el<HTMLInputElement>('dial');
  const rail=el('rail'),marks=el('marks'),last=stops.length-1;
  dial.max=String(last);
  const ticks=stops.map((_,i)=>{
    const tick=document.createElement('i');
    tick.style.left=i/last*100+'%';
    marks.append(tick);return tick;
  });
  function set(value:number){
    if(!Number.isFinite(value))return;
    const speed=pilot.setting=Math.min(pilot.hull.limit,constrain(value));
    const label=readSpeed(speed),x=railPosition(speed);
    el('thrustLabel').hidden=speed>presets[2];
    el('setting').textContent=label;
    dial.value=String(x);dial.setAttribute('aria-valuetext',label);
    el('throttle').style.setProperty('--level',x/last*100+'%');
    const near=Math.round(x),snapped=Math.abs(speed-railSpeed(near))<1e-8;
    rail.classList.toggle('snapped',snapped);
    ticks.forEach((tick,i)=>{
      tick.classList.toggle('passed',i<x);
      tick.classList.toggle('current',snapped&&i===near);
    });
  }
  const gear=(i:number)=>set(presets[Math.max(0,Math.min(3,i))]);
  dial.oninput=()=>set(railSpeed(dial.valueAsNumber));
  // A focused slider stays keyboard accessible. Step over the snap zone
  // instead of getting stuck on the same tick with native 0.001 increments.
  dial.onkeydown=e=>{
    const step=['ArrowLeft','ArrowDown','PageDown'].includes(e.key)?-1:
      ['ArrowRight','ArrowUp','PageUp'].includes(e.key)?1:0;
    if(!step)return;
    e.preventDefault();
    const x=dial.valueAsNumber;
    set(railSpeed(step>0?Math.floor(x)+1:Math.ceil(x)-1));
  };
  // Pointer users can return to steering immediately. Keyboard users retain the slider.
  dial.onpointerup=()=>dial.blur();
  return {gear,set};
}
