// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {Matrix4,Matrix3} from 'three';
import {rad,tdb} from './solar.ts';
import {nutation} from './nutation.ts';

const arc=rad/3600;
const x=(angle:number)=>new Matrix4().makeRotationX(angle);
const y=(angle:number)=>new Matrix4().makeRotationY(angle);
const z=(angle:number)=>new Matrix4().makeRotationZ(angle);

// TEME of date to mean J2000. IAU-76 precession, IAU-80 nutation and the
// geometric equation of the equinoxes, following AIAA 2006-6753 Appendix C.
export function toJ2000(ms:number){
  const t=tdb(ms)/(36525*86400);
  const arg=(origin:number,f:number,g:number,h:number)=>origin*rad+t*arc*(f+t*(g+t*h));
  const l=arg(134.96298139,1717915922.633,31.31,.064);
  const m=arg(357.52772333,129596581.224,-.577,-.012);
  const f=arg(93.27191028,1739527263.137,-13.257,.011);
  const d=arg(297.85036306,1602961601.328,-6.891,.019);
  const o=arg(125.04452222,-6962890.539,7.455,.008);
  let longitude=0,obliquity=0;
  for(const [a,b,c,e,k,L,Lt,O,Ot] of nutation){
    const phase=a*l+b*m+c*f+e*d+k*o;
    longitude+=(L+Lt*t)*Math.sin(phase);
    obliquity+=(O+Ot*t)*Math.cos(phase);
  }
  longitude*=arc/10000;obliquity*=arc/10000;
  const eps=84381.448*arc+arg(0,-46.815,-.00059,.001813);
  const precession=z(-arg(0,2306.2181,.30188,.017998))
    .multiply(y(arg(0,2004.3109,-.42665,-.041833)))
    .multiply(z(-arg(0,2306.2181,1.09468,.018203)));
  const frame=precession.multiply(x(eps)).multiply(z(-longitude))
    .multiply(x(-eps-obliquity)).multiply(z(longitude*Math.cos(eps)));
  return new Matrix3().setFromMatrix4(frame);
}
