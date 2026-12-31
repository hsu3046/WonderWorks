// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import plan from './plan.json'
import type { Library } from './library'

export const millimetresPerUnit = plan.millimetresPerUnit
export const [LEFT, BOTTOM, RIGHT, TOP] = plan.bounds
export const WIDTH = RIGHT - LEFT,
  HEIGHT = TOP - BOTTOM,
  ppm = 8
export const W = WIDTH * ppm + 1,
  H = HEIGHT * ppm + 1
export const TAU = Math.PI * 2
export const clamp = (x: number, min: number, max: number) => Math.max(min, Math.min(max, x))
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}
export const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
export function random(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

export type Point = { x: number; y: number }
export type NodeId = keyof typeof plan.nodes
export const nodes = Object.fromEntries(
  Object.entries(plan.nodes).map(([k, [x, y]]) => [k, { x, y }]),
) as Record<NodeId, Point>
export const rooms = plan.chambers as [NodeId, number, number, number, number][]
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)

export class Terrain {
  constructor(readonly lib: Pick<Library, 'pixels' | 'edge' | 'support'>) {
    if (lib.pixels.length !== 4 * W * H || lib.edge.length !== W)
      throw Error('Relief and plan have different dimensions.')
  }
  private sample(x: number, y: number, k: number) {
    x = clamp((x - LEFT) * ppm, 0, W - 1.001)
    y = clamp((y - BOTTOM) * ppm, 0, H - 1.001)
    const i = Math.floor(x),
      j = Math.floor(y),
      a = (i + j * W) * 4 + (k % 4),
      b = a + W * 4
    const p = k > 3 ? this.lib.support : this.lib.pixels
    return mix(mix(p[a], p[a + 4], x - i), mix(p[b], p[b + 4], x - i), y - j) / 255
  }
  height(x: number, y: number) {
    return this.sample(x, y, 0) * 8 - 8
  }
  /** Same vertical displacement as the internal roof in land.ts. */
  ceiling(x: number, y: number) {
    const f = -this.height(x, y) - 1.89
    const rough = 0.137 * Math.sin(x * 2.3 + y * 0.54) + 0.089 * Math.cos(y * 3.65 + x * 0.74)
    const thickness = 0.283 + 0.22 * Math.cos(x * 0.776 + y * 0.43) + rough
    return -1.89 + 0.657 * f - smooth(-0.3, 1.94, f) * thickness
  }
  pile(x: number, y: number) {
    return this.sample(x, y, 6) * 5
  }
  support(x: number, y: number) {
    return this.height(x, y) + this.pile(x, y)
  }
  perch(x: number, y: number, span = 0.26) {
    return Math.max(
      this.support(x, y),
      this.support(x - span, y) - 0.1,
      this.support(x + span, y) - 0.1,
      this.support(x, y - span) - 0.1,
      this.support(x, y + span) - 0.1,
    )
  }
  private ramp?: Float32Array
  /** A short foothold before the vertical edges of seeds and insect shells.
   * Dilate the static relief in two distance passes. Only the observer uses
   * this envelope, so the feet of the small workers still touch each grain. */
  foothold(x: number, y: number) {
    const w = (W + 1) >> 1,
      h = (H + 1) >> 1
    if (!this.ramp) {
      const z = (this.ramp = new Float32Array(w * h).fill(-8))
      const { support, pixels } = this.lib
      for (let j = 0; j < H; j++)
        for (let i = 0; i < W; i++) {
          const k = 4 * (i + j * W),
            pile = support[k + 2]
          if (pile < 9 || pixels[k + 1] < 76) continue
          const n = (i >> 1) + (j >> 1) * w
          const height = Math.min(-1.75, (pixels[k] * 8 + pile * 5) / 255 - 8)
          z[n] = Math.max(z[n], height)
        }
      const step = (1.22 * 2) / ppm,
        diag = step * Math.SQRT2
      // A one-cell border stays empty outside the acrylic.
      for (const dir of [1, -1]) {
        for (let j = dir > 0 ? 1 : h - 2; j > 0 && j < h - 1; j += dir) {
          for (let i = dir > 0 ? 1 : w - 2; i > 0 && i < w - 1; i += dir) {
            const k = i + j * w,
              prev = k - dir * w
            z[k] = Math.max(z[k], z[k - dir] - step, z[prev] - step, z[prev - 1] - diag, z[prev + 1] - diag)
          }
        }
      }
    }
    x = clamp(((x - LEFT) * ppm) / 2 - 0.25, 0, w - 1.001)
    y = clamp(((y - BOTTOM) * ppm) / 2 - 0.25, 0, h - 1.001)
    const i = Math.floor(x),
      j = Math.floor(y),
      a = i + j * w,
      b = a + w,
      z = this.ramp
    return mix(mix(z[a], z[a + 1], x - i), mix(z[b], z[b + 1], x - i), y - j)
  }
  light(x: number, y: number) {
    return this.sample(x, y, 2)
  }
  clearance(x: number, y: number) {
    return this.sample(x, y, 1) * 16 - 4
  }
  /** Low-pass surface height for a standing animal or a handheld camera. */
  floor(x: number, y: number, span = 0.3) {
    return (
      (2 * this.height(x, y) +
        this.height(x - span, y) +
        this.height(x + span, y) +
        this.height(x, y - span) +
        this.height(x, y + span)) /
      6
    )
  }
  top(x: number) {
    const i = clamp((x - LEFT) * ppm, 0, W - 1.001),
      n = Math.floor(i)
    return mix(this.lib.edge[n], this.lib.edge[n + 1], i - n)
  }
  /** Resolve a small displacement against the very same chamber relief used by the shader. */
  slide(p: Point, dx: number, dy: number, radius = 1.2) {
    const x = p.x + dx,
      y = p.y + dy
    if (y > this.top(x) - 0.65) return
    const d = this.clearance(x, y)
    if (d >= radius || d > this.clearance(p.x, p.y)) {
      p.x = x
      p.y = y
      return
    }
    const nx = this.clearance(x + 0.32, y) - this.clearance(x - 0.32, y)
    const ny = this.clearance(x, y + 0.32) - this.clearance(x, y - 0.32)
    const proj = Math.min(0, (nx * dx + ny * dy) / (nx * nx + ny * ny + 0.00001))
    const u = x - nx * proj,
      v = y - ny * proj
    if (this.clearance(u, v) >= radius - 0.035 && v < this.top(u) - 0.65) {
      p.x = u
      p.y = v
    }
  }
}

