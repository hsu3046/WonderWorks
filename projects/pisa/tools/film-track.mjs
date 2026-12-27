// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The film and its sound edit use the same timeline. A cut is a seek,
// never an instruction to sound all the contacts skipped by that cut.
import {Trial,initial,objects} from '../src/physics.ts'
import {takes,soundFrame} from '../src/acoustics.ts'

export const cuts=[0,174,291,396,642,888,1053,1317,1524,1704,1800]
const trial=new Trial()
const layers=[]
export const times=Array.from({length:1800},(_,frame)=>{
  const i=cuts.findLastIndex(c=>c<=frame),t=frame/60
  if(frame===cuts[i]){
    trial.configure({air:i===6||i===7,bodies:i===8?[objects[7]]:initial.bodies})
    trial.speed=i===5 ? 0.1:i===8 ? 0.25:1
  }
  let elapsed=0
  if(i===3)elapsed=Math.max(0,t-7)
  if(i===4)elapsed=Math.max(0,t-11.08)
  if(i===5)elapsed=trial.run.first+(t-15.85)*.1
  if(i===6)elapsed=frame>=1185?10.1+(frame-1185)/60:t-17.55
  if(i===7)elapsed=trial.run.duration+(t-24.55)
  if(i===8)elapsed=trial.run.first+(t-26.44)*.25
  const from=trial.time
  trial.seek(elapsed)
  if(frame!==cuts[i]&&frame!==1185){
    const ear=j=>({pan:i===8||i===7?0:(j-1)*.24,gain:i===3 ? 0.76:1})
    const {cues}=soundFrame(trial,from,ear)
    for(const cue of cues)layers.push({...cue,t,rate:trial.speed})
  }
  return elapsed
})

// Inputs start with picture at 0. Resample each take once and place its
// attack on the first visible contact frame, including slow-motion shots.
export function filmMix(){
  const inputs=['-ss','1.04','-i','public/music/bach-aria.mp3']
  const mix=['[1:a]aresample=48000,volume=.72,afade=t=in:d=0.45,afade=t=out:st=26.5:d=3.45[aria]']
  const next={}
  let tracks='[aria]'
  layers.forEach(({voice,pan,level,speed,rate,t},i)=>{
    const count=next[voice]??0
    const bank=takes[voice]
    inputs.push('-i','public/sound/'+bank[count%bank.length]+'.wav')
    next[voice]=count+1
    // Keep small sounds audible against the piano, especially in the
    // feather close-up. Use only a modest pitch drop in the replays.
    const amount=level*(voice==='plume'&&t>=17.55?1.58:voice==='latch'?1.18:rate===1 ? 0.98 : 0.91)
    const left=amount*Math.sqrt((1-pan)/2),right=amount*Math.sqrt((1+pan)/2)
    const hz=Math.round(48000*speed*rate**.095)
    mix.push('['+(i+2)+':a]asetrate='+hz+',aresample=48000,pan=stereo|c0='+left+'*c0|c1='+right+
      '*c0,adelay='+Math.round(t*48000)+'S:all=1[hit'+i+']')
    tracks+='[hit'+i+']'
  })
  mix.push(tracks+'amix=inputs='+(layers.length+1)+':duration=first:normalize=0,alimiter=limit=0.79:level=false:latency=true[score]')
  return [...inputs,'-filter_complex_threads','2','-filter_complex',mix.join(';'),'-map','0:v:0','-map','[score]',
    '-map_metadata','-1','-t','30','-c:a','aac','-b:a','192k','-ar','48000']
}
