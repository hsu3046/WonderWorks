// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {PerspectiveCamera, Vector3} from 'three';
import type {Flight} from './flight';
import {clamp,mix,radians,smooth,wrap} from './relief';
import type {Rig} from './pilot';
import {launchStride} from './stride';

const pitchAxis=new Vector3(1,0,0);

/** The horizon and the close equipment use separate depth ranges. The
 * eye offset, lens and rotation are identical in both passes. */
export class View {
  readonly world = new PerspectiveCamera(55,1,2,66000);
  readonly close = new PerspectiveCamera(55,1,.026,160);
  first = false;
  yaw = 0;
  tilt = 0;
  zoom = 1;
  reduced = false;
  private track = NaN;
  private distance = 0;
  private rise=0;
  private eye = new Vector3();

  reset() {
    this.yaw=this.tilt=0;
    this.track=NaN;
    this.zoom=1;
    this.distance=this.rise=0;
  }

  look(dx:number,dy:number){
    this.yaw=clamp(this.yaw+dx,this.first?-2.24:-Infinity,this.first?2.24:Infinity);
    this.tilt=clamp(this.tilt+dy,this.first?-1.12:-.96,this.first?1.66:1.09);
  }

  update(f:Flight,rig:Rig,dt:number,aspect:number){
    const {world,close,eye,first,reduced}=this;
    const portrait=smooth(1.35,.46,aspect);
    const afloat=smooth(0,2.3,f.waterTime);
    const grounded=smooth(.35,4.2,f.wingTime);
    const linger=reduced?0:smooth(2.2,f.settleDuration,f.settleTime);
    const motion=reduced?0:smooth(0,2.35,f.elapsed)*smooth(2,9,f.groundspeed);
    const extra=motion*(3.6+f.bar*5.1);
    const drift=motion*(1-.86*f.brakeHold);
    const sway=drift*(.008*Math.sin(1.27*f.time)+.004*Math.sin(2.57*f.time));
    const heave=drift*(.005*Math.sin(1.71*f.time)+.002*Math.sin(3.13*f.time));
    const fov=(first?77+12*portrait:53+13*portrait)+extra;
    const follow=1-Math.exp(-dt*4.8);
    if(!Number.isFinite(this.track)) this.track=f.heading;
    this.track+=wrap(f.heading-this.track)*follow;
    const gait=launchStride(f);
    rig.update(f,first,gait);
    // Follow the weight transfer once per stride and the dip under load
    // twice. The chase camera follows a fraction of a step behind.
    const weight=reduced?0:gait.weight;
    const step=gait.angle-(first?.14:.58);
    const lateral=weight*Math.cos(step),vertical=-weight*Math.cos(step*2);
    if(first){
      // The seat moves under the risers. Stabilise the head independently.
      eye.set(.013*f.roll*motion+sway,.689+heave,.067);
      eye.applyAxisAngle(pitchAxis,rig.pilot.rotation.x);
      eye.x+=.049*lateral;
      eye.y+=.035*vertical;
      rig.localToWorld(eye);
      const roll=reduced?0:-f.roll*.44+sway-.013*lateral;
      const pitch=reduced?0:f.pitch*.53+heave+.011*vertical;
      const dip=reduced?0:.07*Math.sin(5.2*f.waterTime)*Math.exp(-1.24*f.waterTime)
        +.088*smooth(0,.27,f.landTime)*(1-smooth(.27,.93,f.landTime));
      close.rotation.set((-16+12*afloat+10*grounded)*radians+this.tilt+pitch-dip,-f.heading-this.yaw+.006*lateral,roll,'YXZ');
    }else{
      // Orbit about the space between pilot and canopy so looking behind
      // never loses either. A low camera retracts before it hits a spur.
      const orbit=reduced?0:36*smooth(.12,4.4,f.landTime)+7*linger;
      const heading=this.track+this.yaw+(orbit+(f.site===0&&!f.fromGround?3:10))*radians+sway;
      // Give the high Eiger face room above the wing.
      const angle=(-10+(f.site===2?5.6:0))*radians+this.tilt+heave+.09*motion*f.pitch;
      const radius=(17.7 + portrait*5.5+motion*f.bar*.95-2.8*linger)/this.zoom;
      const elevation=4.75-Math.sin(angle)*radius+.075*vertical-3.6*afloat-3.25*grounded;
      const horizontal=Math.cos(angle)*radius;
      const shift=.105*lateral;
      eye.set(-Math.sin(heading)*horizontal+Math.cos(heading)*shift,elevation,
        Math.cos(heading)*horizontal+Math.sin(heading)*shift);
      let room=1,raise=0;
      for(let j=1;j<=10;j++){
        const t=j/10;
        const floor=f.ground.height(f.x+eye.x*t,f.z+eye.z*t)+1.75;
        const lift=(floor-f.y-mix(3.4,eye.y,t))/t;
        if(lift>radius*.89){
          room=Math.max(.18,t-.12);
          break;
        }
        raise=Math.max(raise,lift);
      }
      if(raise>this.rise||!dt)this.rise=raise;
      else this.rise+=follow*(raise-this.rise);
      eye.y+=this.rise;
      if(!this.distance || room<this.distance || !dt)this.distance=room;
      else this.distance+=follow*(room-this.distance);
      eye.multiplyScalar(this.distance);
      eye.y+=3.4*(1-this.distance);
      const height=Math.atan2(3.4-2.9*afloat-3.05*grounded-eye.y,Math.hypot(eye.x,eye.z));
      close.rotation.set(height+heave*.58+.008*vertical,-heading-.002*lateral,
        reduced?0:-.16*f.roll+sway*.58-.005*lateral,'YXZ');
    }
    close.position.copy(eye);
    world.position.set(f.x+eye.x,f.y+eye.y,f.z+eye.z);
    world.quaternion.copy(close.quaternion);
    world.near=clamp(.1*f.clearance,.21,3.);
    for(const camera of [world,close]){
      const zoom=first?this.zoom:1;
      if(camera.aspect!==aspect || camera.fov!==fov || camera.zoom!==zoom || camera===world){
        camera.aspect=aspect;camera.fov=fov;camera.zoom=zoom;camera.updateProjectionMatrix();
      }
      camera.updateMatrixWorld();
    }
  }
}
