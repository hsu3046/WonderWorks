// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { clamp, smooth, wrap, type Point } from './world'
import type { Worker } from './colony'
import { queenRest } from './routes'

// Collision envelopes follow the gaster and face. Reserve the space around
// the jaws even when empty, so picking up a seed cannot enlarge a contact.
const disk = 0.28
const anticipate = 0.278
const aperture = 0.14
const spinMax = 7.15
const turnRate = 9
export const back = 0.39
export const front = 0.343
export const flank = (length: number) => length * 0.15 + 0.1

/** Minimum squared distance between two finite, oriented spine segments.
 * Clamp and reproject at the ends as well as testing the interior. */
export function axisGap(
  dx: number,
  dy: number,
  ax: number,
  ay: number,
  al: number,
  ah: number,
  bx: number,
  by: number,
  bl: number,
  bh: number,
) {
  const dot = ax * bx + ay * by
  const a = dx * ax + dy * ay,
    b = dx * bx + dy * by
  const det = 1 - dot * dot
  let u = clamp(det < 1e-9 ? a : (a - dot * b) / det, al, ah)
  const v = clamp(dot * u - b, bl, bh)
  u = clamp(a + dot * v, al, ah)
  const x = dx + v * bx - u * ax,
    y = dy + v * by - u * ay
  return x * x + y * y
}

const qx = Math.cos(queenRest.angle),
  qy = Math.sin(queenRest.angle)
export function clearQueen(x: number, y: number, c: number, s: number, L: number) {
  const radius = flank(L) + 1.28
  if (Math.abs(x - queenRest.x) > 10 || Math.abs(y - queenRest.y) > 7) return true
  return (
    axisGap(queenRest.x - x, queenRest.y - y, c, s, -back * L, front * L, qx, qy, -4.24, 2.18) >
    radius * radius
  )
}

export function clearWorker(x: number, y: number, c: number, s: number, L: number, v: Worker) {
  const dx = v.x - x,
    dy = v.y - y
  const range = 0.64 * (L + v.size) + 0.18
  if (dx * dx + dy * dy > range * range) return true
  if (dx * dx + dy * dy < (disk * (L + v.size)) ** 2) return false
  const radius = flank(L) + flank(v.size)
  return (
    axisGap(
      dx,
      dy,
      c,
      s,
      -back * L,
      front * L,
      Math.cos(v.heading),
      Math.sin(v.heading),
      -back * v.size,
      front * v.size,
    ) >
    radius * radius
  )
}

export interface Motion {
  vx: number
  vy: number
  spin: number
  side: number
  steering: number
  held: number
  blocked: number
  forward: number
  goal: number
  cruise: number
  gaze: number
  detourHeading: number
  detourTime: number
  reverse: number
  cooldown: number
  drive: number
  idle: number
  // Signed distance left to walk after turning clear of the wall.
  release: number
  releaseTime: number
  releaseHeading: number
  pivot: number
}

export const motion = (): Motion => ({
  vx: 0,
  vy: 0,
  spin: 0,
  side: 1,
  steering: 0,
  held: 0,
  blocked: 0,
  forward: 0,
  goal: 0,
  cruise: 0,
  gaze: 0,
  detourHeading: 0,
  detourTime: 0,
  reverse: 0,
  cooldown: 0,
  drive: 0,
  idle: 0,
  release: 0,
  releaseTime: 0,
  releaseHeading: 0,
  pivot: 0,
})

type Legal = (x: number, y: number) => boolean
const approach = (a: number, b: number, max: number) => a + clamp(b - a, -max, max)

/** Plan from one snapshot of the colony. A remembered passing side prevents
 * a pair from swapping sides repeatedly as their antennae meet. */
