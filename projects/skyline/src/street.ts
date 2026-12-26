// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {MathUtils as M,PerspectiveCamera,Vector3} from 'three'
import {Motion} from './motion'
import type {Model} from './landmark'

export const eyeHeight=1.65
const wrap=(n:number)=>Math.atan2(Math.sin(n),Math.cos(n))
const gap=2.25
// A separate eye keeps the orbit centre, field of view and comparison ruler
// intact. Walking is in metres in the horizontal plane, even when looking up.
export class Street {
  readonly camera=new PerspectiveCamera(68,1,.48,33000)
  private centre=new Vector3()
  private row:Model[]=[]
  private x=0
  private z=0
  private yaw=0
  private pitch=0
  private turn=new Motion()
  private tilt=new Motion()
  private forward=new Motion()
  private right=new Motion()
  private guided=false
  private gait=0
  private phase=0
  private keys=new Set<string>()
  private strideTime=0
  private reduced=matchMedia('(prefers-reduced-motion: reduce)')
  floor:(x:number,z:number)=>number=()=>-.05
  stop:Model|null=null
  lookingUp=false

  get active(){return this.stop!==null}
  get moving(){
    return this.active&&(this.keys.size>0||this.turn.active||this.tilt.active||
      this.forward.active||this.right.active||this.gait>0)
  }
  resize(w:number,h:number){
    const camera=this.camera
    camera.aspect=w/h
    camera.fov=M.clamp(2*Math.atan(1.26/Math.sqrt(camera.aspect*2.15))*180/Math.PI,51,83)
    camera.updateProjectionMatrix()
  }
  start(row:Model[],model:Model){
    this.row=row
    this.stop=model
    this.reset()
  }
  // Preserve the physical offset from the current site when the gallery
  // spacing changes on rotation. Stop at the first footprint on the way.
  rearrange(row:Model[],previousX:number){
    if(!this.stop)return
    this.row=row
    this.x+=this.stop.origin.value-previousX
    this.release()
    for(const m of row){
      if(Math.abs(this.x-m.origin.value)<m.size.x*.5+gap&&Math.abs(this.z)<m.size.z*.5+gap){
        this.z=(this.z<0?-1:1)*(m.size.z*.5+gap)
      }
    }
  }
  reset(){
    const m=this.stop
    if(!m)return
    this.release()
    this.lookingUp=false
    const id=m.meta.id,height=m.meta.height
    // The oblique approach reveals neighbouring towers. Giza faces its
    // northern entrance, and the smaller monuments have closer viewpoints.
    const offset=id==='giza'?-.232:id==='lotte'?.65:id==='eiffel'?-.15:id==='skytree'?.262:id==='liberty'?.23:.16
    const setback=id==='lotte'?51:id==='liberty'?48:M.clamp(height*.176,21,109)
    this.z=m.size.z*.5+setback
    this.x=m.origin.value+this.z*Math.tan(offset)
    this.yaw=offset
    this.pitch=Math.min(.325,Math.atan2(height*.32,this.z)*.78)
    this.apply()
  }
  leave(){
    this.release()
    this.lookingUp=false
    this.stop=null
    this.row=[]
  }
  release(){
    this.keys.clear();this.strideTime=0
    this.turn.clear();this.tilt.clear();this.forward.clear();this.right.clear()
    this.guided=false
    this.gait=this.phase=0
  }
  key(code:string,held:boolean){
    if(!held){
      this.keys.delete(code)
      if(!this.keys.size)this.strideTime=0
      return
    }
    if(this.active&&!this.keys.has(code)){
      this.keys.add(code)
      // Short key taps still produce a small step between render frames.
      this.move(code==='KeyD'?.34:code==='KeyA'?-.34:0,code==='KeyW'?.34:code==='KeyS'?-.34:0)
    }
  }
  aim(){
    if(!this.stop)return
    this.lookingUp=!this.lookingUp
    this.guided=true
    this.track()
    if(this.reduced.matches)this.adjust(0,true)
  }
  private track(){
    const m=this.stop!
    const x=m.origin.value+(this.lookingUp?m.tip.x:0)-this.x
    const z=(this.lookingUp?m.tip.z:0)-this.z
    const side=Math.hypot(x,z)
    const pitch=this.lookingUp?Math.atan2(m.meta.height-this.floor(this.x,this.z)-eyeHeight,side)-M.degToRad(this.camera.fov)*.21:
      Math.min(.155,Math.atan2(8,side))
    this.turn.remaining=wrap(Math.atan2(-x,-z)-this.yaw)
    this.tilt.remaining=Math.max(-.12,pitch)-this.pitch
  }
  look(dx:number,dy:number,pan:boolean){
    if(pan){
      this.move(-dx*.165,dy*.165)
      return
    }
    this.lookingUp=false
    if(this.guided){
      this.guided=false
      this.turn.remaining=this.tilt.remaining=0
    }
    const scale=this.camera.aspect<1?.00395:.00269
    this.turn.remaining+=dx*scale
    this.tilt.remaining=M.clamp(this.tilt.remaining+dy*scale*.88,-1.18-this.pitch,1.556-this.pitch)
    if(this.reduced.matches)this.adjust(0,true)
  }
  move(right:number,forward:number){
    this.right.remaining=M.clamp(this.right.remaining+right,-60,60)
    this.forward.remaining=M.clamp(this.forward.remaining+forward,-60,60)
  }
  // Resolve each axis separately so a diagonal move slides along the plaza.
  // Swept intervals prevent even a fast pinch from crossing a narrow base.
  private walk(side:number,forward:number){
    const co=Math.cos(this.yaw),si=Math.sin(this.yaw),row=this.row
    const first=row[0],last=row[row.length-1]
    let x=M.clamp(this.x+side*co-forward*si,first.origin.value-first.size.x*.5-360,last.origin.value+last.size.x*.5+360)
    let z=M.clamp(this.z-side*si-forward*co,-520,520)
    for(const m of row){
      const dx=m.size.x*.5+gap,c=m.origin.value
      if(Math.abs(this.z)>=m.size.z*.5+gap)continue
      if(this.x<=c-dx&&x>c-dx)x=c-dx
      if(this.x>=c+dx&&x<c+dx)x=c+dx
    }
    for(const m of row){
      const dz=m.size.z*.5+gap
      if(Math.abs(x-m.origin.value)>=m.size.x*.5+gap)continue
      if(this.z>=dz&&z<dz)z=dz
      if(this.z<=-dz&&z>-dz)z=-dz
    }
    this.x=x;this.z=z
  }
  private adjust(dt:number,instant:boolean){
    const rate=this.guided?8.6:36
    this.yaw=wrap(this.yaw+this.turn.step(dt,rate,instant))
    const pitch=this.pitch+this.tilt.step(dt,rate,instant)
    this.pitch=M.clamp(pitch,-1.18,1.556)
    if(pitch!==this.pitch)this.tilt.clear()
    if(!this.turn.active&&!this.tilt.active)this.guided=false
  }
  private footfall(distance:number,dt:number){
    if(this.reduced.matches){this.gait=0;return}
    if(dt<=0)return
    // Use actual travel after collision. Keep a human cadence even when
    // crossing the exhibition at accelerated speed or using a large wheel tick.
    const speed=distance/dt
    const weight=M.smoothstep(speed,.14,3.7)
    this.gait+=(weight-this.gait)*(1-Math.exp(-dt/(weight>this.gait?.098:.068)))
    if(this.gait<.001&&weight===0)this.gait=0
    if(distance>0){
      const cadence=Math.min(speed/.78,1.72+.52*M.smoothstep(speed,2,12))
      this.phase=(this.phase+Math.PI*dt*cadence)%(2*Math.PI)
    }
  }
  advance(dt:number,playing:boolean){
    if(!this.stop)return
    const instant=this.reduced.matches
    const dx=Number(this.keys.has('KeyD'))-Number(this.keys.has('KeyA'))
    const dz=Number(this.keys.has('KeyW'))-Number(this.keys.has('KeyS'))
    const moving=dx!==0||dz!==0
    const speed=M.lerp(4.8,12,M.smoothstep(this.strideTime+dt*.5,.1,.78))
    // Integrate held keys symmetrically on either side of the filter step.
    const half=moving?dt*speed*.5/Math.hypot(dx,dz):0
    if(moving)this.move(dx*half,dz*half)
    this.strideTime=moving?Math.min(.78,this.strideTime+dt):0
    const x=this.x,z=this.z
    if(this.right.active||this.forward.active){
      this.walk(this.right.step(dt,26,instant,.001),this.forward.step(dt,26,instant,.001))
      if(moving){
        if(instant)this.walk(dx*half,dz*half)
        else this.move(dx*half,dz*half)
      }
    }
    this.footfall(Math.hypot(this.x-x,this.z-z),dt)
    if(this.guided)this.track()
    if(this.turn.active||this.tilt.active||this.guided)this.adjust(dt,instant)
    else if(playing)this.yaw=wrap(this.yaw-dt*.081)
    this.apply()
  }
  private apply(){
    const c=this.camera
    // Keep the walking path independent of the head. One lateral shift per
    // stride and two rises, with a small phase lag in the stabilised gaze.
    const side=.019*this.gait*Math.sin(this.phase)
    const rise=.027*this.gait*Math.sin(2*this.phase-.44)
    const x=this.x+side*Math.cos(this.yaw),z=this.z-side*Math.sin(this.yaw)
    const nod=.00165*this.gait*Math.sin(2*this.phase-1.22)
    const roll=.00185*this.gait*Math.sin(this.phase-.37)
    c.position.set(x,this.floor(x,z)+eyeHeight+rise,z)
    c.rotation.set(this.pitch+nod,this.yaw,roll,'YXZ')
    c.updateMatrixWorld()
    // Anchor the extra shadow cascade in site coordinates, not to head turns.
    const stop=this.stop!
    const r=Math.hypot(this.x-stop.origin.value,this.z)
    // The viewer can cross a plaza while turning. Never switch shadow
    // resolutions at an arbitrary distance from the selected tower.
    c.userData.span=176
    const fraction=Math.min(.86,68/Math.max(.01,r))
    c.userData.pivot=this.centre.set(M.lerp(this.x,stop.origin.value,fraction),8,this.z*(1-fraction))
    c.userData.street=true
  }
}
