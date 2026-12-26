// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. https://www.aib.vote
import * as T from 'three';
import {BOUND_STRIDE,SOLE,leapPose,launchPose,type LeapPose} from './glider-pose.ts';
import type {GliderMotion} from './glider.ts';
import {BOUGH_TILT,BRANCH_CLEARANCE,CLIMB_BASE,CLIMB_DURATION,CLIMB_TOP,CLIMB_TRUNK,GLIDE_DURATION,LAUNCH,PERCH,ROUTE,TOP_BRANCH,TRUNK_AXIS,TRUNK_LENGTH,TRUNK_NORMAL,branchTop,clamp,runBranchTop,smooth,trunkBodyPosition} from './landscape.ts';

/** Climbing starts, the last bound on the bark ends, all four feet stand on the high bough, and the great leap begins. */
export const GRIP_AT=2.4,CLIMB_SIDE_AT=7.2,CLIMB_TOP_AT=8.5,RELEASE_AT=8.95;
/** Two leaps on the way up, from bough to bark and from bark to the high bough: the drive of the hind legs, then the fore and hind pairs landing. */
const BARK={drive:1.54,fore:2.14,hind:2.24},CROWN={drive:7.46,fore:8.20,hind:8.27};
/** Seconds of push while the hind feet still hold. */
const DRIVE=.13;
/** The tour is long: fewer steps than this let its speed jump by half from one frame to the next. */
export const ROUTE_DIVISIONS=8000;
const axis=new T.Vector3(...TRUNK_AXIS),normal=new T.Vector3(...TRUNK_NORMAL),right=new T.Vector3().crossVectors(axis,normal).normalize();
const climbOrientation=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(right,normal,axis.clone().negate()));
const approachYaw=Math.atan2(PERCH.x-CLIMB_BASE.x,PERCH.z-CLIMB_BASE.z);
const approachOrientation=new T.Quaternion().setFromEuler(new T.Euler(BOUGH_TILT,approachYaw,0,'YXZ'));
const topHeading=new T.Vector3(...TOP_BRANCH.b).sub(new T.Vector3(...TOP_BRANCH.a)).normalize();
const topOrientation=new T.Quaternion().setFromEuler(new T.Euler(0,Math.atan2(-topHeading.x,-topHeading.z),0,'YXZ'));
const route=new T.CatmullRomCurve3(ROUTE.map(p=>new T.Vector3(...p)),false,'centripetal');route.arcLengthDivisions=ROUTE_DIVISIONS;route.updateArcLengths();
export const DEPARTURE_EXIT_VELOCITY=route.getTangentAt(0).multiplyScalar(route.getLength()/GLIDE_DURATION);
const exitHeading=DEPARTURE_EXIT_VELOCITY.clone().normalize();
const exitOrientation=new T.Quaternion().setFromEuler(new T.Euler(Math.asin(exitHeading.y)*.55,Math.atan2(-exitHeading.x,-exitHeading.z),0,'YXZ'));
/** Steady pace with soft ends: distance fraction after `t`, speeding up over the first `a` and slowing down over the last `b`. */
const paced=(t:number,a:number,b:number):number=>{const ramp=(u:number):number=>u*u*u-u*u*u*u*.5,total=1-(a+b)*.5;return (t<a?a*ramp(t/a):t>1-b?total-b*ramp((1-t)/b):t-a*.5)/total;};
/** The body is first held against the bark here, ten bounds below the place where it springs across to the high bough. */
const CLIMB_BOUNDS=10,climbLength=CLIMB_BOUNDS*BOUND_STRIDE,GRIP_HEIGHT=82.05,SPRING_HEIGHT=GRIP_HEIGHT+climbLength*(CLIMB_TRUNK.b[1]-CLIMB_TRUNK.a[1])/TRUNK_LENGTH;
const GRIP=trunkBodyPosition(GRIP_HEIGHT),SPRING=trunkBodyPosition(SPRING_HEIGHT);
/** Climbing comes in surges: each push of the hind legs shoots the body up, each grip of the forepaws holds it. */
const SURGE=.42;
const surging=(distance:number):number=>{const w=2*Math.PI/BOUND_STRIDE,fade=smooth(0,2,distance)*(1-smooth(climbLength-2,climbLength,distance));return distance+SURGE/w*Math.sin(distance*w-.9)*fade;};