export class Traffic {
  private near: Worker[] = []
  private nearby: Worker[][] = []
  constructor(
    private all: Worker[],
    private legal: Legal,
  ) {}
  plan(w: Worker, dx: number, dy: number, pace: number, dt: number, guest?: Point) {
    const m = w.motion
    const near = (this.nearby[w.id] ??= [])
    this.near = near
    near.length = 0
    const direct = Math.atan2(dy, dx)
    let side = m.held > 0 ? m.side : 1
    let choose = Infinity
    m.held = Math.max(0, m.held - dt)
    const co = Math.cos(direct),
      si = Math.sin(direct)
    for (const v of this.all) {
      if (v === w || v.queen) continue
      const x = v.x - w.x,
        y = v.y - w.y
      const d2 = x * x + y * y
      if (d2 > 67) continue
      near.push(v)
      const across = y * co - x * si
      const u = x * co + y * si
      if (d2 < choose && u > 0 && Math.abs(across) < 2.16) {
        choose = d2
        if (m.held === 0) side = across < -0.5 ? -1 : 1
      }
    }
    m.cruise = pace
    m.goal = direct
    if (m.release || m.reverse > 0 || m.detourTime > 0) return
    // Probe headings, never displacement vectors. Test the near and far
    // positions against predicted neighbours, including the time to turn.
    const range = clamp(anticipate * pace, 1.05, 2.3)
    let low = Infinity
    const test = (shift: number) => {
      const a = direct + shift
      const turn = wrap(a - w.heading)
      const score =
        Math.abs(shift) +
        0.39 * Math.abs(turn) +
        0.36 * Math.abs(wrap(shift - m.steering)) +
        (shift * side > 0 ? 0.2 : 0)
      if (score >= low) return
      const c = Math.cos(a),
        s = Math.sin(a)
      const t = Math.min(0.48, Math.abs(turn) * 0.124)
      if (!this.sight(w, c, s, range)) return
      for (const u of [0.48, 1]) {
        const x = w.x + c * range * u,
          y = w.y + s * range * u
        if (!this.legal(x, y) || !clearQueen(x, y, c, s, w.size)) return
        if (
          guest &&
          (x - guest.x) ** 2 + (y - guest.y) ** 2 < 1.89 &&
          (w.x - guest.x) * c + (w.y - guest.y) * s < 0
        )
          return
        const ahead = clamp(t + anticipate * u, 0.06, 0.41)
        for (const v of near) {
          const vx = v.x + v.motion.vx * ahead - x
          const vy = v.y + v.motion.vy * ahead - y
          if (vx * vx + vy * vy > 22) continue
          const sum = w.size + v.size
          const gap = flank(w.size) + flank(v.size) + 0.1085
          if (
            vx * vx + vy * vy < (disk * sum) ** 2 ||
            axisGap(
              vx,
              vy,
              c,
              s,
              -back * w.size,
              front * w.size,
              Math.cos(v.heading),
              Math.sin(v.heading),
              -back * v.size,
              front * v.size,
            ) <
              gap * gap
          )
            return
        }
      }
      if (!this.pivot(w, turn)) return
      low = score
      m.goal = a
    }
    test(0)
    if (low === Infinity || low > 0.7) {
      for (const k of [0.34, -0.34, 0.67, -0.67, 1, -1, 1.34, -1.34, 1.72, -1.72, 2.14, -2.14])
        test(-side * k)
    }
    if (low === Infinity) {
      m.cruise = 0
      m.goal = w.heading
      m.steering *= 0.84
    } else {
      m.steering = wrap(m.goal - direct)
      if (Math.abs(m.steering) > 0.28) {
        m.side = m.steering < 0 ? 1 : -1
        m.held = 0.42
      }
    }
  }

  // A thin wing or edge of a seed can sit between the two main probes.
  // Check the ground on the way to each candidate, right from the toes.
  private sight(w: Worker, c: number, s: number, dist: number) {
    if (!this.legal(w.x + c * 0.038, w.y + s * 0.038)) return false
    for (let d = aperture; d < dist; d += aperture) if (!this.legal(w.x + c * d, w.y + s * d)) return false
    return true
  }

  private accepts(w: Worker, x: number, y: number, heading: number) {
    if (!this.legal(x, y)) return false
    const c = Math.cos(heading),
      s = Math.sin(heading)
    if (!clearQueen(x, y, c, s, w.size)) return false
    for (const v of this.near) if (!clearWorker(x, y, c, s, w.size, v)) return false
    return true
  }

  /** A free direction has to be reachable by rotating at the current
   * position. Test the whole arc so neither end swings through a neighbour. */
  private pivot(w: Worker, turn: number) {
    const n = Math.ceil(Math.abs(turn) / 0.19)
    for (let j = 1; j <= n; j++) {
      if (!this.accepts(w, w.x, w.y, w.heading + (turn * j) / n)) return false
    }
    return true
  }

