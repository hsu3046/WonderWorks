// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {Vector3 as V,Quaternion,Matrix4} from 'three';
import {X,Y,Z,safe,isWorld,type Contact,type Traffic} from './objects.ts';
import {end,limit} from './solar.ts';

import {LowFlight,crossesRings,surfaceSpeed,terrainLimit} from './low-flight.ts';
import {Hull} from './hull.ts';
import {EarthEntry,atmosphericStep,climbLimit,entryApproach,entryClock,entryLimit} from './entry.ts';
import {mixIn} from './terrain.ts';
import {Avoidance,envelope,intercept} from './avoidance.ts';
import {apparentSpeed} from './encounters.ts';
export {intercept} from './avoidance.ts';
import {PlanetGuide} from './planet-nav.ts';
import {presets,clockCap} from './throttle.ts';
// Avoid multi-minute approaches to sub-km fragments and nearby satellites.
// This picks a starting range only. W, G and the manual gear buttons remain separate.
export const approachGear=(km:number)=>km<.25?0:km<250?1:km<100000?2:3;
const stopAt=(c:Contact)=>c.r*(c.id===-900?4.5:c.body?.key==='saturn'?5.9:isWorld(c)?2.96:c.kind==='rock'?3.35:3.55)+(c.r<.003?.004:0);

