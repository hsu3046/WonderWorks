// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The film and the live Web Audio graph use the same cues and gain structure.
import type {Ear} from './sound.ts';

export const intro=.82,cycle=140,musicLevel=.215;
// The final harp resonance continues underneath the pickup. Work in-place
// on the decoded buffer: a second 140-second stereo PCM allocation is expensive.
export function joinCarol(buffer:AudioBuffer){
  const hz=buffer.sampleRate,first=Math.round(intro*hz),end=first+cycle*hz;
  const overlap=Math.min(buffer.length-end,Math.round(2.85*hz));
  if(overlap<.35*hz)throw Error('Incomplete carol tail');
  for(let channel=0;channel<buffer.numberOfChannels;channel++){
    const wave=buffer.getChannelData(channel);
    for(let i=0;i<overlap;i++){
      const pickup=Math.min(1,i/(.14*hz));
      wave[first+i]=wave[first+i]*Math.sin(.5*Math.PI*pickup)+
        wave[end+i]*Math.cos(.5*Math.PI*i/overlap);
    }
  }
  return buffer;
}

export function carol(context:BaseAudioContext,out:AudioNode,buffer:AudioBuffer,enabled=true,offset=0){
  const song=context.createBufferSource(),volume=context.createGain();
  volume.gain.value=enabled?musicLevel:0;
  song.buffer=joinCarol(buffer);
  song.loopStart=intro;song.loopEnd=intro+cycle;song.loop=true;
  song.connect(volume).connect(out);
  song.start(context.currentTime,intro+offset);
  return (on:boolean)=>volume.gain.setTargetAtTime(on?musicLevel:0,context.currentTime,.14);
}

export type Cue={offset:number;length:number;rate:number;gain:number;pan:number};
// A single natural jingle, a double shake, and a longer descending rattle.
// Leave space for the decay. A rapid series of taps cannot build up a loud chord.
export function chimes(){
  let last=-5,previous=0;
  return (now:Ear,before:Ear,seconds:number):Cue|undefined=>{
    const tapped=now.calls>before.calls;
    const opening=before.z>193.4&&now.z<=193.4;
    const root=before.z>20.7&&now.z<=20.7;
    const crown=before.high<.88&&now.high>=.88;
    if(!(tapped||opening||root||crown)||seconds-last<(tapped?.38:2.3))return;
    last=seconds;
    if(tapped){
      const index=previous++%3;
      return {offset:[.044,3.17,6.72][index],length:[1.14,.92,1.44][index],
        rate:[.89,1.07,.74][index],gain:.51,pan:now.side*.76};
    }
    if(root||crown)return {offset:5.22,length:3.28,rate:.82,gain:.61,pan:.19};
    return {offset:.045,length:2.65,rate:.96,gain:.52,pan:-.24};
  };
}
export function ring(context:BaseAudioContext,output:AudioNode,echo:AudioNode|undefined,buffer:AudioBuffer,cue:Cue){
  const at=context.currentTime,source=context.createBufferSource(),panner=context.createStereoPanner();
  const level=context.createGain(),duration=cue.length/cue.rate;
  source.buffer=buffer;source.playbackRate.value=cue.rate;
  panner.pan.value=cue.pan;
  level.gain.setValueAtTime(0,at);
  level.gain.linearRampToValueAtTime(cue.gain,at+.026);
  level.gain.setValueAtTime(cue.gain,at+.42*duration);
  level.gain.linearRampToValueAtTime(0,at+duration);
  source.connect(level).connect(panner).connect(output);
  if(echo){
    const send=context.createGain();send.gain.value=.53;
    panner.connect(send).connect(echo);
  }
  source.start(at,cue.offset);
  source.stop(at+duration+.005);
}
