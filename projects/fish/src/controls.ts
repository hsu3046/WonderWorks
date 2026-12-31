// SPDX-License-Identifier: GPL-3.0-only — Copyright 2026 AIB Inc.
import { PerspectiveCamera, Plane, Raycaster, Vector2, Vector3 } from 'three/webgpu';
import type { walkKeys } from '../../shared/runtime/walk-keys';
import type { OceanUniforms } from './shared';

export class OceanControls {
  readonly target=new Vector3(0,9,0);
  distance=27;
  targetDistance=27;
  private yaw=.06;
  private pitch=.025;
  private desiredYaw=.06;
  private desiredPitch=.025;
  private pointer=new Vector2(2,2);
  private raycaster=new Raycaster();
  private plane=new Plane();
  private direction=new Vector3();
  private schoolCenter=new Vector3(0,10,0);
  private hit=new Vector3();
  private pointers=new Map<number,{x:number;y:number}>();
  private panning=false;
  private translated=false;
  private offset=new Vector3();
  private start=new Vector2();
  private moved=false;
  private multiTouch=false;
  private pinchDistance=0;
  private lastPointerTime=-10000;
  private shockIndex=0;
  shockCount=0;
  private abort=new AbortController();
  private rect:DOMRect;
  constructor(private canvas:HTMLCanvasElement,private camera:PerspectiveCamera,private u:OceanUniforms,private keys:ReturnType<typeof walkKeys>,private requestFrame:()=>void){
    this.rect=canvas.getBoundingClientRect();
    const options={signal:this.abort.signal};
    canvas.addEventListener('wheel',e=>{
      e.preventDefault();
      const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?this.rect.height:1);
      this.zoom(Math.exp(Math.max(-250,Math.min(250,delta))*.0015));
    },{...options,passive:false});
    canvas.addEventListener('contextmenu',e=>e.preventDefault(),options);
    canvas.addEventListener('pointerdown',e=>{
      if(e.button!==0&&e.button!==2)return;
      this.panning=e.button===2;
      if(this.panning)this.lastPointerTime=-10000;
      this.canvas.focus({preventScroll:true});this.refreshRect();this.setPointer(e);
      this.pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});canvas.setPointerCapture(e.pointerId);
      if(this.pointers.size===1){this.start.set(e.clientX,e.clientY);this.moved=false;this.multiTouch=false;}
      else {this.multiTouch=true;this.pinchDistance=this.pinchLength();}
    },options);
    canvas.addEventListener('pointermove',e=>{
      this.setPointer(e);
      const previous=this.pointers.get(e.pointerId);
      if(previous){
        const dx=e.clientX-previous.x,dy=e.clientY-previous.y;
        previous.x=e.clientX;previous.y=e.clientY;
        if(this.pointers.size>=2){
          const next=this.pinchLength();if(this.pinchDistance>0&&next>0)this.zoom(this.pinchDistance/next);this.pinchDistance=next;
        }else if(!this.multiTouch){
          if(Math.hypot(e.clientX-this.start.x,e.clientY-this.start.y)>6)this.moved=true;
          if(this.panning){
            // Slide the image in screen space at the depth of the current focus.
            const units=2*this.distance*Math.tan(this.camera.fov*Math.PI/360)/this.rect.height;
            this.translated=true;
            this.target.add(this.offset.set(-dx*units,dy*units,0).applyQuaternion(this.camera.quaternion));
          }else if(this.moved){this.desiredYaw-=dx*.004;this.desiredPitch=Math.max(-1.35,Math.min(1.35,this.desiredPitch+dy*.004));}
        }
      }
      this.requestFrame();
    },options);
    canvas.addEventListener('pointerup',e=>{
      if(!this.panning&&e.button===0&&this.pointers.has(e.pointerId)&&!this.moved&&!this.multiTouch){this.setPointer(e);this.shock();}
      this.panning=false;this.pointers.delete(e.pointerId);
      if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId);
      if(e.pointerType!=='mouse')this.lastPointerTime=-10000;
    },options);
    canvas.addEventListener('pointercancel',()=>this.cancel(),options);
    canvas.addEventListener('lostpointercapture',e=>{if(this.pointers.delete(e.pointerId))this.panning=false;},options);
    canvas.addEventListener('pointerleave',()=>{if(!this.pointers.size)this.lastPointerTime=-10000;},options);
    window.addEventListener('blur',()=>this.cancel(),options);
    document.addEventListener('study-visibility',()=>this.cancel(),options);
    this.update(0);
  }
  private setPointer(e:PointerEvent){
    if(this.panning)return;
    // Pointer coordinates stay in CSS pixels. DPR belongs only to the drawing buffer.
    this.pointer.set((e.clientX-this.rect.left)/this.rect.width*2-1,-(e.clientY-this.rect.top)/this.rect.height*2+1);
    this.lastPointerTime=performance.now();
  }
  private pinchLength(){const values=[...this.pointers.values()];return values.length>1?Math.hypot(values[0].x-values[1].x,values[0].y-values[1].y):0;}
  private shock(){
    this.raycaster.setFromCamera(this.pointer,this.camera);
    // Swimming moves the orbit focus past the shoal. Keep ripples among the fish.
    this.camera.getWorldDirection(this.direction);
    this.plane.setFromNormalAndCoplanarPoint(this.direction,this.schoolCenter);
    if(this.plane.distanceToPoint(this.camera.position)>-1)this.plane.setFromNormalAndCoplanarPoint(this.direction,this.target);
    if(this.raycaster.ray.intersectPlane(this.plane,this.hit)){
      this.u.shocks[this.shockIndex].value.set(this.hit.x,this.hit.y,this.hit.z,this.u.time.value);
      this.shockIndex=(this.shockIndex+1)%this.u.shocks.length;this.shockCount++;this.requestFrame();
    }
  }
  zoom(ratio:number){this.targetDistance=Math.max(2.5,Math.min(55,this.targetDistance*ratio));this.requestFrame();}
  reset(){this.target.set(0,9,0);this.targetDistance=27;this.desiredYaw=.06;this.desiredPitch=.025;this.requestFrame();}
  refreshRect(){this.rect=this.canvas.getBoundingClientRect();}
  cancel(){this.keys.release();this.panning=false;this.pointers.clear();this.multiTouch=true;this.lastPointerTime=-10000;this.u.pointerPower.value=0;}
  update(dt:number){
    const ease=1-Math.exp(-dt*9);
    this.distance+=(this.targetDistance-this.distance)*ease;
    this.yaw+=(this.desiredYaw-this.yaw)*ease;this.pitch+=(this.desiredPitch-this.pitch)*ease;
    const eye=this.camera.position;
    this.offset.setFromSphericalCoords(this.distance,Math.PI/2-this.pitch,this.yaw);
    eye.copy(this.target).add(this.offset);
    // Arrow keys look from the current eye. A primary drag still orbits the focus.
    const [left,up]=this.keys.look(dt);
    if(left||up){
      this.yaw+=left;this.desiredYaw+=left;
      this.pitch=Math.max(-1.35,Math.min(1.35,this.pitch-up));this.desiredPitch=this.pitch;
      this.offset.setFromSphericalCoords(this.distance,Math.PI/2-this.pitch,this.yaw);
    }
    const {ahead,side,fast}=this.keys;
    if(ahead||side){
      const step=dt*(fast?10:4)/Math.hypot(ahead,side);
      eye.addScaledVector(this.offset,-ahead*step/this.distance);
      eye.x+=Math.cos(this.yaw)*side*step;eye.z-=Math.sin(this.yaw)*side*step;
    }
    eye.y=Math.max(.48,Math.min(22.6,eye.y));
    const bounds=Math.max(1,Math.hypot(eye.x,eye.z)/Math.max(34,this.distance));
    eye.x/=bounds;eye.z/=bounds;
    if(ahead||side||left||up||this.translated)this.target.copy(eye).sub(this.offset);
    this.translated=false;
    this.camera.lookAt(this.target);this.camera.updateMatrixWorld();
    this.raycaster.setFromCamera(this.pointer,this.camera);
    this.u.eye.value.copy(this.camera.position);this.u.rayOrigin.value.copy(this.raycaster.ray.origin);this.u.rayDirection.value.copy(this.raycaster.ray.direction);
    this.u.pointerPower.value=Math.max(0,1-(performance.now()-this.lastPointerTime)/650);
    return !!(ahead||side||up||left)||Math.abs(this.targetDistance-this.distance)+Math.abs(this.desiredYaw-this.yaw)+Math.abs(this.desiredPitch-this.pitch)>.0001;
  }
  dispose(){this.cancel();this.abort.abort();}
}
