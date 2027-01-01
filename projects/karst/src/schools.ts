// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {random, type Passage} from './route.ts';

export interface Orbit {
  x:number; s:number; y:number;
  rx:number; rs:number; ry:number;
  phase:number; speed:number; drift:number;
  bank:number; size:number;
  bat:boolean; follow:boolean; bottom:boolean;
}
export type Swarm = {tracks:Orbit[]; bat:boolean; pale:boolean; bottom:boolean};

export function along(p:Passage, track: Orbit, phase:number) {
  const {x,s,y,rx,rs,ry,drift,follow} = track;
  const u = phase+drift;
  const q = s+Math.sin(phase)*rs + Math.sin(2*u)*rs*.093;
  const east=x+Math.cos(phase)*rx + Math.sin(3*u)*rx*.074 + (follow?p.axis(q):0);
  const heave=Math.cos(2*u)*ry + .28*Math.sin(3*phase)*ry;
  return {
    x: east,
    s: q,
    y: track.bottom ? p.habitat(east,q)+.52+heave*.3 : y+heave,
  };
}

/** Entire paths have to fit the measured passage, with allowance for the
 * wings or tail and for the small evasive action when a visitor approaches. */
function fits(p: Passage, track: Orbit) {
  const radius = track.bat?.54:.44;
  let prev=along(p,track,0);
  for (let i=0;i<132;i++) {
    const a = along(p,track,i*Math.PI/66);
    if(track.bottom && (Math.abs(a.y-prev.y)>.041 || Math.abs(a.y-track.y)>.91))return false;
    prev=a;
    if (p.habitat(a.x,a.s) > a.y-radius || p.habitat(a.x,a.s,1) < a.y+radius) return false;
    if (!track.bat && a.y > (a.s<96?0:-16)-.127) return false;
  }
  return true;
}

export function fauna(p:Passage):Swarm[] {
  const rng=random(108);
  const swarms:Swarm[]=[];
  function school(x:number,s:number,y:number,rx:number,rs:number,n:number,speed:number,bat=false,follow=false,bottom=false){
    const tracks:Orbit[] = [];
    const pale=!bat && s>150;
    const heading=rng()<.5?-1:1;
    for(let trial=0; trial<n*14 && tracks.length<n; trial++){
      const amplitude = bat?1.58:.49;
      const offset = .77+.41*rng();
      const a = {
        x:x+(rng()-.5)*amplitude,
        s:s+(rng()-.5)*amplitude,
        y:y+(rng()-.5)*amplitude*.73,
        rx:rx*offset,rs:rs*offset,
        ry:(.38+.6*rng())*(bat?.92:.165),
        phase:(rng()-.5)*(bat?6.28:3.95)+s,
        speed:heading*speed*(.88+.24*rng()),
        drift:rng()*6.28,
        bank:heading*(.21+.23*rng()),
        size:bat?.84+rng()*.49:bottom?1.69+rng()*.81:1.32+rng()*.95,bat,follow,bottom,
      };
      if(fits(p,a)) tracks.push(a);
    }
    swarms.push({tracks,bat,pale,bottom});
  }
  school(.4,9.9,-.41,1.97,1.19,16,.39);
  school(-1.25,17.,-.81,2.28,1.92,21,.31);
  school(2.,25.5,-.92,3.77,2.07,17,.23);
  school(1.84,35.,-1.17,2.36,1.66,9,.32);
  school(5.7,136.,-16.71,2.13,2.32,8,.25);
  school(-8.92,198.7,-17.84,1.35,1.47,6,.37);
  school(-8.68,204.25,-18.42,1.93,1.36,13,.31);
  school(-6.1,210.3,-18.55,1.84,1.33,8,.38);
  school(0.,224.,-16.58,1.13,1.57,5,.34,false,true);
  school(.6,25.4,6.28,4.93,7.73,8,.76,true);
  school(0.,72.7,10.3,1.43,5.7,6,.82,true,true);
  school(-.82,10.,-1.57,.84,.69,4,.32,false,false,true);
  school(1.6,15.,-2.81,.96,.61,4,.26,false,false,true);
  school(-.68,21.,-3.78,1.35,.93,5,.34,false,false,true);
  school(2.,29.,-4.26,1.52,.83,4,.22,false,false,true);
  // The high dry vault can host a circling colony. The lower cave is
  // flooded and carries several schools at staggered depths.
  school(18.15,81.5,10.14,1.15,1.59,11,1.19,true);
  school(-18.3,26.,-.77,1.12,1.95,12,.33);
  school(-22.5,204.2,-18.33,1.27,1.85,17,.39);
  school(-20.5,209.,-19.4,1.21,1.77,13,.33);
  school(-17.1,212.,-17.8,1.15,1.35,9,.46);
  return swarms;
}

// A short, non-repeating pass in front of the explorer. Each animal leaves
// the roof a little later, banks to one side and climbs out of the beam.
export const roosts=[12,27,72,145];
export function flight(p:Passage,roost:number,i:number,t:number,sign:number) {
  const wide=roost<40;
  const side=wide?(roost===12?3.1:4.4):(roost===145?.84:1);
  const s=roost+sign*((.5-t)*(wide?7:6.6)+.32*Math.sin(i*3.8+t*4));
  const x=p.axis(s)+side*(t*2-1)*(i%2?.84:1)+.23*Math.sin(i*11+7*t)
    +(wide?.83:.38)*Math.sin(i*2.63)*Math.sin(Math.PI*t);
  const h=(wide?6.5:4.2)*(2*t-1)**2+1.22+.51*Math.sin(i*4)+.22*Math.sin(i+9*t);
  return {x,y:p.height(s)+h,s};
}
