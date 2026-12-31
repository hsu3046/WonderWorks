// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {clamp,mix,smooth} from './relief.ts';
import {strideLength} from './stride.ts';

// Plan the footfalls once, in metres along the incoming ground track.
// A heel stays at the same world position until its toe lifts, even
// while the next step is getting shorter.
export function planRun(speed:number,hard:boolean,clear:(distance:number)=>boolean){
  const run=Math.min(speed,hard?4.2:7.3,speed*.74);
  const walk=Math.min(run,hard?1.48:1.64);
  const stroll=hard?walk:Math.min(walk,1.08);
  const load=hard?.25:.42;
  // Spread the deceleration over several more running strides, then ease
  // from a brisk walk into shorter, slower steps before the final stop.
  const jog=load+(run-walk)/(hard?2.7:1.4);
  const coast=jog+(hard?.58:2.12);
  const stop=coast+(hard?.62:1.06);
  const velocity=(t:number)=>t<load?mix(speed,run,smooth(0,load,t))
    :t<jog?mix(run,walk,smooth(load,jog,t))
    :t<coast?mix(walk,stroll,smooth(jog,coast,t))
    :stroll*(1-smooth(coast,stop,t));
  // Integrate the speed curve at fixed intervals, then compress its
  // time scale if an obstruction leaves less room than a full run.
  const count=Math.ceil(stop*120);
  const distances=[0];
  for(let i=0;i<count;i++){
    distances.push(distances[i]+velocity((i+.5)*stop/count)*stop/count);
  }
  const length=distances[count];
  let room=0;
  while(room<length){
    const next=Math.min(room+.25,length);
    if(!clear(next))break;
    room=next;
  }
  const scale=length>0?room/length:0;
  const duration=stop*scale;
  const distance=(t:number)=>{
    if(t>=duration)return room;
    const index=clamp(t/duration)*count,i=Math.min(Math.floor(index),count-1);
    return mix(distances[i],distances[i+1],index-i)*scale;
  };
  const speedAt=(t:number)=>t>=duration?0:velocity(t/scale);
  const steps=[{time:0,mark:-.18}];
  let cadence=0;
  for(let i=1;i<=count;i++){
    const time=i*duration/count,v=speedAt(time);
    const stride=strideLength(v)-.29*(1-smooth(1.48,4,v));
    cadence+=2*(distances[i]-distances[i-1])*scale/stride;
    if(cadence<steps.length-.38||duration-time<(hard?.65:1.02))continue;
    const reach=mix(.345,.255,smooth(1.6,5.8,v));
    steps.push({time,mark:Math.min(room,distance(time)+reach)});
  }
  // Bring the trailing foot alongside the planted one for a balanced stop.
  const last=steps[steps.length-1];
  if(duration>0){
    if(duration>.65)steps.push({time:mix(last.time,duration,hard?.54:.47),mark:room-.09});
    steps.push({time:duration,mark:room+.09});
  }
  function sample(t:number){
    let n=0;
    while(n+1<steps.length&&steps[n+1].time<=t)n++;
    const next=steps[n+1];
    const fraction=next?(t-steps[n].time)/(next.time-steps[n].time):0;
    return {speed:speedAt(t),distance:distance(t),strides:(n+fraction)*.5};
  }
  return {duration,steps,sample};
}
