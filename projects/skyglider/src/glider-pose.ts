// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. https://www.aib.vote
export const GLIDER_SCALE=1.42;
/** World distance of one full bound up the tree, of one easy hop after a landing, of four walking steps, and of one bound at a run. */
export const BOUND_STRIDE=2.3,HOP_STRIDE=1.9,WALK_STRIDE=1.45,RUN_STRIDE=3;
/** A bound starts here: the hind feet already stand, and push first. */
export const START_PHASE=.34;
/** Fractions of a bound: how long a foot stands, when the hind pair lands, and when the last foot leaves. */
export const STANCE=.30,HIND_LANDING=.26,TAKEOFF=HIND_LANDING+STANCE;
/**
 * Walking and bounding are two ends of one rhythm. In a bound both paws of a pair land together; walking moves them a
 * quarter of a cycle apart each way, so that the feet come down one by one: left hind, left fore, right hind, right fore.
 */
export const WALK_STANCE=.54,WALK_SPLIT=.25;
/** A walk starts here: a hind paw and the forepaw across from it stand, and the other two step out. */
export const WALK_START=.05;
const wrap=(value:number)=>(value%1+1)%1,mix=(a:number,b:number,t:number)=>a+(b-a)*t;

/** Where a paw is in its cycle: `stroke` in strides along the body, `release` 0 on the ground, `swing` 0..1 while lifted. */
export interface FootPhase {stroke:number;release:number;swing:number;}
/** In a bound (`bounding` 1) the forepaws land one after the other and the hind pair almost together, as a squirrel's do; 0 is a walk. */
export function footPhase(phase:number,front:boolean,sign:number,bounding=1,out:FootPhase={stroke:0,release:0,swing:0}):FootPhase{
  const t=wrap(phase-(front?sign*mix(WALK_SPLIT,.018,bounding):HIND_LANDING+sign*mix(-WALK_SPLIT,.008,bounding))),stance=mix(WALK_STANCE,STANCE,bounding);
  // Standing: local travel cancels the animal's forward motion exactly.
  if(t<stance){out.stroke=t-stance*.5;out.release=0;out.swing=0;return out;}
  // Lifted: follow through behind, swing forward, and already draw back when the paw meets the ground.
  const s=(t-stance)/(1-stance),s2=s*s,s3=s2*s,slope=(1-stance)*.55,reach=stance*.5;
  out.stroke=reach*(2*s3-3*s2+1)+slope*(s3-2*s2+s)-reach*(3*s2-2*s3)+slope*(s3-s2);
  out.release=Math.sin(s*Math.PI);out.swing=s;return out;
}

type Keys=ReadonlyArray<readonly [number,number]>;
/** A smooth closed curve through keys on the 0..1 cycle. */
function cycle(keys:Keys):(phase:number)=>number{
  const n=keys.length,at=(i:number)=>{const k=keys[(i+n)%n]!;return [k[0]+Math.floor(i/n),k[1]] as const;};
  const slope=keys.map((_,i)=>{const a=at(i-1),b=at(i+1);return (b[1]-a[1])/(b[0]-a[0]);});
  return phase=>{
    const p=wrap(phase);let i=n-1;while(i>0&&keys[i]![0]>p)i--;
    const a=at(i),b=at(i+1),d=b[0]-a[0],t=(p-a[0])/d,t2=t*t,t3=t2*t;
    return (2*t3-3*t2+1)*a[1]+(t3-2*t2+t)*d*slope[i]!+(3*t2-2*t3)*b[1]+(t3-t2)*d*slope[(i+1)%n]!;
  };
}
// 0 forepaws land · .26 hind paws land under a curled back · .56 hind paws leave · in between, a ballistic arc.
const height=cycle([[0,.005],[.10,-.070],[.26,-.100],[.42,-.060],[.56,.038],[.66,.130],[.77,.173],[.89,.126]]);
const pitch=cycle([[0,-.165],[.13,-.140],[.27,-.030],[.42,.100],[.56,.170],[.70,.085],[.85,-.065]]);
const flex=cycle([[0,.10],[.14,.40],[.27,.55],[.42,.24],[.56,-.14],[.70,-.24],[.86,-.10]]);

