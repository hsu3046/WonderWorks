// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three'
import {clamp,filmAt,fold,sectionAt,smooth} from './swell.ts'
import {gravity} from './current.ts'
import type {Shared} from './ocean.ts'
import type {CrestMask} from './occlusion.ts'
import type {Ride} from './ride.ts'
import type {Whitewater} from './whitewater.ts'
import vertex from './glsl/spill.vert?raw'
import fragment from './glsl/spill.frag?raw'

// Isolated vortices of aerated water. There is no edge connecting a parcel
// to its neighbours. Each can roll up or disappear as its pocket collapses.
const capacity=8192
function hash(n:number){
  let x=Math.imul(n^(n>>>16),0x7feb352d)
  x=Math.imul(x^(x>>>15),0x846ca68b)
  return ((x^(x>>>16))>>>0)/4294967296
}
export function spill(scene:T.Scene,shared:Shared,wash:Whitewater,mask:CrestMask){
  const geometry=new T.InstancedBufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0, 1,-1,0, 1,1,0, -1,1,0],3))
  geometry.setIndex([0,1,2,0,2,3])
  const centres=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4).setUsage(T.DynamicDrawUsage)
  const state=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4).setUsage(T.DynamicDrawUsage)
  const sweepAxis=new T.InstancedBufferAttribute(new Float32Array(capacity*3),3).setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('centre',centres)
  geometry.setAttribute('packet',state)
  geometry.setAttribute('sweepAxis',sweepAxis)
  geometry.instanceCount=0
  const material=new T.ShaderMaterial({uniforms:{...shared,...mask},vertexShader:vertex,fragmentShader:fragment,
    transparent:true,depthWrite:false})
  const foam=new T.Mesh(geometry,material)
  foam.frustumCulled=false
  foam.renderOrder=2
  scene.add(foam)
  const point={x:0,y:0,edge:0,sheet:0}
  function update(b:Ride){
    let n=0
    // The cache runs from near to far. Draw the oldest distant rolls first.
    for(let i=wash.rolling.length-1;i>=0&&n<capacity;i--){
      const p=wash.rolling[i],a=b.time-p.time
      const distance=p.s-b.s
      const visibility=smooth(-6,-2.5,distance)*smooth(34,19,distance)
      const life=.235+.257*p.seed
      const born=a+p.flight
      const entry=smooth(0,.055,born)
      const burst=smooth(-.12,.1,a)
      const density=visibility*p.power*entry*smooth(life,.036,a)
      if(density<.029)continue
      // A broken edge entrains air on the last part of its arc. It expands
      // in a short lateral boil on impact, then re-enters the receiving sea.
      const before=Math.min(0,a), after=Math.max(0,a)
      const rx=.19+.32*p.seed,turn=6.283*p.seed+born*(5.8+3*p.air)
      const width=p.radius*(.56+.57*burst+.46*p.seed)
      const sweep=Math.min(.45,born)*(1.42*p.seed-.71)
      const x=p.x+p.vx*before+after*(.18*p.vx+.26+2.81*p.seed)+rx*width*Math.cos(turn)
      const y=p.y+before*(p.vy-.5*gravity*before)+after*(.96+1.89*p.air-.5*gravity*after)
      const z=-p.s+p.vz*before+sweep-.34*after
      centres.setXYZW(n,x,y+width*(.27+rx*Math.sin(turn)),z,width)
      state.setXYZW(n,p.seed,turn,density*(.51+.22*burst),.22+p.air*.27+.24*burst)
      sweepAxis.setXYZ(n,0,0,0)
      n++
    }
    // Follow parcels from the windward shoulder around the fold. A parcel
    // leaves the stretched film on its local tangent and the denser core
    // turns under it. The larger eddies above continue to impact.
    if(b.spot.curl>.7){
      const drift=b.time*.92, first=Math.floor((b.s-drift)*10)-54
      // A moving crest changes height continuously. Its turnover clock
      // must not accelerate with elapsed ride time as the height changes.
      const cycles=b.time*.97/Math.sqrt(.187*b.spot.height)
      for(let id=first+1090;id>=first&&n<capacity;id--){
        const s=id*.1+drift
        // At distance a wider parcel covers four neighbours. Fade the
        // intermediate lanes so the next peak does not suddenly sharpen.
        const distant=smooth(17,34,s-b.s)
        const visibility=smooth(-5,-2,s-b.s)*smooth(102,70,s-b.s)*(id%4?1-distant:1)
        if(visibility===0)continue
        const w=sectionAt(b.spot,s,b.time)
        const film=filmAt(w)
        if(!film)continue
        const {gust,vent,breakup,angle,depth,reach}=w.crest
        const size=clamp(Math.sqrt(.187*w.height),.62,1.68)
        const coverage=id%4?1:1+1.14*distant
        const foam=film.air
        const active=visibility*smooth(.055,.74,w.throw)*(.21+.61*foam+.24*gust+.29*breakup)
        if(active<.026)continue
        const cycle=cycles+hash(id+3719)
        // Wind takes the lightest froth back over the ridge while
        // the heavier sheet runs in the opposite direction.
        const gusts=visibility*w.white*(.23+.78*gust+.34*foam)*smooth(.03,.65,w.throw)
        for(let i=0;i<4&&n<capacity;i++){
          const seed=hash(17*id+i+11)
          const age=cycle*1.43+(i+seed)*.25
          const u=age-Math.floor(age)
          const power=gusts*smooth(0,.17,u)*smooth(1,.29,u)
          if(power<.02)continue
          const v=4-(.022+.32*seed)*(1-.62*u)
          const p=fold(w,v,point,film)
          const width=(.091+.237*seed)*size*(.58+.92*u)*coverage
          const x=p.x-u*size*(.31+gust*.63+.51*seed)
          const y=p.y+size*u*(.46+.84*gust+.31*seed-.79*u)
          centres.setXYZW(n,x,y,-s+u*size*(.52*seed-.23),width)
          state.setXYZW(n,2+seed,seed*6.283-3.7*u,power*.84,.69+.3*seed)
          sweepAxis.setXYZ(n,-.37-gust,.46+.84*gust+.31*seed-1.58*u,.64*seed-.48)
          n++
        }
        for(let i=0;i<10&&n<capacity;i++){
          const k=17*id+i,seed=hash(k),jitter=hash(k+18031)
          const phase=cycle+.1*(i+.9*jitter)
          const u=phase-Math.floor(phase)
          const fringe=i%3===1
          const density=active*smooth(0,.28,u)*smooth(1,.72,u)
          if(density<.029)continue
          const run=Math.min(1,.24+u*(fringe?.89:1.06))
          const p=fold(w,4-run,point,film)
          const turn=run*angle*(1-film.retreat*run*run)
          // Outward normal to the local ellipse, including at vertical.
          const x=reach*Math.cos(turn),y=-depth*Math.sin(turn)
          const inv=1/Math.sqrt(x*x+y*y)
          const spin=6.283*(seed+.78*u)
          const width=size*(fringe?.068+.146*jitter:.168+.242*jitter)
            *(.66+.41*foam+.27*breakup)*(.76+.37*u)*coverage
          const free=Math.max(0,u-.54)
          const lift=(.16+.36*foam+.25*Math.cos(spin))*width
              +size*(seed-.31)*(fringe?.55:.31)*(.36+u)
          const pull=free*(1.13+.86*vent+.87*seed)*size+.25*width*Math.sin(spin)
          const px=p.x+(x*pull-y*lift)*inv
          const py=p.y+(y*pull+x*lift)*inv-1.28*free*free
          const light=clamp(.28+.33*seed+.23*foam+.32*x*inv+.24*(1-u))
          centres.setXYZW(n,px,py,-s+.31*width*Math.sin(spin),width)
          state.setXYZW(n,2+seed,spin,density*(fringe?.77:.42),light)
          sweepAxis.setXYZ(n,x*inv,y*inv-.45*free,(seed-.49)*.71)
          n++
        }
      }
    }
    geometry.instanceCount=n
    if(n>0){
      for(const attr of [centres,state,sweepAxis]){
        attr.clearUpdateRanges()
        attr.addUpdateRange(0,n*attr.itemSize)
        attr.needsUpdate=true
      }
    }
  }
  return {update}
}
