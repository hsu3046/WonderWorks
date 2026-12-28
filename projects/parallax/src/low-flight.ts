// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {Matrix4,Quaternion,Vector3 as V} from 'three';
import {cloudTop,closestSurface,mixIn,surfaceAt,surfaceTurn,terrainFloor,type Surface} from './terrain.ts';
import {entryLimit} from './entry.ts';
import type {Traffic} from './objects.ts';

const X=new V(1,0,0),Y=new V(0,1,0),zero=new V();
const forward=(q:Quaternion)=>new V(0,0,-1).applyQuaternion(q);
function heading(q:Quaternion,up:V){
  const a=forward(q).projectOnPlane(up);
  if(a.lengthSq()<.0001)a.copy(Y).applyQuaternion(q).projectOnPlane(up);
  if(a.lengthSq()<.0001)a.copy(X).applyQuaternion(q).projectOnPlane(up);
  return a.normalize();
}
const aim=(dir:V,up:V)=>new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(zero,dir,up));
export function surfaceSpeed(km:number){
  // Real-time kilometres per second. First remove time compression,
  // then lower the actual velocity while preserving the selected setpoint.
  const h=Math.max(0,km);
  return .075+h*(.31+.6*h/(h+2.2));
}

// Look along the entire intended path. At 1800× even a 10 Hz step can pass
// through a moon, so checking the altitude of the end point alone is unsafe.
export function terrainLimit(traffic:Traffic,eye:V,dir:V,s:Surface|undefined,hold:boolean){
  let limit=Infinity;
  const delta=new V();
  for(const c of traffic.planets){
    if(c.id===10)continue;
    delta.subVectors(c.p,eye);
    const along=delta.dot(dir),margin=Math.max(90,c.r*.023);
    const here=s?.c===c;
    const h=here?s.clearance:delta.length()-c.r;
    if(here&&hold){limit=Math.min(limit,surfaceSpeed(h));continue}
    if(here&&h<margin){
      // Increase the envelope continuously on climb-out. Never trap a ship
      // under the speed governor when it is trying to leave the planet.
      const out=mixIn((s.up.dot(dir)+.08)*3)*mixIn(h/margin);
      limit=Math.min(limit,surfaceSpeed(h)*(1+4*out)/Math.max(1e-10,1-out));
    }
    if(along<=0)continue;
    const miss=delta.addScaledVector(dir,-along).length()-c.r;
    if(miss>margin)continue;
    const approach=mixIn((margin-miss)/(.5*margin));
    if(approach>0)limit=Math.min(limit,surfaceSpeed(h)/approach);
  }
  return limit;
}

