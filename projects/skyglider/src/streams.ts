// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. https://www.aib.vote
// Where the water of every fall comes from: a spring between stones, and a stream that winds down to the lip.
import {clamp,mesas,naturalHeight,random,smooth} from './relief.ts';

/** `reach` is the length of the stream and `bend` how far to the side it springs, both in metres. */
export const FALL_SITES=[
  {mesa:1,x:-134,width:13,reach:25,bend:-3},{mesa:1,x:-112,width:7,reach:15,bend:3},{mesa:2,x:117,width:16,reach:24,bend:5},
  {mesa:2,x:141,width:8,reach:21,bend:-4},{mesa:3,x:-31,width:14,reach:24,bend:-4},{mesa:4,x:83,width:18,reach:23,bend:5},
] as const;
/** The sheet leaves the lip with this share of the width of its site. */
export const LIP_SHARE=.58;
/** Depth of the bed under the middle of the water, and the width of the slope from its bank to the old ground. */
const DEPTH=.55,BANK=5.5;
export interface Stream {x:number;crestZ:number;/** Half of the width at the lip. */half:number;narrow:number;/** Radius of the spring. */pool:number;reach:number;bend:number;/** Height of the banks at every metre from the lip to the spring. */level:readonly number[];}

/** The first place, coming from the middle of the plateau, where the ground falls away. */
function lipOf(site:typeof FALL_SITES[number]):number{
  const mesa=mesas[site.mesa]!,from=mesa.z+mesa.r*.45,limit=mesa.z+mesa.r*1.45;
  for(let z=from;z<limit;z+=.5)if(naturalHeight(site.x,z)-naturalHeight(site.x,z+1)>.95)return z;
  return from;
}
type Course=Pick<Stream,'x'|'reach'|'bend'>;
/** Middle of the water, `s` metres upstream of the lip. */
export function streamCentre(stream:Course,s:number):number{
  const up=clamp(s,0,stream.reach);return stream.x+stream.bend*(up/stream.reach)**1.6+Math.sin(up*.40+stream.x)*.85*smooth(2,9,up);
}
/** Half of the width there. The stream narrows upwards and begins in a round spring. */
export function streamHalf(stream:Stream,s:number):number{
  const up=clamp(s,0,stream.reach),start=stream.reach-stream.pool,run=stream.half+(stream.narrow-stream.half)*smooth(0,stream.reach*.65,up);
  if(up>start)return Math.sqrt(Math.max(0,stream.pool**2-(up-start)**2));
  return run+(stream.pool-run)*smooth(start-stream.pool*1.5,start,up);
}
export function streamLevel(stream:Stream,s:number):number{
  const up=clamp(s,0,stream.reach),i=Math.min(stream.level.length-2,Math.floor(up));return stream.level[i]!+(stream.level[i+1]!-stream.level[i]!)*(up-i);
}
export const STREAMS:readonly Stream[]=FALL_SITES.map(site=>{
  const crestZ=lipOf(site),half=site.width*LIP_SHARE/2,narrow=Math.max(1.25,half*.46),course:Course={x:site.x,reach:site.reach,bend:site.bend};
  // Water only runs downhill. Between the highest ground passed so far and the lowest ahead lies the gentlest cut.
  const ground=Array.from({length:site.reach+2},(_,s)=>{const x=streamCentre(course,s),z=crestZ-s;return (naturalHeight(x,z)*2+naturalHeight(x-2,z)+naturalHeight(x+2,z))/4;});
  ground[0]=Math.min(ground[0]!,naturalHeight(site.x,crestZ));
  const even=ground.map((_,s)=>(Math.max(...ground.slice(0,s+1))+Math.min(...ground.slice(s)))/2);
  const level=even.map((_,s)=>{let sum=0,count=0;for(let k=Math.max(0,s-3);k<=Math.min(even.length-1,s+3);k++){sum+=even[k]!;count++;}return sum/count+s*.02;});
  return {...course,crestZ,half,narrow,pool:narrow+1.25,level};
});

