// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import type {Vector3} from 'three';
import {mixIn,type Surface} from './terrain.ts';

// 1976 U.S. Standard Atmosphere, kg/m³ at geometric heights 0..150 km.
// NASA NTRS 20070032693, table 4.1.1. Interpolate scale height, not density.
const density=[1.225,.4135,.08891,.01841,.003996,.001027,.0003097,8.283e-5,
  1.846e-5,3.416e-6,5.604e-7,9.708e-8,2.222e-8,8.152e-9,3.831e-9,2.076e-9];
export function airDensity(height:number){
  const x=Math.min(15,Math.max(0,height/10)),i=Math.min(14,Math.floor(x));
  return density[i]*Math.pow(density[i+1]/density[i],x-i);
}

// km/s², km and kg/m². The drive tracks a velocity command with finite
// response. Split gravity and exact quadratic damping over the effective
// force interval of that controller. K cancels the cross-track component
// with lift/thrust to keep the selected pitch, X uses powered station keeping.
export const gravity=(radius:number,gm:number)=>gm/(radius*radius);
export const ballisticCoefficient=1250;
export function atmosphericStep(v:Vector3,s:Surface,seconds:number,hold:boolean){
  const speed=v.length();
  if(!speed||seconds<=0)return;
  const weight=gravity(s.local.length(),s.b.gm)*seconds;
  if(hold)v.multiplyScalar(Math.max(0,1-weight*s.up.dot(v)/(speed*speed)));
  else v.addScaledVector(s.up,-weight);
  const drag=.5*airDensity(s.height)*1000/ballisticCoefficient;
  v.multiplyScalar(1/(1+drag*v.length()*seconds));
}
// Climb-out also crosses dense air. Limit dynamic pressure and stagnation
// flux while leaving the original ground speed envelope in charge near land.
export function climbLimit(h:number){
  const rho=airDensity(h);
  return Math.min(Math.sqrt(115/(500*rho)),Math.cbrt(.65/(.183*Math.sqrt(rho/1.6))));
}

// Check the whole forward ray in the frame of an Earth ellipsoid enlarged
// by the entry altitude. A high-speed departure can skim below 290 km yet
// never touch the upper atmosphere. Ease in only for a real approach.
export function entryApproach(s:Surface,direction:Vector3){
  if(s.height<=125)return 1;
  const stretch=(s.b.r+125)/(s.b.polar+125);
  const line=direction.clone().applyQuaternion(s.q.clone().invert());
  const closest=s.local.clone();
  line.y*=stretch;closest.y*=stretch;
  const along=Math.max(0,-closest.dot(line)/Math.max(1e-12,line.lengthSq()));
  const height=closest.addScaledVector(line,along).length()-s.b.r;
  return mixIn((145-height)/20);
}

// Flight-assist envelope for a powered explorer, not a ballistic propagator.
// The pilot can always command a lower speed. Steeper passes penetrate
// deeper before braking. Level flight blends continuously into climb-out.
export function entryLimit(height:number,sink:number){
  if(height>=290||sink<=-.12)return Infinity;
  const level=47-14*(sink-.32)*mixIn((height-12)/22);
  const cruise=.295+7.59/(1+Math.exp((level-height)/10));
  const approach=.009*Math.max(0,height-122)**2;
  return (cruise+approach)/mixIn((sink+.12)/.12);
}

// Keep the simulation clock independent of local airspeed. Restore 1× in
// the last km, on climb-out, at a low setpoint or when the pilot brakes.
export function entryClock(height:number,agl:number,sink:number,speed:number,ceiling:number,nominal:number){
  if(!Number.isFinite(ceiling)||speed<=0)return 1;
  const engage=mixIn((agl-.85)/2.7)*mixIn(sink/.12)*mixIn(speed/Math.min(.54,ceiling))
    *mixIn((290-height)/60);
  // Slow the clock through peak heating so a vertical pass remains legible.
  const window=mixIn((height-16)/19)*mixIn((162-height)/40);
  const playback=1-window*(.32+.39*mixIn((sink-.32)/.68));
  return 1+engage*Math.max(0,Math.min(20,nominal/ceiling)*playback-1);
}

// Relative Sutton–Graves heating for a fixed nose radius. Units and scale
// factors only set artistic exposure. Dynamic pressure is measured in kPa.
// Incidence affects the visible bow layer and attitude response separately.
export function entryLoad(h:number,v:number,sink:number){
  const rho=airDensity(h);
  const pressure=500*rho*v*v;
  const flux=Math.sqrt(rho)*v**3;
  const incoming=mixIn((sink+.015)/.105);
  const through=incoming*mixIn((126-h)/22)*mixIn((v-1.65)/1.85);
  const angle=Math.sqrt(Math.min(1,Math.max(0,sink)));
  const heat=through*(1-Math.exp(-flux*(.27+.40*angle)));
  const shake=incoming*mixIn((126-h)/25)*mixIn((v-.61)/2.75)
    *(.24*heat+.76*(1-Math.exp(-pressure*(.08+.12*angle))))*(.52+.73*angle);
  return {heat,pressure,shake};
}

export class EarthEntry {
  heat=0;
  shake=0;
  pressure=0;
  angle=0;
  time=0;
  flow=0;
  incoming=false;
  reset(){
    this.heat=this.shake=this.angle=this.pressure=this.time=this.flow=0;
    this.incoming=false;
  }
  // Use ground-relative velocity in the current body frame. Never include
  // heliocentric velocity or the multiplier used to shorten the approach.
  update(s:Surface|undefined,v:Vector3,dt:number){
    if(!dt)return;
    if(!s||s.b.id!==399||s.height>160){this.reset();return}
    const speed=v.length(),sink=speed?Math.min(1,Math.max(-1,-v.dot(s.up)/speed)):0;
    const load=entryLoad(s.height,speed,sink);
    this.pressure=load.pressure;
    this.angle=Math.asin(sink)*180/Math.PI;
    this.incoming=sink>.012&&speed>.01&&s.height<=125&&s.clearance>1;
    this.time+=dt;
    this.flow+=dt*(.38+Math.min(1.5,speed/8));
    this.heat+=(load.heat-this.heat)*(1-Math.exp(-dt*(load.heat>this.heat?8:4.1)));
    this.shake+=(load.shake-this.shake)*(1-Math.exp(-dt*9));
    if(this.heat<.0003)this.heat=0;
    if(this.shake<.0003)this.shake=0;
  }
  // Deterministic, band-limited angular response. Applied to the rendered
  // camera only, never to guidance, terrain clearance or pointing controls.
  motion(){
    const t=this.time,w=this.shake*(.82+.18*Math.sin(5.3*t+.8*Math.cos(2.2*t)));
    return {
      pitch:w*(.0051*Math.sin(43*t)+.0038*Math.sin(68*t+.8)+.0026*Math.cos(21*t)),
      yaw:w*(.0036*Math.sin(38*t+2.5)+.0027*Math.sin(58*t+.7)),
      roll:w*(.013*Math.sin(9.4*t)+.0035*Math.cos(32*t)+.0028*Math.sin(49*t))
    };
  }
}
