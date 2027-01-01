// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import type {Districts} from './districts.ts';
import {Wind} from '../runtime/wind.ts';
import {strideLength} from './stride.ts';
import {random} from '../../../projects/fog-mountain/src/land.ts';
import {clamp, isLake, radians, smooth, wrap, type Ground} from './relief.ts';
import {planRun} from './runout.ts';
import {vesselContact} from './routes.ts';

export const sites = [
  {name:'브리엔츠호', region:'하더그라트 능선', x:-2900, z:-7480, bearing:178, clearance:29},
  {name:'로트호른', region:'브리엔츠 동쪽 봉우리', x:6370, z:-12910, bearing:213, clearance:62},
  {name:'그린델발트', region:'피르스트와 아이거 북벽', x:6930, z:1510, bearing:191, clearance:145},
  {name:'인터라켄', region:'호숫가 착륙 연습', x:-5110, z:-2500, bearing:245, clearance:130},
  {name:'브리엔츠호 수면', region:'이젤트발트 저공 비행', x:650, z:-6150, bearing:218, clearance:102},
] as const;
export const ferryIndex=sites.length;
export const courses=[...sites,{name:'여객선 곁의 노을',region:'브리엔츠호 저공 비행'}] as const;
export const SETTLE_SECONDS=7.5;
export const SEAT_ENTRY=.58;
// Drag builds as the legs and then the harness enter the lake. Integrate
// (1 + k*t) exp(-k*t) so the first frame retains the incoming velocity.
const waterDrag=3.35;
function waterTravel(t:number){
  const q=waterDrag*t;
  return (2-(2+q)*Math.exp(-q))/waterDrag;
}
// Small open aprons in the local 2 m survey. Measured down the run
// the first 12 m fall by 3.05, 6.26 and 5.93 m respectively.
export const runs=[
  {x:-2852,z:-7577,bearing:165},{x:6202,z:-12956,bearing:213},{x:6879,z:1453,bearing:191},
];
export const meadowCentre={x:-6136,z:-2180};
export const STEP = 1/120, TRIM = 10.5;
export type Control = {turn: number; bar: number};
export type End = 'landed' | 'hard' | 'roof' | 'trees' | 'vessel' | 'lake' | 'boundary';
export type Column = {x:number; z:number; radius:number; base:number; strength:number};
const ease = (rate: number, dt: number) => 1 - Math.exp(-dt*rate);

function risingAir(terrain: Ground,runIndex:number) {
  const cells: Column[] = [], rand = random(237);
  function add(x: number, z: number, radius: number, strength: number) {
    cells.push({x,z,base:terrain.height(x,z),radius,strength});
  }
  // A few thermals are within gliding distance of the starts. The eagles
  // circle over these same locations. Other columns rise off sunlit spurs.
  for (const [i,site] of sites.slice(0,3).entries()) {
    const p=runIndex===i?runs[i]:site;
    const d = p.bearing * radians;
    add(p.x + Math.sin(d)*300 + 65, p.z - Math.cos(d)*300, 128, 3.6);
  }
  for (let z = -17000; z < 16000; z += 1450) for (let x = -17000; x < 17000; x += 1450) {
    const a = x + rand()*1300, b = z + rand()*1300;
    const slope = terrain.slope(a,b,95);
    if (terrain.height(a,b)<720 || slope.x*.8 - slope.z*.4 < -.05) continue;
    if (cells.some(p => Math.hypot(p.x-a,p.z-b) < 450)) continue;
    add(a,b,90 + rand()*140,2.1 + rand()*2.5);
  }
  return cells;
}

