// SPDX-License-Identifier: GPL-3.0-only © 2026 AIB Inc.
import {MathUtils} from 'three';

// Repeat intervals divide the one-minute recording. Silence between takes
// keeps the isolated movements sparse. Each stem follows the transport gain.
const stems = [
  ['sparrows',20,2.4],
  ['waterlap',15,6.9],
  ['silk',30,9.8],
  ['timber',30,25.8]
];

async function decode(context, name, period) {
  const response = await fetch(new URL('./audio/'+name+'.mp3',import.meta.url));
  if (!response.ok) throw Error(name+' HTTP '+response.status);
  const clip = await context.decodeAudioData(await response.arrayBuffer());
  const buffer = context.createBuffer(clip.numberOfChannels,period*context.sampleRate,context.sampleRate);
  for (let i=0;i<clip.numberOfChannels;i++) buffer.copyToChannel(clip.getChannelData(i),i);
  return buffer;
}

export function ambience(clock) {
  let buffers, current;
  const levels = [1,0,0,0];
  clock.addEventListener('ww-palace-mix', ({detail:{source,output,origin}})=>{
    const context = output.context;
    const channels = [];
    current = channels;
    let ended = false;
    source.addEventListener('ended',()=>{
      ended = true;
      if (current===channels) current=null;
      for (const channel of channels) {
        if (!channel) continue;
        channel.player.stop();
        channel.player.disconnect();
        channel.volume.disconnect();
      }
    },{once:true});
    buffers ??= stems.map(([name,period])=>decode(context,name,period).catch(error=>{
      console.warn('Palace effect unavailable',error);
      return null;
    }));
    buffers.forEach(async (pending,i)=>{
      const buffer=await pending;
      if (!buffer || ended || channels!==current) return;
      const player=context.createBufferSource(), volume=context.createGain();
      player.buffer=buffer;
      player.loop=true;
      player.connect(volume).connect(output);
      const now=context.currentTime;
      volume.gain.setValueAtTime(0,now);
      volume.gain.setTargetAtTime(levels[i],now,.08);
      channels[i]={player,volume};
      const phase = now-origin-stems[i][2];
      player.start(now,MathUtils.euclideanModulo(phase,buffer.duration));
    });
  });

  return ({x,y,z})=>{
    // Actual metre coordinates, so flying into the hall or across the pond
    // changes the mix even when the camera is off the director's path.
    const hall = 1-MathUtils.smoothstep(Math.max(Math.abs(x)-15,Math.abs(y)-10.5,z-19,3-z),0,4);
    const pond = 1-MathUtils.smoothstep(Math.max(Math.abs(x+129)-64,Math.abs(y-126)-56,z-7),0,32);
    const robes = 1-MathUtils.smoothstep(Math.hypot(Math.abs(x)-14,y+48,z-1),9,35);
    const next = [(.92-.72*hall)*(1-.32*pond),pond,Math.max(robes,.52*pond),.85*hall];
    for (let i=0;i<levels.length;i++) {
      if (Math.abs(levels[i]-next[i])<.005) continue;
      levels[i]=next[i];
      const volume=current?.[i]?.volume;
      if (volume) volume.gain.setTargetAtTime(next[i],volume.context.currentTime,.22);
    }
  };
}
