// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { beachX, cape, noise, random, riverX, tributary, type Ground } from './terrain.ts'
import { smooth } from './flight.ts'
const { sin, cos, PI, abs, max, min, floor } = Math
const tau = PI * 2

// All meshes use [position, local brightness, normal or blade coordinates, AO].
// The last two attributes on an instance store tint and a variation seed.
export type Mesh = { vertices: Float32Array; indices: Uint32Array }
export const Kind = { Land: 0, Stone: 1, Spruce: 2, Crown: 3, Palm: 4, Fir: 5, Grove: 6, Fern: 7 } as const
class Model {
  points: number[] = []
  tris: number[] = []
  put(x: number, y: number, z: number, l: number, a: number, b: number, c: number, d: number) {
    this.points.push(x, y, z, l, a, b, c, d)
  }
  join(last: number) {
    const k = this.points.length / 8 - 1
    this.tris.push(k - last - 1, k - last, k, k - last - 1, k, k - 1)
  }
  mesh(): Mesh {
    return { vertices: new Float32Array(this.points), indices: new Uint32Array(this.tris) }
  }
}
function bulb(
  m: Model,
  x: number,
  y: number,
  z: number,
  r: number,
  w: number,
  cols: number,
  rows: number,
  brightness: number,
) {
  for (let j = 0; j <= rows; j++) {
    const a = PI * (j / rows - 0.5),
      radius = cos(a)
    for (let k = 0; k <= cols; k++) {
      const b = (tau * k) / cols + j * 0.37,
        dx = radius * cos(b),
        dy = radius * sin(b)
      m.put(x + r * dx, y + r * dy, z + w * sin(a), brightness, dx, dy, sin(a), 0.76 + 0.24 * sin(a))
      if (j && k) m.join(cols + 1)
    }
  }
}
function crown(distant: boolean) {
  const m = new Model(),
    rng = random(91)
  // Pitch each leafy branch out from the trunk, all the way around the tree.
  // Layer several shells so branches on the far side are visible in the gaps.
  const count = distant ? 12 : 93
  for (let j = 0; j < count; j++) {
    const a = j * 2.39996 + rng() * 0.83,
      co = cos(a),
      si = sin(a)
    const nz = j === 0 ? 1 : rng() * 1.37 - 0.37
    const r = Math.sqrt(1 - nz * nz),
      radius = (0.14 + rng() * 0.36) * (distant ? 0.86 : 1)
    const w = distant ? 0.317 + rng() * 0.148 : 0.078 + rng() * 0.121
    for (const v of [-1, 1])
      for (const u of [-1, 1]) {
        const along = r * radius + nz * w * v
        m.put(
          co * along - si * w * u,
          si * along + co * w * u,
          0.55 + nz * radius - r * w * v,
          0.59 + 0.22 * nz + 0.18 * rng(),
          u,
          v,
          a,
          nz,
        )
      }
    if (distant) {
      m.join(2)
    } else {
      // Arch the spray around its growing tip, breaking up the edge-on
      // silhouette when the camera passes almost directly above a tree.
      const k = m.points.length / 8
      const tip = radius + 0.57 * w
      m.put(co * r * tip, si * r * tip, 0.55 + nz * tip, 0.81 + 0.16 * nz, 0, 0, a, nz)
      m.tris.push(k - 4, k - 3, k, k - 3, k - 1, k, k - 1, k - 2, k, k - 2, k - 4, k)
    }
  }
  if (!distant)
    for (let j = 0; j < 2; j++)
      for (let k = 0; k <= 5; k++) {
        const a = (k * tau) / 5
        m.put(0.023 * cos(a), 0.023 * sin(a), j * 0.72 - 0.02, -1, cos(a), sin(a), 0, 0.75)
        if (j && k) m.join(6)
      }
  return m.mesh()
}
function fir(close: boolean) {
  const m = new Model(),
    rng = random(723)
  if (close) {
    for (let j = 0; j < 15; j++) {
      const t = j / 15,
        z = 0.13 + 0.856 * t
      for (let k = 0; k < 7; k++) {
        const a = (k * tau) / 7 + j * 2.4 + rng() * 0.45,
          dx = cos(a),
          dy = sin(a)
        const len = (0.034 + 0.168 * (1 - t)) * (0.72 + 0.36 * rng())
        const shade = 0.62 + rng() * 0.38
        for (let slice = 0; slice <= 2; slice++) {
          const u = slice * 0.5,
            width = len * (slice === 1 ? 0.53 : slice === 2 ? 0.23 : 0.22)
          for (const sign of [-1, 1]) {
            m.put(
              dx * u * len - sign * dy * width,
              dy * u * len + sign * dx * width,
              z - len * u * (0.56 - 0.26 * u) + 0.017 * rng(),
              shade,
              sign,
              u,
              a,
              0.54 + 0.42 * u,
            )
          }
          if (slice) m.join(2)
        }
      }
    }
  } else {
    for (let j = 0; j < 4; j++) {
      const k = m.points.length / 8,
        top = 0.49 + j * 0.177
      m.put(0, 0, top, 1, 0, 0, 1, 1)
      for (let a = 0; a < 5; a++) {
        const dx = cos((a * tau) / 5 + j * 0.9),
          dy = sin((a * tau) / 5 + j * 0.9),
          r = 0.23 - 0.047 * j
        m.put(dx * r, dy * r, top - 0.43 + 0.028 * sin(a * 9 + j), 0.85, dx, dy, 0.46, 0.69)
        m.tris.push(k, k + a + 1, k + ((a + 1) % 5) + 1)
      }
    }
  }
  for (let j = 0; j < 2; j++)
    for (let k = 0; k <= 5; k++) {
      const a = (k * tau) / 5
      m.put(0.012 * cos(a), 0.012 * sin(a), j * 0.93 - 0.045, -1, cos(a), sin(a), 0, 0.8)
      if (j && k) m.join(6)
    }
  return m.mesh()
}
function palm(small: boolean) {
  const m = new Model(),
    rng = random(742)
  const h = small ? 0.06 : 0.82,
    lean = small ? 0 : 0.256
  if (!small)
    for (let j = 0; j <= 9; j++) {
      const u = j / 9,
        r = 0.0105 + 0.018 * (1 - u) ** 8 + 0.0025 * u * u
      for (let k = 0; k <= 7; k++) {
        const a = (k * tau) / 7
        m.put(
          r * cos(a) + lean * u * u,
          r * sin(a) + 0.03 * sin(u * PI),
          h * u - 0.022,
          -1,
          cos(a),
          sin(a),
          0,
          0.75 + u * 0.22,
        )
        if (j && k) m.join(8)
      }
    }
  // The tangent turns down towards the ends. Each side has its own leaflet fringe.
  for (let j = 0; j < (small ? 13 : 24); j++) {
    const a = j * 2.39996 + 0.16 * rng(),
      dx = cos(a),
      dy = sin(a)
    const droop = j / (small ? 13 : 24),
      length = (0.28 + 0.22 * rng()) * (small ? 1.53 : 1)
    const slices = small ? 4 : 10
    for (let q = 0; q <= slices; q++) {
      const t = q / slices,
        width = (0.045 + 0.112 * sin(PI * t) ** 0.65) * length
      const r = length * t * (0.59 + 0.54 * sin(PI * droop)) + 0.018
      for (const side of [-1, 1]) {
        const z = h + length * (t * (1.43 - 1.54 * droop) - 0.94 * t * t)
        m.put(
          lean + r * dx - side * dy * width,
          r * dy + side * dx * width,
          z,
          0.2 + droop,
          side,
          t,
          a,
          0.55 + 0.42 * t,
        )
      }
      if (q) m.join(2)
    }
  }
  return m.mesh()
}
export function models() {
  const stone = new Model()
  bulb(stone, 0, 0, 0, 1, 0.88, 9, 6, 1)
  return [stone.mesh(), fir(true), crown(false), palm(false), fir(false), crown(true), palm(true)]
}

