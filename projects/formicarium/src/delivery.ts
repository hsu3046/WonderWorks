// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import type { Worker } from './colony'
import { clamp, smooth, type NodeId, type Trail, type Terrain } from './world'

export type Cargo = 'wheat' | 'fennel' | 'pearl'
export type Store = {
  x: number
  y: number
  z: number
  yaw: number
  pitch: number
  length: number
  breadth: number
  height: number
  kind: Cargo
  age: number
  depth: number
}
export const handlingTime = 0.82
export const cargoLength = (w: Worker) => w.size * (w.cargo === 'pearl' ? 0.165 : 0.395)

type Graph = Record<NodeId, Trail[]>
type Costs = Record<NodeId, number>

/** Shortest remaining distance to the edge of any suitable pile. These
 * distances are in scene units, including bends and detours. */
function distances(graph: Graph, destinations: NodeId[]) {
  const ids = Object.keys(graph) as NodeId[]
  const cost = Object.fromEntries(ids.map((id) => [id, Infinity])) as Costs
  for (const id of destinations) cost[id] = 0
  for (let n = 1; n < ids.length; n++) {
    let changed = false
    for (const id of ids)
      for (const edge of graph[id]) {
        const d = edge.length + cost[edge.to]
        if (d >= cost[id]) continue
        cost[id] = d
        changed = true
      }
    if (!changed) break
  }
  return cost
}

export class Deliveries {
  private eggs: Costs
  private grain: Costs
  readonly loose: Store[] = []
  constructor(
    private graph: Graph,
    private terrain: Terrain,
  ) {
    this.eggs = distances(graph, ['brood'])
    this.grain = distances(graph, ['granary', 'loft', 'low', 'store'])
  }
  route(kind: Cargo, from: NodeId) {
    const costs = kind === 'pearl' ? this.eggs : this.grain
    if (costs[from] === 0) return null
    return this.graph[from].reduce((a, b) => (a.length + costs[a.to] <= b.length + costs[b.to] ? a : b))
  }
  /** Tilt the package onto actual support at both ends. At a convex edge
   * keep the centre high enough that the grain cannot cut through the pile. */
  placement(w: Worker, kind: Cargo): Store {
    const length = cargoLength(w)
    const egg = kind === 'pearl'
    const breadth = length * (egg ? 0.53 : kind === 'wheat' ? 0.41 : 0.34)
    const height = length * (egg ? 0.54 : 0.35)
    const reach = w.size * (0.398 + 0.031 * clamp((w.size - 2.32) * 1.8, 0, 1))
    const resting = w.heading + 1.11 + 0.25 * Math.sin(w.seed)
    const floor = this.terrain.height(w.x, w.y)
    let best: Store | undefined,
      penalty = Infinity
    for (let i = 0; i < 78; i++) {
      // First try the exact spot below the jaws. Probe a spiral around
      // it to find a lower shoulder when an earlier grain fills that spot.
      const r = 0.202 * Math.sqrt(i)
      const a = i * 2.399963 + w.seed
      const x = w.x + reach * Math.cos(w.heading) + Math.cos(a) * r
      const y = w.y + reach * Math.sin(w.heading) + Math.sin(a) * r
      const yaw = resting + Math.sin(a) * Math.min(r * 0.47, 0.52)
      const cos = Math.cos(yaw),
        sin = Math.sin(yaw)
      const ground = (u: number, v: number) => {
        const a = x + u * length * cos - v * breadth * sin,
          b = y + u * length * sin + v * breadth * cos
        return this.support(a, b, this.terrain.support(a, b))
      }
      const front = ground(0.335, 0),
        rear = ground(-0.335, 0)
      const pitch = clamp(Math.atan2(rear - front, length * 0.67), -0.72, 0.72)
      const mid = Math.max(ground(0, 0), Math.max(ground(0, 0.33), ground(0, -0.33)) - 0.098 * height)
      const base = Math.max(mid, 0.5 * (rear + front) - height * 0.12, Math.max(rear, front) - 0.226 * length)
      const dz = base - floor
      const cost =
        0.32 * r +
        0.23 * r * r +
        0.22 * Math.abs(pitch) +
        0.69 * dz +
        2.7 * Math.max(0, dz - 0.97) +
        1.55 * Math.max(0, dz - 1.43) ** 2
      if (cost < penalty) {
        penalty = cost
        const z = Math.min(-0.66, base + 0.465 * height)
        const depth = Math.max(1.5 * height, z - this.terrain.support(x, y) + 0.78 * height)
        best = { x, y, z, yaw, pitch, length, breadth, height, kind, age: 0, depth }
      }
      if (0.32 * r + 0.23 * r * r > penalty + 0.22) break
    }
    return best!
  }
  /** The live top layer rests on the pre-settled stores. Over a minute
   * those deposits gradually blend into the deeper, baked pile. */
  leave(parcel: Store) {
    if (this.loose.length >= 52) this.loose.shift()
    this.loose.push(parcel)
  }
  advance(dt: number) {
    for (const p of this.loose) {
      p.age += dt
      if (p.age > 28) p.z -= (dt * p.depth) / 32
    }
    while (this.loose.length && this.loose[0].age >= 60) this.loose.shift()
  }
  support(x: number, y: number, base: number, layer = this.loose) {
    for (const p of layer) {
      const dx = x - p.x,
        dy = y - p.y
      if (Math.abs(dx) > 1.36 || Math.abs(dy) > 1.36) continue
      const c = Math.cos(p.yaw),
        s = Math.sin(p.yaw)
      const u = dx * c + dy * s,
        v = dy * c - dx * s
      const r = ((2 * u) / p.length) ** 2 + ((2 * v) / p.breadth) ** 2
      if (r >= 1) continue
      const z = p.z - u * Math.sin(p.pitch) + 0.5 * p.height * Math.sqrt(1 - r)
      base = Math.max(base, z)
    }
    return base
  }
}

/** 1 at the jaws, 0 on the ground. Ease the last part of a set-down. */
export function grip(w: Worker) {
  if (!w.parcel) return 1
  const f = smooth(0.04, 0.93, w.wait / handlingTime)
  return w.dropping ? f : 1 - f
}
