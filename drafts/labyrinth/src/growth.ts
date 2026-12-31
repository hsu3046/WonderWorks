// SPDX-License-Identifier: GPL-3.0-only
import { Vector3 } from 'three'
import { sweep } from './emblems'
import { Mason, TAU, type V3 } from './mason'
import { random } from './maze.ts'

const leafShape = [[0,0],[-.45,.065],[-.348,.268],[-.513,.418],[-.236,.58],[0,1],
  [.236,.58],[.513,.418],[.348,.268],[.45,.065]] as const

function leaf(b: Mason, p: Vector3, length: number, turn: number, curl: number, color: number) {
  const a = new Vector3(Math.sin(turn)*.86, -Math.cos(turn), curl).normalize()
  const right = new Vector3(Math.cos(turn), Math.sin(turn)*.86,Math.sin(5*turn)*.69).normalize()
  const front = a.clone().cross(right).normalize()
  const root = p.clone().addScaledVector(a, length*.36).addScaledVector(front,length*.052)
  const center = b.vertex(root, front,.5,.36,color,6)
  const shape=b.coarse ? [leafShape[0],leafShape[3],leafShape[5],leafShape[7]] : leafShape
  for (let i=0;i<shape.length;i++) {
    const [x,y] = shape[i]
    const pos = p.clone().addScaledVector(right,x*length).addScaledVector(a,y*length)
    pos.z += length*(y*y*.133-.27*Math.abs(x))
    const n = front.clone().addScaledVector(right,x*.95).addScaledVector(a,.32-y*.42).normalize()
    b.vertex(pos,n,x+.5,y,color,6)
    const j = (i+1)%shape.length
    b.tri(center,center+i+1,center+j+1)
    b.tri(center,center+j+1,center+i+1)
  }
}

export function ivy(variant: number, coarse=false) {
  const b = new Mason(coarse), rng = random(554+variant*527)
  const colors = [0x5c7129,0x3a5022,0x94a144,0x778739,0x939444,0x485d24]
  const main = rng()*.58-.23
  for(let j=0;j<14;j++) {
    const start = (j/13-.5)*2.19+rng()*.14
    const length = (.4+1.28*Math.exp(-3.4*Math.abs(main-start)))*(.3+rng())+.33
    const y = 4.278-rng()*.38, z = .11+rng()*.18
    const frequency = 3+rng()*4, roll = rng()*TAU
    const at = (t: number) => new Vector3(start+.09*Math.sin(frequency*t+roll)+Math.sin(2*t*frequency)*.026,
      y-t*length,z+.065*Math.cos(roll+t*5.7))
    const steps = Math.ceil(length*8)
    let prev = at(0)
    for (let i=1;i<=steps;i++) {
      const p = at(i/steps)
      b.bar(prev.toArray(),p.toArray(),.012-.007*i/steps,0x4d4927,0,4)
      prev = p
      for (let k=0;k<2;k++) {
        if (rng()>.811 || (i>steps*.77 && rng()>.65)) continue
        const phi = (i%2 ? 1 : -1)*(k===0 ? .7+rng()*.9 : -.1-rng()*.81)
        leaf(b,p,(.079+rng()*.153)*(1-.53*i/steps),phi,rng()*.63,colors[Math.floor(rng()*colors.length)])
      }
    }
  }
  return b.build()
}

export function shoots(variant: number, coarse=false) {
  const rng = random(808+variant*17), b = new Mason(coarse)
  const colors = [0x49582a,0x83943e,0x656932,0xac9a4c,0x8a822d]
  for (let i=0;i<12;i++) {
    const x = (rng()-.5)*3.6, z=rng()*.314
    const h = .092+rng()**2*.43
    for(let j=0;j<10;j++) {
      const phi = rng()*TAU, side = Math.cos(phi), forward = Math.sin(phi)
      const bend = rng()*.81+.28
      const height = h*(.54+.64*rng()), dx=rng()*.097, dz=rng()*.089
      const color = colors[Math.floor(rng()*colors.length)]
      const f=(u:number,t:number)=>{
        const q = height*(.43+.57*t)*bend*t
        const s = (u-.5)*(1.02-t)*.18*height
        return new Vector3(x+dx+q*side-s*forward,t*height*(1-.4*t*bend),z+dz+q*forward+s*side)
      }
      b.patch(1,coarse?1:3,f,color,6)
      b.patch(1,coarse?1:3,(u,v)=>f(1-u,v),color,6)
    }
    const c = new Vector3(x,.018,z+.39*rng())
    leaf(b,c,.06+.123*rng(),1.32+rng()*.58,1.6,0x846022)
  }
  return b.build()
}

