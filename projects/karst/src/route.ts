// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Horizontal coordinates are east and downstream in metres. The WebGL view uses -s for z.
export type Point = [number, number, number];
export type Fall = [number, number, number, number, number, number, number];
export interface Survey {
  path: Point[];
  grid: [number, number, number, number, number];
  roots: Point[];
  ferns: [number, number, number, number][];
  weeds: [number, number, number, number][];
  drips: Point[];
  larvae: Point[];
  falls: Fall[];
  eyes: [number, number, number, number][];
  pools: Point[][];
}
export const stops = [0, 68, 112, 156, 200];
// Side trips start in the same navigable volume as the trail. Horizontal
// placement is still on the axis, so visitors can swim away in either direction.
export type Observation = {s:number; yaw:number; pitch:number; rise:number};
export const observations:Observation[]=[
  {s:15,yaw:0,pitch:-.24,rise:-2.9},
  {s:74,yaw:.225,pitch:-.15,rise:.48},
  {s:122,yaw:-.15,pitch:-.33,rise:0},
  {s:165,yaw:.04,pitch:.556,rise:1.68},
  {s:202.7,yaw:-.29,pitch:.012,rise:0},
];
export const last = 230;
export const clamp = (v: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
export const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
export const ease = (a: number, b: number, v: number) => {
  const u = clamp((v-a) / (b-a));
  return u*u*(3-2*u);
};
// Stable per contact, independent of frame rate. Use separate channels for
// length, pressure and placement so each foot doesn't repeat a fixed pattern.
export function stepSample(index:number,channel:number){
  let h=Math.imul(index+1,0x9e3779b1)^Math.imul(channel+1,0x85ebca77);
  h=Math.imul(h^(h>>>16),0x7feb352d);
  h=Math.imul(h^(h>>>15),0x846ca68b);
  return ((h^(h>>>16))>>>0)/4294967296;
}
export const water = (s: number) => s < 96 ? 0 : -16;
// Walking down the slope naturally changes ankle-deep water into a
// waist-deep crossing. Round off the change in slope at buoyancy.
const afloat = .78;
function eyeHeight(standing:number,level:number){
  const blend = Math.max(0,.32-Math.abs(standing-level));
  return Math.max(standing,level)+blend*blend/1.28;
}
const boundaries = [53, 100, 150, 191];
export function chamber(s: number) { return boundaries.reduce((n, v) => n + Number(s >= v), 0); }
export function random(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

/** Centimetres to the highest obstacle below and the lowest one above a visitor.
 * The grid is swept against the same final meshes as the ambient bake. */
export class Passage {
  readonly survey: Survey;
  private map: Int16Array;
  constructor(survey: Survey, map: Int16Array) {
    this.survey = survey; this.map = map;
    const [cols, rows] = survey.grid;
    if (map.length !== cols * rows * 4) throw Error('Incomplete survey');
    for (let y = 0; y < rows*2; y++) for (let x = 1; x < cols; x++) {
      const i = (y * cols + x) * 2;
      map[i] += map[i-2];
      map[i+1] += map[i-1];
    }
  }
  axis(s: number, i = 1): number {
    const p = this.survey.path;
    const v = clamp((s-p[0][0]) / (p[1][0]-p[0][0]), 0, p.length-1);
    const j = Math.min(p.length - 2, Math.floor(v));
    return lerp(p[j][i], p[j+1][i], v-j);
  }
  at(x: number, s: number, layer = 0): number {
    return this.habitat(x,s,layer+this.map.length/2);
  }
  /** The first half stores the animal paths' bed. The second includes
   * a continuous envelope around every surface for free camera motion. */
  habitat(x: number, s: number, layer = 0): number {
    const [cols, rows, left, start, step] = this.survey.grid;
    const u = clamp((x-left)/step, 0, cols-1.01);
    const v = clamp((s-start)/step, 0, rows-1.01);
    const a = Math.floor(u), b = Math.floor(v);
    const i = 2*(b*cols+a)+layer, j = i+2*cols, m = this.map;
    return lerp(lerp(m[i], m[i+2], u-a), lerp(m[j], m[j+2], u-a), v-b)*.01;
  }
  height(s: number) {
    const base = this.axis(s, 2);
    // Dip into the last siphon and come up amongst the last columns.
    const dive = ease(190, 202, s) * (1-ease(211, 222, s));
    return eyeHeight(base+1.63, water(s)+afloat-3.75*dive);
  }
}

// Yaw and elevation of the camera on the guided route. Interpolating angles
// separately from eye position lets the viewer look back at the passing falls.
const headings = [
  [-6, 0, .04], [0, .018, .166], [9, .07, .18], [18, .24, .26], [27, .91, .15],
  [30, 1.05, .18], [39, .18, .08], [49, .45, .04], [55, .24, .035],
  [60, -.20, .18], [67, -.39, .29], [70, -.24, .17], [75, .39, -.33], [81, -.35, .10], [86, -.50, -.12],
  [96, -.26, -.09], [103, .04, -.14], [108, -.16, -.29], [115, -.38, -.125],
  [121, -.74, -.245], [127, -1.32, .32], [131, -1.53, .34], [139, .03, .18], [142, .02, .13],
  [149, -.13, .035], [156, -.34, .14], [164, -.23, .22], [171, -.42, .28],
  [181, -.49, .02], [188, -.38, -.16], [195, -.04, -.23], [201, .34, .06],
  [211, .52, .23], [221, .22, .19], [226, .09, .16], [230, -.08, .22],
];
// Shape-preserving cubic interpolation with flat extrema.
function pose(s: number, axis: number, looks:number[][]=headings) {
  let i = 0;
  while (i+2 < looks.length && s > looks[i+1][0]) i++;
  const a = looks[i], b = looks[i+1], h = b[0]-a[0];
  const tangent = (j: number) => {
    if (j === 0 || j >= looks.length - 1) return 0;
    const p = looks[j-1], q = looks[j], r = looks[j+1];
    const v = (q[axis]-p[axis])/(q[0]-p[0]), w = (r[axis]-q[axis])/(r[0]-q[0]);
    return v*w > 0 ? 2*v*w/(v+w) : 0;
  };
  const t = clamp((s-a[0])/h), f = t*t*(3-2*t);
  return lerp(a[axis], b[axis], f) + t*(1-t)*h*((1-t)*tangent(i)-t*tangent(i+1));
}

// Lateral waypoints in metres. Both ends of each line meet the trunk.
export const branches = [
[[0,0],[6,1.15],[11,1.65],[16,3.05],[22,5.04],[24,5.49],[28,7.3],[30,6.42],[34,1.1],[37,0]],
[[38,0],[42,-3.3],[44,-4.7],[44.7,-5.75],[45.4,-6.92],[46.5,-7.43],[47.4,-7.31],[48.5,-4.35],[50,-1.38],[53,-1.1],[57,0]],
[[59,0],[62,-1.85],[67,-1.06],[73,-2.32],[77,-1.46],[81,0]],
[[82,0],[85,1.25],[89,1.02],[94,1.29],[97,0]],
[[99,0],[104,1.16],[110,3.25],[114,2.31],[119,0]],
[[120,0],[124,-2.55],[128,-5.96],[132,-4.97],[137,-3.26],[142,0]],
[[145,0],[150,2.83],[155,1.65],[160,1.81],[163,2.29],[166,4.5],[171,2.25],[174,0],[178,-2.25],[183,-1.25],[187,0]],
[[188,0],[190,2.21],[192,4.32],[192.9,6.38],[193.5,7.86],[194.8,7.94],[196.8,7.7],[198,6.51],[202,0]],
[[204,0],[208,-3.05],[211,-2.36],[216,0]],
[[216,0],[218,-2.25],[219.9,-5.78],[220.7,-6.51],[221.4,-7.1],[222.3,-8.44],[224,-8.55],[226,-5.06],[228,-2.85],[230,0]]];
export const spurs=[37,81,142,187,230];
export function bank(s:number){
  const path=branches.find(a=>s>=a[0][0] && s<=a[a.length-1][0]);
  return path ? pose(s,1,path):0;
}
export interface Input {side:number; ahead:number; rise:number; fast:boolean}
export class Explorer {
  x = 0; s = 0; y = 0; yaw = 0; pitch = 0;
  tour = false;
  pace = 1;
  circuit=false;
  returning=false;
  laps=0;
  private turn=0;
  get turning(){return this.turn>0;}
  lane(s:number){return this.passage.axis(s)+(this.returning?bank(s):0);}
  private heading(s:number){
    if(!this.returning)return pose(s,1);
    const a=Math.max(0,s-3.65), b=Math.min(last,s+1.35);
    // Look along the return bank, occasionally looking into the falls.
    return Math.PI+Math.atan2(this.lane(b)-this.lane(a),b-a)
      +.63*Math.exp(-(((s-132)/5)**2))-.68*Math.exp(-(((s-31)/5)**2));
  }
  private incline(s:number){
    if(!this.returning){
      // Once the flock has passed, look through the ripples at the shoal.
      const glance=ease(7.6,12.4,s)*(1-ease(13.7,18.6,s));
      return pose(s,2)-(this.circuit?.74*glance:0);
    }
    return .08+.48*Math.atan2(this.passage.height(s-3)-this.passage.height(s),3)
      +.21*Math.exp(-(((s-168)/8)**2));
  }
  enterBank(s:number){
    this.visit(s);
    this.returning=true;
    this.x=this.lane(s);
    this.yaw=this.heading(s);
    this.pitch=this.incline(s);
    this.lift=this.y-this.surface(this.x,s);
    this.tour=true;
  }
  private turnAround(dt:number){
    this.turn+=dt*this.pace;
    const a=ease(.25,5.6,this.turn);
    const end=this.returning;
    const from=this.heading(this.s), up=this.incline(this.s);
    this.returning=!end;
    const to=this.heading(this.s), down=this.incline(this.s);
    const angle=to-from;
    this.yaw=from+a*Math.atan2(Math.sin(angle),Math.cos(angle))+this.ox;
    this.pitch=clamp(lerp(up,down,a)+.17*Math.sin(Math.PI*a)+this.oy,-1.49,1.49);
    this.gait(dt,0,0);
    if(this.turn<5.65)this.returning=end;
    else {
      this.turn=this.glide=0;
      if(end)this.laps++;
    }
  }
  // The camera moves relative to the collision capsule. Step phase follows
  // actual distance so hitting a wall or moving straight up never bobs.
  private stride = 0;
  private weight = 0;
  private glide = 0;
  get sway(){ return Math.sin(Math.PI*this.stride)*.017*this.weight; }
  get bob(){ return -Math.cos(2*Math.PI*this.stride)*.021*this.weight; }
  get footfall(){ return Math.floor(this.stride); }
  private gait(dt:number,dx:number,ds:number){
    const travel=Math.hypot(dx,ds);
    const above=this.y-water(this.s);
    const dry=ease(.72,1.59,above);
    const amount=ease(.18,1.15,travel/dt)*ease(.04,.66,above)*(.38+.62*dry);
    this.weight=lerp(this.weight,amount,1-Math.exp(-10*dt));
    if(this.weight<.001)this.weight=0;
    // A submerged foot lifts through the water for a little longer. Vary
    // the length of each step, without changing the camera's travel speed.
    const n=this.footfall;
    const variation=.72*(stepSample(n,0)*2-1)+.28*(stepSample(n>>1,1)*2-1);
    const span=(.75+.07*dry+.43*ease(1.75,3.55,travel/dt))*(1+variation*(.21-.15*dry));
    this.stride+=travel/span;
  }
  private vx = 0;
  private vs = 0;
  private lift = 0;
  private scroll = 0;
  private ox = 0;
  private oy = 0;
  private looking = 0;
  readonly passage: Passage;
  constructor(passage: Passage) { this.passage = passage; this.visit(0); }
  get submerged() { return this.y < water(this.s); }
  get moving() { return Math.hypot(this.vx, this.vs) > .04 || Math.abs(this.scroll) > .01 || this.tour; }
  look(dx: number, dy: number) {
    const oldPitch=this.pitch;
    this.yaw += dx;
    this.pitch = clamp(this.pitch + dy, -1.49, 1.49);
    if(this.turning){
      this.ox+=dx;this.oy+=this.pitch-oldPitch;this.looking=1;
      return;
    }
    const difference=this.yaw-this.heading(this.s);
    this.ox = Math.atan2(Math.sin(difference),Math.cos(difference));
    this.oy = this.pitch - this.incline(this.s);
    this.looking=2.6;
  }
  visit(s: number) {
    this.returning=false;this.turn=0;
    this.s = clamp(s, 0, last);
    this.x = this.passage.axis(this.s);
    this.y = this.passage.height(this.s);
    this.yaw = pose(this.s,1);
    this.pitch = this.incline(this.s);
    this.weight = this.stride = this.glide = 0;
    this.vx = this.vs = this.ox = this.oy = this.scroll = this.looking = 0;
    this.lift = this.y - this.surface(this.x,this.s);
  }
  // Sampling a filmed path must not restart the step on every frame.
  track(s:number,dt:number){
    const {stride,weight,x,s:previous}=this;
    this.visit(s);
    if(dt>0){
      this.stride=stride;
      this.weight=weight;
      this.gait(dt,this.x-x,this.s-previous);
    }
  }
  observe(place:Observation) {
    this.visit(place.s);
    this.look(place.yaw,place.pitch);
    this.tour=false;
    this.y=clamp(this.y+place.rise,this.passage.at(this.x,this.s)+.52,this.passage.at(this.x,this.s,1)-.4);
    this.lift = this.y - this.surface(this.x,this.s);
  }
  private resume() {
    const {yaw,pitch,returning}=this;
    if(returning)this.enterBank(this.s);
    else this.visit(this.s);
    this.look(yaw-this.yaw,pitch-this.pitch);
    this.looking=0;
  }
  guide(on: boolean) {
    if(on && !this.tour){
      if(!this.circuit && this.s>=last-.1)this.visit(0);
      else this.resume();
    }
    this.tour = on;
    if(!on)this.turn=0;
  }
  wheel(amount: number) {
    if (Math.abs(this.scroll) <= .01) this.resume();
    this.tour = false;
    this.scroll = clamp(this.scroll + (this.returning?-amount:amount), -6, 6);
  }
  private surface(x:number, s:number) {
    return eyeHeight(this.passage.at(x,s)+1.56, water(s)+afloat);
  }
  private canMove(x: number, s: number) {
    if (s < -5.5 || s > 234) return false;
    const low = this.passage.at(x,s), high = this.passage.at(x,s,1);
    return high-low > 1.28 && low < this.y-.38 && high > this.y+.26 &&
      low <= Math.max(this.passage.at(this.x,this.s), water(this.s))+.44;
  }
  update(dt: number, input: Input) {
    // Do not skip collision cells, even with Shift held and a slow frame.
    if (dt > .018) {
      const count = Math.ceil(dt/.018);
      for (let i=0; i<count; i++) this.update(dt/count,input);
      return;
    }
    const {ahead, side, rise, fast} = input;
    const oldX=this.x, oldS=this.s;
    const resistance=lerp(.72,1,ease(.0,1.63,this.y-water(this.s)));
    if (ahead || side || rise) { this.tour = false; this.scroll = this.turn = 0; }
    if(this.tour && this.turning){this.turnAround(dt);return;}
    if (this.tour || Math.abs(this.scroll) > .01) {
      const s = this.s;
      const slope = Math.hypot((this.lane(s+.13)-this.lane(s-.13))/.26,
        this.passage.height(s+.5)-this.passage.height(s-.5));
      const grade = Math.hypot(1.,slope);
      const target = this.tour ? (this.returning?-1:1)*1.58*this.pace*resistance : clamp(this.scroll*4.4*grade,-3.8,3.8);
      this.glide=lerp(this.glide,target,1-Math.exp(-10*dt));
      const delta=this.glide*dt/grade;
      const step=this.tour ? delta : clamp(delta,Math.min(0,this.scroll),Math.max(0,this.scroll));
      this.s = clamp(this.s+step, 0, last);
      this.scroll = this.tour ? 0 : this.scroll-step;
      this.x = this.lane(this.s);
      this.y = this.passage.height(this.s);
      if(this.tour){
        this.looking-=dt;
        const pull=1-Math.exp(-dt*2.24*ease(0,.7,-this.looking));
        this.ox-=this.ox*pull;
        this.oy-=this.oy*pull;
      }
      this.yaw = this.heading(this.s) + this.ox;
      this.pitch = clamp(this.incline(this.s) + this.oy, -1.49,1.49);
      this.lift = this.y - this.surface(this.x,this.s);
      this.gait(dt,this.x-oldX,this.s-oldS);
      if(this.tour && (this.returning ? this.s<=0 : this.s>=last)){
        if(this.circuit)this.turn=.001;
        else this.tour=false;
      }
      return;
    }
    const speed = (fast ? 3.55 : 1.62)*resistance/Math.max(1,Math.hypot(ahead,side));
    const c = Math.cos(this.yaw), b = Math.sin(this.yaw), k = 1-Math.exp(-9*dt);
    this.vx = lerp(this.vx,(ahead*b+side*c)*speed,k);
    this.vs = lerp(this.vs,(ahead*c-side*b)*speed,k);
    if(Math.abs(this.vx)<.0005)this.vx=0;
    if(Math.abs(this.vs)<.0005)this.vs=0;
    const x = this.x+this.vx*dt, s = this.s+this.vs*dt;
    if (this.canMove(x,this.s)) this.x = x;
    if (this.canMove(this.x,s)) this.s = s;
    const floor = this.passage.at(this.x,this.s)+.52;
    const ceil = this.passage.at(this.x,this.s,1)-.4;
    const base = this.surface(this.x,this.s);
    this.lift = clamp(this.lift + rise * dt * (fast ? 3.2 : 1.65),floor-base,ceil-base);
    const change=(base+this.lift-this.y)*(1-Math.exp(-9*dt));
    const limit=dt*(fast?4:2.25);
    this.y = clamp(this.y+clamp(change,-limit,limit),floor,ceil);
    this.gait(dt,this.x-oldX,this.s-oldS);
    if(Math.abs(this.y-base-this.lift)<.0001)this.y=base+this.lift;
  }
}
