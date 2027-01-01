// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. https://www.aib.vote
// A tennis ball: it flies, bounces, rolls through the grass, floats on the pond, and the dog runs after it.
import * as T from 'three';
import { caster, matter, type Shadows } from './env';
import { POND, type Land } from './land';

const R = .037, STEP = 1 / 240, G = 9.81, EDGE = 39;
/** Something that stands in the way, with the height of its top above the ground. */
export interface Block { x: number; z: number; r: number; tall: number }

export class Ball {
  readonly mesh: T.Mesh; readonly at = new T.Vector3(); readonly go = new T.Vector3();
  /** Lying on the ground or on the water after a throw. */
  calm = true;
  private readonly spin = new T.Vector3(); private spare = 0; private time = 0; private wet = false;

  constructor(private readonly land: Land, shadows: Shadows, private readonly blocks: readonly Block[], private readonly splash: (x: number, z: number, force: number) => void) {
    const vertex = /* glsl */`out vec3 vP,vN,vO;void main(){vP=(modelMatrix*vec4(position,1.)).xyz;vN=mat3(modelMatrix)*normal;vO=normal;gl_Position=clip(vP);}`;
    this.mesh = new T.Mesh(new T.SphereGeometry(R, 40, 28), matter({
      name: 'ball', vertex, fragment: /* glsl */`in vec3 vP,vN,vO;
        void main(){vec3 n=normalize(vN),o=normalize(vO),v=normalize(cameraPosition-vP);
          // One closed line that winds round the ball, as wide everywhere because it is measured along the skin.
          float f=o.z-3.*o.x*o.y;vec3 g=vec3(-3.*o.y,-3.*o.x,1.);g-=o*dot(g,o);float d=abs(f)/max(length(g),.3),w=fwidth(d),seam=1.-smoothstep(.055-w,.055+w,d);
          float fuzz=texture(uNoise,o.xz*1.9+o.y*.7).a*.6+texture(uNoise,o.xy*4.3+o.z).b*.4;vec3 alb=mix(vec3(.74,.86,.075)*(.74+.5*fuzz),vec3(.80,.80,.74),seam);
          float h=under(vP);alb*=h>-.004?.55:1.;vec3 at=h>0.?entry(vP,h):vP+n*.003;float sun=min(farShadow(at),nearShadow(at,.0007,ign(gl_FragCoord.xy)));if(h>0.)sun*=webAt(at,h);
          // Short felt catches light at its edge.
          float rim=pow(1.-max(0.,dot(n,v)),3.);vec3 c=shade(alb*(1.+.6*rim*(1.-seam)),n,vP,.92,.02,mix(.55,1.15,smoothstep(-.9,.5,n.y)),sun,alb*.34);
          if(h>0.)c=sunk(c,vP,h);outColor=vec4(air(c,vP),1.);}`,
    }));
    this.mesh.visible = false; shadows.add(this.mesh, caster('ball', vertex.replace('out vec3', 'vec3')), true, false);
  }
  get out(): boolean { return this.mesh.visible; }
  private floor(x: number, z: number): number { return this.land.depth(x, z) > .05 ? POND.level - R * .7 : this.land.height(x, z); }

  /** An arc from the hand of the visitor to a place on the ground. */
  toss(from: T.Vector3, to: T.Vector3): void {
    const far = Math.hypot(to.x - from.x, to.z - from.z), time = Math.min(1.45, .46 + far * .068);
    this.at.copy(from); this.go.copy(to).sub(from).divideScalar(time); this.go.y = (to.y + R - from.y) / time + .5 * G * time;
    this.spin.set(-this.go.z, 0, this.go.x).multiplyScalar(.10 / R); this.calm = this.wet = false; this.spare = 0; this.mesh.visible = true; this.mesh.position.copy(from);
  }

