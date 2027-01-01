// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {
  type Point,
  type Trail,
  type NodeId,
  Terrain,
  paths,
  nodes,
  pointOn,
  clamp,
  mix,
  random,
  TAU,
  distance,
} from './world'
import { Traffic, motion, type Motion, clearWorker, clearQueen } from './traffic'
import { Routes, queenDistance, queenRest } from './routes'
import { Deliveries, handlingTime, type Cargo, type Store } from './delivery'

import { Haul, type Bite } from './haul'

export interface Worker extends Point {
  bite?: Bite
  id: number
  size: number
  heading: number
  trail: Trail
  s: number
  travel: number
  pace: number
  speed: number
  wait: number
  seed: number
  cargo: Cargo | null
  parcel?: Store
  dropping?: boolean
  home: NodeId | null
  queen: boolean
  motion: Motion
  stale: number
  task: number
  moving: boolean
}

const entrances = new Set<NodeId>(['west', 'east', 'gate'])
const nurseHomes: NodeId[] = [
  'cellar',
  'silo',
  'nook',
  'eastHall',
  'deep',
  'atrium',
  'alcove',
  'queen',
  'pantry',
  'granary',
  'brood',
  'brood',
  'queen',
  'granary',
  'pantry',
  'store',
  'husk',
  'loft',
  'low',
  'brood',
  'queen',
  'granary',
]

function bearing(t: Trail, s: number) {
  const a = pointOn(t, s - 0.61),
    b = pointOn(t, s + 0.61)
  return Math.atan2(b.y - a.y, b.x - a.x)
}

function resample(t: Trail, source: Point[], routes: Routes) {
  let points = source
  // Round each turn on the one-millimetre grid before redistributing samples
  // over arc length. Lane offsets can then vary smoothly with curvature.
  for (let pass = 0; pass < 3; pass++) {
    const dense = [points[0]]
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1],
        b = points[i]
      for (const k of [0.26, 0.74]) dense.push({ x: mix(a.x, b.x, k), y: mix(a.y, b.y, k) })
    }
    dense.push(points[points.length - 1])
    if (dense.some((v) => !routes.legal(v.x, v.y))) break
    points = dense
  }
  const lengths = [0]
  for (let i = 1; i < points.length; i++) lengths.push(lengths[i - 1] + distance(points[i], points[i - 1]))
  const length = lengths[lengths.length - 1],
    count = Math.ceil(length * 5),
    out = []
  let k = 1
  for (let i = 0; i <= count; i++) {
    const at = (length * i) / count
    while (k < points.length - 1 && lengths[k] < at) k++
    const a = points[k - 1],
      b = points[k],
      f = (at - lengths[k - 1]) / (lengths[k] - lengths[k - 1])
    out.push({ x: mix(a.x, b.x, f), y: mix(a.y, b.y, f) })
  }
  return { ...t, points: out, length }
}

