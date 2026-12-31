// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Metres, clockwise from north (−Z). One plan supplies the drawing, the map,
// the lamp occlusion and the solid volumes. No renderer or clock lives here.
export const CELL = 4.8, HALF = CELL / 2, CLEAR = 2, CEILING = 4.65
export const ENTRY = 7.85, HALL = 2.86, GATE = 1.36, EYE = 1.58
export const FIRST_RISER = .62, TREAD = .446, RISE = .142, RISERS = 10
export const LANDING = FIRST_RISER + (RISERS - .5) * TREAD
export const sizes = [5, 8, 12] as const
export type Size = (typeof sizes)[number]
export type Point = { x: number; z: number }
export type Pose = Point & { dir: number }
// One leaking bar of the ceiling grille. The sound, falling bead and
// disturbance of the water surface all follow this same clock.
export function leak(p: Point, id: number) {
  return {x:p.x-.584,z:p.z+.362,phase:id*1.731,period:2.84+(id%13)*.147}
}
export type Room = Point & { id: number; links: number[] }
export const DX = [0, 1, 0, -1], DZ = [-1, 0, 1, 0]
export const back = (d: number) => (d + 2) % 4
export const offset = (p: Point, d: number, ahead: number, side = 0) => ({
  x: p.x + DX[d] * ahead - DZ[d] * side,
  z: p.z + DZ[d] * ahead + DX[d] * side,
})
export const length = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.z - a.z)
export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))
export function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let i = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    i ^= i + Math.imul(i ^ (i >>> 7), 61 | i)
    return ((i ^ (i >>> 14)) >>> 0) / 4294967296
  }
}

export type Kind = 'wall' | 'post' | 'arch' | 'entrance' | 'exit' | 'urn' | 'jars' |
  'brazier' | 'torch' | 'banner' | 'rubble' | 'ivy' | 'relief' | 'column' | 'well' | 'tablet' | 'vein'
export type Piece = Pose & { room: number; kind: Kind; span: number; variant: number }
export type Solid = Point & {
  hx: number; hz: number; height: number; owner: Piece
}
export type Plan = {
  seed: number; size: Size; rooms: Room[]; entry: number; finish: number
  gate: Pose; pieces: Piece[]; solids: Solid[]; nearby: Solid[][]; stepsToExit: number[]
}

export function ascent(gate: Pose, p: Point) {
  const x = p.x - gate.x, z = p.z - gate.z, d = gate.dir
  if (Math.abs(z * DX[d] - x * DZ[d]) > GATE) return 0
  return Math.max(0, x * DX[d] + z * DZ[d])
}

// Eyes follow a ramp between the treads. Small objects rest on individual steps.
export function elevation(gate: Pose, p: Point, smooth = true) {
  const u = (ascent(gate,p) - FIRST_RISER) / TREAD
  return RISE * clamp(smooth ? u + .5 : Math.floor(u) + 1, 0, RISERS)
}

// Loose fibre lies on the flagstone, then bends around the nose of the
// next step. The margin also keeps its triangles above the rounded lip.
export function threadHeight(gate: Pose, p: Point) {
  const d=ascent(gate,p)
  if(d===0) return 0
  const position=(d-FIRST_RISER+.037)/TREAD
  const n=clamp(Math.floor(position)+1,0,RISERS)
  if(n===RISERS) return RISERS*RISE
  const t=clamp(1+(position-n)/.61,0,1)
  return (n+t*t*(3-2*t))*RISE
}

function distances(rooms: Room[], from: number) {
  const queue = [from], steps = rooms.map(() => -1)
  steps[from] = 0
  for (let i = 0; i < queue.length; ++i) {
    const id = queue[i]
    for (const next of rooms[id].links) {
      if (next < 0 || steps[next] !== -1) continue
      steps[next] = steps[id] + 1
      queue.push(next)
    }
  }
  if (queue.length !== rooms.length) throw Error('Disconnected labyrinth')
  return steps
}