  // When two workers cannot pass, one pauses while the other turns into
  // a clear opening. A short, straight backstep is a last resort in a pinch.
  private escape(w: Worker) {
    const m = w.motion
    const preferred = wrap(m.goal - w.heading)
    let score = -Infinity,
      best = 0
    const range = Math.min(1.42, w.size * 0.49)
    for (const offset of [
      0,
      -0.4,
      0.4,
      -0.79,
      0.79,
      -1.18,
      1.18,
      -1.57,
      1.57,
      -2.04,
      2.04,
      -2.59,
      2.59,
      Math.PI,
    ]) {
      const turn = wrap(preferred + offset * m.side)
      const a = w.heading + turn,
        c = Math.cos(a),
        s = Math.sin(a)
      const merit = 1.42 * Math.cos(offset) + 0.54 * Math.cos(turn)
      if (merit <= score || !this.accepts(w, w.x + c * range, w.y + s * range, a)) continue
      if (
        !this.sight(w, c, s, range) ||
        !this.accepts(w, w.x + c * range * 0.46, w.y + s * range * 0.46, a) ||
        !this.pivot(w, turn)
      )
        continue
      if (!this.accepts(w, w.x + c * 0.11, w.y + s * 0.11, a)) continue
      score = merit
      best = turn
    }
    if (score > -Infinity) {
      m.detourHeading = w.heading + best
      m.detourTime = 0.22 + Math.abs(best) * 0.167
    } else if (m.cooldown <= 0) {
      const room = w.size * (w.stale > 1.2 ? 0.163 : 0.34)
      if (this.accepts(w, w.x - room * Math.cos(w.heading), w.y - room * Math.sin(w.heading), w.heading)) {
        m.reverse = 0.045 + room / 2.8
        m.cooldown = 1.24
      }
    }
    m.blocked = 0
  }

  // A pair can be pinned against the same wall with no room for a whole
  // stride. Search reachable arcs in both directions for a shorter step,
  // including turning the abdomen away from a wall before backing up.
  private unpin(w: Worker) {
    const m = w.motion
    let best = -Infinity,
      facing = 0,
      drive = 0
    for (const sign of [-1, 1]) {
      for (let j = 0; j <= 38; j++) {
        const turn = sign * j * 0.083
        const angle = w.heading + turn
        if (j > 0 && !this.accepts(w, w.x, w.y, angle)) break
        const c = Math.cos(angle),
          s = Math.sin(angle)
        for (const dir of [1, -1]) {
          let room = 0
          // Probe the beginning of the step as closely as the shortened
          // stride below. A sliver of steep terrain can block the first
          // millimetre even though the landing point itself is open.
          for (const d of [0.0004, 0.003, 0.012, 0.045, 0.13, 0.23, 0.37, 0.56, 0.78, 1.05]) {
            if (!this.accepts(w, w.x + dir * d * c, w.y + dir * d * s, angle)) break
            room = d
          }
          if (room < 0.045) continue
          const score =
            room * (1 + 0.39 * dir * Math.cos(angle - m.goal)) + 0.14 * dir - Math.abs(turn) * 0.19
          if (score > best) {
            best = score
            facing = angle
            drive = dir * room
          }
        }
      }
    }
    m.idle = 0
    if (!drive) return
    m.detourTime = m.reverse = m.blocked = 0
    m.releaseHeading = facing
    m.release = drive
    m.releaseTime = 0.47 + Math.abs(facing - w.heading) * 0.26
  }

