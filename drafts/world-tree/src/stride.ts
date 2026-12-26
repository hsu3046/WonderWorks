// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Anchors in the Tripo mesh, with the ground at zero. Positive Z is the
// near side. Each hoof is a planted point until its own lift interval.
import {smooth} from './land.ts';
export const hooves=[[.141,.047],[.142,-.124],[-.367,.084],[-.327,-.108]] as const;
const turn=[.443,1.35,0,.91];
const phase=(t:number)=>t-17.6*Math.floor(t/17.6);
export function footwork(t:number,white:boolean){
  const u=phase(t*(white?.89:1)+(white?2.34:1.1));
  const progress=(a:number,b:number,span:number)=>smooth(a,a+span,u)-smooth(b,b+span,u);
  // One cautious pace, a pause to graze, then a short step away from the
  // track. Shift the weight only after a second hoof has made contact.
  const body=.118*(progress(.3,10.64,1.86)-.5);
  const feet=hooves.map(([x,z],j)=>{
    const start=.24+turn[j],reverse=10.54+turn[3-j];
    const s=progress(start,reverse,.58);
    const arc=Math.sin(s*Math.PI),reach=.118*(s-.5);
    const paw=j===0?Math.sin(Math.PI*progress(7.65,8.65,.53)):0;
    return {x:x+.103+reach+.047*paw,z,dx:reach+.047*paw,lift:.043*arc+.076*paw};
  });
  return {u,body,feet};
}
