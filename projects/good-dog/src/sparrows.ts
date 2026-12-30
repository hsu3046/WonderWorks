// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. https://www.aib.vote
// Two small flocks of tree sparrows. They hop with both feet, peck, look up, and leave together when the dog comes close.
import * as T from 'three';
import { caster, env, matter, MIRROR, mix, smooth, type Shadows } from './env';
import type { Land } from './land';
import { sparrowBody, sparrowWings } from './plumage';
import type { Perch, Solid } from './props';
import type { Stones } from './stones';

const TAU = Math.PI * 2, random = (seed: number) => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v)), ease = (rate: number, dt: number) => 1 - Math.exp(-rate * dt), turnTo = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

const POSE = /* glsl */`
in vec4 iAt,iTurn,iWing,iHead,iBody,iMore;   // place+size · turn · open,flap,lag,fan · yaw,pitch,roll,gape · pitch,lift,tuck,tail · foot, puff, blink
out vec3 vP,vN,vInk,vEdge;out vec4 vVane;
const vec3 HIP=vec3(0.,25.,-5.),NECK=vec3(0.,61.5,13.);
vec3 spin(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
/** Nose down by a. */
vec3 rx(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(p.x,p.y*c-p.z*s,p.y*s+p.z*c);}
vec3 ry(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(p.x*c+p.z*s,p.y,p.z*c-p.x*s);}
vec3 rz(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(p.x*c-p.y*s,p.x*s+p.y*c,p.z);}
vec3 trunk(vec3 p){return HIP+rx(p-HIP,iBody.x)+vec3(0.,iBody.y,0.);}
void place(vec3 p,vec3 n){float m=iAt.w*.001;vP=iAt.xyz+spin(iTurn,p*m);vN=spin(iTurn,n);gl_Position=clip(vP);}
`;
const BODY_V = POSE + /* glsl */`
in vec3 aInk,aEdge;in vec4 aVane,aBone;
void main(){
  vec3 p=position,n=normal;vInk=aInk;vEdge=aEdge;vVane=aVane;float k=aBone.x;
  if(k<5.||k>35.){
    float w=k>35.?1.:aBone.y;p+=n*iMore.y*(1.-w*.7)*smoothstep(18.,30.,p.y);vec3 q=p-NECK,m=n;
    if(k>35.)q=rx(q-vec3(0.,11.,20.),iHead.w)+vec3(0.,11.,20.);
    q=rz(rx(ry(rx(q,0.),0.),0.),0.);q=ry(rx(rz(q,iHead.z),iHead.y),iHead.x);m=ry(rx(rz(m,iHead.z),iHead.y),iHead.x);
    // A little of every turn already happens in the neck.
    p=trunk(mix(p,NECK+q,w));n=rx(mix(n,m,w),iBody.x);
  }else if(k<15.){
    p=ry(p,-aBone.y*(.05+.52*iWing.w));n=ry(n,-aBone.y*.1);float a=-.48+iBody.w;p=trunk(rx(p,a)+vec3(0.,25.5,-31.5));n=rx(n,a+iBody.x);
  }else{
    float s=aBone.z,u=iBody.z;vec3 hip=trunk(vec3(s*7.5,24.,-7.)),foot=mix(vec3(s*8.5,0.,1.5+iMore.x),trunk(vec3(s*5.5,17.5,-24.)),u);
    vec3 d=foot-hip;float l=clamp(length(d),4.,28.3);d/=max(length(d),1e-3);foot=hip+d*l;float x=(182.-225.+l*l)/(2.*l),h=sqrt(max(0.,182.-x*x));vec3 back=normalize(vec3(0.,d.z,-d.y)+vec3(0.,0.,1e-4)),heel=hip+d*x+back*h*mix(1.,-1.,0.);
    if(k<25.||k<30.5){vec3 a=k<25.?hip:heel,b=k<25.?heel:foot,e=normalize(b-a),q=normalize(cross(vec3(1.,0.,0.),e));n=normalize(vec3(1.,0.,0.)*normal.x+q*normal.z);p=mix(a,b,position.y)+vec3(position.x,0.,0.)+q*position.z;}
    else{float a=u*1.9;p=foot+rx(position*mix(vec3(1.),vec3(.35,1.,.8),u),a);n=rx(n,a);}
  }
  place(p,n);
}`;
const WING_V = POSE + /* glsl */`
in vec3 aHalf,aFull,aInk,aEdge,aOpen;in vec4 aFold,aVane;
void main(){
  float k=clamp(iWing.x,0.,1.),s=aFold.w;vec3 p=position*(1.-k)*(1.-2.*k)+aHalf*4.*k*(1.-k)+aFull*k*(2.*k-1.),n=normalize(mix(aFold.xyz,aOpen,k));
  // Swing about the shoulder. The tip follows later than the arm.
  float o=clamp((abs(p.x)-11.)/100.,0.,1.),a=(iWing.y+iWing.z*o*o)*k,c=cos(a),d=sin(a);vec2 e=p.yz-vec2(36.6,-3.6);float u=.4848*e.x+.8746*e.y,v=.8746*e.x-.4848*e.y-8.,x=s*p.x-11.;
  vec2 q=vec2(x*c-v*d,x*d+v*c);p=vec3(s*(q.x+11.),36.6+.4848*u+.8746*(q.y+8.),-3.6+.8746*u-.4848*(q.y+8.));
  float nv=.8746*n.y-.4848*n.z,nu=.4848*n.y+.8746*n.z,nx=s*n.x;vec2 m=vec2(nx*c-nv*d,nx*d+nv*c);n=vec3(s*m.x,.4848*nu+.8746*m.y,.8746*nu-.4848*m.y);
  vInk=aInk;vEdge=aEdge;vVane=aVane;place(trunk(p),rx(n,iBody.x));
}`;
/** The outline of a feather: 1 at the shaft, below 0 outside. */
const VANE = /* glsl */`
in vec3 vP,vN,vInk,vEdge;in vec4 vVane;
float width(float t,bool quill){return quill?sqrt(max(0.,1.-sq(max(0.,(t-.82)/.18))))*mix(.62,1.,smoothstep(0.,.3,t)):sqrt(max(0.,1.-pow(max(0.,(t-.42)/.58),2.2)))*mix(.6,1.,smoothstep(0.,.3,t));}
bool feather(){return vVane.z>.5&&vVane.z<5.5;}
`;
const FEATHER = VANE + /* glsl */`
void main(){
  vec3 v=normalize(cameraPosition-vP),n=normalize(vN),alb=vInk,thin=vec3(0.);float alpha=1.,rough=.74,f0=.03,k=vVane.z,top=step(0.,dot(n,v));if(top<.5)n=-n;
  if(feather()){
    bool quill=k>4.5;float u=vVane.x,t=vVane.y,a=abs(u),s=vVane.w,w=width(t,quill),e=w-a,r=a/max(w,.05);
    // Barbs run from the shaft to the edge. Where some of them part, the edge is ragged.
    float barb=t*(quill?64.:19.)-a*(quill?7.:3.6)+s*31.,one=hash12(vec2(floor(barb),floor(s*97.)+step(0.,u)*7.)),fine=1.-smoothstep(.25,.9,fwidth(barb));
    alpha=clamp((e+(one-.6)*(quill?.05:.24)*smoothstep(.1,.5,t))/max(fwidth(e),.004)+.5,0.,1.);if(alpha<.04)discard;
    if(k<1.5)alb=mix(mix(vInk*.62,vInk,smoothstep(.05,.6,t)),vEdge,.55*smoothstep(.5,1.,max(r*.9,t)));
    else if(k<2.5)alb=mix(vEdge,vInk,smoothstep(.42,.60,r+max(0.,t-.80)*2.));
    else if(k<3.5)alb=mix(vInk,vEdge,smoothstep(.72,.95,max(r,(t-.62)*2.4)+.10*(one-.5)));
    else if(k<4.5){alb=mix(vInk,vec3(.150,.056,.026),smoothstep(.45,.75,r));alb=mix(alb,vEdge,smoothstep(.84,.94,t+.12*(one-.5)+.10*(s-.5)));}
    else{alb=mix(vInk,vEdge,smoothstep(.76,.92,r)*step(0.,u)*.8);alb=mix(alb,vInk*1.5+.03,smoothstep(.45,1.,r)*step(u,0.)*.6);alb*=1.-.45*(1.-smoothstep(.02,.07,abs(u-.22)));if(top<.5)alb=mix(alb*1.2,vec3(.23,.205,.18),.45);}
    alb*=mix(1.,.84+.30*one,fine);n=normalize(n+(one-.5)*.16*fine*cross(n,v));thin=quill?alb*1.1+.03:alb*.38;
  }else if(k>7.5){alb*=.72+.40*smoothstep(.2,.5,abs(fract(vVane.y*7.)-.5));rough=.55;}
  else if(k>6.5){vec3 g=vEdge;alb*=.5;rough=.16;f0=.045;}
  else if(k>5.5){rough=.36;f0=.045;alb*=.8+.4*texture(uNoise,vP.xz*41.).a;}
  float y=vP.y-landY(vP.xz),ao=mix(.42,1.,smoothstep(-.005,.06,y))*mix(.72,1.,smoothstep(-.8,.4,n.y)),sun=min(farShadow(vP),nearShadow(vP+n*.002,.0007,ign(gl_FragCoord.xy)));
  vec3 c=shade(alb,n,vP,rough,f0,ao,sun,thin);
  // Loose down at the rim lets some sun around the corner.
  if(k<1.5)c+=alb/PI*uSunCol*sun*.35*pow(1.-max(0.,dot(n,v)),3.)*max(0.,.4-dot(v,uSunDir)*.6);
  float h=under(vP);if(h>0.)c=sunk(c,vP,h);outColor=vec4(air(c,vP),alpha);
}`;
const CUT = VANE + 'void cut(){if(feather()&&abs(vVane.x)>width(vVane.y,vVane.z>4.5))discard;}';

