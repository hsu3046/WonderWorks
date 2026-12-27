// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { Suspension,caseMass } from './suspension.ts';
import { Batting } from './padding.ts';
import R, { type RigidBody, type RevoluteImpulseJoint, type Rotation, type Vector } from '@dimforge/rapier3d-compat';
import { fillingInertia,armInertia } from './inertia.ts';
import { editions, initialSeed, prizes, stock, type Kind, type Part, type Stock, type Edition } from './prizes.ts';
import { bayHeight,field,foundationCount,home } from './bay.ts';
export {field,home} from './bay.ts';

export const DT = 1 / 120;
export const railSpeed = .194;
export const openAngle = .475;
export const axisZ = { x:0, y:0, z:1 };
export const hinge = .061;
// Centre lines of the steel bracket, bowed acrylic and rubber shovel. x measured from the lift rod.
export const links = [
  [.061,.000,.092,-.036,.010,.025],
  [.092,-.036,.096,-.111,.009,.024],
  [.096,-.111,.063,-.160,.009,.025],
  [.063,-.160,.016,-.178,.008,.048],
] as const;
export type Phase = 'right'|'back'|'open'|'lower'|'close'|'lift'|'return'|'release'|'reset'|'empty';
export type Axis = 'right'|'back';
export interface Doll extends Stock {
  body: RigidBody;
  active: boolean;
  mass: number;
  hit: number;
  fall: number;
}
export interface Finger {
  head:RigidBody;
  body: RigidBody;
  joint: RevoluteImpulseJoint;
  side: number;
}
export interface Win { kind: Kind; scale: number; mass: number; id: number }
export const clamp = (x:number, lo:number, hi:number) => Math.max(lo, Math.min(x, hi));
const ease = (t:number) => { const m = clamp(t,0,1); return m*m*(3-2*m); };
const zero = {x:0,y:0,z:0};
const rotZ = (a:number) => ({ x:0, y:0, z:Math.sin(a/2), w:Math.cos(a/2) });
function pose(rx:number, ry:number, rz:number):Rotation {
  const a=Math.cos(rx/2), b=Math.cos(ry/2), c=Math.cos(rz/2);
  const i=Math.sin(rx/2), j=Math.sin(ry/2), k=Math.sin(rz/2);
  return { x:i*b*c+a*j*k, y:a*j*c-i*b*k, z:a*b*k+i*j*c, w:a*b*c-i*j*k };
}

const headFill=.94;
// Soft corners give the core a broad bearing area without letting a sideways prize stand on a point.
function core([x,y,z,rx,ry,rz]:Part, scale:number, seat:boolean) {
  // The last few millimetres of nap and loose fill give way under pressure.
  // Dimensions below are the firmer central padding. Keep the centres in pattern coordinates.
  const k=scale/1000;
  const fill=y>61?.87:y>0?headFill:.925;
  rx*=fill;ry*=fill;rz*=fill;
  // A flat seat and a little extra cloth under the rump keep a sitting pose stable.
  if (seat) {
    const h=(81+y)*k;
    const soft=h*.48;
    if(Math.min(rx*k,rz*k)<=soft)throw Error('Seat core is too narrow');
    return R.ColliderDesc.roundCuboid(rx*k-soft,h-soft,rz*k-soft,soft).setTranslation(x*k,y*k,z*k);
  }
  const r=Math.min(rx,ry,rz)*.64;
  const points:number[]=[];
  for(let i=-1;i<=1;i++) for(let j=-1;j<=1;j++) for(let l=-1;l<=1;l++) {
    if(!(i||j||l))continue;
    const d=k/Math.hypot(i,j,l)**.87;
    points.push(i*(rx-r)*d, j*(ry-r)*d, l*(rz-r)*d);
  }
  return R.ColliderDesc.roundConvexHull(new Float32Array(points),r*k)!.setTranslation(x*k,y*k,z*k);
}