export class Flight {
  readonly ground: Ground;
  readonly wind = new Wind(2.4,-1.06,.36);
  readonly columns: Column[];
  readonly site: number;
  readonly towns?: Districts;
  readonly fromGround:boolean;
  launchedAt=-Infinity;
  strides=0;
  get onFoot(){return this.launchedAt===Infinity}
  x: number;
  y: number;
  z: number;
  heading: number;
  airspeed = TRIM;
  groundspeed = TRIM;
  roll = 0;
  rollRate = 0;
  pitch = 0;
  turn = 0;
  steer = 0;
  bar = 0;
  brakeHold = 0;
  vario = -1.05;
  lift = 0;
  windX = 0;
  windZ = 0;
  time = 0;
  private joinedAt = 0;
  get elapsed(){return (this.contact?.time??this.time)-this.joinedAt}
  get byFerry(){return this.joinedAt>0}
  get course(){return this.byFerry?ferryIndex:this.site}
  contact?:{time:number;x:number;y:number;z:number;vx:number;vz:number;heading:number};
  runOut?:ReturnType<typeof planRun>;
  groundTravel=0;
  private waterLimit=2/waterDrag;
  get seatTravel(){return Math.min(this.waterLimit,waterTravel(SEAT_ENTRY))}
  settleTime=0;
  get waterTime(){return this.end==='lake'?this.settleTime:0}
  get landTime(){return this.end==='landed'||this.end==='hard'?this.settleTime:0}
  get settleDuration(){return Math.max(SETTLE_SECONDS,(this.runOut?.duration??0)+3)}
  get settling(){return !!this.contact&&this.settleTime<this.settleDuration}
  // Retain pressure over the runner until the last few steps.
  get wingTime(){return Math.max(0,this.landTime-Math.max(0,(this.runOut?.duration??0)-4.25))}

  // The log stops at contact. Integrate water drag analytically so the
  // distance to rest is independent of frame rate and playback speed.
  settle(seconds:number){
    const hit=this.contact;
    if(!hit||!this.settling)return;
    const dt=Math.min(seconds,this.settleDuration-this.settleTime);
    const t=this.settleTime+=dt;
    this.time=hit.time+t;
    this.wind.update(dt);
    const initial=Math.hypot(hit.vx,hit.vz);
    if(!this.runOut){
      const travel=Math.min(this.waterLimit,waterTravel(t));
      this.x=hit.x+hit.vx*travel;
      this.z=hit.z+hit.vz*travel;
      this.groundspeed=travel>=this.waterLimit?0:initial*(1+waterDrag*t)*Math.exp(-waterDrag*t);
      this.clearance=1.2-.96*smooth(0,.84,t)+.16*smooth(.84,1.34,t)+.055*Math.sin(6*t)*smooth(.8,1.26,t);
      this.y=hit.y+this.clearance;
    }else{
      const {speed,distance,strides}=this.runOut.sample(t);
      this.groundspeed=speed;
      this.groundTravel=distance;
      this.strides=strides;
      this.x=hit.x+hit.vx*distance/Math.max(.001,initial);
      this.z=hit.z+hit.vz*distance/Math.max(.001,initial);
      this.heading=hit.heading+wrap(Math.atan2(hit.vx,-hit.vz)-hit.heading)*smooth(0,.42,t);
      const compression=this.end==='hard'?.24:.115;
      this.clearance=1.2-.29*smooth(0,.175,t)-compression*smooth(.1,.27,t)*(1-smooth(.27,.61,t))
        +(.075*(1-smooth(1.4,4.8,speed))+.07*(1-smooth(0,1.4,speed)))*smooth(.3,.85,t);
      this.y=this.ground.height(this.x,this.z)+this.clearance;
    }
    const decay=Math.exp(-3*dt);
    this.airspeed*=decay;this.vario*=decay;
    this.pitch*=decay;this.roll*=decay;this.steer*=decay;this.bar*=decay;this.brakeHold*=decay;
  }
  distance = 0;
  gain = 0;
  clearance: number;
  end: End | null = null;

  /** Enter the final approach on the lake. Wind, boat positions and the
   * wing keep their phase. Only the pilot's log starts at the new entry. */
  static besideFerry(ground:Ground,towns?:Districts){
    const f=new Flight(ground,4,towns);
    const controls={turn:0,bar:0};
    for(let i=0;i<78/STEP;i++)f.step(controls);
    f.joinedAt=f.time;
    f.distance=f.gain=0;
    return f;
  }

  constructor(ground: Ground, site = 0,towns?:Districts,run=false) {
    this.towns=towns;
    this.ground = ground;
    this.site = site;
    this.fromGround=run&&!!runs[site];
    this.columns = risingAir(ground,this.fromGround?site:-1);
    const start = sites[site];
    const origin=this.fromGround?runs[site]:start;
    this.x=origin.x;
    this.z=origin.z;
    this.heading = origin.bearing * radians;
    this.clearance = this.fromGround?.878:start.clearance;
    this.y = ground.height(this.x,this.z) + this.clearance;
    this.weather(0);
    this.groundspeed=Math.hypot(Math.sin(this.heading)*TRIM+this.windX,-Math.cos(this.heading)*TRIM+this.windZ);
    if(this.fromGround){
      this.launchedAt=Infinity;
      this.groundspeed=this.vario=0;
      this.airspeed=Math.hypot(this.windX,this.windZ);
    }
  }