interface Bird {
  at: T.Vector3; size: number; yaw: number; seed: number; mode: 'ground' | 'air' | 'perch'; act: 'look' | 'hop' | 'peck'; t: number; long: number; count: number; from: T.Vector3; to: T.Vector3; yawFrom: number; yawTo: number;
  head: [number, number, number]; aim: [number, number, number]; glance: number; pitch: number; lift: number; roll: number; tuck: number; foot: number; open: number; flap: number; lag: number; phase: number; fan: number; tail: number; puff: number; wait: number; side: number; high: number; perch: boolean; v: T.Vector3; alert: number; flick: number;
}
interface Flock { birds: Bird[]; spot: T.Vector3; perched: boolean; until: number; calm: number }
const along = (line: Perch, t: number) => { const k = clamp(t, 0, 1) * (line.length - 1), i = Math.min(line.length - 2, Math.floor(k)); return new T.Vector3().lerpVectors(line[i]!, line[i + 1]!, k - i); };
const A = new T.Vector3(), B = new T.Vector3(), E = new T.Euler(), Q = new T.Quaternion();

export class Sparrows {
  readonly group = new T.Group(); readonly birds: Bird[] = []; readonly flocks: Flock[] = [];
  private readonly slots: Record<string, T.InstancedBufferAttribute> = {}; private readonly rnd = random(3303); private readonly spots: T.Vector3[] = [];
  constructor(private readonly land: Land, private readonly solids: readonly Solid[], private readonly perches: readonly Perch[], private readonly stones: Stones, shadows: Shadows, dog: T.Vector3, eye: T.Vector3) {
    const r = this.rnd; for (let i = 0; i < 500; i++) { const a = r() * TAU, l = 1.8 + 2 * r(), x = dog.x + Math.cos(a) * l, z = dog.z + Math.sin(a) * l; if (this.bare(x, z, .55)) this.spots.push(new T.Vector3(x, land.height(x, z), z)); }
    const some = this.spots.length + 420; for (let i = 0; i < 9000 && this.spots.length < some; i++) { const a = r() * TAU, l = 34 * Math.sqrt(r()), x = Math.cos(a) * l - 3, z = Math.sin(a) * l - 3; if (this.bare(x, z, .55)) this.spots.push(new T.Vector3(x, land.height(x, z), z)); }
    for (const n of [6, 4]) {
      const spot = this.pick(dog, eye, dog, this.flocks.length ? [4.2, 8] : [2, 2.6], true), flock: Flock = { birds: [], spot, perched: false, until: 0, calm: 0 };
      for (let i = 0; i < n; i++) { const b: Bird = { at: this.near(spot, i), size: .94 + .12 * r(), yaw: r() * TAU, seed: r(), mode: 'ground', act: 'look', t: 0, long: .3 + r(), count: 0, from: new T.Vector3(), to: new T.Vector3(), yawFrom: 0, yawTo: 0, head: [0, 0, 0], aim: [0, 0, 0], glance: 0, pitch: .12, lift: 0, roll: 0, tuck: 0, foot: 0, open: 0, flap: 0, lag: 0, phase: r() * TAU, fan: 0, tail: 0, puff: 0, wait: 0, side: 0, high: 0, perch: false, v: new T.Vector3(), alert: 0, flick: 0 }; flock.birds.push(b); this.birds.push(b); }
      this.flocks.push(flock);
    }
    const n = this.birds.length, own = Object.fromEntries(['iAt', 'iTurn', 'iWing', 'iHead', 'iBody', 'iMore'].map(k => { const a = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4); a.setUsage(T.DynamicDrawUsage); return [k, a]; })); Object.assign(this.slots, own);
    for (const [name, shape, vertex] of [['sparrow', sparrowBody(), BODY_V], ['sparrow-wing', sparrowWings(), WING_V]] as const) {
      const g = new T.InstancedBufferGeometry(); g.index = shape.index; for (const [k, a] of Object.entries(shape.attributes)) g.setAttribute(k, a as T.BufferAttribute); for (const [k, a] of Object.entries(own)) g.setAttribute(k, a); g.instanceCount = n;
      const mesh = new T.Mesh(g, matter({ name, side: T.DoubleSide, vertex, fragment: FEATHER, coverage: true })); mesh.frustumCulled = false; mesh.renderOrder = 6; mesh.layers.enable(MIRROR); this.group.add(mesh); shadows.add(mesh, caster(name, vertex, CUT), true, false);
    }
    this.write();
  }

  /** Open ground: no tall grass, no water, no stone or post. */
  private bare(x: number, z: number, room: number): boolean { return this.land.track(x, z) > .5 && this.land.shore(x, z) > .12 && !this.solids.some(s => Math.hypot(s.x - x, s.z - z) < s.r + room * .5); }
  private near(spot: T.Vector3, i: number): T.Vector3 { const r = this.rnd; for (let k = 0; k < 60; k++) { const a = i * 2.4 + r() * 1.6, l = .16 + .62 * r(), x = spot.x + Math.cos(a) * l, z = spot.z + Math.sin(a) * l, y = this.stones.foothold(x, z, this.land.height(x, z)); if (y === y && this.bare(x, z, .16) && !this.birds.some(b => Math.hypot(b.to.x - x, b.to.z - z) < .13)) return new T.Vector3(x, y, z); } return spot.clone().add(A.set((r() - .5) * .3, 0, (r() - .5) * .3)); }
  /** A place in the wanted distance from the dog, in view if possible, not beside the other flock and not past the dog. */
  private pick(dog: T.Vector3, eye: T.Vector3, from: T.Vector3, [near, far]: readonly [number, number], first = false): T.Vector3 {
    let best = 1e9, out = this.spots[0]!; const look = Math.atan2(dog.x - eye.x, dog.z - eye.z);
    for (const s of this.spots) { const d = Math.hypot(s.x - dog.x, s.z - dog.z), off = Math.abs(turnTo(look, Math.atan2(s.x - eye.x, s.z - eye.z)) - (first ? .24 : 0)), cost = Math.max(0, near - d) * 6 + Math.max(0, d - far) * 2 + Math.max(0, off - (first ? .06 : .30)) * (first ? 12 : 3) + this.rnd() * 1.6 + (first ? 0 : (from.distanceTo(s) < 2.5 ? 4 : 0) + 6 * Math.max(0, .2 + ((s.x - from.x) * (dog.x - from.x) + (s.z - from.z) * (dog.z - from.z)) / (Math.hypot(s.x - from.x, s.z - from.z) * Math.hypot(dog.x - from.x, dog.z - from.z) + 1e-3))) + (this.flocks.some(f => f.spot.distanceTo(s) < 2.6) ? 6 : 0); if (cost < best) { best = cost; out = s; } }
    return out.clone();
  }

  private send(f: Flock, dog: T.Vector3, eye: T.Vector3, alarm: boolean): void {
    const r = this.rnd, rails = this.perches.filter(p => { const m = p[p.length >> 1]!, d = Math.hypot(m.x - dog.x, m.z - dog.z); return d > 5 && d < 26; }), up = alarm && rails.length > 0 && r() < .34, rail = up ? rails[Math.floor(r() * rails.length)]! : null;
    if (rail) f.spot.copy(rail[rail.length >> 1]!); else f.spot.copy(this.pick(dog, eye, f.birds[0]!.at, alarm ? [5, 11] : [2.6, 6]));
    f.perched = up; f.until = up ? 9 + 9 * r() : 25 + 30 * r(); f.calm = 0;
    f.birds.forEach((b, i) => {
      const to = rail ? along(rail, (i + .3 + .4 * r()) / f.birds.length) : this.near(f.spot, i); b.wait = alarm ? .02 + .05 * Math.hypot(b.at.x - dog.x, b.at.z - dog.z) + .16 * r() : .2 + 1.4 * r(); b.from.copy(b.at); b.to.copy(to); b.perch = up; b.act = 'look'; b.t = 0; b.alert = 1;
      const far = b.at.distanceTo(to); b.long = .55 + far / (alarm ? 6.6 : 5.6); b.side = (r() - .5) * Math.min(3.2, far * .3); b.high = .35 + Math.min(2.4, far * .15) * (.7 + .6 * r()); b.mode = 'air';
    });
  }

  private route(b: Bird, t: number, out: T.Vector3): T.Vector3 {
    const k = clamp(t / b.long, 0, 1), s = mix(k, k * k * (3 - 2 * k), .8), dx = b.to.x - b.from.x, dz = b.to.z - b.from.z, l = Math.hypot(dx, dz) || 1, a = Math.sin(Math.PI * s) * b.side, free = smooth(.3, .8, t) * smooth(b.long, b.long - .6, t);
    return out.set(b.from.x + dx * s - dz / l * a, mix(b.from.y, b.to.y, s) + b.high * (1 - (2 * s - 1) ** 2) + .07 * free * Math.sin(t * TAU / .50 + b.seed * 9), b.from.z + dz * s + dx / l * a);
  }

  update(dt: number, dog: T.Vector3, dogSpeed: number, eye: T.Vector3): void {
    const r = this.rnd;
    for (const f of this.flocks) {
      const down = f.birds.every(b => b.mode !== 'air'); if (down) { f.until -= dt; f.calm += dt; } const close = Math.min(...f.birds.map(b => Math.hypot(b.at.x - dog.x, b.at.z - dog.z)));
      if (down && !f.perched && close < .85 + dogSpeed * 1.0) this.send(f, dog, eye, true); else if (down && f.calm > 2 && (f.perched ? f.until < 0 : close > 12 || f.until < 0 && close > 7)) this.send(f, dog, eye, false);
      for (const b of f.birds) b.alert += ((!f.perched && close < 1.5 + dogSpeed * 1.3 ? 1 : 0) - b.alert) * ease(4, dt);
    }
    for (const b of this.birds) {
      let pitch = .14, lift = 0, tuck = 0, foot = 0, open = 0, fan = 0, tail = 0, roll = 0, flap = 0, lag = 0, rate = 13; b.t += dt; const alarm = b.alert;
      if (b.mode === 'air' && (b.wait -= dt) > 0) { b.t = 0; pitch = -.34; lift = 2.5; b.aim = [clamp(turnTo(b.yaw, Math.atan2(dog.x - b.at.x, dog.z - b.at.z)), -1.3, 1.3), -.05, 0]; if (b.wait < .10) { pitch = .30; lift = -8; } }
      else if (b.mode === 'air') {
        // ---- in the air: a steep start, beats and short folded glides, then a flare ----------------------
        const t = b.t, left = b.long - t; this.route(b, t, A); this.route(b, t + .03, B).sub(A).multiplyScalar(1 / .03); b.v.lerp(B, ease(20, dt)); b.at.copy(A); const flat = Math.hypot(b.v.x, b.v.z), way = flat > .15 ? Math.atan2(b.v.x, b.v.z) : b.yaw, miss = turnTo(b.yaw, way); b.yaw += miss * ease(t < .15 ? 16 : 10, dt); roll = clamp(-miss * 1.6, -.9, .9);
        const flare = smooth(.42, .12, left), rise = smooth(.34, .05, t), angle = mix(mix(Math.atan2(b.v.y, Math.max(flat, .5)) * .8 + .16, 1.0, rise * .8), 1.08, flare), glide = t > .5 && left > .55 && (t / .50 + b.seed * 9 / TAU) % 1 > .60;
        pitch = .506 - angle; tuck = smooth(.05, .2, t) * smooth(.16, .34, left); foot = 11 * flare; open = glide ? .06 : smooth(0, .06, t) * smooth(-.02, .05, left); fan = Math.max(rise * .9, flare, .12); tail = -.10 * flare; rate = 26; b.phase += dt * TAU * (flare > .3 ? 14.5 : 12.6);
        const beat = Math.sin(b.phase), back = Math.max(0, Math.cos(b.phase)); flap = .30 + .98 * beat; lag = -.62 * Math.cos(b.phase); open *= 1 - .34 * back; b.aim = [clamp(miss, -.6, .6), 0, -roll * .7];
        if (left <= 0) { b.mode = b.perch ? 'perch' : 'ground'; b.at.copy(b.to); b.act = 'look'; b.t = 0; b.long = .5 + r(); b.lift = -9; b.pitch = .10; b.flick = 1; b.v.set(0, 0, 0); }
      } else {
        // ---- on the ground: look, hop, peck --------------------------------------------------------------
        if (b.t > b.long) {
          b.t = 0; const k = r(), still = b.mode === 'perch';
          if (b.act === 'hop' && --b.count > 0) this.hop(b, dog); else if (alarm > .5 && !still) { if (k < .45) { b.count = 1 + Math.floor(r() * 2); this.hop(b, dog); } else { b.act = 'look'; b.long = .4 + .6 * r(); } }
          else if (still || k < .30) { b.act = 'look'; b.long = .5 + 1.6 * r(); if (still && r() < .25) b.yaw += Math.PI; } else if (k < .64) { b.count = 1 + Math.floor(r() * 4); this.hop(b, dog); } else { b.act = 'peck'; b.count = 2 + Math.floor(r() * 5); b.long = b.count * .36 + .12; }
        }
        // The head never glides: it jumps from one view to the next.
        if ((b.glance -= dt) < 0) { b.glance = .16 + .85 * r() ** 1.5; b.aim = alarm > .5 ? [clamp(turnTo(b.yaw, Math.atan2(dog.x - b.at.x, dog.z - b.at.z)) + (r() - .5) * .5, -1.4, 1.4), -.12, 0] : [(r() - .5) * 2.2, (r() - .55) * .5, (r() - .5) * .6]; if (r() < .14) b.flick = 1; }
        pitch = mix(.16, -.26, alarm); lift = alarm * 3; if (b.mode === 'perch') { pitch = -.06; }
        if (b.act === 'hop') { const s = clamp(b.t / b.long, 0, 1), arc = Math.sin(Math.PI * smooth(.16, .92, s)); b.at.lerpVectors(b.from, b.to, smooth(.14, .92, s)); b.at.y += arc * .020; b.yaw = b.yawFrom + turnTo(b.yawFrom, b.yawTo) * smooth(.05, .8, s); foot = arc * mix(-13, 13, s); lift = s < .16 || s > .9 ? -5 : 2 + 2 * arc; pitch = .26 - .22 * arc; b.aim = [b.aim[0] * .9, -.05, 0]; rate = 34; }
        else if (b.act === 'peck') { const c = b.t / .36, k = c < b.count ? .5 - .5 * Math.cos((c % 1) * TAU) : 0, low = smooth(0, .10, b.t) * smooth(b.long, b.long - .12, b.t); pitch = mix(pitch, mix(.40, .84, k), low); lift = -mix(3, 8, k) * low; b.aim = [.16 * Math.sin(Math.floor(c) * 2.3 + b.seed * 9) * (1 - k), mix(.30, .74, k) * low, 0]; b.glance = Math.max(b.glance, .05); rate = 40; tail = .10 * low; }
      }
      // ---- pose ---------------------------------------------------------------------------------------
      const quick = ease(b.mode === 'air' ? 24 : b.act === 'look' ? 9 : rate, dt); b.pitch += (pitch - b.pitch) * quick; b.lift += (lift - b.lift) * quick; b.roll += (roll - b.roll) * ease(9, dt); b.tuck += (tuck - b.tuck) * ease(26, dt); b.foot += (foot - b.foot) * ease(40, dt); b.fan += (fan - b.fan) * ease(16, dt); b.open += (open - b.open) * ease(b.mode === 'air' ? 48 : 20, dt); b.flap = flap; b.lag = lag;
      b.flick = Math.max(0, b.flick - dt * 4.5); b.tail += (tail + .34 * Math.sin(b.flick * Math.PI) - b.tail) * ease(30, dt); b.puff += ((b.mode === 'air' ? -.5 : b.mode === 'perch' ? 1.6 : .4) * (1 - alarm) - b.puff) * ease(3, dt);
      for (let i = 0; i < 3; i++) b.head[i]! += (b.aim[i]! - b.head[i]!) * ease(b.act === 'peck' ? 40 : 24, dt);
    }
    this.write();
  }

  private hop(b: Bird, dog: T.Vector3): void {
    const r = this.rnd, flock = this.flocks.find(f => f.birds.includes(b))!, home = Math.hypot(flock.spot.x - b.at.x, flock.spot.z - b.at.z); b.act = 'hop'; b.t = 0; b.long = .19 + .04 * r(); b.from.copy(b.at); b.yawFrom = b.yaw; b.yawTo = b.yaw; b.to.copy(b.at);
    for (let i = 0; i < 9; i++) {
      const away = Math.atan2(b.at.x - dog.x, b.at.z - dog.z), wish = b.alert > .5 ? away : home > .75 ? Math.atan2(flock.spot.x - b.at.x, flock.spot.z - b.at.z) : b.yaw, yaw = wish + (r() - .5) * (i < 3 ? 1.1 : 5), l = .045 + .06 * r() + (b.alert > .5 ? .03 : 0), x = b.at.x + Math.sin(yaw) * l, z = b.at.z + Math.cos(yaw) * l, y = this.stones.foothold(x, z, this.land.height(x, z));
      if (y !== y || y - b.at.y > .05 || this.land.track(x, z) < .34 || this.land.shore(x, z) < .04 || this.solids.some(s => Math.hypot(s.x - x, s.z - z) < s.r + .04) || this.birds.some(o => o !== b && Math.hypot(o.at.x - x, o.at.z - z) < .09)) continue;
      b.to.set(x, y, z); b.yawTo = yaw; return;
    }
  }

  /** The bird that the dog would watch. Those that fly up are the most interesting. */
  notice(dog: T.Vector3, yaw: number, out: T.Vector3): boolean {
    let best = 7, found = false; for (const b of this.birds) { const d = b.at.distanceTo(dog), a = Math.abs(turnTo(yaw, Math.atan2(b.at.x - dog.x, b.at.z - dog.z))), cost = d + a - (b.mode === 'air' && b.wait <= 0 ? 4 : 0); if (a < 1.7 && cost < best) { best = cost; out.copy(b.at); found = true; } } return found;
  }

  private write(): void {
    const s = this.slots; this.birds.forEach((b, i) => {
      s['iAt']!.setXYZW(i, b.at.x, b.at.y, b.at.z, b.size); Q.setFromEuler(E.set(0, b.yaw, b.roll, 'YXZ')); s['iTurn']!.setXYZW(i, Q.x, Q.y, Q.z, Q.w); s['iWing']!.setXYZW(i, b.open, b.flap, b.lag, b.fan);
      // On its feet the head stays level whatever the trunk does; in a peck it goes down with it.
      s['iHead']!.setXYZW(i, b.head[0], b.head[1] - b.pitch * (b.act === 'peck' && b.mode === 'ground' ? 0 : .92), b.head[2], b.act === 'peck' ? .10 : 0); s['iBody']!.setXYZW(i, b.pitch, b.lift, b.tuck, b.tail); s['iMore']!.setXYZW(i, b.foot, b.puff + .25 * Math.sin(env.uTime.value * 7 + b.seed * 40), 0, 0);
    }); for (const a of Object.values(s)) a.needsUpdate = true;
  }
}
