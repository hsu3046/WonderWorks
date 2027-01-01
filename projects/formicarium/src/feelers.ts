// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {
  BufferGeometry,
  DoubleSide,
  DynamicDrawUsage,
  Float32BufferAttribute,
  Group,
  Matrix4,
  Mesh,
  ShaderMaterial,
  Vector3,
} from 'three'
import type { Observer } from './view'
import type { Light, Shadows } from './light'
import type { Colony } from './colony'
import { smooth, type Terrain } from './world'

const sides = 14,
  count = 72
// Distance kept from the soil, and the furthest an antenna folds back from it.
const skin = 0.03,
  reach = 1.1
// The antennae belong to the eye, like the hands in a first-person game.
// They are drawn at a fraction of their depth, which leaves their place on
// the screen alone and keeps any last grain of soil from covering them.
// The lens undoes the scale, see lens.ts.
export const nearby = 0.25
const mid = new Vector3(),
  world = new Vector3(),
  away = new Vector3(),
  away2 = new Vector3(),
  vertical = new Vector3(0, 0, 1),
  inverse = new Matrix4()
/** Slow, never repeating, between about -1 and 1. */
const drift = (t: number) => 0.52 * Math.sin(t) + 0.31 * Math.sin(t * 1.618 + 1.3) + 0.22 * Math.sin(t * 2.414 + 4.1)
const tangent = new Vector3(),
  lateral = new Vector3(),
  normal = new Vector3()
const eyeAxis = new Vector3(0, 0, 1)

/** Curving scape, bent elbow and flagellum. The rings share vertices.
 * This keeps a continuous cuticle even as the antenna sweeps into view.
 */