/** Body of a bound: rise, nose-up pitch, and `flex` — the back curling (+) to gather or stretching (-) to fly. */
export interface BoundPose {height:number;pitch:number;flex:number;tail:number;}
export const boundPose=(phase:number):BoundPose=>({height:height(phase),pitch:pitch(phase),flex:flex(phase),tail:Math.sin(phase*Math.PI*2-.9)*.16});
/** Body of a walk: hardly any rise. Shoulders and hips lift in turn over the leg that stands, and swing forward with the leg that reaches. */
export interface WalkPose {pitch:number;chestYaw:number;hipYaw:number;chestRoll:number;hipRoll:number;/** Weight over the side that carries it, right positive. */sway:number;tail:number;}
export function walkPose(phase:number):WalkPose{
  const a=phase*Math.PI*2,at=(moment:number)=>Math.cos(a-moment*Math.PI*2);
  return {pitch:.030*Math.cos(2*(a-.025*Math.PI*2)),chestYaw:.105*at(.25),hipYaw:.115*at(.01),chestRoll:.035*at(.52),hipRoll:.050*at(.28),sway:.020*at(.40),tail:.020*Math.sin(2*a)};
}
/** Counts steps for their sound: the fore and the hind pair of a bound, or every other paw of a walk. */
export const footfalls=(phase:number,bounding=1):number=>Math.floor(phase)*2+(wrap(phase)>=(bounding<.5?.5:HIND_LANDING)?1:0);

/** Height of the ankle and wrist bones above the surface they stand on. */
export const SOLE=.07;
/** The great leap: seconds of crouching before the feet let go, and of the whole crouch-to-glide sequence. */
export const CROUCH_TIME=.45,LAUNCH_TIME=2;
export const ease=(lo:number,hi:number,v:number):number=>{const t=Math.max(0,Math.min(1,(v-lo)/(hi-lo)));return t*t*(3-2*t);};
/** One pair of legs in a leap: stretched into the dart, brought round to land, holding on, and seconds since it let go. */
export interface LeapPair {reach:number;catch:number;held:boolean;contact:number;air:number;}
export interface LeapPose {crouch:number;shove:number;pitch:number;load:number;sink:number;fore:LeapPair;hind:LeapPair;}
/** From one hold to the next: sink and gather, drive from the hind legs, fly stretched out, swing the feet round, and give on landing. */
export function leapPose(time:number,drive:number,foreLands:number,hindLands:number):LeapPose{
  const t=time-drive,f=foreLands-drive,h=hindLands-drive;
  return {
    crouch:ease(-.26,-.03,t)*(1-ease(-.01,.12,t)),shove:ease(.01,.13,t)*(1-ease(f-.26,f-.04,t)),pitch:0,load:0,
    sink:ease(h-.05,h+.08,t)*(1-ease(h+.10,h+.34,t)),
    fore:{reach:ease(-.06,.12,t)*(1-ease(f-.14,f,t)),catch:ease(f-.20,f-.03,t)*(1-ease(h+.04,h+.28,t)),held:t<-.05||t>=f,contact:t<f*.5?1-ease(-.06,.03,t):ease(f-.10,f,t),air:t+.05},
    hind:{reach:ease(.08,.20,t)*(1-ease(f-.22,h-.06,t)),catch:ease(f-.20,h-.03,t)*(1-ease(h+.06,h+.30,t)),held:t<.13||t>=h,contact:t<f*.5?1-ease(.13,.21,t):ease(h-.10,h,t),air:t-.13},
  };
}
/** Sink and gather, drive with the hind legs, stretch into a dart, then let the opening membrane catch the fall. */
export function launchPose(launch:number):LeapPose{
  const t=launch*LAUNCH_TIME-CROUCH_TIME,on=launch>0?1:0;
  const crouch=on*ease(-CROUCH_TIME,-.14,t)*(1-ease(-.01,.13,t)),shove=ease(0,.13,t)*(1-ease(.44,.74,t));
  // Nose lifts with the drive, follows the arc over its top, and dips until the wings bite.
  const pitch=crouch*.10+.58*ease(-.04,.14,t)*(1-ease(.24,.70,t))-.24*ease(.54,.84,t)*(1-ease(.88,1.36,t));
  return {crouch,shove,pitch,load:ease(.72,.98,t)*(1-ease(1.02,1.52,t)),sink:0,
    fore:{reach:ease(-.02,.18,t),catch:0,held:t<.02,contact:1-ease(.01,.12,t),air:t-.02},
    hind:{reach:ease(.09,.26,t),catch:0,held:t<.15,contact:1-ease(.15,.25,t),air:t-.15}};
}
