// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { clamp, mix, smooth, wrap, type Terrain, type Point } from './world'
import type { Worker } from './colony'
import { clearWorker } from './traffic'

export interface Bite extends Point {
  z: number
  weight: number
}
export interface Husk extends Point {
  visible: boolean
  z: number
  yaw: number
  pitch: number
  roll: number
  lift: number
}
const hull = (): Husk => ({ visible: false, x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, lift: 0 })
export const length = 3.76,
  breadth = 3.62,
  thickness = 2.92
const radius = 8.44,
  run = 6.04
// The west inlet bends into the fork. Coordinates along the bend and
// across it are shared by the food, the three grips and the shadow.
function bend(s: number) {
  const yaw = -0.213 - s / radius
  return {
    x: -63.87 - radius * (Math.sin(yaw) + Math.sin(0.213)),
    y: 30.4 + radius * (Math.cos(yaw) - Math.cos(0.213)),
    yaw,
  }
}
function slot(p: ReturnType<typeof bend>, along: number, across: number) {
  const c = Math.cos(p.yaw),
    s = Math.sin(p.yaw)
  return { x: p.x + c * along - s * across, y: p.y + s * along + c * across }
}
// Grip positions follow the tapered shoulder and the broad heel. Use the
// same ZYX rotation as the mesh, even on the cross-slope at the entrance.
const contacts = [
  [1.47, -0.605, -0.04],
  [1.48, 0.585, -0.04],
  [-1.794, 0.02, -0.09],
]
function grip(g: Husk, i: number) {
  const [x, y, z] = contacts[i]
  const a = y * Math.cos(g.roll) - z * Math.sin(g.roll)
  const b = y * Math.sin(g.roll) + z * Math.cos(g.roll)
  const pin = slot(g, x * Math.cos(g.pitch) + b * Math.sin(g.pitch), a)
  return { ...pin, z: g.z + b * Math.cos(g.pitch) - x * Math.sin(g.pitch) }
}
const hands = [
  [2.43, -0.77],
  [2.42, 0.74],
  [-2.81, 0],
]
const approachLength = [1.23, 1.69, -0.54]

/** Two workers pull while backing up. The third pushes at the blunt end.
 * Only one object carries the load. Every jaw uses a point on this same pose.
 * All time, including short regrips, advances on the colony clock. */
