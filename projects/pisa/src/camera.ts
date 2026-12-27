// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {MathUtils as M, PerspectiveCamera, Vector3 as V,type Object3D} from 'three'
import {observer,stations} from './observer.ts'
import {eyeField,eyeOffset,field,major,normal,perspective,slope,widest} from './perspective.ts'
import {aimed,telephoto,lastFeather,type Shot} from './telephoto.ts'
import {Walk} from './walk.ts'
import {Motion} from './skyline/motion.ts'
import {KeyAxis} from './steering.ts'
import {centre,lane} from './placement.ts'
import type {Trial} from './physics'

export const views=['square','top','follow','ground','sky'] as const
export type View=typeof views[number]
const anchored=(view:View)=>view==='top'||view==='ground'
const angle=(v:number)=>Math.atan2(Math.sin(v),Math.cos(v))
const smooth=(t:number)=>t*t*(3-2*t)
function between(a:Shot,b:Shot,t:number):Shot{
  const mix=(x:number,y:number)=>M.lerp(x,y,t)
  return {point:a.point.clone().lerp(b.point,t),r:Math.exp(mix(Math.log(a.r),Math.log(b.r))),
    yaw:a.yaw+angle(b.yaw-a.yaw)*t,tilt:mix(a.tilt,b.tilt),fov:mix(a.fov,b.fov),
    shift:mix(a.shift,b.shift),lift:mix(a.lift,b.lift)}
}
const bounds=[
  [-125,-18,-61,-24,34], [-71,-41,-82,-3,32], [-69,-43,-57,-29,49],
  [43,61,-44,10,14],[18,57,19,42,14],[-206,48,42,62,18],
  [-53,3,-109,-62,15],[2,56,-66,-47,15],
]
// Sweep a padded sight line through the nearby buildings. A smooth falloff
// at the sides and the eaves avoids popping when a ray skims a corner.
function clearance(point:V,eye:V){
  const dx=eye.x-point.x,dz=eye.z-point.z,dy=eye.y-point.y
  const span=Math.hypot(dx,dz)
  if(span<11)return 1
  let edge=1
  for(let d=10;d<=span+.65;d+=.9){
    const t=Math.min(d/span,1)
    const x=point.x+dx*t,z=point.z+dz*t,y=point.y+dy*t
    const margin=Math.min(5+d*.305,Math.max(2,span-d+1.8))
    for(const [x0,x1,z0,z1,roof] of bounds){
      if(y>=roof+10)continue
      const side=Math.max(x0-x,x-x1,z0-z,z-z1)
      if(side>=margin)continue
      const weight=(1-M.smoothstep(y,roof+1,roof+10))*(1-M.smoothstep(side,0,margin))
      edge=Math.min(edge,M.lerp(1,Math.max(.069,(d-2.1)/span),weight))
    }
    if(edge*span<d-1.3)break
  }
  return edge
}
function guardTower(eye:V,point:V,yaw:number){
  // The centre of each floor has shifted toward the south. Keep a close,
  // steep orbit outside its cornice, including when looking up from below.
  if(eye.y>=68)return
  const reach=M.lerp(9.21,7.18,M.smoothstep(eye.y,48,50))
  const dx=Math.sin(yaw),dz=Math.cos(yaw)
  const x=point.x,z=point.z-.0694*eye.y
  const r=Math.hypot(eye.x-point.x,eye.z-point.z)
  const along=dx*x+dz*z,perp=x*dz-z*dx
  if(Math.abs(perp)>=reach||Math.hypot(eye.x,eye.z-.0694*eye.y)>reach)return
  const step=(Math.sqrt(reach*reach-perp*perp)-along-r)*(1-M.smoothstep(eye.y,57.4,68))
  eye.x+=dx*step
  eye.z+=dz*step
}
export class Camera {
  readonly lens=new PerspectiveCamera(41,1,.09,3500)
  view:View='square'
  reduced=matchMedia('(prefers-reduced-motion: reduce)')
  private start?:Shot
  private current?:Shot
  private base?:Shot
  private age=1
  private yaw=0
  private pitch=0
  private scale=0
  private pan=0
  private turn=new Motion()
  private rise=new Motion()
  private zoom=new Motion()
  private horizontal=new KeyAxis()
  private vertical=new KeyAxis()
  private slide=new KeyAxis()
  width=1
  height=1
  clean=false
  private trial:Trial
  focus=-1
  readonly walk=new Walk()
  private freeSlope=0
  private teleZoom=0
  private muted=false
  private aperture=0
  private autoSubject=-1
  private acquire=1
  private lastTime=0
  private returnView:View='square'
  models:readonly Object3D[]=[]
  get subject(){return this.focus>=0?this.focus:this.autoSubject}
  get optical(){return this.aperture}
  get manual(){return this.freeSlope>0}
  get grounded(){return this.view==='ground'}
  private get scoped(){return this.focus>=0&&(anchored(this.view)||this.view==='square')}
  get bearing(){return this.current?.yaw??0}
  frame={left:0,top:0,bottom:0}
  constructor(trial:Trial){ this.trial=trial }
  resize(width:number,height:number){
    this.width=width; this.height=height
    this.lens.aspect=width/height
    this.age=1
  }
  select(view:View,instant=false,focus=-1){
    // Returning to the ground preset restores its starting station.
    this.clearArrows()
    this.walk.home()
    this.freeSlope=this.teleZoom=this.aperture=0
    this.muted=!instant&&!!lastFeather(this.trial)
    this.acquire=1
    this.autoSubject=-1
    if(view!=='follow'||focus===-1)this.returnView=view
    // Cut between fixed observer positions without crossing the masonry.
    instant=instant||anchored(this.view)||anchored(view)
    this.focus=focus
    this.view=view
    this.start=this.current
    this.age=instant||this.reduced.matches||!this.start?1:0
    this.yaw=this.pitch=this.scale=this.pan=0
    this.turn.clear();this.rise.clear();this.zoom.clear()
    // A walking key may arrive in the same frame as a station change.
    // Never read the previous camera's heading or field for that step.
    if(anchored(view))this.current=this.base=this.shot()
  }
  lock(i:number){
    if(i<0||i>=this.trial.setup.bodies.length)return
    this.clearArrows()
    if(i===this.subject){this.unfocus();return}
    if(anchored(this.view)||this.view==='square'&&this.aperture>0){
      this.acquire=this.reduced.matches||this.subject>=0?1:0
      this.focus=i;this.teleZoom=0;this.zoom.clear()
      this.turn.clear();this.rise.clear();this.muted=true
    }else{
      this.select('follow',this.focus>=0,i)
    }
  }
  unfocus(){
    this.acquire=1
    if(this.view==='follow'&&this.focus>=0)this.select(this.returnView)
    else{
      this.muted=true;this.focus=this.autoSubject=-1
      this.teleZoom=this.aperture=0;this.zoom.clear()
      // Restore the wide pose now, before another input can capture a
      // telephoto FOV as the new manual lens between animation frames.
      if(anchored(this.view)&&this.base)this.current=this.base
    }
  }
  private manualLook(keepLock=false){
    this.muted=true
    if(!anchored(this.view)||!this.current)return
    if(this.manual&&(this.subject<0||keepLock))return
    const {yaw,tilt,fov}=keepLock&&this.base?this.base:this.current
    // Store the long-axis tangent. Turning a phone or opening the
    // controls cannot transform the current zoom into an ultra-wide lens.
    const gate=slope(fov)*major(this.width,this.height)
    this.freeSlope=this.subject>=0&&!keepLock?M.clamp(gate,slope(48),normal):gate
    if(!keepLock)this.unfocus()
    this.scale=0;this.zoom.clear();this.turn.clear();this.rise.clear()
    this.yaw=yaw;this.pitch=tilt
  }
  drive(x:number,z:number,fast=false){
    if(!this.grounded)return
    if(x||z)this.manualLook(this.focus>=0)
    this.walk.drive(x,z,fast)
  }
  walkTo(x:number,z:number){
    if(!this.grounded||!this.walk.goTo(x,z))return
    this.manualLook(this.focus>=0)
  }
  private clearArrows(){
    this.horizontal.clear();this.vertical.clear();this.slide.clear()
  }
  steer(right:number,down:number,pan=false){
    if(right||down){
      this.muted=true
      if(anchored(this.view))this.manualLook(!right&&pan&&this.focus>=0)
      else if(this.scoped)this.unfocus()
    }
    const rate=1/Math.max(1,Math.hypot(right,down))
    this.horizontal.set(-right*rate)
    this.vertical.set(pan?0:down*rate)
    this.slide.set(pan?down*rate:0)
  }
  orbit(dx:number,dy:number,pan=false){
    if(!Number.isFinite(dx+dy)||(!dx&&!dy))return
    if(this.grounded&&pan){
      this.manualLook(this.focus>=0)
      const unit=15/Math.max(360,Math.min(this.width,this.height))
      this.walk.slide(-dx*unit,dy*unit)
      return
    }
    if(anchored(this.view)){
      this.manualLook()
      const sensitivity=M.clamp(this.lookRate(),.17,1.1)
      this.turn.remaining-=dx*2.75/Math.max(380,this.width)*sensitivity
      this.rise.remaining+=dy*2.45/Math.max(310,this.height)*sensitivity/major(this.width,this.height)
      return
    }
    this.muted=true
    if(this.scoped)this.unfocus()
    this.turn.remaining-=dx*4.7/Math.max(470,this.width)
    if(pan)this.pan=M.clamp(this.pan+dy/this.height*(this.view==='square'?52:22),-32,32)
    else this.rise.remaining+=dy*2.2/this.height
  }
  magnify(amount:number){
    if(!Number.isFinite(amount)||!amount)return
    if(this.autoSubject>=0&&this.focus<0)this.focus=this.autoSubject
    this.muted=true
    this.zoom.remaining+=amount
  }
  cancelInput(){
    this.clearArrows()
    this.walk.cancel()
    this.turn.clear();this.rise.clear();this.zoom.clear()
  }
  get moving(){return this.age<1||this.acquire<1||this.turn.active||this.rise.active||this.zoom.active
    ||this.horizontal.active||this.vertical.active||this.slide.active||this.walk.moving}
  private manualField(){
    return eyeField(this.width,this.height,this.scale,this.freeSlope)
  }
  private lookRate(){
    return field(slope(this.manualField())*major(this.width,this.height))/64
  }
  private shot(){
    const w=this.width,h=this.height
    const {left,top,bottom}=this.clean?{left:0,top:0,bottom:h}:this.frame
    if(this.view==='top'||this.view==='ground'){
      if(this.manual){
        const pose=aimed(this.grounded?this.walk.eye:stations.top,this.yaw,this.pitch,this.manualField(),{left,top,bottom},w,h)
        return {...pose,...eyeOffset(w,h,left,top,bottom)}
      }
      return observer(this.view,this.trial,{width:w,height:h,left,top,bottom},0,0,this.scale,this.grounded?this.walk.eye:stations.top)
    }
    const availableW=Math.max(1,w-left),availableH=Math.max(1,bottom-top)
    const portrait=left===0&&!this.clean
    const close=this.view==='follow'&&this.focus>=0
    const {setup,run,time}=this.trial
    const {x,z}=centre(setup)
    // Frame around the actual controls, including safe insets on small
    // landscape screens. Leave both release and landing visible.
    const offset=left*.5/w,lift=.5-(bottom+top)*.5/h
    let point=new V(0,30,4),yaw=1.526,tilt=.019,r=96,fov=46.4
    let shift=offset*(w>1100?.77:1)
    const poses=run.tracks.map(t=>t.motion.at(time))
    const high=poses.map(p=>p.height)
    const first=Math.min(...high),last=Math.max(...high),spread=last-first
    switch(this.view){
      case 'follow': {
        shift=offset
        if(close){
          const i=Math.min(this.focus,run.tracks.length-1)
          const body=run.tracks[i].body,at=lane(i,setup.height,setup.bodies)
          const pose=poses[i]
          // Leave some lateral glide in the frame, like a tracking lens
          // following the quill, while following an entire roll on stone.
          const follow=body.id==='feather'?.77:1
          point.set(at.x+pose.x*follow,high[i]+body.halfHeight,at.z+pose.z*follow)
          const flat=body.id==='paper'||body.id==='feather'
          // Look back across the galleries for a stationary height cue.
          // Start below the bulky brass cuff, then reveal the broad vane.
          yaw=body.id==='feather'?.06:flat?1.94:2.52
          tilt=body.id==='feather'?.455+.515*M.smoothstep(setup.height-high[i],0,3.2):flat?.97:.22
          r=Math.max(.55,body.diameter*(flat?4.7:body.id==='marble'?4.6:8.2));fov=34
          if(run.tracks[i].damage){
            // Lift the close lens before impact to reveal the paving and
            // hold it through the rebound. The observer stations stay put.
            const approach=M.smoothstep(time,run.tracks[i].duration-.61,run.tracks[i].duration)
            tilt+=approach*(body.id==='marble'?.34:.55)
            r*=1+.22*approach
          }
        }else{
          // Track the whole experiment. Pull back as the heights diverge
          // and ease in again as they meet.
          const centreX=poses.reduce((sum,p)=>sum+p.x,0)/poses.length
          const centreZ=poses.reduce((sum,p)=>sum+p.z,0)/poses.length
          point.set(x+centreX,Math.max(2.04,(first+last)/2+.18),z+centreZ)
          yaw=1.39+.16*M.smoothstep(spread,5,18)
          tilt=.14; r=Math.hypot(setup.bodies.some(b=>b.id==='marble')?14.7:10.6,spread*1.71);fov=42
        }
        break
      }
      case 'sky':
        point.set(-60,17,-13)
        yaw=.362;tilt=.565;r=193;fov=45.7
        break
    }
    const margin=this.view==='square'?.53:this.view==='sky'?1.56:close?.44:.94
    const fit=Math.max((portrait?.92:.90)*h/availableH,margin*h/availableW,this.clean?1:0)
    // For floating views, back up to frame the scene on a narrow display
    // instead of stretching the field to fit a portrait or panoramic crop.
    const gate=slope(fov)*fit,limit=widest/major(w,h)
    r*=Math.max(1,gate/limit)
    fov=field(Math.min(gate,limit))
    const minRange=close?Math.max(.27,1.42*(run.tracks[this.focus]?.body.halfHeight??0))
      :this.view==='follow'?3:this.view==='sky'?49:13
    r=Math.max(minRange,r*Math.exp(this.scale))
    point.y=M.clamp(point.y+(close?.08:1)*this.pan,close?.004:1,62)
    if(!close&&this.view==='follow')this.yaw=M.clamp(this.yaw,-2.82,.47)
    yaw+=this.yaw
    tilt=M.clamp(tilt+this.pitch,this.view==='sky'?.26:-1.43,1.44)
    tilt=Math.max(tilt,Math.asin(M.clamp(((close?.137:1.55)-point.y)/r,-1,1)))
    return {point,r,yaw,tilt,fov,shift,lift}
  }
  update(dt:number){
    const instant=this.reduced.matches
    if(!this.trial.time&&this.lastTime&&!this.manual&&this.scale===0&&this.focus<0)this.muted=false
    this.lastTime=this.trial.time
    this.acquire=instant?1:Math.min(1,this.acquire+dt/.5)
    // Keyboard units are radians per second, independent of viewport pixels.
    // A narrow field of view calls for correspondingly finer adjustments.
    const rate=1.16*(this.manual?M.clamp(this.lookRate(),.08,1.08):Math.min(1,Math.exp(this.scale)))
    this.yaw+=this.turn.step(dt,this.manual?35:20,instant)+rate*this.horizontal.step(dt,instant)
    const panStep=this.slide.step(dt,instant)
    if(panStep){
      if(this.grounded)this.walk.slide(0,panStep*3.4)
      else if(this.manual)this.pitch+=rate*panStep
      else this.pan=M.clamp(this.pan+panStep*(this.view==='square'?16:6.8),-32,32)
    }
    const tiltStep=this.rise.step(dt,this.manual?35:20,instant)+rate*this.vertical.step(dt,instant)
    this.pitch=M.clamp(this.pitch+tiltStep,this.manual?-1.569:-1.35,this.manual?1.569:1.28)
    const zoom=this.zoom.step(dt,23,instant)
    if(this.scoped)this.teleZoom=M.clamp(this.teleZoom+zoom,-.79,4.8)
    else if(anchored(this.view)){
      const base=this.freeSlope||normal
      const requested=this.scale+zoom
      this.scale=M.clamp(requested,Math.log(.037/base),Math.log(widest/base))
      if(this.scale!==requested)this.zoom.clear()
    }else this.scale=M.clamp(this.scale+zoom,-1.94,.67)
    if(this.grounded){
      const {setup,run,time}=this.trial
      const index=setup.bodies.findIndex(body=>body.id==='marble')
      if(index>=0){
        const origin=lane(index,setup.height,setup.bodies),track=run.tracks[index]
        const p=track.motion.at(time)
        this.walk.avoid(origin.x+p.x,origin.z+p.z,p.height,track.body.halfHeight)
      }else this.walk.avoid()
      this.walk.update(dt,this.bearing,instant)
    }
    this.age=instant?1:Math.min(1,this.age+dt/1.08)
    const end=this.shot()
    const {lens,width:w,height:h}=this
    const eye=new V().setFromSphericalCoords(end.r,Math.PI/2-end.tilt,end.yaw).add(end.point)
    if(this.view==='square'){
      const edge=clearance(end.point,eye)
      if(edge<1){
        eye.lerpVectors(end.point,eye,edge)
        const distance=eye.distanceTo(end.point)
        end.tilt=Math.asin((eye.y-end.point.y)/distance)
        end.fov=field(Math.min(widest/major(w,h),slope(end.fov)*end.r/distance))
        end.r=distance
      }
    }else if(this.view==='sky'){
      end.tilt=Math.max(end.tilt,Math.asin(M.clamp((52-end.point.y)/end.r,0,.966)))
    }
    let pose=this.age<1&&this.start?between(this.start,end,smooth(this.age)):end
    this.base=pose
    const auto=!this.muted&&!instant&&this.focus<0&&(anchored(this.view)||this.view==='square')
      ?lastFeather(this.trial):null
    this.autoSubject=auto?.index??-1
    this.aperture=auto?.amount??(this.scoped?smooth(this.acquire):0)
    if(this.aperture>0){
      const i=this.subject,model=this.models[i]
      const actual=model?.name===this.trial.setup.bodies[i]?.id?model:undefined
      pose=telephoto(pose,this.clean?{left:0,top:0,bottom:h}:this.frame,w,h,this.trial,i,this.aperture,this.teleZoom,actual)
    }
    this.current=pose
    const {point,r,yaw,tilt,shift,lift}=pose
    lens.position.setFromSphericalCoords(r,Math.PI/2-tilt,yaw).add(point)
    lens.position.y=Math.max(.137,lens.position.y)
    if(!anchored(this.view)&&!this.aperture)guardTower(lens.position,point,yaw)
    lens.lookAt(point)
    // Zooming does not move the observer. The nearest belfry rail is
    // 86 cm away, so reserve depth precision for the plaza 60 m below.
    const range=this.base.r
    lens.near=this.view==='top' ? .5 : this.grounded ? .116
      : Math.max(Math.min(.39,range*.31),Math.min(3.6,range*.013))
    perspective(lens,w,h,tilt,pose.fov,shift,lift)
    lens.updateMatrixWorld()
  }
}
