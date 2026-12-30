// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {clamp, smooth, wheelbase} from './route.ts';
import {circuit, covered, onBridge, roadAt, wrap} from './lake.ts';

export interface Input { throttle:number; brake:number; steer:number }
export const neutral=():Input=>({throttle:0,brake:0,steer:0});
export const maxSpeed=99/3.6;
const lane=1.76;
const limit=2.97; // Keep the body inside the rails, even at full lock.
const ease=(a:number,b:number,dt:number,tau:number)=>a+(b-a)*(1-Math.exp(-dt/tau));
export function vehicle(distance=0){
  return {s:wrap(distance),lateral:lane,heading:0,speed:0,acceleration:0,steer:0,
    roll:0,pitch:0,pedal:0,cruise:false,clock:0,rpm:820,gear:0};
}
export type Vehicle=ReturnType<typeof vehicle>;
export function centreCar(car:Vehicle){
  car.lateral=lane;
  car.heading=car.steer=car.roll=car.pitch=0;
}

// Engine revolutions per km/h, including final drive and rolling radius.
// Separate up/down thresholds keep the automatic gearbox from hunting.
const ratios=[142,88,59,43,32];
function engine(car:Vehicle,dt:number){
  const speed=car.speed*3.6;
  const revs=speed*ratios[car.gear];
  if(car.gear<ratios.length-1&&revs>2450+1600*car.pedal)car.gear++;
  else if(car.gear>0&&revs<1120+620*car.pedal)car.gear--;
  const idle=820+520*car.pedal;
  const target=Math.max(idle,speed*ratios[car.gear]+car.pedal*125);
  car.rpm=ease(car.rpm,target,dt,.14);
}

// Look through a corner. Braking before the apex keeps the lateral load
// gentle even on the two descending bends on the far side of the lake.
export function scenicSpeed(s:number){
  let desired=13.4+1.2*Math.sin(s*6*Math.PI/circuit);
  for(const ahead of [0,12,24,36,52]){
    const bend=Math.abs(roadAt(s+ahead).curvature);
    desired=Math.min(desired,Math.sqrt(1.54/Math.max(.001,bend)+ahead*2.3));
  }
  return desired;
}

// Bicycle model expressed relative to the road. The heading is the angle
// between the rolling direction and the centreline, not an offset to the view.
function step(car:Vehicle,input:Input,dt:number,pace:number){
  const {s,lateral,heading,speed:v}=car;
  const p=roadAt(s);
  if(input.brake||input.throttle||input.steer)car.cruise=false;
  const verge=smooth(2.57,limit,Math.abs(lateral));
  const resistance=.29+.00255*v*v+9.81*p.slope+verge*.42;
  const throttle=input.brake?0:input.throttle;
  const desired=car.cruise?clamp((pace-v)*.86,-2.25,1.87):
    throttle*3.32*(1-.11*smooth(11,maxSpeed,v))-input.brake*5.7-resistance;
  car.pedal=ease(car.pedal,car.cruise?clamp((desired+resistance)/3.32,0,1):throttle,dt,.15);
  car.acceleration=ease(car.acceleration,desired,dt,input.brake?.095:.27);
  // Hold a full stop even on the steepest downhill until the pedal is used.
  car.speed=!v&&!car.cruise&&!throttle?0:clamp(v+car.acceleration*dt,0,maxSpeed);
  if(car.speed===maxSpeed)car.acceleration=0;
  if(car.speed===0){
    car.acceleration=0;
    if(!throttle&&!car.cruise)car.pedal=0;
  }

  engine(car,dt);
  const steer=clamp(input.steer,-1,1);
  const radiusFactor=1-p.curvature*lateral;
  const follow=p.curvature/radiusFactor;
  // Only cruise tracks the lane. In manual mode the wheel unwinds to
  // straight ahead on release, regardless of the approaching bend.
  const reach=6+.55*v;
  const guide=follow+2*(lane-lateral)/(reach*reach)-2.35*heading/reach;
  const hand=.85*steer*(.019+.066/(1+.017*Math.min(v,22)**2));
  const turn=car.cruise?clamp(guide,-.097,.097):hand;
  const lock=Math.atan(wheelbase*turn);
  car.steer=ease(car.steer,lock,dt,steer?.26:.14);
  const curvature=Math.tan(car.steer)/wheelbase;
  const ds=car.speed*Math.cos(heading)*dt/radiusFactor;
  car.s=wrap(s+ds);
  car.heading=clamp(heading+car.speed*curvature*dt-p.curvature*ds,-.41,.41);
  car.lateral=clamp(lateral+car.speed*Math.sin(car.heading)*dt,-limit,limit);
  if(Math.abs(car.lateral)>=limit&&car.lateral*car.heading>0){
    // The rail guides the tyres along its tangent without resetting progress.
    car.heading=ease(car.heading,0,dt,.055);
  }
  car.roll=ease(car.roll,clamp(-(car.speed**2)*curvature*.005,-.028,.028),dt,.33);
  car.pitch=ease(car.pitch,clamp(car.acceleration*.0036,-.016,.01),dt,.24);
  car.clock+=dt;
}
export function advance(car:Vehicle,input:Input,seconds:number){
  const pace=car.cruise?scenicSpeed(car.s):0;
  const steps=Math.ceil(seconds*120);
  for(let i=0;i<steps;i++)step(car,input,seconds/steps,pace);
}
export function roadMix(car:Vehicle){
  const v=car.speed;
  return {
    gain:smooth(0,4,v)*(.18+.78*(v/17)**.83+.12*car.pedal+.18*Number(covered(car.s))+.07*Number(onBridge(car.s))),
    pitch:.69+.31*Math.min(v/15.6,1.25)+.048*car.pedal,
  };
}