/** Metres from the middle of a stream, and half of its width there; the spring counts from its own middle. */
function across(stream:Stream,x:number,z:number):{up:number;away:number;half:number}{
  const up=stream.crestZ-z,start=stream.reach-stream.pool,past=Math.max(0,up-start),side=x-streamCentre(stream,past?start:up);
  return {up,away:past?Math.hypot(side,past):Math.abs(side),half:past?stream.pool:streamHalf(stream,up)};
}
const near=(stream:Stream,x:number,z:number,room:number):boolean=>Math.abs(x-stream.x)<stream.half+Math.abs(stream.bend)+2+room&&z>stream.crestZ-stream.reach-room&&z<stream.crestZ+14;
/** The plateau's ground with the beds of the streams pressed into it. */
export function streamBed(x:number,z:number,ground:number):number{
  let height=ground;
  for(const stream of STREAMS){
    if(!near(stream,x,z,BANK+2))continue;
    const {up,away,half}=across(stream,x,z),bed=streamLevel(stream,up)-DEPTH*(.3+.7*smooth(0,5,up))*(1-Math.min(1,away/half)**2)+.22*smooth(half*.9,half+1.8,away);
    const cut=bed+(ground-bed)*smooth(half+.8,half+BANK,away);height=up<0?Math.min(height,cut):cut;
  }
  return height;
}
/** Whether a stream, its spring or the falling sheet covers this place or comes closer to it than `room`. */
export function inStream(x:number,z:number,room=0):boolean{
  return STREAMS.some(stream=>{
    // Below the lip the sheet widens on its way down the cliff.
    if(z>stream.crestZ+1)return z<stream.crestZ+42&&Math.abs(x-stream.x)<stream.half*1.75+.5+room;
    if(!near(stream,x,z,room))return false;const {away,half}=across(stream,x,z);return away<half+room;
  });
}
/** 0 in the water, 1 on dry ground some steps away. */
export function dryness(x:number,z:number):number{
  let dry=1;for(const stream of STREAMS)if(near(stream,x,z,4)){const {up,away,half}=across(stream,x,z);if(up>-3)dry=Math.min(dry,smooth(half,half+3.4,away));}return dry;
}

export interface StreamStone {x:number;z:number;size:number;turn:number;flat:number;}
/** Big stones hold the lip and the spring, smaller ones lie along the banks and one or two in the water. */
export const STREAM_STONES:readonly StreamStone[]=STREAMS.flatMap((stream,index)=>{
  const rng=random(5170+index*31),stones:StreamStone[]=[],big=.62+.30*smooth(2,5,stream.half);
  const put=(up:number,away:number,size:number)=>stones.push({x:streamCentre(stream,up)+away,z:stream.crestZ-up,size,turn:rng()*6.283,flat:.66+rng()*.26});
  for(const side of [-1,1]){
    for(const [up,wide,gap] of [[-2.0,1.35,.62],[.4,1.95,.62],[2.6,1.0,.50],[1.7,1.2,1.9],[4.2,.62,.45]] as const){const size=wide*big*(.72+rng()*.56);put(up+(rng()-.5)*.7,side*(stream.half+size*gap),size);}
    for(let up=5+rng()*2;up<stream.reach-stream.pool*2;up+=2.6+rng()*2.6){const size=.34+rng()*rng()*.75;put(up,side*(streamHalf(stream,up)+size*(.15+rng()*.5)),size);}
  }
  for(let i=0;i<2;i++)put(4.5+i*4.6+rng()*2,(i?-1:1)*streamHalf(stream,6)*(.35+rng()*.25),.38+rng()*.24);
  const start=stream.reach-stream.pool;
  for(let i=0;i<6;i++){const a=(i-2.5)*.50+(rng()-.5)*.2,size=(i===2||i===3?1.55:.95)*(.75+rng()*.5)*big,far=stream.pool+size*.45;stones.push({x:streamCentre(stream,start)+Math.sin(a)*far,z:stream.crestZ-start-Math.cos(a)*far,size,turn:rng()*6.283,flat:.75+rng()*.35});}
  return stones;
});
