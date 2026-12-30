// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// What the wheels leave behind, painted into one picture that lies over the counter:
// red is pressure with its tread, green the rim pushed aside, blue wet coffee, alpha flour carried along.
// Painting with the maximum, so that two tyres in one rut never dig twice, follows
// the snowpack of Inch Away, MIT, © 2026 EKKOLearnAI. There it is computed on the processor.
import * as T from 'three';
import type {Ride} from './drive';

export interface Area { x: number; z: number; w: number; h: number }
export const area: Area = {x: -112, z: -46, w: 196, h: 92};
const LIMIT = 96;

// In a deep pile the picture holds something else: which way it was combed in red and green, and how
// flat in alpha. The latest wheel decides the way, the heaviest one the depth.
const over = {blendEquation: T.AddEquation, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor, blendEquationAlpha: T.MaxEquation, blendSrcAlpha: T.OneFactor, blendDstAlpha: T.OneFactor} as const;
const combed = /* glsl */`precision highp float; in vec4 s; in vec3 l; out vec4 o;
  void main(){
    float r=length(vec2(s.x,max(0.,abs(s.z)-s.w)));
    // A tyre, or the belly of the car, which only leans on the tips.
    bool belly=l.z<.9;
    float press=l.z*(belly?1.-smoothstep(.75,1.5,r):1.-smoothstep(.24,.50,r));
    vec2 side=vec2(-l.y,l.x)*clamp(s.x/(belly?1.5:.5),-1.,1.);
    vec2 way=l.xy*.85+side*(belly?.9:.55);
    o=vec4(way*.5+.5,0.,press);
  }`;

export class Tracks {
  readonly target: T.WebGLRenderTarget;
  private readonly scene = new T.Scene();
  private readonly camera = new T.Camera();
  private readonly place = new Float32Array(LIMIT * 4 * 3);
  private readonly shape = new Float32Array(LIMIT * 4 * 4);
  private readonly load = new Float32Array(LIMIT * 4 * 3);
  private readonly geometry = new T.BufferGeometry();
  private count = 0;
  private readonly last: ({x: number; z: number; travel: number; wet: number; dust: number} | undefined)[] = [];
  private fresh = true;