  /** `nose` is the front of a dog that somebody walks into the ball. Otherwise a ball that has come to rest stays where it is. */
  update(dt: number, nose: T.Vector3 | null): void {
    if (!this.out) return; this.time += dt; this.spare = Math.min(.1, this.spare + dt);
    for (; this.spare >= STEP; this.spare -= STEP) this.move(STEP, nose);
    this.mesh.position.copy(this.at); if (this.wet) this.mesh.position.y += .0015 * Math.sin(this.time * 2.3) + .0007 * Math.sin(this.time * 3.7);
  }
  private move(h: number, nose: T.Vector3 | null): void {
    const { at: p, go: v } = this; if (nose) this.push(nose); if (this.calm) return;
    v.y -= G * h; p.addScaledVector(v, h);
    for (const b of this.blocks) { const x = p.x - b.x, z = p.z - b.z, r = b.r + R, q = Math.hypot(x, z); if (q >= r || q < 1e-4 || p.y > this.land.height(b.x, b.z) + b.tall) continue; p.x = b.x + x / q * r; p.z = b.z + z / q * r; const into = (v.x * x + v.z * z) / q; if (into < 0) { v.x -= x / q * into * 1.5; v.z -= z / q * into * 1.5; } }
    const wide = Math.hypot(p.x, p.z); if (wide > EDGE) { const into = (v.x * p.x + v.z * p.z) / wide; p.x *= EDGE / wide; p.z *= EDGE / wide; if (into > 0) { v.x -= p.x / EDGE * into * 1.3; v.z -= p.z / EDGE * into * 1.3; } }
    const water = this.land.depth(p.x, p.z) > .05, floor = this.floor(p.x, p.z) + R, e = .03;
    if (p.y <= floor) {
      p.y = floor;
      if (water) {
        if (v.y < -.5) { this.splash(p.x, p.z, -v.y); v.x *= .45; v.z *= .45; v.y *= -.16; } else v.y = 0;
        this.wet = true; const k = Math.exp(-h * 1.9); v.x *= k; v.z *= k;
      } else {
        this.wet = false; const n = N.set(this.land.height(p.x - e, p.z) - this.land.height(p.x + e, p.z), 2 * e, this.land.height(p.x, p.z - e) - this.land.height(p.x, p.z + e)).normalize(), into = v.dot(n);
        if (into < 0) v.addScaledVector(n, -into * (into < -.55 ? 1.52 : 1)); if (into < -.55) v.multiplyScalar(.80);
        // Grass holds a slow ball, so that it also comes to rest on a slope.
        const fast = v.length(), less = Math.max(0, fast - h * (1.1 + fast * .9)); if (into >= -.55) v.multiplyScalar(fast > 1e-5 ? less / fast : 0);
      }
      this.spin.set(v.z, 0, -v.x).divideScalar(R); if (v.lengthSq() < (water ? .0009 : .0144)) { v.set(0, 0, 0); this.calm = true; }
    }
    const turn = this.spin.length(); if (turn > .01) this.mesh.quaternion.premultiply(Q.setFromAxisAngle(N.copy(this.spin).divideScalar(turn), turn * h));
  }

  /** A tap of the paw, away from the dog. */
  tap(from: T.Vector3, force: number): void { const dx = this.at.x - from.x, dz = this.at.z - from.z, l = Math.max(.01, Math.hypot(dx, dz)); this.go.set(dx / l * force, 0, dz / l * force); this.calm = false; }
  private push(nose: T.Vector3): void {
    const { at: p, go: v } = this, dx = p.x - nose.x, dz = p.z - nose.z, l = Math.hypot(dx, dz), near = .065 + R; if (l >= near || l < 1e-4 || Math.abs(p.y - nose.y) > .22) return;
    p.x = nose.x + dx / l * near; p.z = nose.z + dz / l * near; const along = (v.x * dx + v.z * dz) / l; if (along < .2) { v.x += dx / l * (.2 - along); v.z += dz / l * (.2 - along); } this.calm = false;
  }

  /** The direction in which to run from `p`: straight to the ball, but round trees and posts. */
  way(p: T.Vector3, out: { x: number; z: number }): number {
    let x = this.at.x - p.x, z = this.at.z - p.z; const far = Math.hypot(x, z) || 1; x /= far; z /= far; let first = Math.min(1.5, far), turn = 0;
    for (const b of this.blocks) { const bx = b.x - p.x, bz = b.z - p.z, along = bx * x + bz * z, side = bx * z - bz * x, r = b.r + .19; if (along < 0 || along > first || Math.abs(side) > r) continue; first = along; turn = Math.atan2(r - Math.abs(side), Math.max(.12, along)) * (side > 0 ? -1 : 1); }
    const c = Math.cos(turn), s = Math.sin(turn); out.x = x * c + z * s; out.z = z * c - x * s; return far;
  }
}
const N = new T.Vector3(), Q = new T.Quaternion();
