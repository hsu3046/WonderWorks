// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {workOutput} from '../../shared/runtime/sound';

export function waterSound(signal:AbortSignal){
  const bubbles=new Audio('./marine/bubbles.m4a');
  bubbles.loop=true;
  const volume=document.querySelector<HTMLInputElement>('#ww-volume');
  const setVolume=()=>{bubbles.volume=.4*(volume ? volume.valueAsNumber/100 : 1);};
  setVolume();
  volume?.addEventListener('input',setVolume,{signal});
  let output:AudioNode|undefined;
  let context:AudioContext|undefined,paused=false,unlocked=false;
  const speaker=document.querySelector('#ww-sound');
  const audible=()=>unlocked&&!paused&&!document.hidden&&speaker?.ariaPressed!=='false';
  function sync(){
    if(!audible()){bubbles.pause();if(context?.state==='running')void context.suspend();return;}
    if(context?.state==='suspended')void context.resume();
    if(bubbles.paused)bubbles.play().catch((error:DOMException)=>{
      if(error.name!=='AbortError'&&error.name!=='NotAllowedError')console.warn('Bubbles unavailable',error);
    });
  }
  function unlock(){unlocked=true;sync();}
  for(const event of ['pointerup','keydown'])window.addEventListener(event,unlock,{capture:true,signal});
  const observer=new MutationObserver(sync);
  if(speaker)observer.observe(speaker,{attributes:true,attributeFilter:['aria-pressed']});
  signal.addEventListener('abort',()=>{observer.disconnect();bubbles.pause();void context?.close();},{once:true});
  return {
    pause(value:boolean){paused=value;sync();},
    ripple(pan:number){
      if(!audible()||!window.AudioContext)return;
      const ctx=context??=new AudioContext();
      output??=workOutput(ctx,signal);
      const now=ctx.currentTime,source=ctx.createBufferSource(),filter=ctx.createBiquadFilter();
      const gain=ctx.createGain(),panner=ctx.createStereoPanner();
      const buffer=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.65),ctx.sampleRate);
      const data=buffer.getChannelData(0);
      for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
      source.buffer=buffer;panner.pan.value=pan*.75;
      filter.type='bandpass';filter.Q.value=.85;
      filter.frequency.setValueAtTime(580,now);filter.frequency.exponentialRampToValueAtTime(94,now+.55);
      gain.gain.setValueAtTime(0,now);gain.gain.linearRampToValueAtTime(.29,now+.048);
      gain.gain.exponentialRampToValueAtTime(.0001,now+.64);
      source.connect(filter).connect(gain).connect(panner).connect(output);
      source.start();
    },
  };
}
