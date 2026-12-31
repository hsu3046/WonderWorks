// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { Quaternion, Vector3 } from 'three'
import { BOTTOM, HEIGHT, LEFT, WIDTH, clamp, smooth, wrap, type Terrain } from './world'
import { queenDistance } from './routes'

// The eye follows a rounded inset of the tunnel, with the same soil boundary
// as the mesh. Minute grains tilt individual feet, not the whole head.
const cell = 0.375
const columns = Math.ceil(WIDTH / cell) + 10
const rows = Math.ceil(HEIGHT / cell) + 10
const kernel = [1, 4, 6, 4, 1]
const bottom = -4.24
const top = -1.01
const middle = (bottom + top) * 0.5
const radius = 1.19
const inset = 1.04
const edge = inset + radius

// Cubic B-splines give a continuous normal even where two passages merge.
function basis(t: number, b: Float64Array, db: Float64Array) {
  const a = 1 - t
  b[0] = (a * a * a) / 6
  b[1] = (4 - 6 * t * t + 3 * t * t * t) / 6
  b[2] = (4 - 6 * a * a + 3 * a * a * a) / 6
  b[3] = (t * t * t) / 6
  db[0] = -0.5 * a * a
  db[1] = 1.5 * t * t - 2 * t
  db[2] = 2 * a - 1.5 * a * a
  db[3] = 0.5 * t * t
}

class WallField {
  private cache = new Float32Array(columns * rows).fill(NaN)
  private bx = new Float64Array(4)
  private by = new Float64Array(4)
  private dx = new Float64Array(4)
  private dy = new Float64Array(4)
  gx = 0
  gy = 0
  constructor(private world: Terrain) {}
  private sample(i: number, j: number) {
    const idx = i + j * columns
    if (!Number.isNaN(this.cache[idx])) return this.cache[idx]
    let sum = 0
    for (let a = 0; a < 5; a++)
      for (let b = 0; b < 5; b++) {
        sum +=
          kernel[a] * kernel[b] * this.world.clearance(LEFT + (i + a - 6) * cell, BOTTOM + (j + b - 6) * cell)
      }
    this.cache[idx] = sum / 256
    return this.cache[idx]
  }
  read(x: number, y: number) {
    const u = clamp((x - LEFT) / cell + 4, 1, columns - 3)
    const v = clamp((y - BOTTOM) / cell + 4, 1, rows - 3)
    const i = Math.floor(u),
      j = Math.floor(v)
    basis(u - i, this.bx, this.dx)
    basis(v - j, this.by, this.dy)
    let sum = 0,
      gx = 0,
      gy = 0
    for (let b = 0; b < 4; b++)
      for (let a = 0; a < 4; a++) {
        const h = this.sample(i + a - 1, j + b - 1)
        sum += this.bx[a] * this.by[b] * h
        gx += this.dx[a] * this.by[b] * h
        gy += this.bx[a] * this.dy[b] * h
      }
    this.gx = gx / cell
    this.gy = gy / cell
    return sum
  }
}

export type Contact = 'floor' | 'wall' | 'ceiling'

/** Follow the inner shell on foot. The forward axis is parallel transported
 * through each small change of contact normal, including both vertical poles.
 * No world-up lookAt singularity or yaw inversion occurs on the roof. */
export class SurfaceWalker {
  readonly up = new Vector3(0, 0, 1)
  readonly forward = new Vector3(1, 0, 0)
  readonly centre = new Vector3()
  private wall: WallField
  private normal = new Vector3()
  private candidate = new Vector3()
  private direction = new Vector3()
  private right = new Vector3()
  private turn = new Quaternion()
  private roll = new Quaternion()
  private joining = false
  private vx = 0
  private vy = 0
  active = false
  constructor(private terrain: Terrain) {
    this.wall = new WallField(terrain)
  }
  get contact(): Contact {
    return !this.active || this.up.z > 0.84 ? 'floor' : this.up.z < -0.78 ? 'ceiling' : 'wall'
  }
  get speed() {
    return Math.hypot(this.vx, this.vy)
  }
  stop() {
    this.vx = this.vy = 0
  }
  reset() {
    this.stop()
    this.active = false
    this.joining = false
    this.up.set(0, 0, 1)
  }

