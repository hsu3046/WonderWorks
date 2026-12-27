// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Normal held keys at real time. No mesh, camera path or physics overrides.
import {begin,step} from '../src/ride.ts'
import {airCoach} from '../src/coach.ts'
// Three barrels and all nine lessons in one ride. These times are on
// the live clock, including time spent reading each command.
export const fever={
 name:'school',spot:1,seed:13,cam:0,seconds:39,moves:[
  [.49,3.37,'S'],[3.82,3.92,'Space'],[4.65,4.77,'Space'],
  [6.86,7,'Space'],[7.6,11.2,'S'],
  [11.63,11.72,'Space'],[12.5,12.72,'D'],
  [15,15.09,'Space'],[15.71,15.96,'W'],[17.1,20.1,'S'],
  [20.5,20.62,'Space'],[22,22.09,'Space'],
  [24,24.09,'Space'],[24.64,24.81,'A'],[25.36,25.47,'Space'],
  [27.8,27.91,'Space'],[28.59,28.75,'D'],[29.35,30.72,'S'],
  [31.48,31.59,'Space'],[32.16,32.33,'D'],[32.84,33.06,'W'],
  [35.3,35.4,'Space'],[36.05,36.17,'A'],[37.36,37.47,'Space'],
 ]}
export const surf=[
 {name:'sunset',spot:1,seed:11,cam:0,seconds:6,moves:[
  [0,3.45,'S'],[4.12,4.32,'A'],[4.14,4.21,'Space'],[4.32,4.4,'Space']]},
 {name:'pipe',spot:2,cam:0,seconds:5.5,moves:[
  [0,.95,'S'],[.95,1.43,'D'],[1.43,2.28,'A'],[1.85,1.95,'Space'],[2.28,3.14,'S'],[3.26,3.55,'A'],[3.72,4.07,'D'],[3.97,5.5,'S']]},
 {name:'town',spot:0,cam:0,seconds:4.5,moves:[
  [0,1.74,'A'],[1.74,3.17,'D'],[3.2,3.91,'A'],[3.1,4.5,'W']]},
 {name:'drop',spot:3,seed:66,cam:1,seconds:5.5,moves:[
  [0,.56,'D'],[.56,1.10,'A'],[.29,1.67,'S'],[1.7,1.96,'A'],[1.88,1.95,'Space'],[2.12,2.22,'Space'],[2.02,3.6,'S'],[3.68,4.09,'D'],[4.15,4.68,'A'],[4.26,5.5,'S']]},
 {name:'first',spot:2,seed:35,cam:2,lead:13.5,seconds:4,moves:[
  [0,1.89,'S'],[.31,.53,'D'],[.86,1.15,'A'],[1.54,1.81,'D'],[1.9,3.4,'W'],[2.34,2.67,'A'],[2.86,3.21,'D'],[3.62,4,'S']]},
 {name:'rainbow',spot:3,seed:40,cam:0,lead:9.8,seconds:4.5,moves:[
  [0,4.5,'S'],[2.3,2.54,'A'],[3.32,3.53,'D']]},
]
// A separate close look at the wetted rail, crest crossing, a real wipeout
// and a rising swell. One input frame every two 120 Hz physics ticks.
export const contact=[
 {name:'rail',spot:2,cam:0,seconds:4,moves:[[0,2.71,'A'],[2.87,4,'S']]},
 {name:'swell',spot:1,cam:0,lead:7.25,seconds:4,moves:[[0,1.74,'A'],[1.74,3.36,'D']]},
 {name:'fall',spot:0,cam:0,seconds:4,fall:true,lead:1.4,slow:true,moves:[[0,.91,'D']]},
 {name:'peak',spot:2,seed:35,cam:0,seconds:5,lead:13.6,moves:[[0,5,'S'],[1.3,1.52,'A']]},
]
export function events(shot){
 const key=k=>k.length===1?'Key'+k:k
 return shot.moves.flatMap(([a,b,k])=>[[Math.round(a*60),key(k),true],[Math.round(b*60),key(k),false]]).sort((a,b)=>a[0]-b[0])
}
if(import.meta.main)for (const shot of [fever,...surf,...contact]) {
 const b=begin(shot.spot,true,shot.seed??0)
 for(let j=0;j<(shot.lead??0)*120;j++)step(b,{steer:shot.fall?1:0,tuck:!shot.fall,pump:false,air:false})
 const keys=new Set(),series=[],coach=airCoach()
 let air=false,acc=0
 for(let i=0;i<shot.seconds*60;i++){
  for(const [f,key,on] of events(shot)){
    if(f!==i)continue
    if(on)keys.add(key);else keys.delete(key)
    if(key==='Space'&&on)air=true
  }
  acc+=shot===fever?2*coach.pace(1/60):shot.slow?1:2
  while(acc>=1-1e-8){
    step(b,{steer:+keys.has('KeyD')-keys.has('KeyA'),pump:keys.has('KeyW'),tuck:keys.has('KeyS'),air})
    air=false
    acc--
  }
  if(shot===fever)coach.read(b)
  if(i%30===29)series.push(Math.round(100*b.u)+(b.airtime?'a':b.inside?'b':''))
 }
 console.log(shot.name,series.join(' '),{falls:b.falls,turns:b.turns,air:b.aerials,peak:+b.maxAir.toFixed(2),fever:b.fever.count,moves:b.styles})
}
