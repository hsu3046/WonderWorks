// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {gravity,parcel,release} from './current.ts'
import {clamp,sectionAt,smooth,surface,type Break,type Section} from './swell.ts'

// The spray, rolling pockets of foam and afterwash share a world history.
// Keep impacts alive even when the next crest is already peeling away.
const spacing=.256, rate=18, span=184, history=49
const dx=.2, startX=-14
export const across=208, along=224, sizeX=across*dx, sizeS=along*dx
const point=parcel()
function entry(){
  return {x:0,y:0,s:0,vx:0,vy:0,vz:0,time:0,power:0,flight:0,radius:0,air:0,seed:0}
}
export type Entry=ReturnType<typeof entry>

// Solve the falling parcel against the *future*, moving receiving face.
// The downward velocity at contact sets the return spray's energy.
export function landing(spot:Break,w:Section,e=entry()) {
  e.power=0
  if(w.throw<.26||w.crest.breakup<.035)return e
  const p=release(w,point)
  if(p.mass<.035)return e
  // Bound the solve as well as predicting with the normal fall speed.
  // A fast-moving second swell can rise into the first estimate.
  let lo=0,hi=1.68,flight=Math.min(hi,p.flight)
  for(let i=0;i<17;i++){
    const x=p.x+flight*p.vx
    const below=sectionAt(spot,w.s-flight*p.vz,w.time+flight)
    const delta=p.y+flight*(p.vy-.5*gravity*flight)-surface(below,x)
    if(Math.abs(delta)<.002)break
    if(delta>0)lo=flight
    else hi=flight
    const guess=flight+delta/(gravity*flight-p.vy)
    flight=i<4&&lo<guess&&guess<hi?guess:(lo+hi)*.5
  }
  if(flight<.018||flight>=1.68)return e
  const speed=gravity*flight-p.vy
  e.x=p.x+p.vx*flight
  e.y=p.y+flight*(p.vy-.5*gravity*flight)
  e.s=w.s-p.vz*flight
  e.time=w.time+flight
  e.vx=p.vx
  e.vy=-speed
  e.vz=p.vz
  e.flight=flight
  e.air=p.air
  e.radius=(.16+.38*w.height*w.crest.rim)*(.73+.43*p.air)
  const hash=Math.sin(w.s*42.107+w.time*81.26)*32864.787
  e.seed=hash-Math.floor(hash)
  e.power=p.mass*clamp(speed*.108)*(.28+.72*clamp(p.life/flight))
  return e
}

export function whitewater(){
  const hits=Array.from({length:span*history},entry)
  const stamps=new Int32Array(hits.length)
  const rows=new Int32Array(span)
  const bubbles=new Float32Array(across*along)
  const bytes=new Uint8Array(bubbles.length)
  const arriving:Entry[]=[],rolling:Entry[]=[]
  const origin={x:startX,s:0}
  function clear(){
    stamps.fill(-2147483648)
    rows.fill(-2147483648)
    arriving.length=rolling.length=0
    bytes.fill(0)
  }
  clear()
  // Displaced foam drifts shoreward. A widening impulse dissipates as
  // it mixes into the surface, leaving small eddies in the original gap.
  function deposit(hit:Entry,age:number,energy:number){
    const x=(hit.x+age*(.63+.21*hit.vx)*(1-.34*age)-startX)/dx-.5
    const z=(hit.s+age*.42-origin.s)/dx-.5
    const radius=(.21+.46*hit.radius+.84*age)/dx
    const hi=Math.min(along-1,Math.floor(z+radius))
    const right=Math.min(across-1,Math.floor(x+radius))
    const area=1/(radius*radius)
    const weight=energy*(2.93*area)*smooth(1.02,.07,age)*smooth(0,.068,age)
    for(let j=Math.max(0,Math.ceil(z-radius));j<=hi;j++){
      const h=1-(j-z)*(j-z)*area
      for(let i=Math.max(0,Math.ceil(x-radius));i<=right;i++){
        const k=h-(i-x)*(i-x)*area
        if(k>0)bubbles[j*across+i]+=weight*k*k
      }
    }
  }
  function update(spot:Break,s:number,time:number,dt:number){
    const base=Math.floor(s/spacing)-39, head=Math.floor(time*rate)
    origin.s=(Math.floor(s/dx)-42)*dx
    arriving.length=rolling.length=0
    bubbles.fill(0)
    if(spot.curl<.7){bytes.fill(0);return}
    for(let j=0;j<span;j++){
      const id=base+j,row=(id%span+span)%span
      const cold=rows[row]!==id
      rows[row]=id
      for(let i=0;i<history;i++){
        const n=head-i,slot=row*history+(n%history+history)%history
        const hit=hits[slot]
        if(cold||stamps[slot]!==n){
          stamps[slot]=n
          landing(spot,sectionAt(spot,id*spacing,n/rate),hit)
        }
        const age=time-hit.time
        if(hit.power===0||age< -hit.flight||age>=1.02)continue
        const weight=hit.power*smooth(-8,-4,hit.s-s)*smooth(35,23,hit.s-s)
        if(weight<=0)continue
        if(age<.51&&weight>.03)rolling.push(hit)
        if(age<0)continue
        if(age<dt&&weight>.065)arriving.push(hit)
        deposit(hit,age,weight)
      }
    }
    for(let i=0;i<bytes.length;i++)bytes[i]=255*bubbles[i]/(.81+bubbles[i])
  }
  return {update,clear,bytes,origin,arriving,rolling}
}
export type Whitewater=ReturnType<typeof whitewater>