function buildCase(world:R.World) {
  const { side, back, front, lipX, lipZ, curb } = field;
  const box=(l:number,r:number,b:number,t:number,n:number,f:number,grip=.48)=>{
    world.createCollider(R.ColliderDesc.cuboid((r-l)/2,(t-b)/2,(f-n)/2)
      .setTranslation((r+l)/2,(b+t)/2,(n+f)/2).setFriction(grip).setRestitution(.09));
  };
  box(-side,side,-.28,0,back,lipZ,.82);
  box(lipX,side,-.28,0,lipZ,front,.82);
  box(lipX-.004,lipX+.004,0,curb,lipZ,front);
  box(-side,lipX+.004,0,curb,lipZ-.004,lipZ+.004);
  // The room outside is solid for loose toys. An ear pressed hard into a
  // corner should never catch the outward-facing surface of a thin panel.
  const wall=.25;
  box(-side-wall,-side,-.3,bayHeight,back-wall,front+wall);
  box(side,side+wall,-.3,bayHeight,back-wall,front+wall);
  box(-side,side,-.3,bayHeight,back-wall,back);
  box(-side,side,-.3,bayHeight,front,front+wall);
}

// Find a place above the pile where the whole sewing pattern clears the
// panes, even when a long ear or tail is turned sideways. Only used at refill.
function entry(spec:Stock):Stock {
  const {x,y,z,w}=pose(spec.pitch,spec.yaw,spec.roll);
  const k=spec.scale/1000;
  let left=0,right=0,rear=0,front=0;
  for(const [a,b,c,rx,ry,rz] of prizes[spec.kind].parts){
    const u=a*(1-2*(y*y+z*z))+2*b*(x*y-z*w)+2*c*(x*z+y*w);
    const v=2*a*(x*z-y*w)+2*b*(y*z+x*w)+c*(1-2*(x*x+y*y));
    const r=Math.max(rx,ry,rz);
    left=Math.max(left,(r-u)*k);right=Math.max(right,(r+u)*k);
    rear=Math.max(rear,(r-v)*k);front=Math.max(front,(r+v)*k);
  }
  const cx=clamp(spec.x,-field.side+left,field.side-right);
  const cz=clamp(spec.z,field.back+rear,field.front-front);
  if(cx-left<field.lipX&&cz+front>field.lipZ){
    if(spec.z<field.lipZ)return {...spec,x:cx,z:field.lipZ-front};
    return {...spec,x:field.lipX+left,z:cz};
  }
  return {...spec,x:cx,z:cz};
}

// The rear pane can push a long-eared toy towards its neighbour. Leave a
// head's width between the firm centres of prizes released together.
function headRadius(p:Stock) {
  return prizes[p.kind].parts[0][3]*p.scale*headFill/1000;
}
function crowded(a:Stock,b:Stock) {
  return Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)<headRadius(a)+headRadius(b);
}

function prize(world:R.World, spec:Stock):Doll {
  const {x,y,z,pitch,yaw,roll,scale,kind} = spec, type = prizes[kind];
  const mass=type.mass*scale**2.32;
  const {centre,moments,rotation}=fillingInertia(type.parts,mass,scale);
  const body=world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(x,y,z)
    .setAdditionalMassProperties(mass,centre,moments,rotation)
    .setRotation(pose(pitch,yaw,roll)).setLinearDamping(.84).setAngularDamping(3.7).setCcdEnabled(true));
  // Keep contact volumes massless. Recomputing inertia from tiny rounded collision
  // hulls double counts offsets and gives the small mascots disproportionate resistance to rolling.
  for(const [index,part] of type.parts.entries()){
    // The penguin seat and the small forepaws of five other patterns share a height.
    // Use the role in the pattern, never its Y coordinate, to choose the flat base.
    const seat=index===1&&kind!=='chick'&&kind!=='seal';
    world.createCollider(core(part,scale,seat).setDensity(0).setFriction(type.grip).setRestitution(.075),body);
  }
  return {...spec,body,mass,active:true,hit:0,fall:0};
}

