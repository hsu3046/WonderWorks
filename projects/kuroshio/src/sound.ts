// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { media } from './media.ts';
import type { Mixer, Score, Part } from '../runtime/sound';

export const currents:Part={from:0,loop:[6,134]};
export const bubbleDuration=53;
export interface Room { approach:number }

// The original introduction plays once. The last swell joins its counterpart
// at six seconds, independently of the aquarium clock and swimming speed.
export function compose(mixer:Mixer):Score<Room> {
  const track=mixer.track(media('./calm-currents.m4a'));
  const bubbles=mixer.loop(media('./bubbles.m4a'),bubbleDuration);
  track.play(currents);
  track.level(.625,.24);
  return ({approach})=>{
    bubbles.level(.096+.049*approach*approach,.46);
    bubbles.tone(2450+1600*approach,.38);
  };
}

// The shared sound button owns mute state. Hand it the first gesture exactly
// once, leaving direct button activation and the M shortcut to their handlers.
export function firstGesture(button:HTMLButtonElement,signal:AbortSignal) {
  const gate=new AbortController();
  signal.addEventListener('abort',()=>gate.abort(),{once:true});
  function begin(e:Event){
    if(!e.isTrusted)return;
    if(e instanceof KeyboardEvent&&(e.metaKey||e.altKey||e.ctrlKey||e.repeat))return;
    gate.abort();
    if(e.target instanceof Element && e.target.closest('#ww-sound') &&
       (!(e instanceof KeyboardEvent)||[' ','Enter'].includes(e.key)))return;
    if(button.contains(e.target as Node)&&(!(e instanceof KeyboardEvent)||[' ','Enter'].includes(e.key)))return;
    if(e instanceof KeyboardEvent&&e.key.toLowerCase()==='m')return;
    if(button.getAttribute('aria-pressed')==='false')button.click();
  }
  const opts={capture:true,signal:gate.signal};
  window.addEventListener('click',begin,opts);
  window.addEventListener('pointerup',begin,opts);
  window.addEventListener('keydown',begin,opts);
}