/** A curve through `[time, value, speed]` keys. */
export type Beat=readonly [number,number,number];
export function beats(keys:readonly Beat[],time:number):number{
  let i=0;while(i<keys.length-2&&time>keys[i+1]![0])i++;
  const [t0,a,va]=keys[i]!,[t1,b,vb]=keys[i+1]!,d=t1-t0,t=clamp((time-t0)/d,0,1),t2=t*t,t3=t2*t;
  return (2*t3-3*t2+1)*a+(t3-2*t2+t)*d*va+(3*t2-2*t3)*b+(t3-t2)*d*vb;
}

/** Whole bounds that fit between the starting place and a comfortable leap at the trunk. */
const runBounds=(gap:number):number=>Math.max(0,Math.round((gap-4)/BOUND_STRIDE));
/** Distance towards the trunk: bounds, a short gather over the hind feet, the drive, flight, and the stop against the bark. */
const RUN_END=1.28;
function approachBeats(gap:number,bounds:number):readonly Beat[]{
  const run=bounds*BOUND_STRIDE,pace=bounds?Math.min(5.2,2*run/RUN_END):0,gather=bounds?.60:.15,push=.50,fly=BARK.fore-.06,stop=BARK.hind+.02;
  const speed=(gap-run-gather-push)/(fly-BARK.drive-DRIVE+(stop-fly)*.5);
  return [[0,0,0],[RUN_END,run,pace],[BARK.drive,run+gather,bounds?1.5:.8],[BARK.drive+DRIVE,run+gather+push,speed],[fly,gap-speed*(stop-fly)*.5,speed],[stop,gap,0]];
}
/** The spring across: out from the bark, up past the end of the bough, over, and down onto it with some way still on. */
/** Before it the body hangs back on its arms, so that they pull and the hind legs push. */
const HANG=.34;
const SPRING_Y:readonly Beat[]=[[CROWN.drive,SPRING.y-HANG,0],[CROWN.drive+DRIVE,SPRING.y+.44,9.6],[8.09,CLIMB_TOP.y+.44,0],[CROWN.hind-.03,CLIMB_TOP.y+.12,-2.3],[CLIMB_TOP_AT,CLIMB_TOP.y,0]];
const SPRING_X:readonly Beat[]=[[CROWN.drive,SPRING.x,0],[CROWN.drive+DRIVE,SPRING.x+.16,2.0],[7.86,-8.50,0],[CROWN.fore,CLIMB_TOP.x-.12,-1.2],[CLIMB_TOP_AT,CLIMB_TOP.x,0]];
const SPRING_Z:readonly Beat[]=[[CROWN.drive,SPRING.z,0],[CROWN.drive+DRIVE,SPRING.z-.08,-1.5],[CROWN.fore,CLIMB_TOP.z+.72,-4.6],[CLIMB_TOP_AT,CLIMB_TOP.z,0]];
/** How far the body has turned from the bough to the bark, and from the bark to the high bough. */
const REAR:readonly Beat[]=[[BARK.drive-.20,0,0],[BARK.drive,.14,1.6],[BARK.drive+DRIVE,.42,1.3],[BARK.fore-.10,.62,.7],[BARK.hind+.03,1,0]];
const TURN:readonly Beat[]=[[CROWN.drive-.12,0,0],[CROWN.drive+DRIVE,.10,1.1],[7.86,.50,1.9],[CROWN.fore,.96,.5],[CROWN.fore+.12,1,0]];

/** On a wall the big head would lie back on the shoulders; it leans in instead. */
const NOD=.26;

/** The membrane opens as the leap tips over its top, and is full well before the tour takes over. */
export const OPEN_AT=RELEASE_AT+.55,FULL_AT=RELEASE_AT+1.0;
const flight=new T.Vector3(),LEAP=CLIMB_DURATION-RELEASE_AT;
/** Height above the bough at each beat: hind feet leave, top of the arc, sink as the wings fill, lift into the glide. */
const LEAP_Y:readonly Beat[]=[[0,-.12,0],[DRIVE+.02,.40,7.6],[.61,2.12,0],[1.08,.66,0],[1.36,.94,0],[LEAP,LAUNCH.y-CLIMB_TOP.y,DEPARTURE_EXIT_VELOCITY.y]];
const span=Math.hypot(LAUNCH.x-CLIMB_TOP.x,LAUNCH.z-CLIMB_TOP.z),ux=(LAUNCH.x-CLIMB_TOP.x)/span,uz=(LAUNCH.z-CLIMB_TOP.z)/span,PUSH=DRIVE+.02;
/** The second at which the hind feet leave the tree. */
export const ALOFT_AT=RELEASE_AT+PUSH;
/** Two strokes along the ground plan: the drive along the bough, then one long acceleration into the tour. */
const LEAP_X:readonly Beat[]=[[0,CLIMB_TOP.x,0],[PUSH,CLIMB_TOP.x+ux*.50,ux*7.2],[LEAP,LAUNCH.x,DEPARTURE_EXIT_VELOCITY.x]],LEAP_Z:readonly Beat[]=[[0,CLIMB_TOP.z,0],[PUSH,CLIMB_TOP.z+uz*.50,uz*7.2],[LEAP,LAUNCH.z,DEPARTURE_EXIT_VELOCITY.z]];

