// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {Vector3} from 'three'
import type {Camera} from './camera'
import type {Drop} from './art/drop'
import {colours,objects,type Trial} from './physics'
import {lane} from './placement'
import {asset} from './skyline/files'

export const guideLabels={
  pins:'물체 확대 표시',path:'낙하 경로선',trail:'움직임 잔상',impact:'착지 표시',
}
export type Guide=keyof typeof guideLabels
export const guideKeys=Object.keys(guideLabels) as Guide[]
export class Guides {
  readonly flags:Record<Guide,boolean>={pins:false,path:false,trail:false,impact:false}
  get enabled(){return guideKeys.some(key=>this.flags[key])}
  get all(){return guideKeys.every(key=>this.flags[key])}
  toggle(){
    const next=!this.enabled
    for(const key of guideKeys)this.flags[key]=next
  }
}

type Point={x:number,y:number,visible:boolean}
type Pin={head:Point,x:number,y:number,i:number,size:number}
export class Markers {
  readonly canvas:HTMLCanvasElement
  readonly ctx:CanvasRenderingContext2D
  readonly images=new Map<string,HTMLImageElement>()
  readonly guides=new Guides()
  private pins:Pin[]=[]
  hit(x:number,y:number){
    if(!this.guides.flags.pins||this.canvas.hidden)return -1
    let best=18,id=-1
    for(const pin of this.pins){
      const d=Math.hypot(x-pin.x,y-pin.y)
      if(d<best){best=d;id=pin.i}
    }
    return id
  }
  constructor(canvas:HTMLCanvasElement){
    this.canvas=canvas
    this.ctx=canvas.getContext('2d')!
    for(const b of objects){
      const img=new Image()
      img.src=asset('items/'+b.id+'.webp')
      this.images.set(b.id,img)
    }
  }
  async load(){
    await Promise.all(Array.from(this.images.values()).map(img=>img.decode()))
  }
  resize(width:number,height:number,ratio:number){
    if(this.canvas.width===Math.round(width*ratio)&&this.canvas.height===Math.round(height*ratio))return
    this.canvas.width=Math.round(width*ratio)
    this.canvas.height=Math.round(height*ratio)
    this.ctx.setTransform(ratio,0,0,ratio,0,0)
  }
  draw(rig:Camera,drop:Drop,trial:Trial){
    const c=this.ctx,w=rig.width,h=rig.height,pins=this.pins
    pins.length=0
    // The transparent HUD, its hit targets and all transient effects have
    // a single lifetime. No stale badge can survive a pause or a toggle.
    if(rig.clean||!this.guides.enabled){
      if(!this.canvas.hidden)c.clearRect(0,0,w+1,h+1)
      this.canvas.hidden=true
      return
    }
    this.canvas.hidden=false
    c.clearRect(0,0,w+1,h+1)
    const flags=this.guides.flags,v=new Vector3()
    const proj=(x:number,y:number,z:number):Point=>{
      v.set(x,y,z).project(rig.lens)
      return {x:(1+v.x)*.5*w,y:(1-v.y)*.5*h,visible:Math.abs(v.z)<1}
    }
    const radius=w<730?10:12
    for(let i=0;i<drop.bodies.length;i++){
      const p=drop.bodies[i].position,track=trial.run.tracks[i],ink=colours[i]
      const head=proj(p.x,p.y,p.z),base=lane(i,trial.setup.height,trial.setup.bodies),t=trial.time
      // Trace the actual 3D path, including sideways glide and rebounds.
      const sample=(s:number)=>{
        const pose=track.motion.at(s)
        return proj(base.x+pose.x,pose.height+track.body.halfHeight,base.z+pose.z)
      }
      const end=Math.min(t,track.motion.stop)
      if(flags.path&&end>0){
        c.save()
        c.lineWidth=1.25;c.setLineDash([2,4]);c.strokeStyle='#fffef3c4'
        c.beginPath()
        let drawing=false
        const start=(s:Point)=>{
          if(s.visible){if(drawing)c.lineTo(s.x,s.y);else c.moveTo(s.x,s.y)}
          drawing=s.visible
        }
        const n=Math.ceil(Math.min(track.duration,end)*9)
        for(let k=0;k<n;k++)start(sample(Math.min(track.duration,end)*k/n))
        const hits=track.motion.contacts
        for(let j=0;j<hits.length&&hits[j].time<end;j++){
          const a=hits[j].time,b=Math.min(end,hits[j+1]?.time??track.motion.stop)
          const steps=Math.max(3,Math.ceil((b-a)*9))
          for(let k=0;k<steps;k++)start(sample(a+(b-a)*k/steps))
        }
        start(head);c.stroke()
        c.restore()
      }
      if(flags.trail&&t>0&&t<track.motion.stop+.28){
        c.save();c.strokeStyle=ink;c.lineWidth=2.6;c.lineCap='round'
        let last=sample(Math.max(0,t-.28))
        for(let j=1;j<=14;j++){
          const next=j===14?head:sample(Math.max(0,t-(14-j)*.02))
          if(last.visible&&next.visible&&Math.hypot(next.x-last.x,next.y-last.y)>.09){
            c.globalAlpha=.94*j/14
            c.beginPath();c.moveTo(last.x,last.y);c.lineTo(next.x,next.y);c.stroke()
          }
          last=next
        }
        c.restore()
      }
      if(flags.impact){
        for(const contact of track.motion.contacts){
          const age=(t-contact.time)/.36
          if(age<0)break
          if(age>=1||contact.speed<.75)continue
          const at=proj(base.x+contact.x,0,base.z+contact.z)
          if(!at.visible)continue
          c.save();c.globalAlpha=(1-age)*.95
          c.beginPath();c.arc(at.x,at.y,5+age*(13+Math.min(15,contact.speed*.5)),0,Math.PI*2)
          c.strokeStyle='#fffef7';c.lineWidth=3;c.stroke()
          c.strokeStyle=ink;c.lineWidth=1.7;c.stroke();c.restore()
        }
      }
      if(!flags.pins||rig.subject===i)continue
      // During acquisition other bodies can be projected behind the
      // instruments. A pin there would be clipped and steal pointer hits.
      if(!head.visible||head.x<rig.frame.left||head.x>w||head.y<rig.frame.top||head.y>rig.frame.bottom)continue
      const size=h*track.body.diameter/(2*Math.tan(rig.lens.fov*Math.PI/360)*rig.lens.position.distanceTo(p))
      pins.push({head,x:head.x,y:head.y,i,size})
    }
    // Only separate the optional magnifiers. The physical meshes are never
    // shifted or resized to satisfy a screen space layout constraint.
    pins.sort((a,b)=>a.head.x-b.head.x)
    const gap=radius*2+3
    for(let pass=0;pass<14;pass++){
      for(let a=0;a<pins.length;a++)for(let b=a+1;b<pins.length;b++){
        const p=pins[a],q=pins[b]
        const dy=Math.abs(q.y-p.y)
        if(dy>=gap)continue
        const dx=q.x-p.x,need=Math.sqrt(gap*gap-dy*dy)
        if(dx<need){
          const step=(need-dx)*.5
          p.x-=step;q.x+=step
        }
      }
    }
    for(const pin of pins){
      const {head,i}=pin
      const ink=colours[i]
      if(pin.size>7){
        const d=Math.min(73,pin.size*.56+radius+9)
        pin.y+=pin.y-d<rig.frame.top+radius?d:-d
      }
      pin.x=Math.max(rig.frame.left+radius,Math.min(w-radius,pin.x))
      pin.y=Math.max(rig.frame.top+radius,Math.min(rig.frame.bottom-radius,pin.y))
      if(Math.abs(pin.x-head.x)>6||pin.size>7){
        c.beginPath();c.moveTo(pin.x,pin.y);c.lineTo(head.x,head.y)
        c.lineWidth=2;c.strokeStyle='#fffdf4';c.stroke()
        c.lineWidth=1;c.strokeStyle=ink;c.stroke()
      }
    }
    for(const {x,y,i} of pins){
      const track=trial.run.tracks[i],ink=colours[i],img=this.images.get(track.body.id)!
      c.save()
      c.beginPath();c.arc(x,y,radius,0,Math.PI*2)
      c.shadowColor='#14272574';c.shadowBlur=7;c.shadowOffsetY=2
      c.fillStyle='#fffef7';c.fill();c.shadowColor='transparent'
      c.lineWidth=2.6;c.strokeStyle='white';c.stroke()
      c.beginPath();c.arc(x,y,radius-.5,0,Math.PI*2)
      c.lineWidth=2.1;c.strokeStyle=ink;c.stroke()
      const r=radius-1.8
      c.drawImage(img,x-r,y-r,r*2,r*2)
      c.restore()
    }
  }
}