  // Signed clearance for a rounded tunnel section. Return its analytic
  // derivative too, so a short Newton projection can keep each step attached.
  private field(p: Vector3, g: Vector3) {
    const x = edge - this.wall.read(p.x, p.y)
    const y = radius - (top - bottom) * 0.5 + Math.abs(p.z - middle)
    const a = Math.max(x, 0),
      b = Math.max(y, 0)
    const d = Math.hypot(a, b)
    const side = d > 1e-8 ? a / d : x > y ? 1 : 0
    const end = d > 1e-8 ? b / d : x > y ? 0 : 1
    g.set(side * this.wall.gx, side * this.wall.gy, p.z > middle ? -end : end)
    return radius - d - Math.min(Math.max(x, y), 0)
  }
  private project(p: Vector3) {
    const g = this.normal
    for (let i = 0; i < 7; i++) {
      const f = this.field(p, g)
      const norm = g.lengthSq()
      if (norm < 0.018) return false
      if (Math.abs(f) < 0.00001) {
        g.normalize()
        return true
      }
      p.addScaledVector(g, clamp(-f / norm, -0.32, 0.32))
    }
    return false
  }
  // Start rolling onto soil only when a manual step is aimed into it.
  enter(x: number, y: number, yaw: number, dx: number, dy: number, dt: number) {
    const v = Math.hypot(dx, dy)
    if (v < 0.02 || this.terrain.clearance(x, y) > edge + 0.75 + v * dt) return false
    const d = this.wall.read(x, y)
    // Begin at the tangent point, before a long step crosses the fillet.
    const approach = dx * this.wall.gx + dy * this.wall.gy
    if (approach > -0.055 * v || d + dt * approach > edge) return false
    const q = this.candidate.set(x, y, bottom)
    if (!this.project(q) || !this.safe(q)) return false
    this.centre.set(x, y, bottom)
    this.up.set(0, 0, 1)
    this.forward.set(Math.cos(yaw), Math.sin(yaw), 0)
    this.vx = dx * Math.sin(yaw) - dy * Math.cos(yaw)
    this.vy = dx * Math.cos(yaw) + dy * Math.sin(yaw)
    this.joining = true
    this.active = true
    return true
  }
  // A map tap or a tracked ant can place us inside the rounded edge before
  // we take the first step. Bring the feet and the view onto that arc at
  // the same bounded rate as a continuous approach from the chamber floor.
  private join(limit: number) {
    const angle = this.up.angleTo(this.normal)
    if (angle < 1e-6 || angle <= limit) {
      this.centre.copy(this.candidate)
      this.attach()
      this.joining = false
      return angle
    }
    const t = limit / angle
    this.centre.lerp(this.candidate, t)
    this.turn.setFromUnitVectors(this.up, this.normal)
    this.roll.identity().slerp(this.turn, t)
    this.up.applyQuaternion(this.roll).normalize()
    this.forward.applyQuaternion(this.roll).normalize()
    return limit
  }
  private attach() {
    this.turn.setFromUnitVectors(this.up, this.normal)
    this.up.copy(this.normal)
    this.forward.applyQuaternion(this.turn).projectOnPlane(this.up).normalize()
  }
  private safe(p: Vector3) {
    const w = this.terrain
    if (p.y > w.top(p.x) - 0.86 || w.clearance(p.x, p.y) < 0.47) return false
    if (p.z < middle) {
      if (queenDistance(p.x, p.y) < 1.71 || w.pile(p.x, p.y) > 2.68) return false
    }
    return true
  }
  // Prefer a nearby wall which a walker can meet squarely. The automatic
  // approach uses the same footsteps and clearances as keyboard input.
  approach(x: number, y: number, yaw: number) {
    let best = Infinity,
      aim: number | undefined
    const pileLimit = clamp(this.terrain.pile(x, y) + 0.03, 2.35, 2.715)
    const queenLimit = Math.min(1.95, queenDistance(x, y))
    for (let i = 0; i < 64; i++) {
      const a = yaw + (i * Math.PI) / 32,
        c = Math.cos(a),
        s = Math.sin(a)
      const turn = Math.abs(wrap(a - yaw))
      let effort = 1.8 * turn
      let prev = this.terrain.height(x, y)
      for (let r = 0.13; r < 26 && effort < best; r += 0.13) {
        const px = x + c * r,
          py = y + s * r
        const w = this.terrain
        if (
          py > w.top(px) - 1 ||
          queenDistance(px, py) < queenLimit ||
          w.pile(px, py) > pileLimit ||
          w.clearance(px, py) < 0.62
        )
          break
        const h = w.support(px, py)
        effort += 0.13 + Math.abs(h - prev) * 0.66
        prev = h
        if (w.clearance(px, py) > edge + 0.6) continue
        const d = this.wall.read(px, py)
        if (d < 1.35) {
          const dot =
            -(c * this.wall.gx + s * this.wall.gy) / Math.max(0.01, Math.hypot(this.wall.gx, this.wall.gy))
          if (dot < 0.78) break
          effort += 17 * (1 - dot)
          if (effort < best) {
            best = effort
            aim = wrap(a)
          }
          break
        }
      }
    }
    return aim
  }
  get uphill() {
    this.right.crossVectors(this.forward, this.up)
    if (Math.abs(this.up.z) > 0.992) return 0
    const slope = Math.atan2(-this.right.z, this.forward.z)
    // At the lip of a surface entrance the roof ends. Follow its curve
    // toward the interior instead of aiming out of the opening.
    const p = this.centre
    const room = this.terrain.top(p.x) - p.y
    const inside = (1 - smooth(1.35, 2.95, room)) * smooth(middle - 0.33, middle + 0.62, p.z)
    return wrap(slope + inside * clamp(6 * this.up.x, -1, 1))
  }
  private tryStep(length: number, angle: number) {
    const p = this.centre,
      q = this.candidate
    const limit = Math.cos(angle)
    for (let i = 0; i < 7; i++) {
      q.copy(p).addScaledVector(this.direction, length)
      if (!this.project(q) || !this.safe(q) || q.distanceTo(p) > length * 1.32 + 0.001) {
        length *= 0.38
        continue
      }
      const dot = this.normal.dot(this.up)
      // A short radius at a junction calls for shorter strides. Limit the
      // angular speed, including when sprinting, without rotating the horizon
      // independently of the body.
      if (dot < limit) {
        length *= Math.min(0.7, (0.95 * angle) / Math.acos(clamp(dot, -1, 1)))
        continue
      }
      p.copy(q)
      this.attach()
      return length
    }
    return 0
  }

