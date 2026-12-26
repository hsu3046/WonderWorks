// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. https://www.aib.vote
import {clamp,smooth} from './landscape.ts';

/** Steering away from the tour: offsets to the side and in height, each with its own speed, so nothing starts or stops at once. */
export interface GlideState {steer:number;lift:number;steerSpeed:number;liftSpeed:number;/** The stick itself: how far the wings are set over, -1..1, and the seconds a short tap still holds it. */right:number;up:number;tapRight:number;tapUp:number;tapFor:number;/** Height added to stay clear of the ground, and its speed. */rise:number;riseSpeed:number;}
export const createGlideState=():GlideState=>({steer:0,lift:0,steerSpeed:0,liftSpeed:0,right:0,up:0,tapRight:0,tapUp:0,tapFor:0,rise:0,riseSpeed:0});
export const STEER_LIMIT=18,LIFT_LIMIT=22,SINK_LIMIT=15;
const STEER_SPEED=11,LIFT_SPEED=7,/** How fast the wings are set, and how fast the glide answers them, per second; how gently a limit is met. */SET=7,ANSWER=4,NEAR=1.5,/** A tap counts as a key held this long. */TAP=.10;
/** Gap kept above the ground, and how far ahead (seconds) and how steeply (units per second) the glide rises for a hill. */
export const CLEARANCE=4;
const AHEAD=3.2,SLOPE=6.5,STEPS=16;

/** A held key leans the glide over; letting go lets it swing back out. Limits are approached, never hit. */
export function advanceGlide(state:GlideState,right:number,up:number,dt:number):void{
  if(state.tapFor>0){right=right||state.tapRight;up=up||state.tapUp;state.tapFor-=dt;}
  const set=1-Math.exp(-dt*SET),settle=1-Math.exp(-dt*ANSWER);state.right+=(right-state.right)*set;state.up+=(up-state.up)*set;
  state.steerSpeed+=(state.right*STEER_SPEED-state.steerSpeed)*settle;state.liftSpeed+=(state.up*LIFT_SPEED-state.liftSpeed)*settle;
  state.steerSpeed=clamp(state.steerSpeed,(-STEER_LIMIT-state.steer)*NEAR,(STEER_LIMIT-state.steer)*NEAR);
  state.liftSpeed=clamp(state.liftSpeed,(-SINK_LIMIT-state.lift)*NEAR,(LIFT_LIMIT-state.lift)*NEAR);
  state.steer=(state.steer+state.steerSpeed*dt)*Math.exp(-dt*.15);state.lift=(state.lift+state.liftSpeed*dt)*Math.exp(-dt*.08);
}
/** A tap shorter than a frame still nudges the glide, as a push rather than a jump. */
export function nudgeGlide(state:GlideState,right:number,up:number):void{state.tapRight=right;state.tapUp=up;state.tapFor=TAP;}

/**
 * Height needed above `y` so that the glide passes over whatever lies ahead without ever climbing steeply.
 * `ground(seconds)` is the terrain below the path that many seconds from now and `path(seconds)` the height of the path there.
 */
export function clearGround(state:GlideState,ground:(ahead:number)=>number,path:(ahead:number)=>number,dt:number):number{
  let need=0;
  for(let i=0;i<=STEPS;i++){const ahead=AHEAD*i/STEPS;need=Math.max(need,ground(ahead)+CLEARANCE+1.2-path(ahead)-ahead*SLOPE);}
  // A critically damped follow keeps the climb smooth; the floor itself is only a last guard.
  const k=5.5;state.riseSpeed+=((need-state.rise)*k*k-2*k*state.riseSpeed)*dt;state.rise+=state.riseSpeed*dt;
  if(state.rise<0){state.rise=0;state.riseSpeed=Math.max(0,state.riseSpeed);}
  return Math.max(state.rise,ground(0)+CLEARANCE-1.5-path(0));
}

/** The air is never still: a slow swell lifts and lowers the squirrel, it slides a little to each side, and the wings follow late. */
export interface Float {side:number;up:number;/** Roll (left positive) and nose-up pitch, radians. */roll:number;pitch:number;/** Push of the air under the paws. */buoy:number;}
const SWELL=[[.34,1.62,0],[.15,2.71,1.1],[.24,.74,2.0]] as const,SWAY=[[.36,.97,.6],[.13,1.93,2.4]] as const;
export function floating(time:number,amount:number,out:Float={side:0,up:0,roll:0,pitch:0,buoy:0}):Float{
  let up=0,rate=0,push=0,side=0,slide=0;
  for(const [size,speed,phase] of SWELL){const a=time*speed+phase;up+=size*Math.sin(a);rate+=size*speed*Math.cos(a);push-=size*speed*speed*Math.sin(a-.45);}
  for(const [size,speed,phase] of SWAY){const a=time*speed+phase;side+=size*Math.sin(a);slide-=size*speed*speed*Math.sin(a+.35);}
  out.side=side*amount;out.up=up*amount;out.roll=-slide*.17*amount;out.pitch=rate*.075*amount;out.buoy=push*.050*amount;return out;
}
/** Seconds before touchdown over which the floating dies away, so that braking is clean. */
export const calmFor=(toTouchdown:number):number=>smooth(1.1,3.6,toTouchdown);
