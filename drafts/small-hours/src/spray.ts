// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Everything loose that flies: puffs of flour, crumbs of it, coffee and glitter.
import * as T from 'three';
import {TRACK, type Ride} from './drive';
import {coffee, clamp, flour} from './layout';
import {lampAt} from './room';

const PUFFS = 220, BITS = 240;
interface Bit { life: number; p: T.Vector3; v: T.Vector3; size: number; kind: 'flour' | 'coffee' | 'gold' }
const m = new T.Matrix4(), hidden = new T.Matrix4().makeScale(0, 0, 0), white = new T.Color(.86, .81, .73), brown = new T.Color(.20, .098, .036), gold = new T.Color(5, 2.7, .75);

export class Spray {
  readonly group = new T.Group();
  private readonly center = new Float32Array(PUFFS * 4);
  private readonly look = new Float32Array(PUFFS * 4);
  private readonly drift = Array.from({length: PUFFS}, () => ({v: new T.Vector3(), age: 9, life: 1, size: 1, power: 0}));
  private readonly cloud: T.Mesh<T.InstancedBufferGeometry, T.ShaderMaterial>;
  private readonly grains: T.InstancedMesh;
  private readonly sparks: T.InstancedMesh;
  private readonly bits: Bit[] = Array.from({length: BITS}, () => ({life: 0, p: new T.Vector3(), v: new T.Vector3(), size: 0, kind: 'flour'}));
  private puff = 0; private bit = 0; private owed = 0; private owedBits = 0;

