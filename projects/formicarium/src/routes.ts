// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { BOTTOM, HEIGHT, LEFT, WIDTH, Terrain, clamp, distance, mix, type Point } from './world'

export const queenRest = { x: 1, y: -13.05, angle: Math.PI - 0.19 }

/** Distance from a small capsule along the queen's body, in the floor plane. */
export function queenDistance(x: number, y: number) {
  const q = queenRest
  const dx = x - q.x,
    dy = y - q.y
  const along = 0.982 * dx - 0.189 * dy,
    across = 0.982 * dy + 0.189 * dx
  const u = clamp(along, -2.12, 4.24)
  return Math.hypot(along - u, across) - (u < 1.45 ? 0.94 : 1.32)
}

const columns = WIDTH * 2,
  rows = HEIGHT * 2,
  cells = columns * rows
const col = (i: number) => (i % columns) * 0.5 + LEFT
const row = (i: number) => Math.floor(i / columns) * 0.5 + BOTTOM
const location = (i: number) => ({ x: col(i), y: row(i) })
const dirs = [-1, 1, -columns, columns, -columns - 1, -columns + 1, columns - 1, columns + 1]

class Queue {
  array: { i: number; cost: number }[] = []
  push(i: number, cost: number) {
    const a = this.array
    let k = a.length
    while (k) {
      const b = (k - 1) >> 1
      if (cost >= a[b].cost) break
      a[k] = a[b]
      k = b
    }
    a[k] = { i, cost }
  }
  pop() {
    const a = this.array,
      first = a[0],
      end = a.pop()!
    if (!a.length) return first.i
    let p = 0
    while (2 * p + 1 < a.length) {
      let c = 2 * p + 1
      if (c + 1 < a.length && a[c + 1].cost < a[c].cost) c++
      if (end.cost <= a[c].cost) break
      a[p] = a[c]
      p = c
    }
    a[p] = end
    return first.i
  }
}

