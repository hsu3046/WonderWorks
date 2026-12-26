// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. https://www.aib.vote
import {mesas,terrainHeight,smooth} from './landscape.ts';
import {FALL_SITES,LIP_SHARE,STREAMS,streamCentre,streamHalf,streamLevel} from './streams.ts';
import {renderedTerrainHeight} from './terrain-surface.ts';
export {FALL_SITES} from './streams.ts';

export const SEA={x:0,z:-220,level:.15,radius:1530,fadeStart:1300};
export const FALL_GRID={columns:24,rows:96};
export interface FallProfile {x:number;width:number;crestZ:number;impactZ:number;crestY:number;}

/** Find the actual front lip and waterline instead of hanging a rectangle from an arbitrary height. */
export function fallProfile(site:typeof FALL_SITES[number]):FallProfile{
  const mesa=mesas[site.mesa]!,limit=mesa.z+mesa.r*1.45,{crestZ}=STREAMS[FALL_SITES.indexOf(site)]!;
  let impactZ=crestZ;
  while(impactZ<limit&&terrainHeight(site.x,impactZ)>SEA.level-.8)impactZ+=.5;
  return {x:site.x,width:site.width,crestZ,impactZ:impactZ+3,crestY:terrainHeight(site.x,crestZ)+.6};
}

export function fallPoint(profile:FallProfile,t:number,u:number){
  const width=profile.width*(LIP_SHARE+.35*smooth(.06,.7,t)+.25*smooth(.7,1,t));
  const centerX=profile.x+Math.sin(t*4.5)*.5;
  const x=centerX+(u-.5)*width,z=profile.crestZ+(profile.impactZ-profile.crestZ)*t;
  // Analytic noise is not the visible cliff: use its coarser, interpolated triangles and allow clearance
  // for the ribbon's own triangles crossing terrain grid seams between their vertices. Over the lip it slips low.
  const clear=.32+.78*smooth(.02,.12,t),y=Math.max(SEA.level+.10,renderedTerrainHeight(x,z)+clear,renderedTerrainHeight(centerX,z)+clear);
  return {x,y,z};
}

/** Water leaves the lip at `start` metres a second and gains speed as it drops, a little gently for a storybook. */
export const FALLING={start:3,gravity:5.4};
/** Seconds that the water needs from the lip to every row of the sheet. */
export function fallTimes(profile:FallProfile):number[]{
  const times=[0];let before=fallPoint(profile,0,.5),speed=FALLING.start,lowest=before.y;const crest=before.y;
  for(let row=1;row<=FALL_GRID.rows;row++){
    // The skin swells a little as it leaves the lip; the water in it has still dropped as far as before.
    const p=fallPoint(profile,row/FALL_GRID.rows,.5);lowest=Math.min(lowest,p.y);const next=Math.sqrt(FALLING.start**2+2*FALLING.gravity*(crest-lowest));
    times.push(times[row-1]!+Math.hypot(p.y-before.y,p.z-before.z)*2/(speed+next));before=p;speed=next;
  }
  return times;
}

/** Seconds that the water of the stream still has to run to the lip. It hurries over the last few metres. */
const HURRY={slow:1,over:2.6};
export function secondsToLip(up:number):number{
  let seconds=0;const step=.1;for(let s=0;s<up-1e-9;s+=step){const d=Math.min(step,up-s),middle=s+d/2;seconds+=d/(HURRY.slow+(FALLING.start-HURRY.slow)*Math.exp(-middle/HURRY.over));}return seconds;
}
/** Surface of the stream `up` metres above the lip. It meets the first row of the falling sheet exactly. */
export function streamPoint(index:number,profile:FallProfile,up:number,u:number){
  const stream=STREAMS[index]!,x=streamCentre(stream,up)+(u-.5)*2*streamHalf(stream,up),z=stream.crestZ-up,share=smooth(0,4,up),under=renderedTerrainHeight(x,z),ground=under+.14+(1-share)*(.18+Math.max(0,renderedTerrainHeight(streamCentre(stream,up),z)-under)),flat=streamLevel(stream,up)-.15;
  return {x,y:up<1e-6?fallPoint(profile,0,u).y:Math.max(ground,share<1?fallPoint(profile,0,u).y*(1-share)+flat*share:flat),z};
}
