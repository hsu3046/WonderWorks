// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Evening at the temple: pines, the pond, wind bells under the eaves and a far bronze bell.
import {crickets,drop,gusts} from '../../shared/runtime/nature.ts';
import {chance,createSound,near,type Mixer} from '../../shared/runtime/sound.ts';

export type Point=readonly [number,number,number];
export interface TempleMoment {time:number;position:Point;/** Unit vector to the listener's right. */right:Point}
interface Places {
 hall:{center:readonly number[];columns:{w:number;d:number};platform:{w:number;d:number;h:number};mokoshiEaveY:number;mainEaveY:number};
 pagoda:{center:readonly number[];baseWidth:number;storyHeight:number};
 pond:{waterY:number;outline:readonly (readonly number[])[]};
}

/** How loud the recorded bells are, so that they take the place of the ones made in code. */
const SMALL=2.4,LARGE=7;

/** Distance over the ground to the pond, and 0 above it. */
export function toShore(outline:Places['pond']['outline'],x:number,z:number):number{
 let nearest=Infinity,inside=false;
 for(let i=0,j=outline.length-1;i<outline.length;j=i++){
  const [ax,az]=outline[j] as [number,number],[bx,bz]=outline[i] as [number,number],dx=bx-ax,dz=bz-az;
  const t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz)));
  nearest=Math.min(nearest,Math.hypot(ax+dx*t-x,az+dz*t-z));
  if(az>z!==bz>z&&x<ax+dx*(z-az)/dz)inside=!inside;
 }
 return inside?0:nearest;
}
/** Until the recorded bells have loaded: several pitches that are not quite in tune, and the high ones die first. */
function windBell(mixer:Mixer,level:number,pan:number,size:number){
 const hz=1480-size*520;
 for(const [ratio,loud,ring] of [[1,1,2.6],[2.41,.52,1.5],[3.92,.3,.8],[5.65,.16,.4]] as const)
  mixer.strike({hz:hz*ratio,length:ring,attack:.002,level:level*loud,pan,echo:.5});
}
function templeBell(mixer:Mixer,level:number,pan:number){
 // Two partials a hertz apart make the slow beat of a large bronze bell.
 for(const [hz,loud,ring] of [[98,.5,11],[99,.36,11],[166,.5,8],[241,.52,6],[242.2,.3,6],[352,.3,3.8],[517,.18,2.2],[742,.08,1.2]] as const)
  mixer.strike({hz,length:ring,attack:.012,level:level*loud,pan,echo:.6});
 mixer.burst({filter:'lowpass',hz:480,to:90,length:.16,level:level*.8,pan,echo:.5});
}

export const createTempleSound=(button:HTMLButtonElement,{hall,pagoda,pond}:Places)=>createSound<TempleMoment>(button,mixer=>{
 const pines=mixer.noise({filter:'bandpass',hz:640,q:.45}),needles=mixer.noise({filter:'bandpass',hz:2700,q:.5});
 const water=mixer.noise({filter:'bandpass',hz:480,q:1.1}),room=mixer.noise({hz:150});
 const chirp=crickets(mixer);
 const smallBell=mixer.takes(new URL('./sounds/wind-bell.m4a',import.meta.url).href),largeBell=mixer.takes(new URL('./sounds/large-bell.m4a',import.meta.url).href);
 // Bells hang from the pagoda's corners on every storey and from the hall's lower eaves.
 const half=pagoda.baseWidth/2+3,[px,,pz]=pagoda.center as Point,[hx,,hz]=hall.center as Point;
 const eaves=[-1,1].flatMap(x=>[-1,1].flatMap(z=>[
  ...[1,3,5].map(storey=>({at:[px+x*half,storey*pagoda.storyHeight+1,pz+z*half] as Point,size:1-storey*.16})),
  {at:[hx+x*hall.platform.w/2,hall.mokoshiEaveY,hz+z*hall.platform.d/2] as Point,size:1},
 ]));
 let toll=7;
 return ({time,position:[x,y,z],right},_,seconds)=>{
  const gust=gusts(time),indoors=Math.abs(x-hx)<hall.columns.w/2&&Math.abs(z-hz)<hall.columns.d/2&&y>hall.platform.h&&y<hall.mainEaveY;
  const outside=indoors?.22:1;
  pines.level((.08+gust*.24)*outside,.6);pines.tone(480+gust*420,.6);
  needles.level(gust*gust*.12*outside,.5);
  room.level(indoors?.34:0,.5);
  mixer.muffle(indoors?2400:20000);
  const shore=near(toShore(pond.outline,x,z)+Math.max(0,y-pond.waterY)*.6,7);
  water.level(shore*(.24+.12*Math.sin(time*1.21)+.07*Math.sin(time*2.03+1))*outside,.2);
  if(chance(.55*shore,seconds))drop(mixer,.05*shore,Math.random()*1.4-.7);
  // Now and then a koi turns at the surface.
  if(chance(.05*shore,seconds)){
   const pan=Math.random()*1.2-.6;mixer.burst({filter:'lowpass',hz:1300,to:300,length:.26,attack:.012,level:.20*shore,pan,echo:.3});
   drop(mixer,.10*shore,pan,.08,.9);drop(mixer,.05*shore,pan,.2,.5);
  }
  chirp(.013*outside,seconds);
  // Only a strong gust moves a bronze clapper.
  if(chance(Math.max(0,gust-.42)*3.2,seconds)){
   const bell=eaves[Math.floor(Math.random()*eaves.length)]!,dx=bell.at[0]-x,dy=bell.at[1]-y,dz=bell.at[2]-z,distance=Math.hypot(dx,dy,dz);
   const level=.055*near(distance,26)*(.5+Math.random()*.5)*outside,pan=(dx*right[0]+dy*right[1]+dz*right[2])/distance*.8;
   // The lower eaves carry the larger bells.
   const heard=bell.size>.7?largeBell({level:level*LARGE,pan,echo:.5,speed:1.15-bell.size*.15}):smallBell({level:level*SMALL,pan,echo:.5,speed:1.1-bell.size*.25});
   if(!heard)windBell(mixer,level,pan,bell.size);
  }
  toll-=seconds;
  if(toll<=0){toll=46+Math.random()*28;templeBell(mixer,.15*outside,.35);}
 };
},{room:2.8,volume:1.1});
