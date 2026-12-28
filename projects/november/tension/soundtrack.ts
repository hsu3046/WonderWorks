// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import type { Version } from './vendor/versions';
import { recording } from '../../shared/runtime/sound';

const songs: Record<Version,string> = {
  dawn: new URL('./music/dawn.mp3',import.meta.url).href,
  golden: new URL('./music/golden.mp3',import.meta.url).href,
  moonlit: new URL('./music/moonlit.mp3',import.meta.url).href,
  storm: new URL('./music/storm.mp3',import.meta.url).href,
};

export function soundtrack(context:AudioContext, output:AudioNode) {
  type Voice = { source:AudioBufferSourceNode; gain:GainNode; cleanup?:number };
  const active = new Map<Version,Voice>();
  let requested:Version | undefined;
  let revision=0;
  const status=document.querySelector<HTMLElement>('#music-status')!;

  // Retarget the current levels, including a reversal halfway through a fade.
  function fadeTo(scene:Version) {
    const now=context.currentTime;
    for(const [id,voice] of active) {
      const {source,gain}=voice;
      clearTimeout(voice.cleanup);
      const incoming=id===scene;
      const level=gain.gain, start=level.value;
      level.cancelScheduledValues(now);
      level.setValueAtTime(start,now);
      const duration=active.size===1 ? 2.1 : 2.4;
      for(let step=1;step<=48;step++){
        const angle=step/48*Math.PI*.5;
        const value=incoming ? Math.hypot(start*Math.cos(angle),.44*Math.sin(angle)) : start*Math.cos(angle);
        level.linearRampToValueAtTime(value,now+duration*step/48);
      }
      if(!incoming){
        // Use the audio clock so a suspended tab cannot truncate a fade.
        const end=now+duration;
        const release=()=>{
          const left=end-context.currentTime;
          if(left>0)voice.cleanup=window.setTimeout(release,left*1000+20);
          else {
            active.delete(id);
            source.stop();
          }
        };
        release();
      }
    }
  }

  return async (scene:Version) => {
    if(requested===scene)return;
    requested=scene;
    const request=++revision;
    status.textContent='';
    if(active.has(scene))return fadeTo(scene);
    try {
      // Keep the previous music audible until the replacement can actually start.
      const buffer=await recording(context,songs[scene]);
      if(request!==revision)return;
      const source=context.createBufferSource(),gain=context.createGain();
      gain.gain.value=0;
      source.buffer=buffer;
      source.loop=true;
      source.connect(gain).connect(output);
      source.onended=()=>{
        if(active.get(scene)?.source===source)active.delete(scene);
        source.disconnect();
        gain.disconnect();
      };
      active.set(scene,{source,gain});
      source.start();
      fadeTo(scene);
    } catch(error) {
      if(request!==revision)return;
      requested=undefined;
      status.textContent='Music unavailable. Select this weather again to retry.';
      console.warn('Could not play the scene music',error);
    }
  };
}
