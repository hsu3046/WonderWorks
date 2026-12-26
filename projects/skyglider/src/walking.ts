// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. https://www.aib.vote
import {BRANCH_CLEARANCE,CLIMB_BASE,PERCH,clamp,runBranchTop,smooth} from './landscape.ts';
import {HIND_LANDING,HOP_STRIDE,RUN_STRIDE,START_PHASE,TAKEOFF,WALK_START,WALK_STRIDE} from './glider-pose.ts';
import {FOOT_HEIGHT,STAND,type Point} from './landing.ts';
import {renderedTerrainHeight} from './terrain-surface.ts';

/** Metres a second at the two paces between which Shift changes. */
export const WALK_SPEED=3.2,RUN_SPEED=6.4;
/** Way covered in one round of the four feet: walking steps, or bounds that grow with the speed. */
export const strideAt=(speed:number,bounding:number):number=>WALK_STRIDE+(HOP_STRIDE+(RUN_STRIDE-HOP_STRIDE)*smooth(WALK_SPEED,RUN_SPEED,speed)-WALK_STRIDE)*bounding;
/** `radius` stops a walker. `reach` and `height` are those of the leaves above, for everything that flies over. */
export interface WalkObstacle {x:number;z:number;radius:number;reach?:number;height?:number;}
export interface WalkState {
  speed:number;travel:number;gait:number;yaw:number;pitch:number;roll:number;branchDistance:number;blocked:boolean;
  /** Rounds of the four feet so far; the fraction is the place within the current one. */
  phase:number;/** The feet are at work. */hopping:boolean;/** Way covered in the present round. */stride:number;
  /** 0 walks, 1 bounds. */
  bounding:number;/** Seconds without getting anywhere. */idle:number;
  /** Last direction of travel, so a hop begun before the key was released can still land. */
  dirX:number;dirZ:number;
  /** Speeding up (+) or braking (-), the rate and rest of a turn, and the roll into it. */
  push:number;turn:number;aim:number;lean:number;
}
export const createWalkState=(yaw=0):WalkState=>({speed:0,travel:0,gait:0,yaw,pitch:0,roll:0,branchDistance:0,blocked:false,phase:START_PHASE,hopping:false,stride:WALK_STRIDE,bounding:0,idle:0,dirX:0,dirZ:0,push:0,turn:0,aim:0,lean:0});
/** The hind feet have landed here, with the forepaws still down: a hop can end without a slide. */
export const SETTLE_PHASE=HIND_LANDING+.045;
/** An unfinished hop keeps at least this rhythm (hops per second) and this ground speed. */
const LAND_RATE=1.9,LAND_SPEED=1.5;
const branchLength=Math.hypot(CLIMB_BASE.x-PERCH.x,CLIMB_BASE.z-PERCH.z);
const branchX=(CLIMB_BASE.x-PERCH.x)/branchLength,branchZ=(CLIMB_BASE.z-PERCH.z)/branchLength;
export function walkingBranchPosition(distance:number,out:Point):Point{
  const d=clamp(distance,0,6);out.x=PERCH.x+branchX*d;out.z=PERCH.z+branchZ*d;
  out.y=runBranchTop(out.x,out.z)+BRANCH_CLEARANCE;return out;
}
function incline(x:number,z:number){
  const h=renderedTerrainHeight(x,z),dx=renderedTerrainHeight(x+.6,z)-renderedTerrainHeight(x-.6,z),dz=renderedTerrainHeight(x,z+.6)-renderedTerrainHeight(x,z-.6);
  return {h,dx:dx/1.2,dz:dz/1.2};
}
export function walkable(x:number,z:number,obstacles:readonly WalkObstacle[]):boolean{
  // Body-sized probes stop before steep cliff faces, water and solid props, not after crossing them.
  if(Math.abs(x)>395||z< -640||z>200)return false;
  for(const [ox,oz] of [[0,0],[1.8,0],[-1.8,0],[0,1.8],[0,-1.8]]){
    const sample=incline(x+ox!,z+oz!);if(sample.h<2||Math.hypot(sample.dx,sample.dz)>.65)return false;
  }
  return !obstacles.some(o=>Math.hypot(x-o.x,z-o.z)<o.radius+1.8);
}
/** How a body rests on the ground here when it faces `yaw`. */
export function standing(x:number,z:number,yaw:number):{y:number;pitch:number;roll:number}{
  const ground=incline(x,z),sin=Math.sin(yaw),cos=Math.cos(yaw);
  // The body follows the local plane; each paw conforms to curvature in the rig.
  return {y:ground.h+FOOT_HEIGHT*Math.sqrt(1+ground.dx**2+ground.dz**2)+STAND,pitch:Math.atan(-ground.dx*sin-ground.dz*cos),roll:Math.atan(ground.dx*cos-ground.dz*sin)};
}
/** One shared scene clock; distance drives feet even when pace or frame rate changes. */
export function advanceWalk(state:WalkState,position:Point,forward:number,right:number,cameraYaw:number,dt:number,onBranch:boolean,obstacles:readonly WalkObstacle[],fast=false):void{
  if(dt<=0)return;const pace=fast?RUN_SPEED:WALK_SPEED;
  const magnitude=Math.min(1,Math.hypot(forward,right)),length=Math.hypot(forward,right)||1,before=state.speed;
  // Pivoting right round costs speed: the hind feet push only where the nose points.
  if(magnitude){
    const facing=1-.72*smooth(1.0,2.6,Math.abs(state.aim));
    state.speed+=(pace*magnitude*facing-state.speed)*(1-Math.exp(-dt*8));
    // From rest the first round is already of the right kind; under way one turns smoothly into the other.
    const goal=fast?1:smooth(WALK_SPEED+.4,RUN_SPEED-.8,state.speed);
    state.bounding=state.hopping?state.bounding+(goal-state.bounding)*(1-Math.exp(-dt*7)):fast?1:0;
  }else if(state.bounding<.5)state.speed*=Math.exp(-dt*11);
  else state.speed+=((state.hopping?Math.min(state.speed,LAND_SPEED):0)-state.speed)*(1-Math.exp(-dt*(state.hopping?6:16)));
  const stride=strideAt(state.speed,state.bounding);state.stride=state.hopping?state.stride+(stride-state.stride)*(1-Math.exp(-dt*9)):stride;
  let dx=0,dz=0,sliding=false;
  if(onBranch){
    const direction=magnitude?clamp(forward-right,-1,1):state.hopping?Math.sign(state.dirX*branchX+state.dirZ*branchZ):0,from=state.branchDistance;
    state.branchDistance=clamp(from+direction*state.speed*dt,0,6);walkingBranchPosition(state.branchDistance,position);
    dx=branchX*(state.branchDistance-from);dz=branchZ*(state.branchDistance-from);
  }else if(magnitude||state.hopping){
    const vx=magnitude?(-Math.sin(cameraYaw)*forward+Math.cos(cameraYaw)*right)/length:state.dirX,vz=magnitude?(-Math.cos(cameraYaw)*forward-Math.sin(cameraYaw)*right)/length:state.dirZ;
    const steps=Math.max(1,Math.ceil(state.speed*dt/.16)),step=state.speed*dt/steps;
    for(let i=0;i<steps;i++){
      const x=position.x,z=position.z;
      if(walkable(x+vx*step,z+vz*step,obstacles)){position.x+=vx*step;position.z+=vz*step;}
      else if(!magnitude)break;
      else if(walkable(x+vx*step,z,obstacles)){position.x+=vx*step;sliding=true;}
      else if(walkable(x,z+vz*step,obstacles)){position.z+=vz*step;sliding=true;}
      dx+=position.x-x;dz+=position.z-z;
    }
  }
  const moved=Math.hypot(dx,dz),going=magnitude>0&&moved>1e-6;state.travel+=moved;state.blocked=magnitude>0&&moved<1e-6;
  if(moved>1e-6){
    // Feeling along an edge zigzags from frame to frame; the body only follows the average course.
    const follow=sliding&&state.hopping?1-Math.exp(-dt*5):1;state.dirX+=(dx/moved-state.dirX)*follow;state.dirZ+=(dz/moved-state.dirZ)*follow;
    const norm=Math.hypot(state.dirX,state.dirZ)||1;state.dirX/=norm;state.dirZ/=norm;
  }
  if(going){
    // Every start is a push from standing hind feet.
    if(!state.hopping){state.hopping=true;state.phase=state.bounding<.5?Math.ceil(state.phase)+WALK_START:Math.floor(state.phase)+START_PHASE;}
    state.phase+=moved/state.stride;state.idle=0;
  }else if(state.hopping&&state.bounding<.5){
    // A walk can end at any step: the feet that are still out come home by themselves.
    state.phase+=moved/state.stride;state.idle+=dt;
    if(magnitude?state.idle>.12:state.speed<.3){state.hopping=false;state.idle=0;}
  }else if(state.hopping){
    // Keys released or path blocked at a run: finish the bound in the air, then settle on all four feet.
    const at=state.phase-Math.floor(state.phase),next=state.phase+Math.max(moved/state.stride,LAND_RATE*dt),goal=Math.floor(state.phase)+(at<SETTLE_PHASE?SETTLE_PHASE:1+SETTLE_PHASE);
    if(at>=SETTLE_PHASE&&at<TAKEOFF)state.hopping=false;
    else if(next>=goal){state.phase=goal;state.hopping=false;}
    else state.phase=next;
  }
  state.gait+=((state.hopping?1:0)-state.gait)*(1-Math.exp(-dt*(state.hopping?14:11)));
  state.push+=(clamp((state.speed-before)/dt/(WALK_SPEED*(state.speed<before?9:6)),-1,1)-state.push)*(1-Math.exp(-dt*(state.push<0?9:13)));
  // The turn itself has inertia: it winds up, sweeps round and eases out, so the roll and the tail can answer it.
  const target=state.dirX||state.dirZ?Math.atan2(-state.dirX,-state.dirZ):state.yaw,slices=Math.ceil(dt/.02),h=dt/slices;
  for(let i=0;i<slices;i++){
    state.aim=Math.atan2(Math.sin(target-state.yaw),Math.cos(target-state.yaw));
    state.turn=clamp(state.turn+(state.aim*130-state.turn*22)*h,-8.5,8.5);state.yaw+=state.turn*h;
  }
  state.lean+=(clamp(state.turn*.034,-.25,.25)-state.lean)*(1-Math.exp(-dt*12));
  if(onBranch){
    const ahead=runBranchTop(position.x-Math.sin(state.yaw)*.5,position.z-Math.cos(state.yaw)*.5),behind=runBranchTop(position.x+Math.sin(state.yaw)*.5,position.z+Math.cos(state.yaw)*.5);
    state.pitch=clamp(.75*Math.atan(ahead-behind),-.3,.3);state.roll=0;
  }else{
    const rest=standing(position.x,position.z,state.yaw);state.pitch=rest.pitch;state.roll=rest.roll;position.y=rest.y;
  }
}