export type Trail = {
  from: NodeId
  to: NodeId
  length: number
  points: Point[]
  radius: number
}
const cubic = (a: number, b: number, c: number, d: number, t: number) =>
  b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (-a + 3 * b - 3 * c + d)))

/** Fixed-distance centre lines serve traffic and guided walks. Manual walks use only the relief. */
function line(from: NodeId, to: NodeId, radius: number, knots: number[][]): Trail {
  const k = [nodes[from], ...knots.map(([x, y]) => ({ x, y })), nodes[to]]
  const fine = [k[0]],
    lengths = [0]
  let length = 0
  for (let i = 1; i < k.length; i++) {
    const a = k[i - 2] ?? k[i - 1],
      b = k[i - 1],
      c = k[i],
      d = k[i + 1] ?? c
    for (let j = 1; j <= 40; j++) {
      const p = { x: cubic(a.x, b.x, c.x, d.x, j / 40), y: cubic(a.y, b.y, c.y, d.y, j / 40) }
      length += distance(fine[fine.length - 1], p)
      fine.push(p)
      lengths.push(length)
    }
  }
  const points: Point[] = []
  let i = 1
  const n = Math.ceil(length * 4)
  for (let j = 0; j <= n; j++) {
    const s = length * (j / n)
    while (i < fine.length - 1 && lengths[i] < s) i++
    const a = fine[i - 1],
      b = fine[i],
      t = (s - lengths[i - 1]) / (lengths[i] - lengths[i - 1])
    points.push({ x: mix(a.x, b.x, t), y: mix(a.y, b.y, t) })
  }
  return { from, to, radius, length, points }
}

export const paths = (plan.paths as [NodeId, NodeId, number, ...number[][]][]).map(([u, v, r, ...k]) =>
  line(u, v, r, k),
)
export function pointOn(path: Trail, s: number): Point {
  const a = path.points,
    i = clamp(s / path.length, 0, 1) * (a.length - 1)
  const j = Math.min(i | 0, a.length - 2)
  return { x: mix(a[j].x, a[j + 1].x, i - j), y: mix(a[j].y, a[j + 1].y, i - j) }
}
export function nearest(target: Point) {
  let trail = paths[0],
    s = 0,
    dist = Infinity
  for (const path of paths) {
    for (let i = 0; i < path.points.length; i++) {
      const q = path.points[i],
        d = (q.x - target.x) ** 2 + (q.y - target.y) ** 2
      if (d < dist) {
        dist = d
        trail = path
        s = (i * path.length) / (path.points.length - 1)
      }
    }
  }
  return { trail, s, dist: Math.sqrt(dist) }
}
