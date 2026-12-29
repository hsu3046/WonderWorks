// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {basis, clamp, smooth, suspension, type View} from './route.ts';
import {circuit, offset, roadAt, roadHeight} from './lake.ts';
import type {Vehicle} from './motor.ts';

export function chassis(car:Vehicle,reduced=false){
  // Map exactly five suspension cycles to the road. Axle shake dies away
  // with speed; body lean and pitch come from the actual lateral and pedal loads.
  const ride=suspension((car.s*5/circuit%1)*40);
  const gain=smooth(0,13,car.speed)*(reduced?.14:1);
  return {
    heave:ride.heave*gain,
    pitch:ride.pitch*gain+car.pitch*(reduced?.25:1),
    bank:ride.bank*gain+car.roll*(reduced?.25:1),
  };
}
export function driverCamera(car:Vehicle,view:View,rear:boolean,ratio:number,ride:ReturnType<typeof chassis>){
  const p=roadAt(car.s);
  const yaw=p.yaw+car.heading;
  const side=rear?-1.01:-.46;
  const eye=offset(p,car.lateral,roadHeight(car.lateral)+1.38+ride.heave);
  const ahead=rear?.59:0;
  const x=eye[0]+Math.cos(yaw)*side+Math.sin(yaw)*ahead;
  const z=eye[2]-Math.sin(yaw)*side+Math.cos(yaw)*ahead;
  const pitch=Math.atan(p.slope)-.018+ride.pitch;
  return basis(x,eye[1],z,car.clock,yaw+(rear?Math.PI+.188:view.yaw),
    rear?-pitch-.047:pitch+view.pitch,ride.bank,rear,ratio);
}
export function dashboard(car:Vehicle){
  const v=car.speed/20;
  const tach=clamp(.39*v+.42*car.pedal+.016*Math.sin(23*car.clock),0,1);
  return [-1.28+2.12*tach,-1.43+2.56*v];
}