export class Haul {
  readonly seed = hull()
  readonly deposit = hull()
  readonly team: Worker[]
  private elapsed = 0
  private duration = 37
  private trip = 0
  private storedAge = Infinity
  private slots = hands.map(() => ({ x: 0, y: 0, heading: 0, drive: 1 }))
  constructor(
    private terrain: Terrain,
    private workers: Worker[],
    team: Worker[],
  ) {
    this.team = team
    for (const [i, w] of team.entries()) {
      w.home = 'west'
      w.cargo = null
      w.size = [2.17, 2.24, 2.38][i]
      w.bite = { x: 0, y: 0, z: 0, weight: 0 }
    }
    this.tick(0)
  }
  get phase() {
    const t = this.elapsed
    return t < 1.65 ? 'gather' : t < 8.1 ? 'carry' : t < 9.4 ? 'unload' : t < 15.6 ? 'return' : 'rest'
  }
  get focus() {
    const t = this.elapsed
    const a = this.seed,
      b = this.deposit
    const u = smooth(9.4, 14.5, t)
    if (t < 9.4) return a
    const mouth = bend(0)
    return { x: mix(b.x, mouth.x, u), y: mix(b.y, mouth.y, u) }
  }
  call() {
    if (this.elapsed >= 9.4) this.duration = Math.min(this.duration, Math.max(18, this.elapsed + 2.1))
  }
  support(x: number, y: number, base: number) {
    for (const g of [this.seed, this.deposit]) {
      if (!g.visible || Math.abs(g.x - x) > 2.1 || Math.abs(g.y - y) > 2.1) continue
      const c = Math.cos(g.yaw),
        s = Math.sin(g.yaw),
        dx = x - g.x,
        dy = y - g.y
      const a = dx * c + dy * s,
        b = dy * c - dx * s
      const r = (a / 2.03) ** 2 + (b / (1.25 - 0.125 * a)) ** 2
      if (r < 1)
        base = Math.max(base, g.z - a * Math.sin(g.pitch) + b * Math.sin(g.roll) + 0.54 * Math.sqrt(1 - r))
    }
    return base
  }
  private pose(g: Husk, p: ReturnType<typeof bend>, lift: number, depth: number, time: number) {
    Object.assign(g, p)
    const h = (l: number, d: number) => {
      const v = slot(p, l, d)
      return this.terrain.floor(v.x, v.y, 0.36)
    }
    g.lift = lift
    g.pitch = clamp((h(-1.32, 0) - h(1.32, 0)) / 2.64, -0.27, 0.27) + 0.028 * lift * Math.sin(time * 5.1)
    g.roll = clamp((h(0, 0.84) - h(0, -0.84)) / 1.68, -0.26, 0.26) + 0.065 * lift * Math.sin(time * 3.55)
    g.z =
      Math.max(h(0, 0) + 0.45, h(0.94, 0) + 0.35 + 0.94 * g.pitch, h(-0.94, 0) + 0.37 - 0.94 * g.pitch) +
      lift * (0.145 + 0.028 * Math.sin(time * 9.2)) -
      depth * 1.78
  }
  tick(dt: number) {
    let t = this.elapsed + dt
    if (t >= this.duration) {
      t = 0
      this.trip++
      this.duration = 34 + 6 * (1 + Math.cos(this.trip * 13.9))
    }
    const ramp = (a: number, b: number) => smooth(a, b, t)
    // Three bouts separated by a pause for the rear ant to regain footing.
    const progress = 0.34 * ramp(1.7, 3.65) + 0.42 * ramp(3.94, 6.28) + 0.24 * ramp(6.48, 8.12)
    const centre = bend(run * progress)
    for (let i = 0; i < 3; i++) {
      const w = this.team[i],
        a = this.slots[i]
      const approach = ramp(0.1 + i * 0.21, 1.12 + i * 0.17)
      const away = ramp(9.2 + 0.18 * i, 10.38 + 0.2 * i)
      const back = ramp(10.62 + i * 0.43, 14.05 + i * 0.52)
      const rest = ramp(16.1, 16.93) * (1 - ramp(this.duration - 2, this.duration - 0.5))
      const loose = 1 - approach + away
      const [u, v] = hands[i]
      const stride =
        rest *
        (0.32 * smooth(0.23, 0.96, Math.sin(t * (0.85 + i * 0.17) + i)) -
          0.34 * smooth(0.31, 0.98, Math.cos(t * 0.77 + 3 * i)))
      const travel =
        run * progress * (1 - back) +
        loose *
          (mix(approachLength[i], i === 2 ? -0.35 : 0.4, away * (1 - back)) + stride * (i === 2 ? 0.33 : 1))
      const route = bend(travel)
      const at = slot(route, u, v)
      const dx = at.x - w.x,
        dy = at.y - w.y
      a.x = at.x
      a.y = at.y
      // The pusher faces inward at delivery. Turn on planted feet before
      // returning to the entrance, then turn back to inspect the new seed.
      const turn = i === 2 ? ramp(10.79, 11.48) + ramp(15.12, 15.94) : 1
      a.heading = wrap(route.yaw - Math.atan2(u, radius + v) + turn * Math.PI)
      a.drive = 0
      if (dt && dx * dx + dy * dy > 1e-18) {
        // Keep the long axis collinear with each actual stride. Genuine
        // backing steps play the tripod gait in the opposite direction.
        const bearing = Math.atan2(dy, dx)
        a.drive = Math.cos(bearing - w.heading) < 0 ? -1 : 1
        a.heading = wrap(bearing + (a.drive < 0 ? Math.PI : 0))
      }
      if (
        dt &&
        this.workers.some(
          (other) =>
            !other.bite &&
            !other.queen &&
            !clearWorker(at.x, at.y, Math.cos(a.heading), Math.sin(a.heading), w.size, other),
        )
      ) {
        for (const member of this.team) member.speed = member.motion.vx = member.motion.vy = 0
        return
      }
    }
    if (t >= 9.4 && this.elapsed < 9.4) this.storedAge = 0
    this.storedAge += dt
    this.elapsed = t
    const lift = ramp(1.31, 1.72) * (1 - ramp(8.08, 8.88))
    // Keep the delivered seed underfoot while the ants turn back. Like
    // individual parcels it then settles slowly into the floor of the store.
    this.deposit.visible = this.storedAge < 17.8
    if (this.deposit.visible) this.pose(this.deposit, bend(run), 0, smooth(6, 17.8, this.storedAge), 0)
    this.seed.visible = t < 9.4 || t >= 13.7
    if (t < 9.4) this.pose(this.seed, centre, lift, 0, t)
    else if (this.seed.visible) {
      // Another seed rolls in from the foliage above the opening.
      const g = this.seed,
        entry = 1 - ramp(13.7, 15.45)
      this.pose(g, bend(0), 0, 0, t)
      g.y += 5.62 * entry
      g.x -= 0.36 * entry
      g.yaw -= 0.32 * entry
      g.roll -= 5.53 * entry
      g.z += 0.69 * Math.sin(entry * Math.PI) - 3.7 * smooth(0.67, 1, entry)
    }
    for (let i = 0; i < 3; i++) {
      const w = this.team[i],
        a = this.slots[i]
      const dx = a.x - w.x,
        dy = a.y - w.y
      w.motion.vx = dt ? dx / dt : 0
      w.motion.vy = dt ? dy / dt : 0
      const pivot = dt && !a.drive ? (wrap(a.heading - w.heading) * 0.355 * w.size) / dt : 0
      w.speed = Math.hypot(w.motion.vx, w.motion.vy, pivot)
      if (w.speed > 0.002) {
        w.motion.drive = a.drive
        w.motion.pivot = pivot / w.speed
      }
      w.moving = w.speed > 0.002
      w.travel += w.speed * dt
      w.x = a.x
      w.y = a.y
      w.heading = a.heading
      w.task = this.trip + 1
      const bite = w.bite!
      Object.assign(bite, grip(this.seed, i))
      bite.weight = ramp(0.81 + 0.18 * i, 1.22 + 0.18 * i) * (1 - ramp(8.86 + 0.1 * i, 9.19 + 0.1 * i))
    }
  }
}