/** What the paws stand on, from the first step to the great leap. */
export type Footing='bough'|'bark'|'crown'|null;
const trunkFoot=new T.Vector3(...CLIMB_TRUNK.a),across=new T.Vector3();
/** Put a paw on the surface, `lift` above it. */
export function setPaw(footing:Exclude<Footing,null>,point:T.Vector3,lift:number):void{
  if(footing!=='bark'){point.y=(footing==='bough'?runBranchTop(point.x,point.z):branchTop(TOP_BRANCH,point.x,point.z))+SOLE+lift;return;}
  const along=across.copy(point).sub(trunkFoot).dot(axis);across.addScaledVector(axis,-along);
  const radius=CLIMB_TRUNK.rootRadius+(CLIMB_TRUNK.tipRadius-CLIMB_TRUNK.rootRadius)*along/TRUNK_LENGTH,scale=(radius+SOLE+lift)/Math.max(.05,across.length());
  point.copy(trunkFoot).addScaledVector(axis,along).addScaledVector(across,scale);
}

const HOLDS={bough:(point:T.Vector3,lift:number):void=>setPaw('bough',point,lift),bark:(point:T.Vector3,lift:number):void=>setPaw('bark',point,lift),crown:(point:T.Vector3,lift:number):void=>setPaw('crown',point,lift)};
/** Hands the leap, the hold and the glance of a moment of the departure to the body. */
export function departureMotion(departure:Departure,motion:GliderMotion):GliderMotion{
  motion.leap=departure.leap;motion.aim=departure.aim;motion.nod=departure.nod;motion.hold=departure.footing?HOLDS[departure.footing]:null;return motion;
}