export class Pilot {
  traffic:Traffic;
  at=new V();
  rot=new Quaternion();
  velocity=new V();
  focus:Contact;
  anchor:Contact|undefined;
  private previousTarget?:Contact;
  guide=new PlanetGuide();
  low:LowFlight;
  entry=new EarthEntry();
  guard=new Avoidance();
  hull=new Hull();
  tracking=false;
  cruise=false;
  setting=presets[0];
  get gear(){return presets.indexOf(this.setting)}
  set gear(i:number){this.setting=presets[i]}
  private output=0;
  private clock=1;
  scale=1;
  text='';
  steering=false;
  speed=0;
  private running=0;
  private forwardHeld=false;
  get canDescend(){
    const c=this.low.here?.c;
    return !!c&&this.tracking&&c===this.focus&&this.speed===0&&!this.guide.active&&
      this.at.distanceTo(c.p)<=stopAt(c)+c.r*.002;
  }
  private readonly previous:V[];
  constructor(traffic:Traffic){
    this.low=new LowFlight(traffic);
    this.traffic=traffic;this.focus=traffic.nearby[0];this.guide.reset(traffic.planets[3]);
    this.previous=traffic.all.map(()=>new V());
    this.at.copy(traffic.origin);this.rot.copy(traffic.pose);
    this.low.refresh(this.at,traffic.last);
  }
  reset(ms:number){
    this.hull.reset();
    this.entry.reset();this.guard.reset();this.forwardHeld=false;this.previousTarget=undefined;
    this.traffic.reset(ms);this.focus=this.traffic.nearby[0];this.anchor=undefined;
    this.at.copy(this.traffic.origin);this.rot.copy(this.traffic.pose);
    this.guide.reset(this.traffic.planets[3]);this.tracking=false;this.gear=0;this.brake();
    this.low.release();this.low.refresh(this.at,ms);
  }
  take(eye:V,q:Quaternion,reference:Contact,resume=false){
    if(!resume)this.hull.reset();
    this.entry.reset();this.guard.reset();this.forwardHeld=false;
    this.guide.reset(reference);this.brake();this.at.copy(eye);this.rot.copy(q);this.anchor=reference;this.focus=reference;
    this.gear=1;this.tracking=false;
    this.low.release();this.low.refresh(this.at,this.traffic.last);
  }
  practice(ms:number){
    this.reset(ms);
    const right=X.clone().applyQuaternion(this.rot),up=Y.clone().applyQuaternion(this.rot);
    const forward=Z.clone().applyQuaternion(this.rot).negate();
    this.at.addScaledVector(right,-1.25).addScaledVector(up,.44);
    this.focus=this.traffic.passage.training(this.at,forward,right,up);
    this.setting=.018;this.cruise=true;
  }
  skim(height?:number){
    const s=this.low.refresh(this.at,this.traffic.last);
    if(!s)return false;
    this.track(false);
    this.guide.reset(s.c);this.anchor=this.focus=s.c;
    this.low.engage(height);
    this.cruise=true;
    return true;
  }
  brake(){this.speed=this.running=this.output=0;this.clock=1;this.velocity.set(0,0,0);this.cruise=false;this.scale=1}
  choose(c:Contact){
    this.low.release();
    if(!this.focus.flyby)this.previousTarget=this.focus;
    this.guide.reset();this.focus=c;this.tracking=true;this.brake();
  }
  track(on:boolean){
    if(on)this.low.release();
    if(!on)this.guide.release(this.tracking?this.focus:undefined);
    this.tracking=on;
  }
  assist(on:boolean){
    if(!on&&this.guide.active)this.track(false);
    if(on)this.guide.reset();
    this.guide.enabled=on;
  }
  releasePassage(){
    if(!this.focus.flyby)return;
    if(this.tracking)this.brake();
    this.tracking=false;this.focus=this.previousTarget??this.traffic.planets[3];
  }
  isolate(){
    if(!this.guard.impact||this.hull.lost)return false;
    this.hull.isolated=true;this.text='';
    this.track(false);this.releasePassage();this.traffic.passage.reset();
    this.guard.reset();this.guard.enabled=true;this.brake();
    this.setting=Math.min(this.setting,this.hull.limit);
    return true;
  }
  turn(yaw:number,pitch:number,roll=0){
    if(!yaw&&!pitch&&!roll)return;
    this.track(false);
    this.low.adjustPitch(pitch);
    this.rot.multiply(new Quaternion().setFromAxisAngle(Y,yaw))
      .multiply(new Quaternion().setFromAxisAngle(X,pitch))
      .multiply(new Quaternion().setFromAxisAngle(Z,roll)).normalize();
  }
  // For a destination below the horizon, steer to a tangent until the line clears.
  course(){
    const rel=this.focus.p.clone().sub(this.at);
    const d=rel.length();rel.normalize();this.steering=false;
    // Resolve large occluders before local hazards on the resulting tangent.
    const avoid=(items:Contact[],margin:number)=>{
      let closest=Infinity,bypass:V|undefined;
      for(const c of items){
        if(c===this.focus)continue;
        const center=c.p.clone().sub(this.at),dist=center.length();
        const along=center.dot(rel),guard=safe(c)*margin;
        if(along<=0 || along>=d || dist>=closest || center.lengthSq()-along*along>guard*guard)continue;
        closest=dist;
        center.normalize();
        const tangent=rel.clone().projectOnPlane(center);
        if(tangent.lengthSq()<1e-8)tangent.copy(Y).applyQuaternion(this.rot).projectOnPlane(center);
        const ang=Math.asin(Math.min(1,guard/dist))+.06;
        bypass=center.multiplyScalar(Math.cos(ang)).addScaledVector(tangent.normalize(),Math.sin(ang)).normalize();
        this.steering=true;
      }
      if(bypass)rel.copy(bypass);
    };
    avoid(this.traffic.planets,1.018);
    avoid(this.traffic.moons,1.045);
    if(this.anchor&&!isWorld(this.anchor))avoid([this.anchor],1.08);
    if(this.at.distanceToSquared(this.traffic.cluster.p)<100)avoid(this.traffic.fragments,1.14);
    if(this.at.distanceToSquared(this.traffic.origin)<4)avoid(this.traffic.nearby,1.45);
    return rel;
  }
  step(ms:number,dt:number,input:V,boost:boolean,rate:number){
    if(this.guard.impact||this.hull.lost)return ms;
    this.text='';
    const traffic=this.traffic;
    const s=this.low.refresh(this.at,ms);
    const forward=new V(0,0,-1).applyQuaternion(this.rot);
    const straight=(input.z<0||this.cruise&&input.z===0)&&!input.x&&!input.y;
    // After a guided stop a second W takes the pilot below the orbital stop.
    const fresh=dt>0&&input.z<0&&!this.forwardHeld;
    if(dt>0)this.forwardHeld=input.z<0;
    if(s&&fresh&&this.canDescend&&!this.cruise){
      this.track(false);this.guide.reset(s.c);
    }
    if(dt>0&&s&&straight&&!this.tracking&&!this.low.hold&&!this.low.manual&&
       forward.dot(s.up)<-.08&&s.clearance<(s.c.id>=5&&s.c.id<=8?4:.7)){
      this.low.engage();
    }
    if(this.guide.active&&dt>0&&(input.x||input.y||input.z>0))this.track(false);
    if(!this.tracking&&!this.low.hold){
      // At low frame rates the time multiplier can still be climbing fast.
      // Anticipate the next two steps, including a change of clock speed.
      const horizon=Math.max(2*dt,.18);
      const maxClock=clockCap(boost?limit:this.setting);
      const futureClock=Math.min(maxClock,this.clock*Math.exp(3.7*horizon));
      const lookAhead=Math.max(this.speed,this.output)*Math.max(rate*futureClock,this.scale)*horizon;
      const acquire=this.guide.sample(traffic,this.at,forward,dt,lookAhead,
        dt>0&&straight&&(boost||this.setting>=1),this.focus);
      if(acquire){this.focus=acquire;this.tracking=true;this.guide.active=true}
    }
    const target=this.focus;
    const to=target.p.clone().sub(this.at);
    const remaining=to.length()-stopAt(target);
    const dir=this.tracking?this.course():forward;
    // Leaving a valley on a guided leg requires a climb before the usual
    // orbital tangent is safe. Release the climb gradually above the relief.
    if(s&&this.tracking&&straight&&target!==s.c&&!target.flyby&&to.length()>100&&s.clearance<90){
      const lift=1.27*mixIn((90-s.clearance)/70);
      const pitch=Math.asin(Math.max(-1,Math.min(1,dir.dot(s.up))));
      if(pitch<lift){
        dir.projectOnPlane(s.up);
        if(dir.lengthSq()<1e-12)dir.copy(Y).applyQuaternion(this.rot).projectOnPlane(s.up);
        dir.normalize().multiplyScalar(Math.cos(lift)).addScaledVector(s.up,Math.sin(lift)).normalize();
        this.steering=true;
      }
    }
    if(this.tracking){
      const up=Y.clone().applyQuaternion(this.rot);
      const q=new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(new V(),dir,up));
      this.rot.rotateTowards(q,dt*2.1);
    }
    if(!dt)return ms;
    if(input.z>0)this.cruise=false;
    if(this.cruise)input.z=-1;
    const guided=this.tracking&&input.z<0&&!input.x&&!input.y;
    if(guided && !this.guide.active && forward.dot(dir)<.99)input.setScalar(0);
    if(guided && remaining<Math.max(.0002,target.r*.002)){
      input.setScalar(0);this.brake();this.guide.active=false;this.text='근접 정지';
    }
    const inspecting=this.tracking&&target.flyby;
    const command=Math.min(this.hull.limit,inspecting?Math.min(.18,this.setting):boost?limit:this.setting);
    if(inspecting||this.hull.isolated)rate=1;
    const powered=input.lengthSq()>0;
    this.running=powered?this.running+dt:0;
    // Graduated acceleration and a range-dependent clock keep manual steering useful
    // at both metre and AU scales. The clock multiplier never multiplies velocity.
    // Slew both the drive and the clock, including when an already running
    // ship changes preset. X and collision avoidance bypass both ramps.
    const initial=Math.min(command,.03);
    const change=dt*5.6;
    this.output=powered?Math.min(command,Math.max(initial,this.output*Math.exp(change))):0;
    const power=powered?this.output:command;
    const maxClock=clockCap(command);
    const rampStart=2.1+.8*Math.min(1,Math.max(0,Math.log(command/3200)/Math.log(limit/3200)));
    const ramp=Math.max(1,Math.exp(Math.min(8,(this.running-rampStart)*3.7)));
    const wishClock=powered?Math.min(maxClock,ramp):1;
    this.clock=powered?Math.max(this.clock*Math.exp(-dt*6),Math.min(wishClock,this.clock*Math.exp(dt*3.7))):1;
    let scale=this.clock;
    if(guided)scale=Math.max(1,Math.min(scale,remaining*1.65/power));
    this.scale=powered?Math.max(1,Math.min(rate*scale,guided?Math.max(1,remaining*1.65/power):rate*scale)):rate;
    const action=s&&this.low.hold&&powered?this.low.vector(s,this.rot,input,dt,power):
      powered&&guided?dir.clone():input.normalize().applyQuaternion(this.rot);
    const nearLimit=s&&this.low.hold?terrainLimit(traffic,this.at,action,s,true):Infinity;
    const wish=action.multiplyScalar(Math.min(power,nearLimit));
    if(!powered && this.speed>presets[0]*10)this.velocity.setScalar(0);
    this.velocity.lerp(wish,1-Math.exp(-dt*(powered?9:15))).clampLength(0,limit);
    if(powered&&this.velocity.distanceToSquared(wish)<Math.max(1e-16,wish.lengthSq()*1e-14))this.velocity.copy(wish);
    if(guided&&this.steering){const speed=this.velocity.length();this.velocity.copy(dir).multiplyScalar(powered?speed:0)}
    if(guided)this.velocity.clampLength(0,Math.max(0,remaining*1.9/this.scale));
    if(!powered && this.velocity.length()<.00001)this.velocity.setScalar(0);
    const unit=this.velocity.clone().normalize();
    const regulated=!guided||!!s&&s.clearance<100;
    const cap=powered&&regulated?(this.low.hold?nearLimit:terrainLimit(traffic,this.at,unit,s,false)):Infinity;
    this.low.limited=powered&&cap<command;
    const terrainMode=!!s&&(this.low.hold||s.clearance<100||!guided&&!this.tracking&&
      (this.anchor===s.c||Number.isFinite(cap))&&this.at.distanceToSquared(traffic.origin)>9);
    if(terrainMode||this.low.hold)this.scale=1;
    if(Number.isFinite(cap)){
      this.scale=Math.min(this.scale,Math.max(1,cap/Math.max(.000001,this.velocity.length())));
      this.velocity.clampLength(0,cap/this.scale);
      this.output=Math.min(this.output,cap);
      this.clock=Math.min(this.clock,this.scale);
    }
    if(s&&s.b.id===399&&terrainMode&&powered&&!guided&&s.height<290){
      const sink=-unit.dot(s.up);
      const engage=this.low.hold?1:entryApproach(s,unit);
      const ceiling=engage?entryLimit(s.height,sink)/engage:Infinity;
      if(ceiling<cap){
        this.velocity.clampLength(0,ceiling);
        this.output=Math.min(this.output,ceiling);
        this.low.limited=ceiling<command;
        // A glancing trajectory may clear the planetary sphere entirely.
        // Keep the clock gradual even when the projected surface cap is infinite.
        const nominal=Math.min(command,cap,surfaceSpeed(s.clearance));
        this.scale=entryClock(s.height,s.clearance,sink,this.velocity.length(),ceiling,nominal);
      }
    }
    const air=s?.b.id===399&&s.height<=150&&terrainMode;
    if(air&&powered&&(guided||unit.dot(s.up)>.01)){
      const ceiling=climbLimit(s.height);
      const ratio=this.velocity.length()/ceiling;
      if(ratio>1){
        this.velocity.clampLength(0,ceiling);
        this.scale=Math.min(20,this.scale*ratio);
        this.low.limited=true;
      }
    }
    const seconds=Math.min(dt*this.scale,(end-ms)/1000);
    if(seconds<=0)return ms;
    if(air&&powered){
      // Integrate the external acceleration with the same exponential
      // response as the 9/s drive above, including accelerated passage time.
      const span=seconds*(-Math.expm1(-9*dt))/(9*dt);
      // A reduced setpoint must still use the drive's deceleration ramp.
      // Only prevent the gravity increment from overriding a speed limit.
      const maximum=Math.min(cap,Math.max(power,this.velocity.length()));
      atmosphericStep(this.velocity,s,span,this.low.hold||guided);
      this.velocity.clampLength(0,maximum);
    }
    this.hull.expose(air?s.height:Infinity,this.velocity.length(),seconds);
    const motion=this.velocity.clone().multiplyScalar(seconds);
    const next=ms+seconds*1000;
    let bodySpin:Quaternion|undefined;
    if(s&&terrainMode){
      if(crossesRings(s,motion)){
        this.brake();motion.setScalar(0);this.text='토성 고리 · 통과 전 정지';
      }
      this.anchor=s.c;
      const {spin,raised}=this.low.resolve(s,this.rot,this.velocity,motion,next,seconds);
      bodySpin=spin;
      if(raised&&!this.low.hold)this.text='최저 고도 유지';
    }
    const oldPose=traffic.pose.clone().invert(),oldRef=(this.anchor?.p??traffic.origin).clone();
    // All contacts move in the inertial frame, including the departure body.
    // Reuse one set of vectors to compare both ends of the same interval.
    for(let i=0;i<traffic.all.length;i++)this.previous[i].copy(traffic.all[i].p);
    const oldTarget=target.p.clone();
    const oldOrigin=traffic.origin.clone();
    traffic.update(next);
    const origin=this.anchor?.p??traffic.origin;
    const start=this.at.clone();
    const rel=start.clone().sub(oldRef);
    const returning=guided&&!!target.local&&remaining<50;
    if(returning){
      // Transfer from a planetary or satellite frame to the moving inspection site
      // before the final deceleration, even if returning from another planet.
      this.anchor=undefined;
      rel.subVectors(start,oldOrigin);
    }
    if(!this.anchor){
      const turn=traffic.pose.clone().multiply(oldPose);
      rel.applyQuaternion(turn);
      if(!this.tracking)this.rot.premultiply(turn);
    }
    this.at.copy(returning?traffic.origin:origin).add(rel).add(motion);
    if(bodySpin&&!returning)this.at.copy(rel).add(motion).applyQuaternion(bodySpin).add(origin);
    // Arrival reference follows the target's motion at close range.
    if(guided && !target.flyby && !target.local && remaining<Math.max(50,target.r*30) && !this.steering){
      this.at.copy(start).add(target.p).sub(oldTarget).add(motion);
      this.anchor=target;
    }
    const segment=this.at.clone().sub(start);
    const drift=new V(),step=new V(),d0=new V(),viewStep=new V();
    const volume=traffic.passage;
    const guard=this.guard;
    guard.begin(dt);
    // Screen-space encounters are intentionally time-compressed. Predict their
    // drift and ship displacement using exactly the renderer's kilometre frame.
    const pace=inspecting?this.velocity.length()*this.scale:apparentSpeed(this.velocity.length(),this.scale);
    viewStep.copy(this.velocity).setLength(pace*dt);
    const flybys=volume.visible;
    const localStep=(c:typeof flybys[number])=>{
      volume.relative(c,volume.seconds,d0).negate();
      volume.relative(c,volume.seconds+dt,step).negate().sub(d0).add(viewStep);
    };
    for(const c of flybys){
      if(guided&&c===target&&!volume.drill)continue;
      localStep(c);guard.consider(c,d0,step,dt,dt);
    }
    const sweep=segment.length()*(5.5/dt);
    for(let i=0;i<traffic.all.length;i++){
      const c=traffic.all[i];
      if(isWorld(c)||guided&&target===c)continue;
      const old=this.previous[i];
      // Reject obviously remote contacts before projecting closest approach.
      const radius=sweep+c.r+.025+c.p.distanceTo(old)*(5.5/dt);
      if(start.distanceToSquared(old)>radius*radius)continue;
      d0.subVectors(start,old);
      step.subVectors(this.at,c.p).sub(d0);
      guard.consider(c,d0,step,dt,seconds);
    }
    const correction=guard.steer(this.rot,dt);
    segment.add(correction);this.at.add(correction);
    const length=segment.length();
    let incidence=1;
    const normalFraction=(hit:number)=>Math.abs(d0.clone().addScaledVector(step,hit).normalize().dot(step))/Math.max(1e-12,step.length());
    let fraction=1,obstacle:Contact|undefined,relativeSpeed=0;
    for(let i=0;i<traffic.all.length;i++){
      const c=traffic.all[i],old=this.previous[i];
      const radius=isWorld(c)||guard.enabled||guided&&c===target?safe(c):envelope(c);
      // Inside the local envelope use the ellipsoid and measured ground.
      // Outside it the swept guard still catches exceptional time steps.
      if(terrainMode&&c===s?.c)continue;
      d0.subVectors(start,old);
      if(d0.lengthSq()>(radius+length+c.p.distanceTo(old))**2)continue;
      step.subVectors(this.at,c.p).sub(d0);
      const hit=intercept(d0,step,radius);
      if(hit<fraction){
        fraction=hit;drift.subVectors(c.p,old);
        obstacle=!isWorld(c)&&!guard.enabled&&!(guided&&target===c)?c:undefined;
        relativeSpeed=step.length()/seconds;incidence=normalFraction(hit);
      }
    }
    for(const c of flybys){
      localStep(c);
      step.add(correction);
      if(c===volume.drill)guard.measurePass(c,d0,step);
      const hit=intercept(d0,step,envelope(c));
      if(hit<fraction){
        fraction=hit;obstacle=c;relativeSpeed=step.length()/dt;incidence=normalFraction(hit);
        drift.subVectors(origin,oldRef);
      }
    }
    volume.center.addScaledVector(correction,fraction);
    if(obstacle?.flyby){
      // Freeze the compressed scene at first contact, never advance through
      // the wreck and never let a sudden brake erase the last travelled leg.
      volume.center.addScaledVector(viewStep,fraction);
      volume.seconds+=dt*fraction;
    }
    if(fraction<1){
      this.at.copy(start).add(drift).addScaledVector(segment.sub(drift),Math.max(0,fraction-1e-8));
      this.brake();this.text='충돌 방지 · 자동 정지';
      if(obstacle){
        guard.strike(obstacle,relativeSpeed,fraction);
        this.hull.strike(obstacle,relativeSpeed,incidence);
        this.text='선체 충돌 · 비행 중단';
      }
    }
    if(!returning&&!this.anchor&&this.at.distanceToSquared(traffic.origin)>9)this.anchor=traffic.planets[3];
    if(this.anchor&&this.at.distanceToSquared(traffic.origin)<4)this.anchor=undefined;
    if(this.anchor && this.anchor.p.distanceTo(this.at)>Math.max(this.anchor.r*100,1000000)){
      this.anchor=traffic.planets[0];
    }
    if(this.hull.lost)this.brake();
    this.entry.update(this.low.refresh(this.at,next),this.velocity,dt);
    this.speed=this.velocity.length();
    return next;
  }
}