  /** Thermals tilt downwind. Birds and the variometer
   * follow the same core, including the effect of gaining height. */
  centre(cell:Column,y=this.y) {
    const flow=this.wind.uniforms.uWind.value;
    const drift=Math.max(0,y-cell.base)*.155;
    return {x:cell.x+flow.x*drift,z:cell.z+flow.y*drift};
  }

  private weather(dt: number) {
    const {x,z,y,time,wind} = this;
    wind.heading = -1.06 + .24*Math.sin(time*.042) + .12*Math.cos(time*.11);
    wind.speed = 2.1 + .43*Math.sin(time*.19) + .42*Math.sin(time*.063) + .00032*(y-1050);
    wind.update(dt);
    const flow = wind.uniforms.uWind.value, velocity = wind.now * wind.gust(x,z);
    this.windX = flow.x * velocity;
    this.windZ = flow.y * velocity;
    // Windward deflection decays with height. A ringing sink surrounds
    // the rising core of heated air, which leans downwind with altitude.
    const slope = this.ground.slope(x,z,65);
    const ridge = (slope.x*this.windX + slope.z*this.windZ) / Math.hypot(1,slope.x,slope.z);
    let air = clamp(ridge, -.85, 2.75) * Math.exp(-this.clearance/216);
    for (const cell of this.columns) {
      if (Math.abs(cell.x-x)>950 || Math.abs(cell.z-z)>950 || y<cell.base) continue;
      const height = y - cell.base;
      const centre=this.centre(cell);
      const dx=centre.x-x,dz=centre.z-z;
      const q = (dx*dx + dz*dz) / (cell.radius + height*.05)**2;
      if (q > 10) continue;
      const core = Math.exp(-1.15*q) - .17*Math.exp(-.29*q);
      air += cell.strength * core * smooth(0,80,height) * smooth(3550,2750,y);
    }
    air += .18*Math.sin(x*.009 + time*.22) + .12*Math.sin(z*.019 - time*.41);
    this.lift = air * smooth(2,26,this.clearance);
  }

  // A forward run under an already inflated wing. Both feet follow
  // the sampled slope until sufficient relative airspeed unloads them.
  private run(dt:number){
    const sx=Math.sin(this.heading),sz=-Math.cos(this.heading);
    const slope=this.ground.slope(this.x,this.z,3);
    const fall=clamp(-slope.x*sx-slope.z*sz,0,.7);
    this.groundspeed+=dt*(2.23+fall*1.8)*(1-.26*smooth(4,7,this.groundspeed));
    this.airspeed=Math.hypot(this.groundspeed*sx-this.windX,this.groundspeed*sz-this.windZ);
    const travel=dt*this.groundspeed;
    this.distance+=travel;
    this.strides+=travel/strideLength(this.groundspeed);
    this.x+=sx*travel;
    this.z+=sz*travel;
    this.clearance=.878+.084*smooth(4,8,this.distance);
    this.y=this.ground.height(this.x,this.z)+this.clearance;
    this.vario=-fall*this.groundspeed;
    if(this.distance>=7.6&&this.airspeed>=7.45){
      this.launchedAt=this.time;
      this.vario=-.43;
    }
  }