// A one-millimetre navigation mesh derived from the finished terrain. Its
// costs bias self-guided walks away from steep banks and tall stacks of food.
export class Routes {
  readonly margin = new Float32Array(cells)
  private cost = new Float32Array(cells)
  // An observer has antennae in front of the eye. Keep the queen's moving
  // mandibles clear of that space even during a sustained forward press.
  private mouthRoom(x: number, y: number) {
    return queenDistance(x, y) - (this.courier ? 0.95 : 0.84)
  }
  private ready = false
  private links = new Uint8Array(cells)
  constructor(
    readonly world: Terrain,
    private courier = false,
  ) {}
  prepare() {
    if (this.ready) return
    this.ready = true
    for (let i = 0; i < cells; i++) {
      const x = col(i),
        y = row(i)
      const d = Math.min(this.world.clearance(x, y), this.world.top(x) - y, this.mouthRoom(x, y))
      if (d < 1.12) continue
      const height = this.world.pile(x, y)
      if (height > 2.3) continue
      if (this.courier && this.world.perch(x, y, 0.42) - this.world.height(x, y) > 2.12 && d > 2.23) continue
      this.margin[i] = d
      this.cost[i] = 0.5 + 0.56 * Math.max(0, 2.23 - d) ** 2 + 0.87 * height
    }
    // Two unobstructed sample points can straddle a beetle leg or the
    // crest of a seed. Validate the edges too, keeping only the connected
    // component of a known clear spot to project map taps onto.
    const queue = new Int32Array(cells),
      seen = new Uint8Array(cells)
    const root = this.nearest(visits.queen)
    queue[0] = root
    seen[root] = 1
    for (let head = 0, tail = 1; head < tail; head++) {
      const p = queue[head],
        x = col(p),
        y = row(p)
      for (let k = 0; k < dirs.length; k++) {
        const q = p + dirs[k]
        if (!this.cost[q] || Math.abs(x - col(q)) > 0.51) continue
        if (seen[q]) {
          const opposite = k < 4 ? k ^ 1 : 11 - k
          if (this.links[q] & (1 << opposite)) {
            this.links[p] |= 1 << k
            continue
          }
        }
        if (!this.clear({ x, y }, location(q), 0.96)) continue
        this.links[p] |= 1 << k
        if (!seen[q]) {
          seen[q] = 1
          queue[tail++] = q
        }
      }
    }
    for (let i = 0; i < cells; i++) if (!seen[i]) this.cost[i] = 0
  }
  nearest(point: Point) {
    this.prepare()
    let best = Infinity,
      id = 0
    for (let i = 0; i < cells; i++) {
      if (this.cost[i] === 0) continue
      const x = col(i),
        y = row(i)
      const d = (x - point.x) ** 2 + (y - point.y) ** 2
      if (d < best) {
        id = i
        best = d
      }
    }
    return id
  }
  resolve(p: Point) {
    return location(this.nearest(p))
  }
  legal(x: number, y: number) {
    return (
      y < this.world.top(x) - 0.85 &&
      this.world.clearance(x, y) > 0.93 &&
      this.mouthRoom(x, y) > 0.86 &&
      this.world.pile(x, y) < 2.72
    )
  }
  clear(a: Point, b: Point, margin = 1.05) {
    const n = Math.ceil(distance(a, b) * (this.courier ? 6 : 10))
    for (let i = 1; i <= n; i++) {
      const x = mix(a.x, b.x, i / n),
        y = mix(a.y, b.y, i / n)
      if (!this.legal(x, y) || this.world.clearance(x, y) < margin) return false
      if (!this.courier && margin > 1.25 && this.world.pile(x, y) > 1.12) return false
    }
    return true
  }
  find(start: Point, end: Point) {
    const a = this.nearest(start),
      b = this.nearest(end)
    const queue = new Queue()
    const parent = new Int32Array(cells).fill(-1)
    const visited = new Uint8Array(cells)
    const best = new Float32Array(cells).fill(Infinity)
    best[a] = 0
    queue.push(a, 0)
    while (queue.array.length) {
      const p = queue.pop()
      if (p === b) break
      if (visited[p]) continue
      visited[p] = 1
      for (let k = 0; k < 8; k++) {
        const q = p + dirs[k]
        if (!(this.links[p] & (1 << k)) || visited[q]) continue
        const d = best[p] + this.cost[q] * (k < 4 ? 1 : Math.SQRT2)
        if (d >= best[q]) continue
        parent[q] = p
        best[q] = d
        queue.push(q, d + Math.hypot(col(q) - col(b), row(q) - row(b)))
      }
    }
    if (parent[b] < 0 || !this.clear(start, location(a), 0.93)) return []
    const points: Point[] = []
    for (let p = b; p !== -1; p = parent[p]) points.push(location(p))
    points.reverse()
    const path: Point[] = [{ ...start }]
    let j = 0
    while (j < points.length) {
      const prev = path[path.length - 1]
      let k = Math.min(j + 9, points.length - 1)
      while (k > j && !this.clear(prev, points[k], 1.31)) k--
      if (!this.clear(prev, points[k], 0.93)) return []
      if (distance(prev, points[k]) > 0.0001) path.push(points[k])
      j = k + 1
    }
    return path
  }
}

export type Location = 'granary' | 'brood' | 'queen' | 'pantry'
export const places: Location[] = ['granary', 'brood', 'queen', 'pantry']
export const names = { granary: '씨앗 창고', brood: '육아실', queen: '여왕방', pantry: '먹이방' }
export const visits: Record<Location, { x: number; y: number; yaw: number; pitch: number }> = {
  granary: { x: -37.9, y: 9, yaw: Math.PI - 0.048, pitch: -0.08 },
  brood: { x: -39.6, y: -15.2, yaw: -1.92, pitch: -0.17 },
  queen: { x: -7.85, y: -11.79, yaw: -0.138, pitch: 0.028 },
  pantry: { x: 63.2, y: 16.8, yaw: -2.79, pitch: -0.105 },
}