// Cluster repeated objects into spatial tiles for the two camera frusta.
export function scatter(g: Ground) {
  const { region, ground, cx, cy, span } = g
  const rng = random(194231 + region * 78)
  const batches = new Map<
    number,
    { kind: number; values: number[]; x: number; y: number; z: number; r: number }
  >()
  function add(
    kind: number,
    x: number,
    y: number,
    z: number,
    size: number,
    width = 1,
    angle = rng() * tau,
    tint = rng(),
  ) {
    const grid = span / 12,
      a = floor((x - cx) / grid),
      b = floor((y - cy) / grid)
    const key = 10000 * kind + (a + 16) * 64 + b + 16
    let batch = batches.get(key)
    if (!batch) {
      batch = { kind, values: [], x: cx + (a + 0.5) * grid, y: cy + (b + 0.5) * grid, z, r: 0 }
      batches.set(key, batch)
    }
    batch.r = max(batch.r, Math.hypot(x - batch.x, y - batch.y, z - batch.z) + size * 1.55)
    batch.values.push(x, y, z, size, angle, width, tint, rng())
  }
  function rock(x: number, y: number, z: number, r: number) {
    const aspect = 0.64 + rng() * 0.72
    add(Kind.Stone, x, y, z, r, aspect)
    if (z - r < 0.45 && z + r > -0.1) g.rockMark(x, y, r * min(1, 0.65 + (z / r) * 0.44))
  }
  if (region === 0) {
    for (let i = 0; i < 5300; i++) {
      const y = rng() * 381 - 254,
        x = riverX(y) + (rng() - 0.5) * 256,
        h = ground(x, y)
      const clearing = smooth(1, 0.35, ((x - 27) / 41) ** 2 + ((y + 90) / 55) ** 2)
      const d = abs(x - riverX(y))
      if (
        h < 1 ||
        d < 14 ||
        rng() < 0.91 * clearing ||
        (x > 0 && y < -5 && rng() < 0.59) ||
        abs(x) > 152 ||
        ground(x, y, 6) < 0.47
      )
        continue
      const len = 5 + 11 * rng() + 1.5 * noise(x * 0.07, y * 0.07)
      add(Kind.Spruce, x, y, h - 0.3, len, 0.8 + rng() * 0.36)
    }
    for (let j = 0; j < 715; j++) {
      const x = rng() * 185 - 74,
        y = 124 + rng() * 61,
        h = ground(x, y)
      if (h > 0) add(Kind.Spruce, x, y, h - 0.55, 6 + 13 * rng())
    }
    for (let i = 0; i < 1830; i++) {
      const y = rng() * 356 - 254,
        s = rng() < 0.5 ? -1 : 1
      const x = riverX(y) + s * (7 + rng() ** 2 * 30)
      rock(x, y, max(-1, ground(x, y)) - 0.24, 0.31 + rng() ** 2 * 2.43)
    }
    for (const y of [-94, -35, 18, 43])
      for (let j = 0; j < 12; j++) rock(riverX(y) + rng() * 15 - 7, y + rng() * 10 - 5, -0.8, 0.9 + rng() * 2)
  }
  if (region === 1) {
    for (let j = 0; j < 115000; j++) {
      const x = (rng() - 0.5) * 2960,
        y = (rng() - 0.5) * 3100,
        h = ground(x, y)
      if (
        (y > 350 && abs(x - tributary(y)) < 14) ||
        h < 1.5 ||
        h > 445 + rng() * 95 ||
        ground(x, y, 6) < 0.69 ||
        rng() > 0.034 + 0.97 * ground(x, y, 3)
      )
        continue
      add(Kind.Fir, x, y, h - 0.72, 7 + rng() * 14, 0.74 + rng() * 0.44)
    }
    for (let j = 0; j < 16200; j++) {
      const x = rng() * 980 - 498,
        y = rng() * 1470 - 836,
        h = ground(x, y)
      if (h < -3 || h > 6.3) continue
      rock(x, y, h - 0.76, 0.52 + rng() * 4.6)
    }
    for (let i = 0; i < 13200; i++) {
      const x = rng() * 1200 - 600,
        y = rng() * 1640 - 920,
        h = ground(x, y)
      if (h < -0.6 || (h > 7 && rng() < 0.93)) continue
      rock(x, y, h - 0.7, 0.7 + rng() ** 3 * 7)
    }
  }
  if (region === 2) {
    for (let i = 0; i < 6000; i++) {
      const y = -137 + 292 * rng(),
        x = -145 + rng() * 241
      const inland = beachX(y) - x,
        h = ground(x, y),
        stone = ground(x, y, 3)
      if (inland < 12.7 + 5 * stone + noise(y * 0.1, 0) * 2 || h < 0.55 || (cape(x, y) > 0.05 && x > -8))
        continue
      const height = 4 + 9 * rng() + noise(0.081 * x, 0.081 * y) * 2
      add(i % 6 ? Kind.Crown : Kind.Palm, x, y, h - 0.31, height, 0.78 + rng() * 0.41)
    }
    for (let i = 0; i < 610; i++) {
      const y = -85 + rng() * 137
      const x = beachX(y) - 6.2 - rng() * 7
      add(Kind.Fern, x, y, ground(x, y), 0.6 + rng() * 1.58)
    }
    for (const [x, y, h, angle] of [
      [-22, -58, 14, -1],
      [-26, -49, 10, -0.45],
      [-27, -22, 17, 0.1],
      [-23, -4, 9, -1.2],
      [-12, 21, 15, 0.18],
      [-14, 32, 9, -0.9],
      [-12, 39, 10, 1],
      [-8, 45, 12, -0.7],
    ]) {
      add(Kind.Palm, x, y, ground(x, y), h, 1, angle, 0.75)
    }
    for (let i = 0; i < 3900; i++) {
      const y = -136 + 291 * rng(),
        x = beachX(y) + rng() * 40 - 24
      const h = ground(x, y)
      if (h < -2.4 || (ground(x, y, 3) < 0.37 && cape(x, y) < -0.14) || (cape(x, y) < -0.14 && y < 40))
        continue
      rock(x, y, h - 0.12, 0.18 + rng() ** 2 * (y > 38 ? 3.28 : 4.3))
    }
    for (let i = 0; i < 920; i++) {
      const x = -6 + rng() * 54,
        y = -111 + rng() * 44,
        h = ground(x, y)
      if (h > -1.8 && cape(x, y) > -0.12) rock(x, y, h - 0.35, 0.25 + rng() ** 2 * 3.55)
    }
    for (let i = 0; i < 360; i++) {
      const y = 50 + rng() * 78,
        x = beachX(y) + (rng() - 0.5) * 17,
        h = ground(x, y)
      if (h > -3.1) rock(x, y, h - 0.32, 0.22 + rng() ** 2 * 2.26)
    }
    // The offshore stacks on the opening pass are detached from the headland.
    for (let j = 0; j < 85; j++) {
      const x = 32 + rng() * 16 - 8,
        y = -59 + rng() * 16 - 8
      const r = 1 + max(0, 7 - Math.hypot(x - 34, y + 57)) * 0.75 * rng()
      rock(x, y, -0.55 + rng() * 1.1, r)
    }
    rock(34, -57, 2.4, 5.2)
    rock(33.5, -56, 5.8, 3.1)
    for (let j = 0; j < 520; j++) {
      const y = -80 + rng() * 130,
        x = beachX(y) - rng() * 9
      rock(x, y, ground(x, y), 0.02 + rng() ** 4 * 0.25)
    }
  }
  if (region === 3) {
    // Use the detailed tree only along the low approach. Fixed per tree
    // so no silhouette can pop when either camera or its reflection moves.
    function broadleaf(x: number, y: number) {
      const dx = max(-1000 - x, 0, x + 715)
      const dy = max(-695 - y, 0, y + 307)
      const limit = 279 + 83 * noise(x * 0.013, y * 0.012)
      return dx * dx + dy * dy < limit * limit ? Kind.Crown : Kind.Grove
    }
    for (let j = 0; j < 8800; j++) {
      const x = -1250 + rng() * 1040,
        y = -820 + rng() * 1510,
        h = ground(x, y)
      if (h < 0.15) continue
      add(rng() < 0.16 ? Kind.Fir : broadleaf(x, y), x, y, h - 1, 9 + rng() * 13, 1.12)
    }
    for (let i = 0; i < 105000; i++) {
      const near = i < 4200
      const x = near ? -1130 + 1350 * rng() : cx + (rng() - 0.5) * span
      const y = near ? -790 + 1300 * rng() : cy + (rng() - 0.5) * span
      const h = ground(x, y)
      if (h < 0.6 || rng() < smooth(750, 1680, Math.hypot(x + 558, y + 290)) * 0.78) continue
      const pine = rng() < 0.11 + 0.32 * noise(x * 0.008, y * 0.013)
      const large = x < 0 && x > -1250 && y < 715 && y > -775
      const kind = pine ? Kind.Fir : large ? broadleaf(x, y) : Kind.Grove
      add(kind, x, y, h - 2, 7 + rng() * (large ? 13 : 11), pine ? 1 : 1.13)
    }
    for (let j = 0; j < 790; j++) {
      const x = -1150 + 397 * rng(),
        y = -740 + 694 * rng(),
        h = ground(x, y)
      if (h > -2 && h < 57) rock(x, y, h - 1.5, 0.95 + rng() * 6.2)
    }
    for (let i = 0; i < 2600; i++) {
      const x = -1080 + 1170 * rng(),
        y = -900 + 1380 * rng(),
        h = ground(x, y)
      if (h < -5 || h > 48) continue
      rock(x, y, h - 0.99, 1.6 + rng() ** 2 * 9.6)
    }
    // Break up the waterline on the section seen from just above the canopy.
    for (let j = 0; j < 13500; j++) {
      const x = -1090 + rng() * 475,
        y = -737 + rng() * 618
      const h = ground(x, y)
      if (h < -0.6 || h > 16) continue
      if (h < 1.4) rock(x, y, h - 0.21, 0.32 + rng() ** 2 * 1.85)
      else add(Kind.Grove, x, y, h - 0.45, 1.24 + rng() ** 2 * 4.8, 1.46)
    }
  }
  return [...batches.values()]
}