// A thicker taproot wedges into a failing joint in the entablature. Small
// roots follow the masonry and a few drop free of it under their own weight.
export function roots(variant:number, coarse=false) {
  const b = new Mason(coarse), rng=random(45834+297*variant)
  const direction=variant===1 ? -1:1
  function wood(nodes:V3[],w:number,color:number) {
    const phase=rng()*5.2
    sweep(b,nodes,t=>(w*Math.pow(1-t,.75)+.0013)*(1+.12*Math.cos(t*31+phase)+.046*Math.sin(t*57)),
      color,0,nodes.length*(w>.034?2:1),w>.038?6:4,.83)
  }
  function branch(start:V3,sign:number,span:number,fall:number,depth:number,w:number) {
    const nodes:V3[]=[start]
    const segments=w>.025?10:6
    for(let i=1;i<=segments;i++) {
      const t=i/segments
      const x=start[0]+sign*(t*span+.104*Math.sin(t*8.5)+.067*(rng()-.5))
      const y=start[1]-t*fall+.091*Math.sin(t*5.6)+.062*(rng()-.5)
      const z=start[2]*(1-t)+t*depth+.069*(rng()-.5)+.044*Math.sin(t*12)
      nodes.push([x,y,z])
    }
    wood(nodes,w,w>.035?0x876047:0x987452)
    if (w<.027) return
    for(let j=1;j<segments;j+=2+(rng()>.59?2:1)) {
      const p=nodes[j]
      const width=w*(.19+.43*(1-j/segments))
      branch(p,rng()<.5?-1:1,rng()*.5+.067,.26+rng()*.689,p[2]+rng()*.141-.05,width)
    }
  }
  const x0=direction*.19
  const from:V3[]=[[x0,4.71,-.11],[x0+.098,4.594,.079],[x0-.072,4.455,.168],
    [x0+.083,4.1,.244],[x0+.116,3.811,.228],[x0-.057,3.646,.158]]
  wood([...from,[x0+.192,3.344,.08],[x0+.344,3.21,.009]],.123,0x705039)
  for(let i=0;i<5;i++) {
    const side=i%2?1:-1
    branch(from[1+(i%5)],side,.38+.77*rng(),.796+(i===3?1.15:1.311*rng()),.052+rng()*.199,.028+rng()*.041)
  }
  for(let i=0;i<5;i++) {
    const x=rng()*1.8-.9
    branch([x,4.06+rng()*.391,.13],i%2?1:-1,rng()*.37,.56+rng()*1.62,.291+rng()*.262,.013+rng()*.004)
  }
  return b.build()
}

// Paired narrow fronds grow outwards only on the damp edges of the pavement.
export function fern(variant:number, coarse=false) {
  const b=new Mason(coarse), rng=random(9871^variant*74)
  const shades=[0x718b31,0x799940,0x8aa63a,0xa3a849,0x67892d]
  for(let i=0;i<11;i++) {
    const a=.28+rng()*2.54, h=.17+.44*rng(), span=.073+.37*rng()
    const r = (u:number) => new Vector3(Math.cos(a)*span*u,.021+h*(1.8*u-.984*u*u),Math.sin(a)*span*u)
    const path=Array.from({length:6},(_,j)=>r(j/5).toArray())
    sweep(b,path,t=>.006-.005*t,0x78903c,0,6,3)
    const color=shades[i%5]
    for (let j=1;j<9;j++) for(const s of [-1,1]) {
      const t=.12+j*.093+rng()*.043
      const p=r(t)
      const l=(.079+.071*rng()) * (1-.669*t**3)
      const side=new Vector3(-Math.sin(a)*s,.1,Math.cos(a)*s)
      const angle=new Vector3(Math.cos(a)*.494,.31+(.47-t)*.6,Math.sin(a)*.494)
      const blade=(u:number,v:number)=>{
        const tip=p.clone().addScaledVector(side,v*l).addScaledVector(angle,v*l+(u-.5)*l*.71*(1.07-v))
        tip.y+=v*l*(.34-.89*v)+.008*(1-Math.abs(u-.5)*2)*(1-v)
        return tip
      }
      b.patch(coarse?1:2,1,blade,color,6)
      b.patch(coarse?1:2,1,(u,v)=>blade(1-u,v),color,6)
    }
  }
  return b.build()
}