function finger(world:R.World, head:RigidBody, side:number, scale:number):Finger {
  const offset={x:side*hinge*scale,y:0,z:0};
  const inertia=armInertia(links,hinge,side,scale);
  const body=world.createRigidBody(R.RigidBodyDesc.dynamic()
    .setAdditionalMassProperties(inertia.mass,inertia.centre,inertia.moments,inertia.rotation)
    .setTranslation(home.x+offset.x, home.y, home.z).setGravityScale(0).setCanSleep(false).setCcdEnabled(true));
  for(const [a,b,c,d,width,depth] of links) {
    const radius=.0025*scale;
    const pad=d===-.178;
    const shape=R.ColliderDesc.roundCuboid(scale*Math.hypot(c-a,d-b)/2,scale*width/2-radius,scale*depth/2-radius,radius)
      .setRotation(rotZ(Math.atan2(d-b,(c-a)*side))).setTranslation(((a+c)*.5-hinge)*side*scale,(b+d)*.5*scale,0)
      .setDensity(0).setFriction(pad?1.34:.48).setRestitution(.015);
    world.createCollider(shape,body);
  }
  const joint=world.createImpulseJoint(R.JointData.revolute(offset, zero, axisZ),head,body,true) as RevoluteImpulseJoint;
  joint.setContactsEnabled(false);
  joint.configureMotorModel(R.MotorModel.ForceBased);
  joint.setLimits(side>0?-.06:-.78, side>0?.78:.06);
  return {body,joint,side,head};
}
export function angle(f:Finger) {
  // Hinge travel is relative to the tilted housing, never relative to the floor.
  const a=f.head.rotation(),b=f.body.rotation();
  const z=a.w*b.z-a.x*b.y+a.y*b.x-a.z*b.w;
  const w=a.w*b.w+a.x*b.x+a.y*b.y+a.z*b.z;
  return f.side*2*Math.atan2(z,w);
}