function carve(size: Size, rng: () => number) {
  const mid = Math.floor(size / 2), entry = size * size
  const rooms: Room[] = Array.from({ length: entry }, (_, id) => ({
    id, x: ((id % size) - mid) * CELL, z: -(Math.floor(id / size) + .5) * CELL,
    links: [-1, -1, -1, -1],
  }))
  rooms.push({ id: entry, x: 0, z: ENTRY / 2, links: [-1, -1, -1, -1] })
  function link(a: number, d: number, b: number) {
    rooms[a].links[d] = b
    rooms[b].links[back(d)] = a
  }
  function adjacent(i: number, d: number) {
    const col = i % size + DX[d], row = Math.floor(i / size) - DZ[d]
    return col < 0 || col >= size || row < 0 || row >= size ? -1 : row * size + col
  }
  // The shrine is always a useful landmark. The first choice is in the light
  // shaft beyond it, then a growing tree branches from recent and older cells.
  link(entry, 0, mid)
  link(mid, 0, mid + size)
  link(mid + size, 1, mid + size + 1)
  link(mid + size, 3, mid + size - 1)
  const active = [mid + size - 1, mid + size + 1, mid + size]
  while (active.length) {
    const k = rng() < .74 ? active.length - 1 : Math.floor(rng() * active.length)
    const id = active[k]
    const options = [0, 1, 2, 3].filter(d => {
      const j = adjacent(id, d)
      return j >= 0 && rooms[j].links.every(v => v < 0)
    })
    if (!options.length) { active.splice(k, 1); continue }
    const d = options[Math.floor(rng() * options.length)]
    const next = adjacent(id, d)
    link(id, d, next)
    active.push(next)
  }
  // Add a few circuits so a single wall-following rule isn't the only strategy.
  for (let id = 0; id < entry; ++id) {
    if (id === mid || rng() > .095) continue
    const d = Math.floor(4 * rng()), j = adjacent(id, d)
    if (j >= 0 && j !== mid && rooms[id].links[d] < 0) link(id, d, j)
  }
  const dist = distances(rooms, entry)
  let finish = -1, dir = 0, best = -1
  for (let id = 0; id < entry; ++id) {
    if (id === mid) continue
    for (let d = 0; d < 4; ++d) {
      if (adjacent(id, d) !== -1) continue
      const score = dist[id] + rng() * .9
      if (score > best) { best = score; finish = id; dir = d }
    }
  }
  const gate = { ...offset(rooms[finish], dir, HALF), dir }
  return { rooms, entry, finish, gate, stepsToExit: distances(rooms, finish) }
}

