// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { changer } from './change.ts'
import { catalog } from './catalog.ts'

export type Point = { x:number, z:number }
export type Face = Point & { yaw:number, y:number }
export type Machine = Face & { kind:'machine', id:number, line:number, bank:number, row:number, column:number, capacity:number }
export type Station = Face & { kind:'exchange'|'return', id:number }
export type Target = Station|Machine
export type Rect = { x:number,z:number,w:number,d:number }

export const pitch=.285, rise=.598, base=.083, islandX=1.36, islandZ=13*pitch/2, islandDepth=.88
export const machines:Machine[]=[], racks:Face[]=[]
export const fixtures:Station[]=[
  {kind:'exchange',id:0,x:-2.565,y:1.04,z:-3.69,yaw:0},
  {kind:'return',id:1,x:2.565,y:1.04,z:-3.69,yaw:0},
  {kind:'return',id:2,x:-2.565,y:1.04,z:3.69,yaw:Math.PI},
  {kind:'exchange',id:3,x:2.565,y:1.04,z:3.69,yaw:Math.PI}
]
// Shelf dimensions are metres. Scale the longest unrotated model axis in mm,
// never the width of a slot. Source ranges and estimates are in docs/DISPLAY.md.
export const casework={center:1.431,base:.969,pitchX:.32,pitchY:.214,glass:3.608}
const displayList:[string,number,number[]][][]=[
  [
    ['matcha',1,[40,30,34,34,24]],['cafe',3,[55,55,55,40,50,31]],['sushi',2,[42,42,43,45,27]],
    ['soda',1,[40,40,40,40,40]],['cone',1,[104,104,104,104]],['fruit',4,[25,32,39,30,40]],
    ['cat',2,[37,37,44,42,45]],['bird',3,[50,35,43,43]],['dog',1,[48,42,42,38,32]]
  ],[
    ['fish',5,[28,28,25,29,30,30]],['deep',1,[42,45,46,47,43]],['mushroom',2,[55,55,55,55,55,55]],
    ['camera',3,[22,23,26,32,35]],['retro',0,[33,34,37,33,37]],['button',0,[45,45,45,45,45]],
    ['vintage',4,[65,65,65,65,65]],['quiz',0,[48,48,48,48,46]],['station',2,[40,40,40,40,40]]
  ]
]
export const samples=displayList.flatMap((side,i)=>side.map(([id,hero,mm],j)=>{
  const line=catalog.findIndex(l=>l.id===id),{base,center,pitchX,pitchY,glass}=casework
  const x=(i*2-1)*center+(1-j%3)*pitchX,y=base+Math.floor(j/3)*pitchY
  // The long lights stand side by side. All other sets have two levels.
  // Leave the secret cream soda in its capsule until the visitor draws it.
  const front=id==='cone'?4:3
  const order=mm.map((_,v)=>v).filter(v=>v!==hero)
  order.splice(1,0,hero)
  const toys=order.map((v,k)=>{
    const upper=k>=front,n=upper?mm.length-front:front
    const offset=(n-1)*.5-(upper?k-front:k)
    const dx=offset*(n===4?.071:n===2?.104:.092)
    const dz=id==='cone'?.092:upper?.139:.054
    const dy=id==='cone'?.038:upper?.096:.028
    return {v,x:x+dx,y:y+dy,z:glass+dz,length:mm[v]/1000,upper}
  })
  return {x,y,z:glass,line,toys}
}))
export const obstacles:Rect[]=[-1,1].map(sign=>({x:sign*islandX,z:0,w:islandDepth+.02,d:islandZ*2+.154}))
export const spawn:Face={x:-.09,y:1.34,z:1.88,yaw:-.035}
export function local(f:Face,u:number,v:number):Point {
  return {x:f.x+u*Math.cos(f.yaw)+v*Math.sin(f.yaw),z:f.z-u*Math.sin(f.yaw)+v*Math.cos(f.yaw)}
}
export function mixSeed(k:number){
  k=Math.imul(k^(k>>>16),0x45d9f3b)
  k=Math.imul(k^(k>>>16),0x45d9f3b)
  return ((k^(k>>>16))>>>0)/4294967296
}
function bank(x:number,z:number,yaw:number,n:number,group:number){
  for(let i=0;i<n;i++){
    const o=(i-(n-1)/2)*pitch
    if(group===6 && Math.abs(Math.abs(i-12)-9)<=1) continue
    const f={x:x+Math.cos(yaw)*o,z:z-Math.sin(yaw)*o,y:0,yaw}
    racks.push(f)
    for(let row=0;row<3;row++){
      const id=machines.length
      const line=(i*5+row*8+group*4+Math.floor(i/7)*2)%catalog.length
      machines.push({...f,y:base+row*rise,kind:'machine',id,line,bank:group,row,column:i,capacity:18+Math.floor(12*mixSeed(id+15))})
    }
  }
}
for(const side of [-1,1]){
  const index=side===-1?0:1
  bank(side*(islandX-islandDepth/2),0,-side*Math.PI/2,13,index)
  bank(side*(islandX+islandDepth/2),0,side*Math.PI/2,13,index+2)
  bank(side*3.64,0,-side*Math.PI/2,24,index+4)
}
bank(0,-3.84,0,25,6)
export const targets:Target[]=[...machines,...fixtures]
export function clamp(x:number,lo:number,hi:number){return Math.min(hi,Math.max(lo,x))}
export const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z)
const radius=.215
export function allowed(p:Point) {
  return Math.abs(p.x)<=3.64-radius && Math.abs(p.z)<=3.41 &&
    !obstacles.some(r=>Math.abs(p.x-r.x)<r.w/2+radius && Math.abs(p.z-r.z)<r.d/2+radius)
}
export function walk(p:Point,x:number,z:number){
  // Resolve axes independently to slide along end panels. Subdivide long steps.
  const steps=Math.max(1,Math.ceil(Math.hypot(x,z)/.09))
  for(let i=0;i<steps;i++){
    if(allowed({x:p.x+x/steps,z:p.z})) p.x+=x/steps
    if(allowed({x:p.x,z:p.z+z/steps})) p.z+=z/steps
  }
}
export function stop(t:Target):Point{
  const p=local(t,0,t.kind==='machine'?.63:t.kind==='exchange'?changer.distance:1)
  return {x:clamp(p.x,-3.64+radius,3.64-radius),z:clamp(p.z,-3.39,3.39)}
}
export function clear(a:Point,b:Point){
  // Clip the segment against both expanded islands, including near-grazing paths.
  return obstacles.every(r=>{
    let lo=0,hi=1
    for(const axis of ['x','z'] as const){
      const w=(axis==='x'?r.w:r.d)/2+radius, v=b[axis]-a[axis], mid=r[axis]-a[axis]
      if(Math.abs(v)<1e-8){if(Math.abs(mid)>=w)return true}
      else {
        const s=(mid-w)/v,e=(mid+w)/v
        lo=Math.max(lo,Math.min(s,e));hi=Math.min(hi,Math.max(s,e))
      }
    }
    return hi<=lo
  })
}
const corners=obstacles.flatMap(r=>[-1,1].flatMap(i=>[-1,1].map(j=>({x:r.x+i*(r.w/2+.29),z:r.z+j*(r.d/2+.29)}))))
export function route(from:Point,to:Point):Point[]{
  if(!allowed(to))return []
  if(clear(from,to))return [to]
  // The eight corners of the two islands are a complete visibility graph.
  const nodes=[from,to,...corners], cost=nodes.map(()=>Infinity), prev=nodes.map(()=>-1),seen=new Set<number>()
  cost[0]=0
  for(let k=0;k<nodes.length;k++){
    let a=-1
    for(let i=0;i<nodes.length;i++)if(!seen.has(i)&&(a<0||cost[i]<cost[a]))a=i
    if(a===1)break
    seen.add(a)
    for(let i=0;i<nodes.length;i++){
      const d=cost[a]+distance(nodes[a],nodes[i])
      if(d<cost[i]&&clear(nodes[a],nodes[i])){cost[i]=d;prev[i]=a}
    }
  }
  const path:Point[]=[]
  for(let i=1;i>0;i=prev[i])path.unshift(nodes[i])
  return Number.isFinite(cost[1])?path:[]
}