export class Feelers {
  readonly group = new Group()
  private pos = new Float32BufferAttribute(new Float32Array((count + 1) * sides * 6), 3)
  private turn = 0
  private last = 0
  private clock = 0
  private phase = 0
  private ready = false
  private want = new Float32Array(count + 1)
  private folds = [new Float32Array(count + 1), new Float32Array(count + 1)]
  private line = Array.from({ length: count + 3 }, () => new Vector3())
  constructor(
    light: Light,
    private terrain: Terrain,
    private colony: Colony,
    private shadows: Shadows,
  ) {
    this.pos.setUsage(DynamicDrawUsage)
    const uv = [],
      faces = []
    for (let k = 0; k < 2; k++)
      for (let i = 0; i <= count; i++)
        for (let j = 0; j < sides; j++) {
          uv.push(i / count, j / sides)
          if (i === 0) continue
          const a = (k * (count + 1) + i) * sides + j,
            b = a - j + ((j + 1) % sides)
          faces.push(a, b, a - sides, a - sides, b, b - sides)
        }
    const geo = new BufferGeometry()
    geo.setAttribute('position', this.pos)
    geo.setAttribute('uv', new Float32BufferAttribute(uv, 2))
    geo.setIndex(faces)
    const mat = new ShaderMaterial({
      side: DoubleSide,
      depthTest: true,
      depthWrite: true,
      transparent: true,
      uniforms: light,
      vertexShader: `
        varying vec2 coord;
        varying vec3 normalV;
        void main(){
          coord=uv;
          normalV=vec3(cos(uv.y*6.283185),sin(uv.y*6.283185),1.);
          gl_Position=projectionMatrix*vec4(position*${nearby},1.);
        }`,
      fragmentShader: `
        varying vec2 coord;
        varying vec3 normalV;
        void main(){
          float u=coord.x;
          vec2 band=normalize(normalV.xy);
          float ring=clamp((u-.25)*14.67,0.,11.);
          float line=smoothstep(.28,.48,abs(fract(ring)-.5))*smoothstep(.24,.28,u);
          vec3 base=mix(vec3(.045,.039,.034),vec3(.073,.057,.043),smoothstep(.08,1.,u));
          base+=vec3(.05,.036,.021)*smoothstep(.74,.96,u);
          float facing=max(.0,.7*band.y+.36*band.x);
          base*=.77+.51*facing;
          base+=vec3(.19,.148,.106)*pow(max(.0,.84*band.y+.542*band.x),14.);
          float polish=pow(max(0.,dot(band,normalize(vec2(.28,.96)))),24.);
          float detail=sin(u*763.+band.x*37.)*sin(u*89.+band.y*51.);
          base+=vec3(.095,.092,.085)*polish*(.88+.12*detail);
          base*=1.-.34*line+.043*detail;
          gl_FragColor=vec4(base,.89);
        }`,
    })
    const mesh = new Mesh(geo, mat)
    mesh.frustumCulled = false
    mesh.renderOrder = 7
    this.group.add(mesh)
  }
  /** Height of whatever lies under a point: soil, seeds and what the ants set down. */
  private ground(x: number, y: number) {
    return this.colony.haul.support(x, y, this.colony.stores.support(x, y, this.terrain.support(x, y)))
  }
  private free(p: Vector3) {
    const above = p.z - this.ground(p.x, p.y)
    if (above < skin) return false
    return above > 2.4 || p.z < this.terrain.ceiling(p.x, p.y) - skin
  }
  /** How far a point of the antenna has to fold back before it is out of the soil. */
  private depth(p: Vector3, away: Vector3) {
    world.copy(p)
    if (this.free(world)) return 0
    let far = 0
    while (far < reach) {
      far += 0.09
      if (this.free(world.copy(p).addScaledVector(away, far))) break
    }
    let close = far - 0.09
    for (let n = 0; n < 4; n++) {
      const half = (far + close) / 2
      if (this.free(world.copy(p).addScaledVector(away, half))) far = half
      else close = half
    }
    return far
  }
  draw(eye: Observer, time: number) {
    this.group.visible = eye.ant
    if (!eye.ant) {
      this.ready = false
      return
    }
    const c = eye.camera,
      wiggle = eye.calm ? 0.16 : 1
    const lens = Math.tan((c.fov * Math.PI) / 360),
      wide = Math.min(1.73, c.aspect)
    const dt = Math.max(0, Math.min(0.5, time - this.clock))
    this.clock = time
    const yaw = eye.pawn.yaw - this.last
    const change = eye.surface.active ? eye.turning / 32 : Math.atan2(Math.sin(yaw), Math.cos(yaw))
    this.last = eye.pawn.yaw
    this.turn = 0.8 * this.turn + 0.2 * Math.max(-0.8, Math.min(0.8, change * 2))
    // Walking ants search faster. Integrate the pace, so that a change of
    // speed never makes the antennae jump to another part of their swing.
    const pace = Math.min(1, Math.abs(eye.speed) / 5)
    this.phase += dt * (1 + 0.75 * pace)
    c.updateMatrixWorld()
    inverse.copy(c.matrixWorld).invert()
    const up = eye.surface.active ? eye.surface.up : vertical
    for (let k = 0; k < 2; k++) {
      const side = k * 2 - 1,
        t = this.phase + side * 7.31
      // Each antenna keeps its own time: it looks around, stops to listen,
      // then drums the ground ahead. Only the tip travels far.
      const attention = smooth(-0.55, 0.35, drift(t * 0.43 + 11))
      const drum = smooth(-0.15, 0.5, drift(t * 0.37 + 47)) * attention
      const beat = Math.max(0, Math.sin(t * 8.6 + side * 0.9)) ** 1.6
      const tremble = 0.006 * Math.sin(t * 23) * (1 - attention)
      const look = this.turn * (0.16 + (side * this.turn > 0 ? 0.1 : 0))
      const sweep = wiggle * (attention * 0.062 * drift(t * 0.93) + 0.022 * Math.sin(eye.steps * 2.04 + k * 2.1))
      const scan = wiggle * (attention * (0.17 + 0.06 * pace) * drift(t * 1.21 + 23) + tremble)
      const nod = wiggle * (attention * 0.085 * drift(t * 0.77 + 5) + tremble)
      // Lower the tip until the soil stops it.
      const dip = wiggle * drum * (0.17 + 0.3 * beat)
      const x = side * 0.767 + sweep + look * 0.5
      const y = -0.722 + wiggle * 0.055 * drift(t * 0.61 + 31)
      const curve = (target: Vector3, i: number) => {
        const v = i / 12,
          u = (i - 12) / 36
        const a = side * 0.515
        let xx = x,
          yy = y,
          d = 0.48
        if (i < 12) {
          xx = a + v * (x - a) + side * 0.022 * v * (1 - v)
          yy = -1.24 + v * (y + 1.24) + 0.1 * v * (1 - v)
          d = 0.19 + 0.29 * v
        } else {
          const tip = (u / (count / 36 - 12 / 36)) ** 1.4
          xx -= side * (0.201 * u - 0.071 * Math.sin(Math.PI * u))
          xx += tip * (scan + look)
          yy += u * 0.174 + 0.094 * Math.sin(u * Math.PI) + tip * (nod - dip)
          d += u * 0.325 + tip * 0.3 * dip
        }
        const bend = Math.max(0, 1 - Math.abs(i - 12) * 0.4) ** 2
        return target.set((xx - side * 0.012 * bend) * d * lens * wide, (yy - 0.018 * bend) * d * lens, -d)
      }
      // Fold the antenna back from soil, seeds and walls. A wall ahead pushes
      // it toward the eye as well as up.
      away.set(0, 0, 1).transformDirection(c.matrixWorld).multiplyScalar(0.55)
      away.addScaledVector(up, 0.84).normalize()
      away2.copy(away).transformDirection(inverse)
      const want = this.want
      want.fill(0)
      for (let i = 12; i <= count; i += 4)
        want[i] = this.depth(curve(mid, i).applyMatrix4(c.matrixWorld), away)
      const fold = this.folds[k]
      const rise = this.ready ? 1 - Math.exp(-dt * 42) : 1,
        fall = this.ready ? 1 - Math.exp(-dt * 15) : 1
      for (let i = 12; i <= count; i++) {
        // The part behind a contact bends with it, as on a springy rod.
        let most = 0
        for (let j = 12; j <= count; j += 4) {
          if (!want[j]) continue
          const near = i < j ? ((i - 8) / (j - 8)) ** 1.5 : 1 - 0.3 * ((i - j) / (count - 12))
          most = Math.max(most, want[j] * near)
        }
        fold[i] += (most - fold[i]) * (most > fold[i] ? rise : fall)
      }
      const line = this.line
      for (let i = -1; i <= count + 1; i++) {
        const n = Math.max(12, Math.min(count, i))
        const soft = (fold[Math.max(12, n - 3)] + fold[n] * 2 + fold[Math.min(count, n + 3)]) / 4
        curve(line[i + 1], i).addScaledVector(away2, i < 12 ? 0 : soft)
      }
      // A tip at work touches the floor. Ground it with a small shadow.
      if (up.z > 0.5)
        for (const i of [count - 14, count - 7, count]) {
          world.copy(line[i + 1]).applyMatrix4(c.matrixWorld)
          const gap = world.z - this.ground(world.x, world.y)
          const dark = 0.34 * (1 - smooth(0.03, 0.42, gap))
          const r = 0.055 + 0.16 * Math.max(0, gap)
          if (dark > 0.01) this.shadows.drop(world.x + gap * 0.2, world.y - gap * 0.16, r * 1.5, r, c.rotation.z, dark)
        }
      for (let i = 0; i <= count; i++) {
        mid.copy(line[i + 1])
        tangent.subVectors(line[i + 2], line[i]).normalize()
        lateral.crossVectors(tangent, eyeAxis).normalize()
        normal.crossVectors(tangent, lateral).normalize()
        const f = (i - 12) / (count - 12)
        const ring = 0.91 - 0.077 * Math.cos(f * 11 * Math.PI * 2)
        const thickness = 0.00422 * Math.min(1.65, Math.max(0.67, wide))
        const r =
          thickness *
          (i <= 12 ? 1.17 - (0.15 * i) / 12 : ring * (1 + f * 0.18)) *
          (i === count ? 0.18 : i === count - 1 ? 0.81 : 1)
        for (let j = 0; j < sides; j++) {
          const theta = (j / sides) * Math.PI * 2
          const a = r * Math.cos(theta),
            b = r * Math.sin(theta)
          this.pos.setXYZ(
            (k * (count + 1) + i) * sides + j,
            mid.x + a * lateral.x + b * normal.x,
            mid.y + a * lateral.y + b * normal.y,
            mid.z + a * lateral.z + b * normal.z,
          )
        }
      }
    }
    this.ready = true
    this.pos.needsUpdate = true
  }
}
