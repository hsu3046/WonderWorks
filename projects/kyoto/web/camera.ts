// SPDX-License-Identifier: GPL-3.0-only
import {home} from './flight.js'

const clamp=(x:number,min:number,max:number)=>Math.min(max,Math.max(min,x))
const wrap=(x:number)=>Math.atan2(Math.sin(x),Math.cos(x))

// Lens and position are offsets from the original path, not edits to the track.
export class CameraControl {
  yaw=0
  pitch=0
  offset={...home}
  /** Whether a drag has panned since Shift went down. */
  panned=false
  private keys=new Set<string>()
  private last=0
  private returning?:{start:number,yaw:number,pitch:number,x:number,y:number,z:number,zoom:number}
  constructor(private view:Float32Array) {}
  get active() {return this.keys.size>0 || !!this.returning}
  get changed() {
    const {x,y,z,zoom}=this.offset
    return !!(this.yaw||this.pitch||x||y||z||zoom!==1)
  }
  center() {
    this.release()
    this.returning=undefined
    this.yaw=this.pitch=0
    Object.assign(this.offset,home)
  }
  release() {this.keys.clear();this.last=0}
  resume() {
    this.release()
    if(this.changed) this.returning={start:performance.now(),yaw:this.yaw,pitch:this.pitch,...this.offset}
  }
  pause() {this.returning=undefined}
  turn(dx:number,dy:number,flying:boolean) {
    if(this.returning) this.center()
    const scale=(flying ? .00165 : .0046)/this.offset.zoom
    this.yaw=flying?clamp(this.yaw+dx*scale,-.165,.165):wrap(this.yaw+dx*scale)
    const base=Math.asin(clamp(this.view[14],-1,1))-this.pitch
    this.pitch=flying?clamp(this.pitch-dy*scale,-.105,.105):clamp(this.pitch-dy*scale,-1.565-base,1.565-base)
  }
  magnify(factor:number) {this.offset.zoom=clamp(this.offset.zoom*factor,.78,4.5)}
  translate(right:number,forward:number,up:number,verticalPan=false) {
    const v=this.view, inv=Math.sqrt(v[15])
    const axis=verticalPan?8:12
    const along=forward*(verticalPan?inv:1)
    this.offset.x+=right*v[4]*inv+along*v[axis]
    this.offset.y+=right*v[5]*inv+along*v[axis+1]
    this.offset.z+=right*v[6]*inv+along*v[axis+2]+up
  }
  key(code:string,down:boolean) {
    if(!/^(Key[WASDQE]|Arrow(Up|Down|Left|Right))$/.test(code)) return false
    if(down) this.keys.add(code)
    else this.keys.delete(code)
    return true
  }
  step(stamp:number,fast:boolean,flying:boolean) {
    if(this.returning) {
      const r=this.returning
      const f=clamp((stamp-r.start)/530,0,1)
      const k=1-f*f*(3-2*f)
      this.yaw=r.yaw*k
      this.pitch=r.pitch*k
      this.offset.x=r.x*k
      this.offset.y=r.y*k
      this.offset.z=r.z*k
      this.offset.zoom=1+(r.zoom-1)*k
      if(f===1) this.returning=undefined
    } else if(this.keys.size) {
      const dt=this.last?clamp((stamp-this.last)/1000,0,.05):1/60
      const delta=(pos:string,neg:string)=>Number(this.keys.has(pos))-Number(this.keys.has(neg))
      const x=delta('KeyD','KeyA'),y=delta('KeyW','KeyS'),z=delta('KeyE','KeyQ')
      // The same turn as a drag of 300 pixels a second across and 220 up.
      const look=delta('ArrowRight','ArrowLeft'),nod=delta('ArrowDown','ArrowUp')
      if(look || nod) this.turn(look*300*dt,nod*220*dt,flying)
      const dist=(fast?32:7.2)*dt/Math.max(1,Math.hypot(x,y,z))
      this.translate(x*dist,y*dist,z*dist)
    }
    this.last=this.keys.size?stamp:0
  }
}

export function pointerControls(canvas:HTMLCanvasElement,camera:CameraControl,
                                playing:()=>boolean,toggle:()=>void,invalidate:()=>void) {
  const points=new Map<number,{x:number,y:number,button:number}>()
  let moved=false
  canvas.oncontextmenu=e=>e.preventDefault()
  canvas.onwheel=e=>{
    if(playing()) return
    e.preventDefault()
    camera.magnify(Math.exp(-clamp(e.deltaY*(e.ctrlKey?5:e.deltaMode?16:1),-240,240)*.0018))
    invalidate()
  }
  canvas.onpointerdown=e=>{
    if(points.size>=2 || (e.button!==0 && e.button!==2)) return
    if(!points.size) moved=e.button!==0
    else moved=true
    canvas.setPointerCapture(e.pointerId)
    points.set(e.pointerId,{x:e.clientX,y:e.clientY,button:e.button})
  }
  canvas.onpointermove=e=>{
    const p=points.get(e.pointerId)
    if(!p) return
    const dx=e.clientX-p.x,dy=e.clientY-p.y
    if(!moved && Math.hypot(dx,dy)<4) return
    moved=true
    const pan=.006/camera.offset.zoom
    if(points.size===2 && !playing()) {
      const q=[...points.values()].find(v=>v!==p)!
      const before=Math.hypot(p.x-q.x,p.y-q.y)
      const after=Math.hypot(e.clientX-q.x,e.clientY-q.y)
      if(before>8 && after>8) camera.magnify(after/before)
      camera.translate(-dx*pan/2,dy*pan/2,0,true)
    } else if(!playing() && (p.button===2 || e.shiftKey)) {
      camera.translate(-dx*pan,dy*pan,0,true)
      camera.panned=true
    } else if(p.button===0) camera.turn(dx,dy,playing())
    p.x=e.clientX;p.y=e.clientY
    invalidate()
  }
  canvas.onpointerup=e=>{
    if(points.delete(e.pointerId) && !moved && !points.size) toggle()
  }
  canvas.onlostpointercapture=e=>points.delete(e.pointerId)
  canvas.onpointercancel=e=>points.delete(e.pointerId)
}
