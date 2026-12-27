// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Intersections in a section identify a folded-through lip. Also compare
// a vertical ray from the shore to the exact sheet the fins ride on.
import {breaks,filmAt,filmCoordinate,fold,foldCoordinate,foldSegments,surface,sectionAt} from '../src/swell.ts'
const orientation=(p,q,r)=>(q.x-p.x)*(r.y-p.y)-(r.x-p.x)*(q.y-p.y)
export function sections(frames=450,seed=0,display=false) {
 let folds=0,deepest=0,wrong=0,first=null
 for(const spot of breaks)for(let i=0;i<frames;i++){
  const w=sectionAt({...spot,seed},i*.73,.11*i)
  const points=[]
  for(let j=14;j>=1;j--){
    const x=w.base+j*.08*w.width; points.push({x,y:surface(w,x)})
  }
  const coordinate=display?filmCoordinate:foldCoordinate
  const film=display?filmAt(w):undefined
  for(let j=0;j<=foldSegments;j++)points.push(fold(w,coordinate(w,j),{},film))
  for(let j=1;j<points.length;j++){
    const a=points[j-1],b=points[j]
    for(let k=j+2;k<points.length;k++){
     const c=points[k-1],d=points[k]
     if(orientation(a,b,c)*orientation(a,b,d)<-1e-14&&orientation(c,d,a)*orientation(c,d,b)<-1e-14){
       folds++;first??=[spot.name,i,w.shape,j,k,a,b,c,d]
     }
    }
  }
  for(let j=1;j<105;j++){
    const x=w.base-.01*j*w.width,y=surface(w,x)
    for(let k=1;k<points.length;k++){
      const a=points[k-1],b=points[k]
      if((a.x>x)===(b.x>x))continue
      const expected=a.y+(b.y-a.y)*(x-a.x)/(b.x-a.x)
      const error=Math.abs(expected-y)
      if(error>.05)wrong++
      deepest=Math.max(deepest,error)
      break
    }
  }
 }
 return {tested:frames*breaks.length,folds,wrong,deepest,first}
}
if(import.meta.main)console.log({envelope:sections(1800),film:sections(1800,0,true)})
