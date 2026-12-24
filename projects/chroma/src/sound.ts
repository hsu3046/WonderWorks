// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Three voices, one for each part of the shape. They swell and ring as it moves.
import {createSound,type Mixer,type Score} from '../../shared/runtime/sound.ts';
import {columnProfile,ribbonProfile,waveProfile} from './geometry.ts';
import {sequenceFrame} from './sequence.ts';
import {palettes,type Mode,type Settings} from './state.ts';

type Form=Exclude<Mode,'sequence'>;
type Voices=[number,number,number];
const clamp=(value:number)=>Math.min(1,Math.max(0,value));
const swing=(angle:number)=>.5+.5*Math.sin(angle);
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
/** Open chords with shared notes, so one can glide into the next. In hertz. */
const chords:Record<Form,Voices>={
 columns:[196,293.7,392],ribbons:[174.6,293.7,440],disc:[164.8,246.9,392],orbit:[196,329.6,440],wave:[146.8,220,392],
};
/** Each palette moves the music to its own key, in semitones. */
const keys=Object.keys(palettes).map((_,i)=>[0,3,5,-2,2,-4][i%6]!);

/** How far each voice is through its swell, from 0 to 1, taken from the shape on screen. */
export function movement(form:Form,time:number,{amplitude,twist}:Pick<Settings,'amplitude'|'twist'>):Voices{
 const voice=(i:number)=>{
  if(form==='columns')return columnProfile(i,3,time,amplitude,twist).height/4.6;
  if(form==='wave')return (waveProfile(i,time,amplitude).height-.8)/3.6;
  if(form==='ribbons')return swing(ribbonProfile(time,amplitude,twist).angle*2+i*2.1);
  if(form==='disc')return swing(time*1.5-i*1.1);
  return swing(time*2+i*2.1);
 };
 return [voice(0),voice(1),voice(2)].map(clamp) as Voices;
}

export function hear(settings:Settings,time:number,turn:number){
 const at=time+settings.phase,forms=settings.mode==='sequence'?sequenceFrame(at):{from:settings.mode,to:settings.mode,fromTime:at,toTime:at,blend:0};
 const a=movement(forms.from,forms.fromTime,settings),b=movement(forms.to,forms.toTime,settings);
 const key=2**(keys[Object.keys(palettes).indexOf(settings.palette)]!/12);
 return {
  form:forms.blend<.5?forms.from:forms.to,palette:settings.palette,blend:forms.blend,turn,
  swell:a.map((value,i)=>mix(value,b[i]!,forms.blend)),
  notes:chords[forms.from].map((hz,i)=>mix(hz,chords[forms.to][i]!,forms.blend)*key),
 };
}
export type Moment=ReturnType<typeof hear>;

export function compose(mixer:Mixer):Score<Moment>{
 const voices=[0,1,2].map(i=>mixer.drone({wave:'triangle',hz:196*(1+i*.5),cutoff:1300}));
 const rush=mixer.noise({filter:'bandpass',hz:500,q:.8}),sweep=mixer.noise({filter:'bandpass',hz:900,q:1.2});
 voices.forEach((voice,i)=>voice.pan((i-1)*.6));
 const rising=[false,false,false];
 return (now,before,seconds)=>{
  now.swell.forEach((swell,i)=>{
   const note=now.notes[i]!;
   voices[i]!.level(.022+swell**1.6*(.12-i*.022),.1);
   voices[i]!.tone(note,.12);
   // Each part rings once as it reaches its height.
   const change=swell-before.swell[i]!;
   if(seconds&&rising[i]&&change<0&&swell>.6){
    mixer.strike({hz:note*2,length:1.1,attack:.006,level:.11,pan:(i-1)*.6,echo:.7});
    mixer.strike({hz:note*4.02,length:.4,attack:.004,level:.028,pan:(i-1)*.6,echo:.5});
   }
   if(change)rising[i]=change>0;
  });
  const morph=Math.sin(Math.PI*now.blend);
  rush.level(morph*.24,.12);rush.tone(320+now.blend*1300,.12);
  sweep.level(seconds?Math.min(1,Math.abs(now.turn-before.turn)/seconds/4)*.2:0,.08);
  if(now.palette!==before.palette)
   now.notes.forEach((hz,i)=>mixer.strike({hz:hz*2,length:.9-i*.15,attack:.004,level:.12,pan:(i-1)*.5,delay:i*.07,echo:.7}));
 };
}

export const createChromaSound=(button:HTMLButtonElement)=>createSound(button,compose,{room:2.4,volume:.65});