  move(w: Worker, dt: number) {
    const m = w.motion
    const x = w.x,
      y = w.y,
      old = w.heading
    this.near = this.nearby[w.id]
    m.detourTime = Math.max(0, m.detourTime - dt)
    m.cooldown = Math.max(0, m.cooldown - dt)
    m.reverse = Math.max(0, m.reverse - dt)
    if (m.release) {
      m.releaseTime -= dt
      if (m.releaseTime <= 0) m.release = 0
    }
    if (!m.release && m.idle > 1.46 + 0.035 * (w.id % 7)) this.unpin(w)
    if (!m.release && m.blocked > 0.18 + 0.033 * (w.id % 5) && m.reverse <= 0) this.escape(w)
    // A stopped worker can rotate in place. If the arc itself is
    // obstructed, wait for the neighbour or back up along the body axis.
    const reverse = m.reverse > 0
    let delta = reverse ? 0 : wrap((m.detourTime > 0 ? m.detourHeading : m.goal) - old)
    let speed = reverse ? -2.7 : m.detourTime > 0 ? Math.max(3.6, m.cruise) : m.cruise
    if (m.release) {
      delta = wrap(m.releaseHeading - old)
      speed = Math.abs(delta) > 0.062 ? 0 : clamp(m.release * 12, -2.5, 3.5)
    }
    if (!m.release && Math.abs(delta) > 2.48 && Math.abs(m.spin) > 0.5 && delta * m.spin < 0)
      delta += Math.sign(m.spin) * 2 * Math.PI
    m.gaze += (clamp(delta * 0.52, -0.37, 0.37) - m.gaze) * (1 - Math.exp(-dt * 17))
    const maxSpin = w.home ? 5.1 : spinMax
    m.spin = approach(m.spin, clamp(delta * turnRate, -maxSpin, maxSpin), dt * 67.5)
    speed *= 1 - smooth(0.28, 1.52, Math.abs(delta))
    m.forward = approach(m.forward, speed, dt * (speed < m.forward ? 68 : 42))
    let turn = m.spin * dt
    let step = m.forward * dt
    // Centre displacement is always collinear with the new heading. If a
    // neighbour moved first, the available stride is shortened, never slid.
    const fits = (angle: number, distance: number) => {
      const a = old + angle
      const sx = Math.cos(a) * distance,
        sy = Math.sin(a) * distance
      // Do not step across a narrow ridge into an isolated depression.
      if (Math.abs(distance) > 0.028 && !this.legal(x + sx * 0.5, y + sy * 0.5)) return false
      return this.accepts(w, x + sx, y + sy, a)
    }
    let impeded = false
    if (!fits(turn, step)) {
      impeded = true
      if (turn !== 0 && fits(turn, 0)) {
        step = 0
      } else if (step !== 0 && fits(0, step)) {
        turn = 0
      } else {
        let lo = 0,
          hi = 1
        for (let i = 0; i < 5; i++) {
          const t = (lo + hi) * 0.5
          if (fits(turn * t, step * t)) lo = t
          else hi = t
        }
        turn *= lo
        step *= lo
      }
      m.forward = step / dt
      m.spin = turn / dt
    }
    if (!reverse && (impeded || (Math.abs(step) < dt * 0.42 && Math.abs(turn) < dt * 0.8))) m.blocked += dt
    else m.blocked = Math.max(0, m.blocked - 1.6 * dt)
    if (m.release) {
      if (Math.sign(m.release) * step >= Math.abs(m.release) - 0.024) m.release = 0
      else m.release -= step
    }
    m.idle = Math.abs(step) < dt * 0.26 ? m.idle + dt : 0
    w.heading = wrap(old + turn)
    const dx = Math.cos(w.heading) * step,
      dy = Math.sin(w.heading) * step
    w.x = x + dx
    w.y = y + dy
    this.advance(w, dx, dy, turn, dt)
  }
  private advance(w: Worker, dx: number, dy: number, turn: number, dt: number) {
    const m = w.motion
    const step = Math.hypot(dx, dy, 0.355 * w.size * turn)
    w.travel += step
    // Decompose a planted foot's arc into translation and rotation.
    // A reverse step changes the direction of the swing, not its timing.
    const k = 1 - Math.exp(-dt * 18)
    const effort = Math.max(0.0001, step)
    m.drive += ((m.forward * dt) / effort - m.drive) * k
    m.pivot += ((0.355 * w.size * turn) / effort - m.pivot) * k
    w.speed += (step / dt - w.speed) * k
    m.vx += (dx / dt - m.vx) * k
    m.vy += (dy / dt - m.vy) * k
  }
  hold(w: Worker, dt: number) {
    const m = w.motion
    m.release = 0
    m.forward = m.spin = m.blocked = m.detourTime = m.reverse = 0
    m.gaze *= Math.exp(-dt * 11)
    this.advance(w, 0, 0, 0, dt)
  }
}