  /** Coordinates are metres, angles radians clockwise from north. Each
   * input is signed. Positive turn pulls the right toggle, positive bar
   * extends the speed system. Negative bar pulls both toggles. */
  step(input: Control, dt = STEP) {
    if (this.end) return;
    this.time += dt;
    this.weather(dt);
    if(this.onFoot){this.run(dt);return}
    const airborne=smooth(.08,1.9,this.time-this.launchedAt);
    this.steer += (input.turn-this.steer)*ease(4.5,dt);
    this.bar += (input.bar-this.bar)*ease(3.9,dt);
    const brake = Math.max(0,-this.bar), bar = Math.max(0,this.bar);
    // Let the initial flare through, then damp passive oscillation under
    // sustained braking. Keep intentional turn input independent of gusts.
    this.brakeHold+=(smooth(.22,.96,brake)-this.brakeHold)*ease(3.1,dt);
    const buffeting = Math.sin(this.time*1.8+this.x*.01)*.011*(1+Math.abs(this.lift))*(1-.83*this.brakeHold);
    const targetBank = this.steer*(.58-.16*brake) + buffeting;
    this.rollRate += ((targetBank-this.roll)*12 - 4.6*this.rollRate)*dt;
    this.roll += this.rollRate*dt;
    // Coordinated turn, with the passenger lagging the wing. Additional
    // loading increases both trim speed and the rate of descent.
    const load = 1 / Math.cos(this.roll);
    const trim = (TRIM + 4.2*bar - 4.35*brake)*Math.sqrt(load);
    // Smoothed input approaches zero asymptotically after release.
    const acc = (trim - this.airspeed) * (.94 + .42*smooth(0,.25,brake));
    this.airspeed += acc * dt;
    this.turn += (9.81*Math.tan(this.roll)/this.airspeed-this.turn)*ease(4.2,dt);
    this.heading += this.turn*dt;
    const sink = (.96 + .029*(this.airspeed - 8.86)**2 + 1.53*brake**4) * load**1.7;
    // Trading speed for height gives a transient flare, never a sustained climb.
    const exchange = clamp(acc * this.airspeed / 9.81, -2.2, 3.7);
    this.vario += (this.lift - sink*(.32+.68*airborne) - exchange*.77*airborne - this.vario)*ease(3.4,dt);
    const pitchTarget=clamp(-exchange*(.095-.04*brake)-.055*bar+.078*brake,-.23,.24);
    this.pitch+=(pitchTarget-this.pitch)*ease(4-1.45*brake,dt);
    const vx = Math.sin(this.heading)*this.airspeed + this.windX;
    const vz = -Math.cos(this.heading)*this.airspeed + this.windZ;
    this.groundspeed = Math.hypot(vx,vz);
    this.distance += this.groundspeed*dt;
    this.gain += Math.max(this.vario,0)*dt;
    this.x += vx*dt; this.z += vz*dt; this.y += this.vario*dt;

    const h = this.ground.height(this.x,this.z);
    const approach = (this.clearance - (this.y-h))/dt;
    this.clearance = this.y-h;
    const trees = this.clearance < 13 ? this.ground.woods(this.x,this.z) : 0;
    if (Math.max(Math.abs(this.x),Math.abs(this.z)) > 18200) this.end = 'boundary';
    else if (vesselContact(this.x,this.y,this.z,this.time))this.end='vessel';
    else if (this.clearance < 62 && this.towns && this.y-1.2<this.towns.roof(this.x,this.z))this.end='roof';
    else if (this.clearance < 2 + trees*11 && trees>.5) {
      this.end = 'trees';
    } else if (this.clearance <= .79+.41*airborne) {
      this.clearance = 1.2;
      this.y = h + this.clearance;
      const slope = this.ground.slope(this.x,this.z);
      this.end = isLake(this.x,this.z,h) ? 'lake'
        : approach>2.65 || Math.abs(this.roll)>.38 || Math.hypot(slope.x,slope.z)>.35 || this.groundspeed>12
          ? 'hard' : 'landed';
      this.contact={time:this.time,x:this.x,y:h,z:this.z,vx,vz,heading:this.heading};
      if(this.end==='lake'){
        // A shallow entry beside a bank must not carry the pilot onto land.
        for(let i=1;i<=32;i++){
          const travel=this.waterLimit*i/32;
          const x=this.x+vx*travel,z=this.z+vz*travel;
          if(!isLake(x,z,this.ground.height(x,z))){
            this.waterLimit*= (i-1)/32;
            break;
          }
        }
      }else{
        let previous=h;
        this.runOut=planRun(this.groundspeed,this.end==='hard',distance=>{
          const x=this.x+vx*distance/this.groundspeed,z=this.z+vz*distance/this.groundspeed;
          const floor=this.ground.height(x,z);
          const clear=Math.abs(floor-previous)<=.15&&!isLake(x,z,floor)&&this.ground.woods(x,z)<=.5
            &&(!this.towns||this.towns.roof(x,z)<=floor);
          previous=floor;
          return clear;
        });
      }
      this.strides=0;
    }
  }
}