export interface Departure {x:number;y:number;z:number;climbing:number;gait:number;spread:number;travel:number;ground:number;tailLift:number;launch:number;leap:LeapPose|null;footing:Footing;/** Turn of the head towards the next foothold, left positive, and tilt of the face down from the sky. */aim:number;nod:number;}
/** Bounds along the bough → leap onto the bark → climb → spring across to the high bough → gather → great leap into the tour. */
export function departurePosition(elapsed:number,start=PERCH):Departure{
  const time=clamp(elapsed,0,CLIMB_DURATION),gap=Math.hypot(GRIP.x-start.x,GRIP.z-start.z),bounds=runBounds(gap),run=bounds*BOUND_STRIDE;
  let x:number,y:number,z:number,climbing=0,gait=1,spread=0,travel=0,ground=0,leap:LeapPose|null=null,footing:Footing=null,aim=0,nod=0;
  if(time<GRIP_AT){
    const s=beats(approachBeats(gap,bounds),time);x=T.MathUtils.lerp(start.x,GRIP.x,s/gap);z=T.MathUtils.lerp(start.z,GRIP.z,s/gap);
    if(time<BARK.drive)y=runBranchTop(x,z)+BRANCH_CLEARANCE;
    else{
      const from=run+(bounds?.60:.15),foot=runBranchTop(T.MathUtils.lerp(start.x,GRIP.x,from/gap),T.MathUtils.lerp(start.z,GRIP.z,from/gap))+BRANCH_CLEARANCE;
      const top=BARK.hind+.02,rise=GRIP.y+.22-foot-.40;
      y=beats([[BARK.drive,foot,0],[BARK.drive+DRIVE,foot+.40,2*rise/(top-BARK.drive-DRIVE)],[top,GRIP.y+.22,0],[GRIP_AT,GRIP.y,0]],time);
    }
    travel=Math.min(run,s);gait=1-smooth(RUN_END,RUN_END+.16,time);climbing=smooth(BARK.fore-.12,BARK.hind+.10,time);
    if(time>BARK.drive-.26)leap=leapPose(time,BARK.drive,BARK.fore,BARK.hind);
    footing=time<(BARK.drive+BARK.fore)*.5?'bough':'bark';nod=NOD*beats(REAR,time)+.16*smooth(BARK.drive,BARK.drive+.2,time)*(1-smooth(BARK.fore-.1,BARK.hind+.1,time));
  }else if(time<CROWN.drive){
    const along=surging(climbLength*paced(clamp((time-GRIP_AT)/(CLIMB_SIDE_AT-GRIP_AT),0,1),.16,.06));
    ({x,y,z}=trunkBodyPosition(T.MathUtils.lerp(GRIP_HEIGHT,SPRING_HEIGHT,along/climbLength)));y-=HANG*smooth(CLIMB_SIDE_AT-.04,CROWN.drive-.02,time);climbing=1;footing='bark';travel=run+along;nod=NOD;
    gait=smooth(GRIP_AT,GRIP_AT+.14,time)*(1-smooth(CLIMB_SIDE_AT-.12,CLIMB_SIDE_AT+.08,time));
    if(time<BARK.hind+.36)leap=leapPose(time,BARK.drive,BARK.fore,BARK.hind);else if(time>CROWN.drive-.26)leap=leapPose(time,CROWN.drive,CROWN.fore,CROWN.hind);
    aim=-.9*smooth(CLIMB_SIDE_AT-.55,CLIMB_SIDE_AT,time);
  }else if(time<CLIMB_TOP_AT){
    x=beats(SPRING_X,time);y=beats(SPRING_Y,time);z=beats(SPRING_Z,time);gait=0;travel=run+climbLength;
    climbing=1-smooth(CROWN.drive+.05,CROWN.fore-.10,time);ground=smooth(CROWN.fore-.12,CLIMB_TOP_AT,time);
    leap=leapPose(time,CROWN.drive,CROWN.fore,CROWN.hind);footing=time<(CROWN.drive+CROWN.fore)*.5?'bark':'crown';
    aim=-.9*(1-smooth(CROWN.drive+.1,CROWN.fore-.1,time));nod=NOD*(1-smooth(CROWN.drive,CROWN.fore-.1,time));
  }else if(time<RELEASE_AT){
    const t=(time-CLIMB_TOP_AT)/(RELEASE_AT-CLIMB_TOP_AT);
    x=CLIMB_TOP.x;y=CLIMB_TOP.y-.12*smooth(0,1,t);z=CLIMB_TOP.z;
    ground=1;gait=0;travel=run+climbLength;footing='crown';
  }else{
    const t=time-RELEASE_AT;
    if(t>=LEAP)flight.set(LAUNCH.x,LAUNCH.y,LAUNCH.z);else flight.set(beats(LEAP_X,t),CLIMB_TOP.y+beats(LEAP_Y,t),beats(LEAP_Z,t));
    ({x,y,z}=flight);
    ground=1-smooth(RELEASE_AT,RELEASE_AT+.25,time);gait=0;footing=t<.4?'crown':null;
    // The limbs fly apart as soon as the arc tips over, then ease into the full stretch.
    const u=clamp((time-OPEN_AT)/(FULL_AT-OPEN_AT),0,1);spread=1-(1-u*u*(3-2*u))**1.5;travel=run+climbLength;
  }
  const launch=clamp((time-CLIMB_TOP_AT)/(CLIMB_DURATION-CLIMB_TOP_AT),0,1);if(launch>0)leap=launchPose(launch);
  // Curl the brush away from the departure bough while standing, then let it hang once above it.
  // The plume swings up as the body rears against the trunk, instead of sweeping through the bough.
  // The tail is held clear of the wood: off the bough on the run, higher still while the hips sink into a crouch, and off the bark on the climb.
  const tailLift=.29*(1-smooth(0,.9,time))+.19*smooth(.62,1.0,time)*(1-smooth(1.66,2.1,time))+.14*smooth(1.8,1.98,time)*(1-smooth(2.12,2.4,time))
    +.10*smooth(5.9,6.7,time)*(1-smooth(7.6,7.9,time))+climbing*(1-smooth(CLIMB_BASE.y,CLIMB_BASE.y+4.5,y))+(leap?.crouch??0)*(time<GRIP_AT?.26:.34);
  return {x,y,z,climbing,gait,spread,travel,ground,tailLift,launch,leap,footing,aim,nod};
}

export function departureOrientation(elapsed:number,out:T.Quaternion):T.Quaternion{
  if(elapsed<GRIP_AT)return out.copy(approachOrientation).slerp(climbOrientation,beats(REAR,elapsed));
  if(elapsed<CLIMB_TOP_AT)return out.copy(climbOrientation).slerp(topOrientation,beats(TURN,elapsed));
  return out.copy(topOrientation).slerp(exitOrientation,smooth(RELEASE_AT,CLIMB_DURATION,elapsed));
}
