// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three'
import {begin,step} from '../src/ride.ts'
import {sectionAt,surface,fold,foldCoordinate,foldSegments,ceiling} from '../src/swell.ts'
import {lens} from '../src/lens.ts'
const pt={}, ear=new T.Vector3()
export function inWater(spot,q,t){
 const w=sectionAt(spot,-q.z,t)
 if(q.x>w.base+w.height*1.01)return surface(w,q.x)>q.y?'ground':''
 if(q.x>=w.base&&surface(w,q.x)>q.y)return 'ground'
 let inside=false
 let x=w.base,y=surface(w,x)
 for(let i=1;i<=foldSegments;i++) {
  const {x:nx,y:ny}=fold(w,foldCoordinate(w,i),pt)
  if((x>q.x)!==(nx>q.x)&&q.y<y+(ny-y)*(q.x-x)/(nx-x))inside=!inside
  if(i>=56&&nx<q.x)break
  x=nx;y=ny
 }
 return inside?'roof':''
}
export function check(spot,view,aspect=1.68,seed=0) {
 const camera=new T.PerspectiveCamera(55,aspect,.04,880)
 const l=lens(camera), b=begin(spot,true,seed)
 let direction=1,frames=0,worst=0,cur=0,start=0,where='',hits=0,ground=0,body=0,mid=0,eye=0
 let occluded=[]
 while(b.time<60-1e-8){
  for(let j=0;j<4;j++){
   if(b.u>.70)direction=-1
   if(b.u<.19)direction=1
   step(b,{steer:.79*direction,tuck:b.inside||b.airtime>0,pump:true,air:b.launch<-.55&&b.u<.30&&direction<0})
  }
  l.frame(b,view,1/30,false,false)
  if(b.wipe)continue
  frames++
  ear.set(b.x,b.y+.78,-b.s)
  let collision=''
  for(let i=0;i<=10;i++) {
   const probe=camera.position.clone().lerp(ear,i*.1)
   collision=inWater(b.spot,probe,b.time)
   if(collision&&process.env.TRACE){
     const w=sectionAt(b.spot,-probe.z,b.time)
     console.log('hit',collision,[view,b.time,i,b.y,b.hop,b.u,...camera.position.toArray(),probe.x,probe.y,ceiling(w,probe.x),surface(w,probe.x),w.shape,w.base].map(x=>x.toFixed(2)).join(' '))
   }
   if(collision)break
  }
  if(collision){
   if(inWater(b.spot,ear,b.time))body++
   else if(inWater(b.spot,camera.position,b.time)) eye++
   else mid++
   if(collision==='ground')ground++
   hits++;cur++
   if(cur>worst){worst=cur;start=b.time-cur/30;where=collision}
   occluded.push([+b.time.toFixed(2),+b.u.toFixed(2),+b.hop.toFixed(2),+b.wave.curl.toFixed(2),+b.wave.impact.toFixed(2),collision])
  }else cur=0
 }
 if(import.meta.main)console.log(spot,view,JSON.stringify({frames,hits,body,mid,eye,ground,worst,start:+start.toFixed(2),where}))
 return occluded
}
if(import.meta.main)for(let i=0;i<4;i++)for(let j=0;j<3;j++)check(i,j)