  advance(x: number, y: number, look: number, pace: number, dt: number, calm: boolean) {
    this.forward.applyAxisAngle(this.up, look).normalize()
    const d = this.wall.read(this.centre.x, this.centre.y)
    const level = smooth(edge - 0.18, edge + 0.68, d)
    const speed = Math.min(pace, (calm ? 1.95 : 2.78) * Math.sqrt(pace / 5.4)) * (1 - level) + pace * level
    const k = 1 - Math.exp(-dt * 16)
    this.vx += (x * speed - this.vx) * k
    this.vy += (y * speed - this.vy) * k
    if (this.speed < 0.006) this.stop()
    const length = this.speed * dt
    if (!length) return 0
    const angularRate = (calm ? 1.55 : 2.38) * (pace > 7 ? 1.21 : 1)
    const limit = dt * angularRate
    const used = this.joining ? this.join(limit) : 0
    let travelled = used * radius
    if (this.joining || used >= limit) return travelled
    const stride = length * (1 - used / limit)
    const count = Math.ceil(stride / 0.041)
    for (let i = 0; i < count; i++) {
      this.right.crossVectors(this.forward, this.up)
      this.direction
        .copy(this.forward)
        .multiplyScalar(this.vy)
        .addScaledVector(this.right, this.vx)
        .normalize()
      const step = this.tryStep(stride / count, (limit - used) / count)
      if (!step) break
      travelled += step
    }
    return travelled
  }
  get backOnFloor() {
    return this.active && this.up.z > 0.9999 && this.wall.read(this.centre.x, this.centre.y) > edge + 0.03
  }
  // The smooth contact frame carries the body. Fine height corrections
  // account for the rendered terrain, seeds, and other ants underfoot.
  height(ground: number) {
    const p = this.centre,
      z = this.up.z
    const ceiling = this.terrain.ceiling(p.x, p.y)
    const base = p.z + (ground - bottom) * Math.max(0, z) ** 3
    const roofOffset = -0.66 + 0.31 * (this.terrain.floor(p.x, p.y, 0.5) * -1 - 5.6) - top
    return Math.min(ceiling - 0.43, Math.max(ground, base + roofOffset * Math.max(0, -z) ** 3))
  }
  azimuth(previous: number) {
    const t = this.forward
    return t.x * t.x + t.y * t.y > 0.025 ? Math.atan2(t.y, t.x) : previous
  }
  get incline() {
    const z = this.up.z
    return 0.396 * (1 - z) + 0.116 * (1 - z * z)
  }
}
