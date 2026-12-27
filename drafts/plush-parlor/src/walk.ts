// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { extension,bayWidth } from './bay.ts';

// Signed walking distance from the middle of the front glass, in metres.
// The two straight sections are parallel to the windows. A rounded corner
// joins them with a continuous tangent, one metre outside the door latch.
const front=.469+extension.width/2,cornerZ=.369,centreZ=.02-extension.depth/2;
const side=cornerZ-centreZ,radius=1.57-cornerZ;
const arc=radius*Math.PI/2;
export const walkEnd=front+arc+side;
const {clamp,lerp,smoothstep}=T.MathUtils;

export function footpath(distance:number){
  const d=clamp(Math.abs(distance),0,walkEnd),sign=distance<0?-1:1;
  const a=clamp((d-front)/radius,0,Math.PI/2);
  const nx=sign*Math.sin(a),nz=Math.cos(a);
  return {
    x:sign*Math.min(front,d)+radius*nx,
    z:cornerZ+radius*nz-Math.max(0,d-front-arc),
    nx,nz,
  };
}

// Cover the straight portions of a walk at an even pace, easing off at each end.
function stride(t:number){
  const ramp=.19;
  if(t<ramp)return t*t/(2*ramp*(1-ramp));
  if(t>1-ramp)return 1-(1-t)**2/(2*ramp*(1-ramp));
  return (t-ramp*.5)/(1-ramp);
}

interface Tracking {focus:number; x:number; y:number; z:number; scale:number}

export class Walker {
  readonly aim={walk:0,elevation:.29,zoom:1,laser:true,follow:true};
  private location=0;
  private elevation=.29;
  private zoom=1;
  private motion=0;
  private steps=0;
  private direction=0;
  private trip?:{start:number;time:number;duration:number};
  private gaze=new T.Vector3();
  get moving(){
    const a=this.aim;
    return !!this.trip||this.direction!==0||this.motion>.001||
      Math.abs(a.walk-this.location)+Math.abs(a.elevation-this.elevation)+Math.abs(a.zoom-this.zoom)>.0001;
  }
  get distance(){return this.location;}
  // A drag can take over midway through a preset without inheriting its endpoint.
  interrupt(){
    this.direction=0;
    this.trip=undefined;
    this.aim.walk=this.location;this.aim.zoom=this.zoom;this.aim.elevation=this.elevation;
  }
  walkTo(goal:number){
    this.direction=0;
    this.aim.walk=clamp(goal,-walkEnd,walkEnd);
    this.aim.zoom=1;
    if(goal===0)this.aim.elevation=.29;
    const length=Math.abs(this.aim.walk-this.location);
    this.trip=length<.001?undefined:{start:this.location,time:0,duration:.18+length/1.95};
  }
  key(direction:number){
    if(direction)this.interrupt();
    this.direction=direction;
  }
  reset(){
    this.walkTo(0);this.location=0;this.elevation=.29;this.zoom=1;
    this.trip=undefined;this.motion=this.steps=0;
  }
  advance(dt:number,snap=false){
    const a=this.aim,was=this.location;
    if(this.direction)a.walk=clamp(a.walk+this.direction*1.56*dt,-walkEnd,walkEnd);
    if(snap){
      this.trip=undefined;this.location=a.walk;this.elevation=a.elevation;this.zoom=a.zoom;
      this.motion=this.steps=0;
      return;
    }
    const trip=this.trip;
    if(trip){
      trip.time=Math.min(trip.duration,trip.time+dt);
      this.location=lerp(trip.start,a.walk,stride(trip.time/trip.duration));
      if(trip.time>=trip.duration)this.trip=undefined;
    }else{
      const delta=a.walk-this.location;
      this.location+=Math.abs(delta)<.0001?delta:clamp(delta*(1-Math.exp(-23*dt)),-3.6*dt,3.6*dt);
    }
    const gain=1-Math.exp(-16*dt);
    this.elevation=Math.abs(this.elevation-a.elevation)<.00001?a.elevation:lerp(this.elevation,a.elevation,gain);
    this.zoom=Math.abs(this.zoom-a.zoom)<.00001?a.zoom:lerp(this.zoom,a.zoom,gain);
    const moved=Math.abs(this.location-was);
    this.steps+=moved*Math.PI/.645;
    const weight=smoothstep(moved/Math.max(dt,.001),.16,1.54);
    this.motion=lerp(this.motion,weight,1-Math.exp(-(weight>this.motion?11:14)*dt));
    if(this.motion<.001)this.motion=0;
  }
  place(camera:T.PerspectiveCamera,tracking:Tracking){
    const s=this.location,phase=s*Math.PI/walkEnd;
    const {x,z,nx,nz}=footpath(s);
    const {focus,scale}=tracking;
    // Zoom and the optional closer look are physical movements toward the
    // glass. Keep a constant lens for the entire journey on a given screen.
    const manual=1.12*(1-1/this.zoom);
    const lean=lerp(manual,Math.max(manual,.39-.105*(scale-1)),focus);
    const height=.715+extension.height*.4+(this.elevation-.29)*1.41;
    const step=this.motion*Math.cos(2*this.steps);
    const shift=.005*this.motion*Math.sin(this.steps);
    camera.position.set(
      x-lean*nx+shift*nz,
      height-.075*lean-.007*step,
      z-lean*nz-shift*nx,
    );

    // Look through successive parts of the glass instead of pinning the centre
    // of the cabinet to a pixel. The eyes turn as the player rounds the post.
    const along=(.164*Math.sin(2*phase)+.051*Math.sin(phase))*(1-.53*lean);
    const yaw=Math.atan2(camera.position.x,camera.position.z-centreZ);
    const heightAtGlass=.259+extension.height*.52-.014*Math.abs(nx)-.069*manual;
    this.gaze.set(
      lerp(along*Math.cos(yaw),.91*tracking.x,focus),
      lerp(heightAtGlass,Math.max(.125,tracking.y-.098*scale),focus),
      lerp(centreZ-along*Math.sin(yaw),centreZ+(tracking.z-centreZ)*.8,focus),
    );
    camera.up.set(0,1,0);
    camera.lookAt(this.gaze);
    const frame=Math.max(.812+extension.height*.96,(bayWidth+.275)/camera.aspect);
    camera.fov=T.MathUtils.radToDeg(2*Math.atan(frame/2.88));
    camera.updateProjectionMatrix();
  }
}