export class Machine {
  world = new R.World({x:0,y:-9.81,z:0});
  edition:Edition;
  seed:number;
  scale:number;
  dolls:Doll[];
  head:RigidBody;
  fingers:Finger[];
  #batting:Batting;
  #guide=new Suspension();
  #contactBodies:RigidBody[];
  phase:Phase='right';
  x=home.x; y=home.y; z=home.z;
  vx=0; vy=0; vz=0;
  velocity=0;
  held=false;
  elapsed=0;
  time=0;
  plays=0;
  wins:Win[]=[];
  clicks=0;
  impacts=0;
  impact={x:home.x,z:home.z,force:0};
  lastPeak=0;
  maxHeight=0;
  lastWin=-10;
  lastMotion=-10;
  lastContact=0;
  grip=1;
  #stalled=0;
  #travel=0;
  #rx=0;
  #rz=0;
  #cmd=0;
  #rest?:{poses:{p:Vector;q:Rotation}[];start:number;next:number};
  constructor(edition:Edition='mix',seed=initialSeed,custom?:Stock[]) {
    this.edition=edition;
    this.seed=seed;
    this.scale=editions[edition].span;
    const world=this.world;
    world.timestep=DT;
    world.numSolverIterations=7;
    // Clip at the first time of impact on each 8.33 ms step. Re-solving tiny residual
    // intervals within one step added energy at stacked contacts (mini, seed 40).
    world.integrationParameters.maxCcdSubsteps=1;
    world.integrationParameters.allowedLinearError=.00065;
    buildCase(world);
    const specs=custom??stock(edition,seed);
    const first=custom?specs.length:foundationCount[edition];
    this.dolls=specs.slice(0,first).map(s=>prize(world,s));
    // Keep the payout well closed while stock is poured in. Otherwise a bad bounce can strand
    // a sleeping prize below the floor before the first credit, outside the reach of the sensor.
    const {side,front,lipX,lipZ}=field;
    const gate=world.createCollider(R.ColliderDesc.cuboid((side+lipX)/2,bayHeight/2,(front-lipZ)/2)
      .setTranslation((lipX-side)/2,bayHeight/2-.004,(front+lipZ)/2).setFriction(.13));
    // Lay the last armful on a settled foundation. Pouring both at once
    // would interpenetrate the ears of the lower prizes and eject them.
    if(first<specs.length){
      // Queue close neighbours for a later drop, preserving their original
      // slots. Always check spacing after adjusting for the glass and gate.
      const low=edition==='mini'?.418:.56;
      const pours:{slot:number,spec:Stock}[][]=[[],[],[]];
      for(let slot=first;slot<specs.length;slot++){
        const spec=entry(specs[slot]);
        let pass=spec.y<low?0:spec.y<.74?1:2;
        while(pours[pass]?.some(other=>crowded(other.spec,spec)))pass++;
        (pours[pass]??=[]).push({slot,spec});
      }
      for(const [pass,batch] of pours.entries()){
        if(!batch.length)continue;
        for(let i=0;i<(pass===0?78:34);i++)world.step();
        for(const {slot,spec} of batch)this.dolls[slot]=prize(world,spec);
      }
    }
    for(let i=0;i<150;i++)world.step();
    world.removeCollider(gate,false);
    // Let the stack find its own balance with the gate open, before the machine is armed.
    // Only during setup, re-rack a piece that bounced out of the playable area.
    let settled=0,placed=0;
    while(settled<104){
      world.step();settled++;
      for(const d of this.dolls){
        const p=d.body.translation();
        const outside=Math.abs(p.x)>side||p.z<field.back||p.z>front;
        if(!outside&&((p.y>0&&settled<104)||!this.inside(p)))continue;
        const column=(placed++*5+3)%9;
        d.body.setTranslation({x:(column-4)*.124,y:home.y-.067,z:field.back+.214},true);
        d.body.setRotation(pose(-.28,-.23,.14),true);
        d.body.setLinvel(zero,true);d.body.setAngvel(zero,true);
        settled=0;
        if(placed>this.dolls.length*2)throw Error('Stack could not settle');
      }
    }
    // The guide is counterbalanced. A dynamic carriage has enough give for an ear to
    // push it back and for a heavy toy to lag the cable when the motor takes up load.
    const s=this.scale;
    const mass=caseMass(s);
    const lateral=mass*s*s*(3*.087**2+.092**2)/12;
    this.head=world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(home.x,home.y,home.z)
      .setAdditionalMassProperties(mass,zero,{x:lateral,y:.5*mass*(.087*s)**2,z:lateral},rotZ(0))
      .setGravityScale(0).enabledRotations(true,false,true).setCcdEnabled(true).setCanSleep(false));
    world.createCollider(R.ColliderDesc.roundCylinder(.026*s,.066*s,.015*s)
      .setTranslation(0,.012*s,0).setDensity(0).setFriction(.27),this.head);
    world.createCollider(R.ColliderDesc.cylinder(.004*s,.023*s)
      .setTranslation(0,-.032*s,0).setDensity(0).setFriction(.26),this.head);
    this.fingers=[-1,1].map(s=>finger(world,this.head,s,this.scale));
    for(const f of this.fingers)f.body.setRotation(rotZ(f.side*.115),false);
    this.#batting=new Batting(this.dolls);
    this.#contactBodies=[this.head,...this.fingers.map(f=>f.body)];
    this.drive(.115);
    for(const doll of this.dolls)doll.body.sleep();
  }

  get endX(){return field.side-.161*this.scale;}
  get endZ(){return field.back+.075;}
  get ready(){return this.phase==='right'||this.phase==='back';}
  get powered(){return this.phase==='lift'||this.phase==='close'||this.phase==='return';}
  get command(){return this.#cmd;}
  get remaining(){return this.dolls.length-this.wins.length;}

  press(axis:Axis) {
    if(this.phase!==axis||this.held)return false;
    this.clicks++; this.held=true; this.lastMotion=this.time;
    return true;
  }
  interrupt() {
    // Losing pointer capture or pausing cuts power but does not commit the axis.
    this.held=false;
    this.velocity=this.vx=this.vz=0;
  }
  release() {
    if(!this.held)return;
    this.held=false;
    if(this.phase==='right')this.go('back');
    else if(this.phase==='back'){
      this.plays++; this.maxHeight=0; this.go('open');
    }
  }
  private go(phase:Phase) {
    this.elapsed=0;
    this.phase=phase;
    this.velocity=0;
    this.lastMotion=this.time;
    if(phase==='return'){
      this.#rx=this.x; this.#rz=this.z;
      this.#travel=.24+Math.max(this.x-home.x,home.z-this.z)/.315;
    }
    if(phase==='lower')this.#stalled=0;
  }
  private drive(target:number){this.#cmd=target;}
  private motors(){
    // Limit stored energy at a blocked joint. As a paddle slides off an adjacent
    // toy the gearbox runs at its no-load speed, never chasing a half-radian jump.
    const k=this.powered?1.82:2.45,drag=this.powered?.152:.143;
    const scale=this.scale**3*(this.powered?this.grip:1);
    const torque=this.powered?.238:.313;
    for(const f of this.fingers) {
      const measured=angle(f);
      const target=measured+clamp(this.#cmd-measured,-torque/k,torque/k);
      f.joint.configureMotorPosition(f.side*target,k*scale,drag*scale);
    }
  }
  private advance() {
    const t=this.elapsed, span=this.scale, close=-.027, rest=.115;
    switch(this.phase) {
      case 'right': case 'back':
        if(this.held){
          this.velocity=Math.min(railSpeed,this.velocity+DT*1.35);
          if(this.phase==='right')this.x=Math.min(this.endX,this.x+DT*this.velocity);
          else this.z=Math.max(this.endZ,this.z-DT*this.velocity);
          if((this.phase==='right'?this.x===this.endX:this.z===this.endZ))this.release();
        }
        break;
      case 'open':
        this.drive(rest+(openAngle-rest)*ease(t/.4));
        if(t>=.48)this.go('lower');
        break;
      case 'lower': {
        // A pressure switch trips under sustained resistance. One fleeting ear contact can slide past.
        const load=this.lastContact,headY=this.head.translation().y;
        this.#stalled=clamp(this.#stalled+(load>3.4*span**2?1:-1),0,5);
        const limit=.183*span;
        // Run the clear part of the taller stroke faster, then slow down
        // before the pads meet the pile. Keep the same pressure cutoff.
        const down=.238+.072*ease((this.y-.505)/.14);
        this.velocity=Math.min(down,this.velocity+1.6*DT,Math.sqrt(3*Math.max(0,this.y-limit)));
        if(this.#stalled>=3||headY-this.y>.0075*span||this.y<=limit+.0001||t>(home.y-limit)/.238+.45){
          this.y=Math.max(limit,headY-.0012*span);
          this.go('close');
          this.impact={x:this.x,z:this.z,force:.55};
          this.impacts++;
        } else this.y=Math.max(limit,this.y-this.velocity*DT);
        break;
      }
      case 'close':
        this.drive(openAngle+(close-openAngle)*ease((t-.125)/.58));
        if(t>=.85)this.go('lift');
        break;
      case 'lift':
        // Ease into the load before running the cable at full speed.
        const cruise=.215+.065*ease((this.y-.475)/.17);
        this.velocity=Math.min(.033+(cruise-.033)*ease((t-.09)/.29),this.velocity+DT*1.05,Math.sqrt(2.25*Math.max(0,home.y-this.y)));
        this.y=Math.min(home.y,this.y+this.velocity*DT);
        if(this.y>=home.y-.00005){this.y=home.y;this.go('return');}
        break;
      case 'return':{
        // Both belts brake together. Integrate a trapezoidal speed profile with a 200 ms ramp.
        const duration=this.#travel, a=.20, u=clamp(t-.12,0,duration);
        const f=(u<a ? .5*u*u/a : u<duration-a ? u-.5*a : duration-a-.5*(duration-u)**2/a)/(duration-a);
        this.x=this.#rx+(home.x-this.#rx)*f; this.z=this.#rz+(home.z-this.#rz)*f;
        if(t>=duration+.31){this.x=home.x;this.z=home.z;this.go('release');}
        break;
      }
      case 'release':
        this.drive(close+(openAngle-close)*ease(t/.39));
        if(t>=.74)this.go('reset');
        break;
      case 'reset':
        this.drive(openAngle+(rest-openAngle)*ease(t/.46));
        if(t>=.6){this.lastPeak=this.maxHeight;this.go(this.remaining?'right':'empty');}
        break;
      case 'empty':break;
    }
  }
  private atRest(){
    if(this.held||(!this.ready&&this.phase!=='empty')||this.elapsed<2.8){
      this.#rest=undefined;
      return false;
    }
    if(this.dolls.every(d=>!d.active||d.body.isSleeping()))return true;
    // Tiny contact corrections in a dense heap can keep its entire island
    // awake. Only between credits, check the actual travel of the fabric.
    if(this.phase!=='right'||!this.plays||this.lastContact>0){
      this.#rest=undefined;
      return false;
    }
    if(!this.#rest){
      const poses=this.dolls.map(({body})=>({p:body.translation(),q:body.rotation()}));
      this.#rest={poses,start:this.time,next:this.time+.1};
      return false;
    }
    const sample=this.#rest;
    if(this.time<sample.next)return false;
    sample.next=this.time+.1;
    for(const [i,d] of this.dolls.entries()){
      if(!d.active)continue;
      const p=d.body.translation(),q=d.body.rotation(),{p:r,q:s}=sample.poses[i];
      const dot=q.x*s.x+q.y*s.y+q.z*s.z+q.w*s.w;
      // Approximate travel at an ear tip by the chord of its rotation.
      const turn=1.1*prizes[d.kind].length*d.scale*.001*Math.sqrt(Math.max(0,1-dot*dot));
      const slide=Math.hypot(p.x-r.x,p.y-r.y,p.z-r.z);
      if(this.inside(p)||slide+turn>.0025){
        this.#rest=undefined;
        return false;
      }
    }
    // All pieces have moved less than one layer of nap for a full second.
    // Rapier wakes them again on contact, preserving the exact resting poses.
    if(this.time-sample.start<1)return false;
    for(const d of this.dolls)if(d.active)d.body.sleep();
    this.#rest=undefined;
    return true;
  }
  step() {
    const a=this.x,b=this.y,c=this.z;
    this.elapsed+=DT; this.time+=DT;
    this.advance();
    this.vx=(this.x-a)/DT; this.vy=(this.y-b)/DT; this.vz=(this.z-c)/DT;
    if(this.atRest())return;
    this.motors();
    this.#guide.advance(this.head,DT,this.scale,a,b,c,this.vx,this.vy,this.vz,this.#batting.reaction);
    this.world.step();
    this.lastContact=this.#batting.advance(this.world,this.#contactBodies);
    for(const [id,doll] of this.dolls.entries()){
      if(!doll.active||doll.body.isSleeping())continue;
      const p=doll.body.translation();
      const speed=doll.body.linvel().y;
      if(doll.fall<-.48&&speed>doll.fall+.35){
        doll.hit=Math.min(1,-doll.fall*.52);
        this.impact={x:p.x,z:p.z,force:doll.hit};
        this.impacts++;
      }
      doll.hit*=.91;
      doll.fall=speed;
      if(this.powered)this.maxHeight=Math.max(p.y,this.maxHeight);
      if(p.y<-.135 && this.inside(p)){
        doll.active=false; doll.body.setEnabled(false);
        this.wins.push({id,kind:doll.kind,scale:doll.scale,mass:doll.mass});
        this.lastWin=this.time;
        if(!this.remaining&&this.ready){this.held=false;this.go('empty');}
      }
    }
  }
  inside(p:Vector) {
    return p.x<field.lipX && p.x> -field.side && p.z>field.lipZ && p.z<field.front;
  }
  dispose(){this.world.free();}
}