export class Colony {
  visitor?: Point
  rate = 1
  readonly all: Worker[] = []
  readonly routes: Routes
  readonly stores: Deliveries
  readonly haul: Haul
  private graph = Object.fromEntries(Object.keys(nodes).map((key) => [key, []])) as unknown as Record<
    NodeId,
    Trail[]
  >
  private rand = random(17305)
  private clock = 0
  private traffic = new Traffic(this.all, (x, y) => this.safe(x, y))
  constructor(private terrain: Terrain) {
    const r = (this.routes = new Routes(terrain, true))
    const anchors = {
      ...nodes,
      queen: { x: -1.5, y: -8.55 },
      husk: { x: 65.5, y: -12 },
      store: { x: 48.5, y: -30 },
      granary: { x: -49, y: 6 },
    }
    for (const id of Object.keys(anchors) as NodeId[]) anchors[id] = r.resolve(anchors[id])
    const links: Trail[] = []
    const edges = paths.filter((t) => t.to !== 'spur' && t.to !== 'blind')
    for (const source of edges) {
      const { from, to } = source
      const pts = r.find(anchors[from], anchors[to])
      if (pts.length < 2) throw Error('Disconnected chambers ' + from + ' and ' + to)
      const trail = resample(source, pts, r)
      this.graph[from].push(trail)
      this.graph[to].push({ ...trail, from: to, to: from, points: [...trail.points].reverse() })
      links.push(trail)
    }
    this.stores = new Deliveries(this.graph, terrain)
    this.spawn(this.graph.queen[0], 0, 'queen', true)
    for (let i = 0; i < links.length; i++) {
      const trail = links[i]
      const count = Math.max(1, Math.round(edges[i].length / 14.85))
      for (let j = 0; j < count; j++) {
        const forward = this.rand() > 0.48
        const path = forward ? trail : this.graph[trail.to].find((t) => t.to === trail.from)!
        const progress = (j + 0.21 + 0.58 * this.rand()) / count
        this.spawn(path, (forward ? progress : 1 - progress) * path.length, null, false)
      }
    }
    for (const home of nurseHomes) this.spawn(this.graph[home][0], 0, home, false)
    // The west entrance has one porter and recruits two store workers.
    const porter = this.all.find((w) => w.trail.from === 'west' || w.trail.to === 'west')!
    const assistants = this.all.filter((w) => w.home === 'granary').slice(-2)
    this.haul = new Haul(terrain, this.all, [porter, ...assistants])
  }
  private margin(x: number, y: number) {
    return Math.min(
      this.terrain.clearance(x, y),
      this.terrain.top(x) - y,
      queenDistance(x, y),
      3.37 - this.terrain.pile(x, y),
    )
  }
  private safe(x: number, y: number) {
    return (
      y < this.terrain.top(x) - 0.91 &&
      this.terrain.clearance(x, y) > 0.95 &&
      queenDistance(x, y) > 0.94 &&
      this.terrain.pile(x, y) < 2.44
    )
  }
  private preferred(t: Trail, s: number, seed: number, lane = 1) {
    const p = pointOn(t, s),
      a = bearing(t, s)
    let side = (1.05 + 0.095 * Math.sin(s * 0.34 + seed)) * lane
    const c = Math.cos(a),
      v = Math.sin(a)
    for (let k = 0; k < 5; k++) {
      const x = p.x + v * side,
        y = p.y - c * side
      if (this.safe(x, y) && this.margin(x, y) > 1.31) return { x, y }
      side *= 0.58
    }
    return p
  }
  private spawn(t: Trail, s: number, home: NodeId | null, queen: boolean) {
    const rng = this.rand
    const phase = rng() * TAU
    const size = queen ? 8.45 : home ? 2.27 + 0.64 * rng() : 2.17 + Math.pow(rng(), 2.5) * 1.36
    let p = this.preferred(t, s, phase)
    let wait = 0,
      heading = bearing(t, s)
    if (queen) {
      p = { x: queenRest.x, y: queenRest.y }
      heading = queenRest.angle
    } else {
      let best = -Infinity
      for (let k = 0; k < 140; k++) {
        const at =
          k === 0 ? s : clamp(s + (rng() - 0.5) * (k > 45 ? t.length * 2 : 13), 0.36, t.length - 0.36)
        const test = home
          ? { x: nodes[home].x + (rng() - 0.5) * 15, y: nodes[home].y + (rng() - 0.5) * 8 }
          : this.preferred(t, at, phase)
        if (!this.safe(test.x, test.y) || queenDistance(test.x, test.y) < 2.3) continue
        const facing = home ? Math.atan2(nodes[home].y - test.y, nodes[home].x - test.x) : bearing(t, at)
        const c = Math.cos(facing),
          sn = Math.sin(facing)
        if (
          !clearQueen(test.x, test.y, c, sn, size) ||
          this.all.some((v) => !v.queen && !clearWorker(test.x, test.y, c, sn, size, v))
        )
          continue
        const spacing = this.all.reduce(
          (d, w) => Math.min(d, distance(w, test) - 0.55 * (size + w.size)),
          Infinity,
        )
        if (spacing > best || k === 0) {
          p = test
          s = at
          best = spacing
          heading = home ? Math.atan2(nodes[home].y - p.y, nodes[home].x - p.x) : bearing(t, s)
        }
        if (best > 0.45) break
      }
      if (best === -Infinity) throw Error('No open place near ' + t.from + ' / ' + t.to)
      if (home) wait = 1.1 + rng() * 4
    }
    const cargo = home || rng() > 0.21 ? null : t.to === 'brood' ? 'pearl' : rng() < 0.46 ? 'wheat' : 'fennel'
    this.all.push({
      ...p,
      id: this.all.length,
      heading,
      speed: 0,
      pace: 5.25 + rng() * 3.31,
      size,
      trail: t,
      s,
      wait,
      seed: phase,
      travel: rng() * 4,
      cargo,
      home,
      queen,
      motion: motion(),
      stale: 0,
      task: 0,
      moving: false,
    })
  }
  private turn(w: Worker) {
    const from = w.trail.to
    const options = this.graph[from].filter((t) => t.to !== w.trail.from && t.to !== 'west')
    // Foragers read crowding at each fork. Prefer the less occupied branch
    // and avoid joining the queue behind a group entering a small chamber.
    let next = this.graph[from][0],
      best = Infinity
    for (const trail of options) {
      const end = trail.points.at(-1)!
      const sample = pointOn(trail, Math.min(5, trail.length * 0.4))
      let crowd = 0
      for (const v of this.all) {
        if (v === w || v.queen || v.home) continue
        const dx = v.x - end.x,
          dy = v.y - end.y
        const d2 = dx * dx + dy * dy
        if (d2 < 144) crowd += 0.48 * (1 - d2 / 144)
        if (v.trail.to === trail.to) crowd += 0.31
        if (v.trail === trail || (v.trail.from === trail.to && v.trail.to === from)) {
          crowd += 19.5 / trail.length
          if (v.stale > 1.4) crowd += 0.52
        }
        const gap = (v.x - sample.x) ** 2 + (v.y - sample.y) ** 2
        if (gap < 16) crowd += 0.67 * (1 - gap / 16)
      }
      const cost = this.rand() * 3 + 1.65 * crowd
      if (cost < best) {
        best = cost
        next = trail
      }
    }
    const wasLoaded = !!w.cargo
    if (!wasLoaded) {
      if (entrances.has(from)) w.cargo = this.rand() < 0.63 ? 'wheat' : 'fennel'
      else if (from === 'queen' && this.rand() < 0.57) w.cargo = 'pearl'
    }
    if (w.cargo) {
      const route = this.stores.route(w.cargo, from)
      if (route) next = route
      if (!wasLoaded || !route) {
        w.parcel = this.stores.placement(w, w.cargo)
        w.dropping = wasLoaded
      }
    }
    w.trail = next
    w.s = 0
    w.stale = 0
    w.wait = w.parcel ? handlingTime : this.rand() < 0.23 ? 0.21 + this.rand() * 0.64 : 0
  }
  private tend(w: Worker) {
    const id = w.home!,
      node = nodes[id]
    w.wait = 0.67 + this.rand() * 2.5
    // Nurses make short circuits in their own chamber, occasionally
    // stopping by an egg. Choose reachable ground instead of a rigid slot.
    for (let i = 0; i < 20; i++) {
      const q = { x: node.x + (this.rand() - 0.5) * 16, y: node.y + (this.rand() - 0.5) * 8.5 }
      if (
        !this.safe(q.x, q.y) ||
        distance(q, w) < 2.6 ||
        this.all.some((v) => v !== w && distance(v, q) < 2.56)
      )
        continue
      if (!this.routes.clear(w, q, 1.04)) continue
      w.trail = { from: id, to: id, points: [{ x: w.x, y: w.y }, q], radius: 2.3, length: distance(w, q) }
      w.s = 0
      w.stale = 0
      w.task++
      return
    }
  }
  // Only the ants use this time scale. Substeps retain the maximum safe
  // travel per contact test without changing camera or input responsiveness.
  step(dt: number) {
    const elapsed = dt * clamp(this.rate, 0.5, 1.5)
    const n = Math.max(1, Math.ceil(elapsed * 60))
    for (let i = 0; i < n; i++) this.advance(elapsed / n)
  }
  private advance(dt: number) {
    this.clock += dt
    this.stores.advance(dt)
    this.haul.tick(dt)
    for (const w of this.all) {
      if (w.queen || w.bite) continue
      w.moving = false
      if (w.wait > 0) {
        w.wait -= dt
        if (w.parcel && w.wait <= 0) {
          if (w.dropping) {
            this.stores.leave(w.parcel)
            w.cargo = null
          }
          w.parcel = undefined
          w.dropping = false
        }
        if (w.home && !w.task && w.wait <= 0) this.tend(w)
        continue
      }
      const t = w.trail
      const end = t.points[t.points.length - 1]
      const look = w.home ? 1.6 : 2.52
      // Project actual progress onto the local centreline. Arrival requires
      // the ant's position to be near the end, even when traffic held it up.
      let here = w.s
      if (w.home) here = clamp(t.length - distance(w, end), 0, t.length)
      else {
        const dir = bearing(t, w.s)
        const base = pointOn(t, w.s)
        const projection = (w.x - base.x) * Math.cos(dir) + (w.y - base.y) * Math.sin(dir)
        here = clamp(w.s + clamp(projection, 0, 0.39), 0, t.length)
      }
      const tolerance = w.home ? 0.57 : 1.71
      if ((w.home || here > t.length - 2.16) && distance(w, end) < tolerance) {
        if (w.home) this.tend(w)
        else this.turn(w)
        continue
      }
      w.stale = here > w.s + 0.002 ? Math.max(0, w.stale - dt * 6) : w.stale + dt
      w.s = here
      const aim =
        w.home || t.length - here < 1.6
          ? end
          : this.preferred(t, w.s + look, w.seed, clamp(1.4 - w.stale, 0, 1))
      let dx = aim.x - w.x,
        dy = aim.y - w.y
      let pace =
        w.pace *
        (0.87 + 0.14 * Math.sin(this.clock * 3.16 + w.seed) + 0.085 * Math.sin(this.clock * 13 + w.id))
      if (w.home) pace *= 0.63
      else if (w.cargo) pace *= 0.93
      const clearance = this.margin(w.x, w.y)
      if (clearance < 1.29) {
        const r = 0.32
        const nx = this.margin(w.x + r, w.y) - this.margin(w.x - r, w.y)
        const ny = this.margin(w.x, w.y + r) - this.margin(w.x, w.y - r)
        const inward = ((1.29 - clearance) * 3.68) / Math.max(0.034, Math.hypot(nx, ny))
        dx += nx * inward
        dy += ny * inward
      }
      w.moving = true
      this.traffic.plan(w, dx, dy, pace, dt, this.visitor)
      if (w.stale > (w.home ? 3.1 : 6.0)) {
        // Try a nearby safe waypoint. Never advance through a wall or
        // teleport to the next junction when two workers were nose to nose.
        if (w.home) this.tend(w)
        else {
          const reverse = this.graph[t.to].find((v) => v.to === t.from)!
          w.trail = reverse
          w.s = clamp(t.length - here, 0, t.length)
          w.stale = 0
        }
      } else if (this.rand() < dt * 0.081) w.wait = 0.11 + this.rand() * 0.49
    }
    for (const w of this.all) {
      if (w.queen || w.bite) continue
      if (w.moving) this.traffic.move(w, dt)
      else this.traffic.hold(w, dt)
    }
  }
}