  constructor(private readonly splash: (x: number, z: number, power: number) => void, private readonly stain: (x: number, z: number, r: number) => void) {
    const g = new T.InstancedBufferGeometry(), plane = new T.PlaneGeometry(2, 2);
    g.index = plane.index; g.setAttribute('position', plane.getAttribute('position'));
    g.setAttribute('center', new T.InstancedBufferAttribute(this.center, 4).setUsage(T.DynamicDrawUsage));
    g.setAttribute('look', new T.InstancedBufferAttribute(this.look, 4).setUsage(T.DynamicDrawUsage));
    g.instanceCount = 0;
    this.cloud = new T.Mesh(g, new T.ShaderMaterial({
      transparent: true, depthWrite: false,
      vertexShader: /* glsl */`attribute vec4 center,look;varying vec2 q;varying vec4 l;varying float seed;
        void main(){q=position.xy;l=look;seed=center.w;vec4 e=viewMatrix*vec4(center.xyz,1.);
          float a=seed*6.+look.w*.6,c=cos(a),s=sin(a);e.xy+=mat2(c,s,-s,c)*position.xy*look.x;gl_Position=projectionMatrix*e;}`,
      fragmentShader: /* glsl */`varying vec2 q;varying vec4 l;varying float seed;
        float hash(vec2 p){vec3 r=fract(vec3(p.xyx)*.1031);r+=dot(r,r.yzx+33.33);return fract((r.x+r.y)*r.z);}
        float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
        void main(){float n=noise(q*2.1+seed*37.)*.6+noise(q*5.3+seed*11.)*.4;
          float r=length(q);float a=(1.-smoothstep(.15,1.,r+.55*(n-.5)))*l.y;if(a<.003)discard;
          gl_FragColor=vec4(vec3(1.,.86,.70)*l.z*(.75+.5*n),a);}`,
    }));
    this.cloud.frustumCulled = false;
    this.cloud.renderOrder = 4;
    const drop = new T.IcosahedronGeometry(1, 1);
    this.grains = new T.InstancedMesh(drop, new T.MeshPhysicalMaterial({roughness: .32, clearcoat: .4}), BITS);
    this.sparks = new T.InstancedMesh(drop, new T.MeshBasicMaterial({color: 0xffffff}), BITS);
    for (const mesh of [this.grains, this.sparks]) {
      mesh.frustumCulled = false;
      mesh.castShadow = mesh === this.grains;
      for (let i = 0; i < BITS; i++) { mesh.setMatrixAt(i, hidden); mesh.setColorAt(i, white); }
      this.group.add(mesh);
    }
    this.group.add(this.cloud);
  }
  private blow(x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, power: number, life: number) {
    const i = this.puff = (this.puff + 1) % PUFFS, d = this.drift[i]!;
    d.v.set(vx, vy, vz); d.age = 0; d.life = life; d.size = size; d.power = power;
    this.center.set([x, y, z, Math.random()], i * 4);
  }
  throw(kind: Bit['kind'], x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, life = 1.4) {
    const b = this.bits[this.bit = (this.bit + 1) % BITS]!;
    b.kind = kind; b.life = life; b.size = size; b.p.set(x, y, z); b.v.set(vx, vy, vz);
  }
  glitter(x: number, y: number, z: number, n = 18) {
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.3, s = 6 + Math.random() * 14; this.throw('gold', x, y, z, Math.cos(a) * s, 10 + Math.random() * 18, Math.sin(a) * s, .035 + Math.random() * .055, .4 + Math.random() * .5); }
  }
  update(r: Ride, dt: number) {
    const c = Math.cos(r.yaw), s = Math.sin(r.yaw), speed = Math.abs(r.speed), way = Math.sign(r.speed);
    let soft = 0, wet = 0;
    for (const w of r.wheels) { if (w.matter === 'flour') soft += clamp(w.depth * 1.2, 0, 1) / 4; if (w.matter === 'coffee') wet += w.depth / 4; }
    // Out of the wheels: more with speed, sliding and in bends.
    if (!r.airborne && dt > 0) {
      const spin = r.boost > 0 ? 1.7 : 1;
      this.owed += dt * soft * Math.max(0, speed - 3) * 3.0 * spin;
      while (this.owed > 1) {
        this.owed--;
        const w = r.wheels[Math.random() < .7 ? 2 + (Math.random() * 2 | 0) : Math.random() * 2 | 0]!, k = Math.min(1, speed / 20);
        if (w.matter !== 'flour') continue;
        const out = Math.sign((w.x - r.x) * -s + (w.z - r.z) * c);
        this.blow(w.x - c * way * .5, w.y + .2, w.z - s * way * .5, c * r.speed * .34 - s * out * 2.5 + (Math.random() - .5) * 3, 1.6 + 4 * k * Math.random(), s * r.speed * .34 + c * out * 2.5 + (Math.random() - .5) * 3, .55 + .5 * k, (.10 + .16 * k) * clamp(w.depth * 1.6, .3, 1), .9 + Math.random() * 1.3);
      }
      this.owedBits += dt * (soft * 1.6 + wet * 24) * Math.max(0, speed - 4) * spin;
      while (this.owedBits > 1) {
        this.owedBits--;
        const w = r.wheels[Math.random() * 4 | 0]!, liquid = w.matter === 'coffee';
        if (!liquid && w.matter !== 'flour') continue;
        const out = Math.sign((w.x - r.x) * -s + (w.z - r.z) * c), k = speed / 20, throwOut = liquid ? 5 + 13 * Math.random() * k : 2 + 5 * Math.random();
        this.throw(liquid ? 'coffee' : 'flour', w.x - c * way * .3, w.y + .2, w.z - s * way * .3,
          c * r.speed * (.2 + .5 * Math.random()) - s * out * throwOut, (liquid ? 9 : 6) * (.4 + Math.random()) * (.5 + k), s * r.speed * (.2 + .5 * Math.random()) + c * out * throwOut,
          (liquid ? (.045 + .12 * Math.random() ** 2.4) : .03 + .06 * Math.random() ** 2), 1.6);
      }
    }
    for (const e of r.events) if (e.kind === 'land') for (let i = 0; i < 16; i++) { const a = Math.random() * 6.3; if (flour(e.x, e.z) > .1) this.blow(e.x + Math.cos(a) * TRACK, r.y + .2, e.z + Math.sin(a) * TRACK, Math.cos(a) * 9, 2, Math.sin(a) * 9, .9, .2 * e.power, 1.4); }

    let n = 0;
    const {center, look} = this;
    for (let i = 0; i < PUFFS; i++) {
      const d = this.drift[i]!, k = i * 4;
      d.age += dt;
      if (d.age >= d.life) { look[k + 1] = 0; look[k] = 0; continue; }
      const t = d.age / d.life;
      d.v.multiplyScalar(Math.exp(-dt * 2.6)); d.v.y -= dt * .9;
      center[k] += d.v.x * dt; center[k + 1] = Math.max(.1, center[k + 1]! + d.v.y * dt); center[k + 2] += d.v.z * dt;
      const x = center[k]! - lampAt.x, z = center[k + 2]! - lampAt.z, far = Math.hypot(x, lampAt.y, z);
      look[k] = d.size * (.7 + 2.6 * Math.sqrt(t));
      look[k + 1] = d.power * Math.min(1, t * 9) * (1 - t) ** 1.5;
      look[k + 2] = .10 + .95 * (lampAt.y / far) ** 2.4;
      look[k + 3] = d.age;
      n = i + 1;
    }
    this.cloud.geometry.instanceCount = n;
    this.cloud.geometry.getAttribute('center').needsUpdate = this.cloud.geometry.getAttribute('look').needsUpdate = true;

    this.bits.forEach((b, i) => {
      if (b.life <= 0) { this.grains.setMatrixAt(i, hidden); this.sparks.setMatrixAt(i, hidden); return; }
      b.life -= dt;
      b.v.y -= (b.kind === 'gold' ? 34 : 150) * dt;
      if (b.kind === 'gold') b.v.multiplyScalar(Math.exp(-dt * 1.6));
      b.p.addScaledVector(b.v, dt);
      const floor = b.kind === 'coffee' && coffee(b.p.x, b.p.z) > .2 ? .33 : flour(b.p.x, b.p.z);
      if (b.p.y < floor + b.size * .4 && b.v.y < 0) {
        if (b.kind === 'coffee') {
          if (floor > .3 && coffee(b.p.x, b.p.z) > .2) this.splash(b.p.x, b.p.z, 1.6 * b.size / .1); else this.stain(b.p.x, b.p.z, b.size * 3.2);
          b.life = 0;
        } else if (b.kind === 'flour') b.life = 0;
        else { b.p.y = floor + b.size * .4; b.v.y *= -.35; b.v.x *= .6; b.v.z *= .6; }
      }
      const size = b.life > 0 ? b.size * (b.kind === 'gold' ? Math.min(1, b.life * 2.5) : 1) : 0;
      const stretch = b.kind === 'coffee' ? 1.25 : 1;
      m.makeScale(size, size * stretch, size).setPosition(b.p);
      const mine = b.kind === 'gold' ? this.sparks : this.grains, other = b.kind === 'gold' ? this.grains : this.sparks;
      mine.setMatrixAt(i, m); other.setMatrixAt(i, hidden);
      mine.setColorAt(i, b.kind === 'gold' ? gold : b.kind === 'coffee' ? brown : white);
    });
    for (const mesh of [this.grains, this.sparks]) { mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor!.needsUpdate = true; }
  }
}