export function makePlan(seed: number, size: Size): Plan {
  const { rooms, entry, finish, gate, stepsToExit } = carve(size, random(seed))
  const rng = random(seed ^ 0x397bc6f1)
  const pieces: Piece[] = [], solids: Solid[] = []
  function put(room: number, kind: Kind, pos: Point, dir: number, span = 1, variant = 0) {
    const p = { room, kind, x: pos.x, z: pos.z, dir, span, variant }
    pieces.push(p)
    function box(side: number, depth: number, w: number, thick: number, height = CEILING) {
      const {x, z} = offset(p, dir, -depth, side)
      solids.push({ x, z, hx: (dir % 2 ? thick : w) / 2, hz: (dir % 2 ? w : thick) / 2, height, owner: p })
    }
    switch (kind) {
      case 'wall': box(0, -.2, span, .4); break
      case 'post': box(0, 0, .92, .92); break
      case 'arch': case 'entrance': case 'exit': {
        const extent = kind === 'entrance' ? HALL : HALF
        for (const s of [-1, 1]) box(s * (extent + GATE) / 2, 0, extent - GATE, .93)
        if (kind === 'exit') {
          for (const s of [-1, 1]) box(s * GATE, -2.73, .26, 5.5)
        }
        break
      }
      case 'brazier': box(0, 0, .67, .67, 1.4); break
      case 'torch': box(0,.4,.36,.49,2.17); break
      case 'urn': box(0, 0, .82, .82, variant ? .65 : 1.23); break
      case 'jars': box(0, 0, 1.15, .64, .85); break
      case 'column': box(0, 0, .9, .69); break
      case 'relief': case 'tablet': box(0, .13, 1.8, .26); break
    }
  }
  const place = (kind: Kind, x: number, z: number, d: number, span = 1, v = 0) =>
    put(entry, kind, {x, z}, d, span, v)
  place('entrance', 0, 0, 0)
  place('wall', 0, ENTRY, 2, HALL * 2, 3)
  place('relief', 0, ENTRY, 2)
  for (const s of [-1, 1]) {
    const d = s === 1 ? 1 : 3
    place('wall', HALL * s, ENTRY / 2, d, ENTRY, d)
    place('column', (HALL - .1) * s, 4.97, d)
    place('rubble', (HALL - .14) * s, 3.1, d)
    place('rubble', (HALL - .14) * s, 1.12, d, 1, 1)
    place('ivy', (HALL - .18) * s, s === 1 ? 2.8 : 1.2, d, 1, d % 3)
    place('ivy', 1.88 * s, .48, 0, 1, s === 1 ? 0 : 1)
    place('torch', HALL * s, s < 0 ? 3.36 : 1.56, d, 1, s > 0 ? 1 : 0)
    place('banner', HALL * s, s < 0 ? 1.64 : 3.32, d)
    if (s < 0) place('urn',2.31*s,2.55,d)
    else place('vein',1.966,2.614,d)
    place('jars', 2.28 * s, s < 0 ? 3.92 : 3.78, d, 1, s===1?2:1)
  }
  const mid = Math.floor(size / 2)
  for (const r of rooms.slice(0, entry)) {
    const { id } = r
    // One square pier at each lattice point, shared by the adjoining rooms.
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      if ((sx < 0 && id % size) || (sz > 0 && id >= size)) continue
      put(id, 'post', { x: r.x + sx * HALF, z: r.z + sz * HALF }, 0)
    }
    const walls: number[] = []
    for (let d = 0; d < 4; ++d) {
      const other = r.links[d]
      if (id === finish && d === gate.dir) {
        put(id, 'exit', gate, d)
      } else if (other === -1) {
        put(id, 'wall', offset(r, d, CLEAR), d, CELL, Math.floor(rng() * 5))
        walls.push(d)
      } else if (other > id && other !== entry && id !== mid && rng() < .27) {
        put(id, 'arch', offset(r, d, HALF), d)
      }
    }
    if (id === mid + size || (id !== mid && rng() < .13)) put(id, 'well', r, 0)
    if (id === mid) {
      put(id, 'ivy', offset(r, 3, 1.9), 3, 1, 2)
      put(id, 'ivy', offset(r, 1, 1.9, -1), 1, 1, 1)
      put(id, 'vein', offset(r,3,1.59,.76),3)
      put(id, 'rubble', offset(r, 3, 1.85), 3)
      put(id, 'rubble', offset(r, 1, 1.85), 1, 1, 1)
      continue
    }
    if (id === mid + size) {
      for (const s of [-1, 1]) put(id,'brazier',offset(r,0,1.33,1.38*s),0,1,2)
    }
    const main = walls[Math.floor(rng() * walls.length)]
    if (walls.length && id !== mid + size) {
      if (walls.length === 3 && rng() < .55) {
        put(id, rng() < .5 ? 'relief' : 'tablet', offset(r, main, CLEAR), main)
        put(id, 'brazier', offset(r, main, 1.27), main,1,1+(id%2))
      } else if (rng() < .81 || id === finish) {
        put(id, 'torch', offset(r, main, CLEAR, (rng() - .5) * 1.87), main,1,(seed+id)%3)
      }
    } else if (id === mid + size && walls.length) {
      put(id, 'tablet', offset(r, 0, CLEAR), 0)
    }
    if (walls.length && id!==mid+size && id!==finish && !pieces.some(p=>p.room===id && (p.kind==='torch' || p.kind==='brazier'))) {
      put(id,'vein',offset(r,main,1.727,-.57),main)
    }
    for (const d of walls) {
      const near = (ahead: number, side = 0) => offset(r, d, ahead, side)
      if (rng() < .8) put(id, 'rubble', near(1.86), d, 1, rng() < .5 ? 0 : 1)
      if (rng() < .39) put(id, 'ivy', near(1.89, rng() - .5), d, 1, Math.floor(rng() * 3))
      if (d !== main && id !== mid + size && rng() < .18) put(id, 'banner', near(CLEAR), d)
      if (rng() < .38) {
        // Decorate only one end of each wall, away from the central walking strip.
        put(id, rng() < .47 ? 'urn' : 'jars', near(1.51, .94), d, 1, rng() < .4 ? 1 : 0)
      }
    }
  }
  const nearby = rooms.map(r => solids.filter(b =>
    Math.abs(b.x - r.x) < HALF + b.hx + .7 && Math.abs(b.z - r.z) < (r.id === entry ? ENTRY / 2 : HALF) + b.hz + .7))
  return { seed, size, rooms, entry, finish, gate, pieces, solids, nearby, stepsToExit }
}

export function roomAt(plan: Plan, p: Point) {
  const { size, entry } = plan
  if (p.z >= 0 && Math.abs(p.x) < HALL + .01) return entry
  const col = clamp(Math.round(p.x / CELL) + Math.floor(size / 2), 0, size - 1)
  return clamp(Math.floor(-p.z / CELL), 0, size - 1) * size + col
}

export function towardExit(plan: Plan, id: number) {
  if (id === plan.finish) return plan.gate.dir
  return plan.rooms[id].links.findIndex(i => i >= 0 && plan.stepsToExit[i] < plan.stepsToExit[id])
}
