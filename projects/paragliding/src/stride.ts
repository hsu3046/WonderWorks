// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import type {Flight} from './flight.ts';
import {clamp,smooth} from './relief.ts';

// One complete cycle per pair of footfalls, with longer steps at a run.
export const strideLength=(speed:number)=>1.38+.255*Math.min(speed,6.6);

export function launchStride(f:Flight) {
  const air=Math.max(0,f.time-f.launchedAt);
  const speed=Math.min(f.groundspeed,6.6);
  const pace=smooth(1.25,5.8,speed);
  const drive=f.runOut?smooth(.01,1.05,speed):smooth(.05,1.8,speed);
  const landing=smooth(0,.18,f.landTime);
  const running=Math.max(landing,1-smooth(0,1.1,air));
  const weight=drive*Math.max(landing*(.54+.46*pace),1-smooth(0,.48,air));
  // The last foot finishes its swing as the harness takes the load.
  const release=clamp(air/.37);
  const phase=f.landTime>0?f.strides:f.strides+.12+.185*speed/strideLength(speed)*release*(2-release);
  const angle=2*Math.PI*(phase-.10);
  return {phase,pace,drive,running,weight,angle,
    side:weight*Math.cos(angle),bounce:-weight*Math.cos(2*angle)};
}
export type Stride=ReturnType<typeof launchStride>;

export function footstep(f:Flight,gait:Stride,side:number){
  const {phase,pace,drive}=gait;
  const step=(phase+(side<0?.5:0))%1;
  const contact=.47-.24*pace;
  let swing=clamp((step-contact)/(1-contact));
  // During stance, the foot travels backwards at ground speed. The
  // smooth return matches that velocity at toe-off and at heel strike.
  const reach=strideLength(f.groundspeed)*(step-smooth(0,1,swing))-(.235-.095*pace);
  let z=.094*side*(1-drive)+reach*drive;
  if(f.runOut){
    const {steps}=f.runOut;
    const index=2*Math.floor(phase+(side<0?.5:0))-(side<0?1:0);
    const plant=steps[index],next=steps[index+2];
    // The faster the run, the shorter the time spent on a planted foot.
    const start=plant?plant.time+(steps[index+1]?steps[index+1].time-plant.time:0)*(.91-.51*pace):0;
    swing=next?smooth(start,next.time,f.landTime):0;
    const from=plant?.mark??.06;
    z=f.groundTravel-from-((next?.mark??from)-from)*swing;
    if(steps.length===1)z=.09*side;
  }
  const lift=Math.sin(Math.PI*swing)*(f.runOut?1:drive);
  const x=(.14-.036*drive+.025*lift)*side;
  const c=Math.cos(f.heading),d=Math.sin(f.heading);
  const ground=(offset:number)=>f.ground.height(f.x+c*x-d*(z+offset),f.z+d*x+c*(z+offset));
  const groundWeight=f.landTime>0?1:1-smooth(0,.34,f.time-f.launchedAt);
  const slope=Math.atan2(ground(-.16)-ground(.08),.24)*groundWeight;
  const pitch=slope-lift*(.42+.38*pace)*Math.cos(Math.PI*swing);
  // Once airborne let the feet hang freely, even over a sudden drop.
  const height=(ground(0)-f.y)*groundWeight-.96*(1-groundWeight)+.154/Math.cos(slope);
  const liftHeight=f.runOut?.085+.22*pace:.14+.15*pace;
  const y=Math.min(-.14,height+lift*liftHeight*(1+.26*Math.cos(Math.PI*swing)));
  return {x,y,z,pitch};
}