  constructor(private readonly renderer: T.WebGLRenderer, width: number, private readonly area: Area, private readonly nap = false) {
    this.target = new T.WebGLRenderTarget(width, Math.round(width * area.h / area.w), {depthBuffer: false, generateMipmaps: false, minFilter: T.LinearFilter});
    const index: number[] = [];
    for (let i = 0; i < LIMIT; i++) index.push(4 * i, 4 * i + 1, 4 * i + 2, 4 * i + 2, 4 * i + 1, 4 * i + 3);
    this.geometry.setIndex(index);
    this.geometry.setAttribute('position', new T.BufferAttribute(this.place, 3).setUsage(T.DynamicDrawUsage));
    this.geometry.setAttribute('shape', new T.BufferAttribute(this.shape, 4).setUsage(T.DynamicDrawUsage));
    this.geometry.setAttribute('load', new T.BufferAttribute(this.load, 3).setUsage(T.DynamicDrawUsage));
    const material = new T.RawShaderMaterial({
      glslVersion: T.GLSL3, depthTest: false, depthWrite: false, transparent: true, side: T.DoubleSide,
      blending: T.CustomBlending, ...(nap ? over : {blendEquation: T.MaxEquation, blendSrc: T.OneFactor, blendDst: T.OneFactor}),
      vertexShader: `in vec3 position; in vec4 shape; in vec3 load; out vec4 s; out vec3 l;
        void main(){s=shape;l=load;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader: nap ? combed : `precision highp float; in vec4 s; in vec3 l; out vec4 o;
        float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
        float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
        void main(){
          float a=s.x, side=abs(a);
          if(l.x<0.){ // A drop that fell beside the pool.
            float r=length(s.xy)+.25*(noise(s.xy*3.+s.zw)-.5);
            o=vec4(0.,0.,1.-smoothstep(.55,.8,r),0.);return;
          }
          // s.x across the tyre in centimetres, s.y travelled, s.z along the piece from its middle.
          float end=max(0.,abs(s.z)-s.w);
          float r=length(vec2(a,end));
          float press=1.-smoothstep(.19,.29,r);
          float phase=s.y*3.1-side*2.2;
          float block=smoothstep(.10,.30,abs(fract(phase)-.5));
          float centre=smoothstep(.015,.05,side);
          float clump=noise(gl_FragCoord.xy*.16);
          float rim=smoothstep(.22,.31,side)*(1.-smoothstep(.33,.52+.08*clump,r))*(.45+.8*clump);
          float patchy=smoothstep(.12,.55,noise(vec2(s.y*2.6,a*7.))+.35*l.y);
          float dusty=smoothstep(.25,.62,noise(vec2(s.y*3.7,a*9.)+4.)+.45*l.z);
          o=vec4(press*(.70+.30*block*centre),rim*l.x,press*l.y*patchy*(.55+.45*block*centre),press*l.z*dusty*(.45+.55*block));
        }`,
    });
    const mesh = new T.Mesh(this.geometry, material);
    mesh.frustumCulled = false;
    this.scene.add(mesh);
  }

  private quad(ax: number, az: number, bx: number, bz: number, half: number, from: number, to: number, x: number, y: number, z: number) {
    if (this.count >= LIMIT) return;
    const l = Math.hypot(bx - ax, bz - az), dx = l > 1e-5 ? (bx - ax) / l : 1, dz = l > 1e-5 ? (bz - az) / l : 0;
    for (let i = 0; i < 4; i++) {
      const k = this.count * 4 + i, end = i & 1, side = i & 2 ? 1 : -1, out = half * (end ? 1 : -1);
      const px = (end ? bx : ax) + dx * out - dz * half * side, pz = (end ? bz : az) + dz * out + dx * half * side;
      this.place[k * 3] = (px - this.area.x) / this.area.w * 2 - 1;
      this.place[k * 3 + 1] = (pz - this.area.z) / this.area.h * 2 - 1;
      this.shape[k * 4] = half * side;
      this.shape[k * 4 + 1] = (end ? to : from) + out;
      // Along the piece from its middle, and half its length: past that it closes with a round cap.
      this.shape[k * 4 + 2] = (end ? 1 : -1) * (l * .5 + half);
      this.shape[k * 4 + 3] = l * .5;
      this.load[k * 3] = x; this.load[k * 3 + 1] = y; this.load[k * 3 + 2] = z;
    }
    this.count++;
  }

  /** A drop of coffee dried on the wood. */
  spot(x: number, z: number, r: number) {
    if (this.count >= LIMIT) return;
    for (let i = 0; i < 4; i++) {
      const k = this.count * 4 + i, u = i & 1 ? 1 : -1, v = i & 2 ? 1 : -1;
      this.place[k * 3] = (x + u * r - this.area.x) / this.area.w * 2 - 1;
      this.place[k * 3 + 1] = (z + v * r - this.area.z) / this.area.h * 2 - 1;
      this.shape[k * 4] = u; this.shape[k * 4 + 1] = v; this.shape[k * 4 + 2] = x; this.shape[k * 4 + 3] = z;
      this.load[k * 3] = -1;
    }
    this.count++;
  }

  /** The wetness of a wheel, for its sound and its spray. */
  wet(i: number) { return this.last[i]?.wet ?? 0; }

  follow(ride: Ride) {
    if (this.nap) { this.comb(ride); return; }
    ride.wheels.forEach((w, i) => {
      const a = this.last[i];
      const step = a ? Math.hypot(a.x - w.x, a.z - w.z) : 0;
      if (a && step < .05) return;
      const fresh = {
        x: w.x, z: w.z, travel: ride.distance,
        wet: w.matter === 'coffee' || w.matter === 'sea' ? 1 : (a?.wet ?? 0) * Math.exp(-step / 17),
        dust: w.matter === 'flour' ? 1 : w.matter === 'coffee' || w.matter === 'sea' ? 0 : (a?.dust ?? 0) * Math.exp(-step / 24),
      };
      this.last[i] = fresh;
      if (!a || step > 3 || ride.airborne || w.matter === 'sea') return;
      // Coffee washes the flour off, and flour drinks the coffee.
      if (w.matter === 'flour') fresh.wet *= Math.exp(-step / 5);
      this.quad(a.x, a.z, w.x, w.z, .56, a.travel, ride.distance, 1, w.matter === 'coffee' ? 0 : fresh.wet, w.matter === 'flour' ? 0 : fresh.dust);
    });
  }

  /** The whole car parts the pile, then each wheel lays it flat. */
  private comb(ride: Ride) {
    const c = Math.cos(ride.yaw), s = Math.sin(ride.yaw), way = Math.sign(ride.speed) || 1, a = this.last[4];
    if (a && Math.hypot(a.x - ride.x, a.z - ride.z) < .12) return;
    const all = [...ride.wheels, {x: ride.x + c * 1.6 * way, z: ride.z + s * 1.6 * way}];
    for (const i of [4, 0, 1, 2, 3]) {
      const w = all[i]!, b = this.last[i];
      this.last[i] = {x: w.x, z: w.z, travel: ride.distance, wet: 0, dust: 0};
      if (!b || ride.airborne || Math.hypot(b.x - w.x, b.z - w.z) > 3) continue;
      if (i < 4 && ride.wheels[i]!.matter !== 'pile') continue;
      this.quad(b.x, b.z, w.x, w.z, i < 4 ? .52 : 1.55, 0, 0, c * way, s * way, i < 4 ? 1 : .55);
    }
  }

  paint() {
    if (!this.count && !this.fresh) return;
    const {renderer} = this, before = renderer.getRenderTarget(), clear = renderer.autoClear;
    renderer.setRenderTarget(this.target);
    if (this.fresh) { renderer.setClearColor(this.nap ? 0x808000 : 0, 0); renderer.clear(true, false, false); this.fresh = false; }
    if (this.count) {
      for (const name of ['position', 'shape', 'load']) this.geometry.getAttribute(name).needsUpdate = true;
      this.geometry.setDrawRange(0, this.count * 6);
      renderer.autoClear = false;
      renderer.render(this.scene, this.camera);
      renderer.autoClear = clear;
    }
    renderer.setRenderTarget(before);
    this.count = 0;
  }
  wipe() { this.last.length = 0; this.fresh = true; this.count = 0; }
}
