// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three'
import { allowed,casework,clamp,distance,local,obstacles,route,samples,spawn,stop,targets,walk,type Point,type Target } from './layout'
import {changer} from './change'
import type {Specimen} from './shelfToys'

const ease=(t:number)=>t*t*(3-2*t)
export const slide=(start:number,end:number,v:number)=>ease(clamp((v-start)/(end-start),0,1))
export const arc=(angle:number)=>Math.atan2(Math.sin(angle),Math.cos(angle))
const mobile=()=>innerWidth<630
const walkFov=()=>innerHeight>innerWidth?81:63
function height(t:Target){return t.kind==='machine'?t.y+.299:t.kind==='exchange'?t.y+changer.rise:t.y}
function view(t:Target){
  const cash=t.kind==='exchange'
  const units=t.kind==='machine'?.82:cash?changer.span:1.673
  const wide=t.kind==='machine'?.391:cash?changer.width+.073:1
  const span=Math.max(units,wide*innerHeight/innerWidth,Math.min(1.29,620/innerHeight)*units)
  return 360/Math.PI*Math.atan(span/(t.kind==='machine'?1.26:cash?2*changer.distance:2))
}
function cut(from:Point,d:Point,r:{x:number,z:number,w:number,d:number}){
  const tx=(r.x-from.x)/(d.x||1e-7),tz=(r.z-from.z)/(d.z||1e-7)
  const u=r.w*.5/Math.abs(d.x||1e-7),v=r.d*.5/Math.abs(d.z||1e-7)
  const lo=Math.max(tx-u,tz-v,0)
  return lo<Math.min(tx+u,tz+v)?lo:Infinity
}
export class Tour {
  eye={...spawn}
  pitch=-.091
  route:Point[]=[]
  target:Target|null=null
  approach=false
  private t=0
  private duration=1
  private start={...spawn,pitch:0,fov:63}
  private path:Point[]=[]
  private length=0
  private bob=0
  private elapsed=0
  private cast=new T.Raycaster()
  private specimens:Specimen[]
  private contact=new T.Vector3()
  camera:T.PerspectiveCamera
  constructor(cam:T.PerspectiveCamera,specimens:Specimen[]){
    this.camera=cam
    this.specimens=specimens
    // Deep links open the same walkable shop. No saved position, wallet or
    // draw state is overwritten. A pending draw still takes precedence.
    const view=new URLSearchParams(location.search).get('view')
    if(view==='entrance'||view==='street'){
      this.eye={...spawn,x:0,z:view==='street'?2.92:1.31,yaw:Math.PI}
      this.pitch=view==='street'?-.025:0
    }else if(view==='collection'||view==='pickup'){
      const x=casework.center*(view==='collection'?1:-1)
      const dist=Math.max(.87,.568/(cam.aspect*Math.tan(walkFov()*Math.PI/360)))
      this.eye={...spawn,x,z:Math.max(2.17,casework.glass-dist),yaw:Math.PI}
      this.pitch=-.005
    }
    this.camera.fov=walkFov();this.apply()
  }
  reset(){this.eye={...spawn};this.pitch=-.091;this.target=null;this.route=[];this.approach=false;this.bob=0;this.camera.fov=walkFov();this.apply()}
  private apply(){
    const c=this.camera
    c.position.set(this.eye.x,this.eye.y+this.bob,this.eye.z)
    c.rotation.set(this.pitch,this.eye.yaw,0,'YXZ')
    c.updateProjectionMatrix();c.updateMatrixWorld()
  }
  look(dx:number,dy:number){
    this.eye.yaw=arc(this.eye.yaw+dx)
    this.pitch=clamp(this.pitch+dy,-1.22,.84)
  }
  move(side:number,ahead:number,fast:boolean,dt:number,reduce:boolean){
    if(this.approach||this.target)return false
    const p=this.eye,u=new T.Vector2(side,ahead),last={x:p.x,z:p.z}
    if(u.lengthSq()>.001){
      this.route=[]
      u.clampLength(0,1)
      const a=Math.sin(p.yaw),b=Math.cos(p.yaw),v=(fast?2.92:1.455)*dt
      walk(p,(u.x*b-u.y*a)*v,(-u.x*a-u.y*b)*v)
    }else if(this.route.length){
      const q=this.route[0],dist=distance(p,q)
      const f=Math.min(1,(fast?3.03:1.86)*dt/(dist||1))
      walk(p,(q.x-p.x)*f,(q.z-p.z)*f)
      if(dist<.026)this.route.shift()
    }
    const d=distance(p,last)
    this.elapsed+=d
    const h=reduce||d<.00001?0:Math.sin(this.elapsed*10.9)*.008
    this.bob+=(h-this.bob)*(1-Math.exp(-dt*17))
    if(Math.abs(this.bob)<.0001&&h===0)this.bob=0
    this.camera.fov=walkFov()
    this.apply()
    return d>0
  }
  go(target:Target|null,reduce:boolean){
    this.route=[]
    this.start={...this.eye,pitch:this.pitch,fov:this.camera.fov}
    this.target=target
    // Remain beside the machine, keeping the surrounding aisles in view.
    const back=local(this.eye,0,.283)
    this.path=target?route(this.eye,stop(target)):[allowed(back)?back:{...this.eye}]
    this.length=0
    this.path.forEach((p,i)=>{this.length+=distance(this.path[i-1]??this.start,p)})
    this.t=0;this.bob=0
    this.duration=reduce?0:target?.47+this.length*.212:.446
    this.approach=true
  }
  advance(dt:number){
    if(!this.approach)return false
    const t=this.t=this.duration?Math.min(1,this.t+dt/this.duration):1
    const u=ease(t),start=this.start
    let dist=this.length*u,prev:Point=start
    for(const q of this.path){
      const d=distance(prev,q),f=d<.00001?1:Math.min(dist/d,1)
      this.eye.x=prev.x+(q.x-prev.x)*f;this.eye.z=prev.z+(q.z-prev.z)*f
      if(f<1)break
      dist-=d;prev=q
    }
    const dest=this.target,f=dest?slide(this.length>1.8?.58:0,1,t):u
    const c=this.camera
    const finalFov=dest?view(dest):walkFov(),lastYaw=dest?.yaw??start.yaw
    const roaming=dest&&this.length>2
    const midFov=roaming?walkFov():start.fov
    const midY=roaming?spawn.y:start.y
    const a=slide(0,.27,t)
    const mid=start.y+(midY-start.y)*a
    const mf=start.fov+(midFov-start.fov)*a
    c.fov=mf+(finalFov-mf)*f
    this.eye.y=mid+((dest?height(dest):spawn.y)-mid)*f
    const finalPitch=dest?.kind==='exchange'?-Math.atan(changer.rise/changer.distance):dest?0:-.164
    this.pitch=start.pitch+(finalPitch-start.pitch)*u
    this.eye.yaw=start.yaw+arc(lastYaw-start.yaw)*u
    this.apply()
    if(t<1)return true
    this.approach=false;return true
  }
  resize(){
    if(!this.approach)this.camera.fov=this.target?view(this.target):walkFov()
    this.apply()
  }
  at(x:number,y:number,z=0){
    const target=this.target!
    const p=local(target,x,z)
    return this.project(p,target.y+y)
  }
  project(p:Point,y:number){
    const v=new T.Vector3(p.x,y,p.z).project(this.camera)
    return {x:(v.x+1)*innerWidth*.5,y:(1-v.y)*innerHeight*.5}
  }
  pick(cx:number,cy:number){
    const ray=this.cast
    ray.setFromCamera(new T.Vector2(cx*2/innerWidth-1,1-cy*2/innerHeight),this.camera)
    const {origin:o,direction:d}=ray.ray
    const nearest=Math.min(...obstacles.map(b=>cut(o,d,b)))
    let limit=Infinity,hit:Target|null=null
    for(const t of targets){
      const a=Math.sin(t.yaw),b=Math.cos(t.yaw)
      const approach=d.x*a+d.z*b
      if(approach>=-.00001)continue
      const lambda=((t.x-o.x)*a+(t.z-o.z)*b+.016)/approach
      if(lambda<0||lambda>=limit||lambda>nearest+.05)continue
      const y=o.y+d.y*lambda-t.y
      if(t.kind==='machine'?y<0||y>.598:t.kind==='exchange'?y+t.y<0||y+t.y>changer.height:y<-1.03||y>.69)continue
      const x=(o.x+d.x*lambda-t.x)*b-(o.z+d.z*lambda-t.z)*a
      if(Math.abs(x)>(t.kind==='machine'?.1425:t.kind==='exchange'?changer.width/2:.412))continue
      limit=lambda;hit=t
    }
    const t=-o.y/d.y,floor={x:o.x+d.x*t,z:o.z+d.z*t}
    const point=t>0&&t<nearest&&allowed(floor)?floor:null
    const glass=(casework.glass-o.z)/d.z
    let sample:number|undefined
    if(glass>0&&glass<nearest&&glass<limit){
      const x=o.x+d.x*glass,y=o.y+d.y*glass
      const bay=samples.find(s=>Math.abs(x-s.x)<=casework.pitchX/2&&y>=s.y-.017&&y<s.y+casework.pitchY-.017)
      if(bay){
        // A small visitor target still has the full bay and nameplate for
        // touch. At a grazing angle a real figure can project into the next bay.
        sample=bay.line
        if(y>bay.y+.017){
          let first=Infinity
          for(const {box,line} of this.specimens){
            const q=ray.ray.intersectBox(box,this.contact)
            if(q&&q.z<first){first=q.z;sample=line}
          }
        }
      }
    }
    return {target:sample===undefined?hit:null,point,sample}
  }
  guided(){
    return this.pick(innerWidth/2,innerHeight/2).target??
      this.pick(innerWidth/2,innerHeight*(mobile()?.56:.61)).target
  }
}