export class LowFlight {
  here?:Surface;
  hold=false;
  manual=false;
  descending=false;
  limited=false;
  target=.22;
  private traffic:Traffic;
  private level=0;
  private trim=0;
  get gliding(){return this.hold&&this.descending&&this.here?.b.id===399&&this.here.clearance>4}
  adjustPitch(pitch:number){
    if(this.gliding)this.trim=Math.max(-.197,Math.min(.52,this.trim-pitch*.68));
  }
  constructor(traffic:Traffic){this.traffic=traffic}
  refresh(eye:V,ms:number){
    const s=closestSurface(this.traffic.terrain,this.traffic.planets,eye,ms);
    if(s?.c!==this.here?.c||s&&s.clearance>10&&!this.hold)this.manual=false;
    if(s?.c!==this.here?.c)this.release();
    this.here=s;
    return s;
  }
  release(){
    this.hold=this.descending=this.limited=false;
    this.level=0;this.trim=0;
  }
  engage(height?:number){
    const s=this.here;
    if(!s)return;
    this.target=height??(cloudTop(s.b)?2:.22);
    this.hold=true;this.trim=0;
    this.descending=s.clearance>this.target+.15;
    this.manual=false;this.level=height===undefined?1:0;
  }
  // Feed forward the slope just ahead. The camera can look elsewhere without
  // aiming the velocity into a ridge. Q/E select the requested clearance.
  vector(s:Surface,rot:Quaternion,stick:V,dt:number,speed:number){
    const floor=terrainFloor(s.b);
    if(stick.y){
      this.target=Math.min(25,Math.max(floor+.01,(this.target+.045)*Math.exp(stick.y*dt*1.42)-.045));
    }
    const delta=s.clearance-this.target;
    if(delta<.06)this.descending=false;
    const az=heading(rot,s.up);
    const side=az.clone().cross(s.up);
    const flat=az.clone().multiplyScalar(-stick.z).addScaledVector(side,stick.x).normalize();
    const hasForward=flat.lengthSq()>.01;
    const earth=s.b.id===399;
    // Capture a lifting entry corridor from above. A shallow trim has a
    // longer hot pass, a steep one carries more speed into denser air.
    const approach=mixIn((s.height-118)/245);
    const flare=mixIn((s.clearance-1.2)/11);
    const path=.285+.14*(1-mixIn((s.height-5)/60))+this.trim;
    const glide=earth&&this.descending?(1-approach)*flare:0;
    const speedCap=Math.min(speed,surfaceSpeed(s.clearance),glide?entryLimit(s.height,Math.sin(path)):Infinity);
    let climb=-delta*1.65;
    if(hasForward&&s.clearance<30){
      const look=mixIn((30-s.clearance)/24);
      const localDir=flat.clone().applyQuaternion(s.q.clone().invert());
      // Progressive pull-up ahead of crests. Aim through a short look-ahead
      // interval so the pilot sees terrain changes without vertical chatter.
      for(const seconds of [.42,1.05,1.95]){
        const pos=s.local.clone().addScaledVector(localDir,seconds*speedCap);
        const ahead=surfaceAt(this.traffic.terrain,s.b,pos);
        const slope=(s.clearance-ahead.clearance)/seconds;
        if(seconds===.42)climb+=slope*.58*look;
        climb+=Math.max(0,(this.target*.78-ahead.clearance)/seconds-climb)*look;
      }
    }
    // Descent starts steep, then flares continuously through the last km.
    const demand=Math.max(-.998,Math.min(.998,climb/Math.max(speedCap,.00001)));
    const descent=demand+glide*(Math.max(demand,-Math.sin(path))-demand);
    const z=earth&&hasForward?Math.max(descent,-.67-.328*approach):descent;
    const slope=mixIn(Math.log1p(Math.max(0,delta)*.4)/Math.log(1+350*.4));
    if(this.level>0||this.descending){
      const plunge=-.115-slope*.75-.16*mixIn(delta/4);
      const horizon=-.105-Math.acos(s.b.r/(s.b.r+Math.max(0,s.height)))*.84;
      const pitch=earth?approach*plunge+(1-approach)*(horizon-.5*this.trim*flare-.095*mixIn(delta/1.7)*(1-flare)):plunge;
      rot.rotateTowards(aim(az.clone().addScaledVector(s.up,Math.tan(pitch)),s.up),dt*1.6);
      if(!this.descending)this.level=Math.max(0,this.level-dt);
    }
    if(!hasForward)return s.up.clone().multiplyScalar(z);
    const vector=flat.multiplyScalar(Math.sqrt(1-z*z)).addScaledVector(s.up,z);
    // Ascend above Saturn's ring plane before passing the outer edge.
    if(s.c.id===6&&s.local.length()>2.32*s.c.r&&Math.abs(s.local.y)<.075*s.c.r){
      vector.addScaledVector(Y.clone().applyQuaternion(s.q),s.local.y<0?-.24:.24).normalize();
    }
    return vector;
  }
  // Work in the body-fixed frame for the whole segment, including a hover.
  // The collision surface is the same interpolated height grid as the mesh.
  resolve(s:Surface,rot:Quaternion,velocity:V,motion:V,next:number,seconds:number){
    const spin=surfaceTurn(s,next),inv=s.q.clone().invert();
    const localMotion=motion.clone().applyQuaternion(inv);
    const floor=terrainFloor(s.b);
    let raised=false;
    let final=surfaceAt(this.traffic.terrain,s.b,s.local.clone().add(localMotion));
    if(s.clearance<50){
      const n=Math.min(24,Math.max(1,Math.ceil(localMotion.length()/.02)));
      let lift=0;
      for(let i=1;i<=n;i++){
        const t=i/n;
        const hit=i===n?final:surfaceAt(this.traffic.terrain,s.b,s.local.clone().addScaledVector(localMotion,t));
        if(hit.clearance<floor)lift=Math.max(lift,(floor-hit.clearance)/t);
      }
      if(lift>1e-7){
        localMotion.addScaledVector(s.normal,lift+.000002);
        final=surfaceAt(this.traffic.terrain,s.b,s.local.clone().add(localMotion));
        raised=true;
      }
    }
    if(this.hold||s.clearance<10){
      // Parallel transport keeps the horizon level as the ellipsoid curves.
      const turn=new Quaternion().setFromUnitVectors(s.up,final.normal.applyQuaternion(s.q));
      rot.premultiply(turn);
    }
    motion.copy(localMotion).applyQuaternion(s.q);
    velocity.copy(motion).divideScalar(seconds).applyQuaternion(spin);
    rot.premultiply(spin);
    return {spin,raised};
  }
}

// The empty polar regions above and below Saturn's rings are navigable. Only
// crossing the thin annulus is blocked, inclusive of a small vertical margin.
export function crossesRings(s:Surface,motion:V){
  if(s.c.id!==6)return false;
  const delta=motion.clone().applyQuaternion(s.q.clone().invert()),y=s.local.y;
  const t=Math.max(0,Math.min(1,delta.y?-y/delta.y:1));
  if(Math.abs(y+delta.y*t)>.15||Math.abs(y+delta.y)>Math.abs(y)&&t===0)return false;
  const d=Math.hypot(s.local.x+delta.x*t,s.local.z+delta.z*t)/s.c.r;
  return d>=1.11&&d<=2.32;
}
