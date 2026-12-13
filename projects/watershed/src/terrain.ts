// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The four locations occupy independent coordinate systems. Both reef shots
// use the same shoreline, ground survey, boulders and plant positions.
import { clamp, smooth, type Region, type V3 } from './flight.ts'
const { abs, floor, min, max, sin, sqrt, exp } = Math
export function random(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
const rng = random(7115)
const field = Float32Array.from({ length: 65536 }, () => rng() * 2 - 1)
export function noise(x: number, y: number, mask = 255) {
  const a = floor(x),
    b = floor(y)
  x -= a
  y -= b
  x *= x * (3 - 2 * x)
  y *= y * (3 - 2 * y)
  const u = a & mask,
    v = (a + 1) & mask,
    r = (b & mask) * 256,
    s = ((b + 1) & mask) * 256
  return (
    (field[u + r] * (1 - x) + field[v + r] * x) * (1 - y) + (field[u + s] * (1 - x) + field[v + s] * x) * y
  )
}

function fractal(x: number, y: number, size: number) {
  x /= size
  y /= size
  return (
    noise(x, y) +
    0.54 * noise(2 * y + 12, -2 * x) +
    0.28 * noise(4.1 * x + 11, 4.1 * y) +
    0.14 * noise(8.4 * y, 8.4 * x - 7) +
    0.08 * noise(17 * x - 12, 17 * y)
  )
}

// The tabulated coordinates are measurements from back-projecting visible
// coastline landmarks onto the water plane. Interpolate with smooth tangents.
function profile(points: number[]) {
  return (v: number) => {
    let i = 0
    while (i < points.length - 4 && v > points[i + 2]) i += 2
    const a = points[i + 1],
      b = points[i + 3],
      span = points[i + 2] - points[i]
    const t = clamp((v - points[i]) / span)
    const l = i ? (span * (b - points[i - 1])) / (points[i + 2] - points[i - 2]) : 0
    const r = i + 4 < points.length ? (span * (points[i + 5] - a)) / (points[i + 4] - points[i]) : 0
    return a + t * (l + t * (3 * (b - a) - 2 * l - r + t * (2 * (a - b) + l + r)))
  }
}
// prettier-ignore
const bend = profile([-350,9,-250,14,-220,2,-194,36,-170,25,-142,-11,-111,-38,-83,-16,-61,-7,-34,-16,-5,8,18,30,43,48,66,28,99,20,158,63,250,25])
export function riverX(y: number) {
  return bend(y) + 2 * noise(3, y * 0.08) + 0.9 * sin(y * 0.47)
}
function winter(x: number, y: number, out: V3) {
  const side = x - riverX(y),
    r = abs(side)
  const valley = abs(x - 0.16 * y - 8 * sin(y * 0.055))
  const n = fractal(x, y, 24)
  const bank = r - (10 + 2.6 * sin(0.085 * y) + 1.2 * noise(x * 0.33, y * 0.27) + n)
  const cliff = smooth(32, 100, valley + 17 * n)
  const rise = max(0, valley - 42) * 0.32
  out[0] =
    min(bank * 0.62, 1.6) +
    smooth(0, 13, bank) * (1.5 + max(0, bank) * 0.085 + n * 1.6) +
    cliff * (4 + rise * 0.75 + fractal(y, x, 10) * 3.5) +
    0.12 * noise(x, y)
  // Close the valley beyond the last bend (visible at portrait aspect ratios).
  out[0] += smooth(116, 215, y) * (66 + 15 * n)
  out[1] = smooth(0.2, 0.85, cliff) * smooth(-1.1, 1.1, n)
  out[2] = bank
}
// prettier-ignore
const strand = profile([-215,12,-161,-13,-129,1,-111,6,-94,0,-65,-10,-43,-15,-17,-20,8,-15,30,-6,49,5,64,31,77,54,96,67,117,82,137,76,167,29,225,-5])
export function beachX(y: number) {
  return strand(y) + 1.2 * sin(0.14 * y) + 0.45 * sin(0.45 * y)
}
export function cape(x: number, y: number) {
  const rx = (x - 8) / 37,
    ry = (y + 92 + (x - 8) * 0.16) / 16
  return 1 - sqrt(rx * rx + ry * ry)
}
function tropical(x: number, y: number, out: V3) {
  // Along the hooked northern point the beach normal turns through nearly 80 degrees.
  const slope = (strand(y + 4) - strand(y - 4)) * 0.125
  const d = (x - beachX(y)) / sqrt(1 + slope * slope)
  const n = fractal(x, y, 14),
    point = cape(x, y)
  const stone = max(smooth(46, 66, y + 4 * n), smooth(-0.25, 0.13, point))
  const shore = d + n * 0.57 + 0.25 * noise(x * 0.95, y * 1.15)
  const slopeHeight = -shore * (0.108 + 0.34 * stone * smooth(156, 61, -shore))
  const hill = smooth(8, 50, -d + 7 * n) * (9 + 7 * fractal(x, y, 35) + max(0, -d) * 0.22)
  out[0] = max(slopeHeight + hill + stone * n * 2.65, point * 13 + 2.1 * n + 1.24 * fractal(x, y, 4))
  out[1] = stone
  out[2] = d + smooth(108, 150, y) * 55
}

// prettier-ignore
const peaks = [
  // x, y, elevation, widths, profile exponent
  [1392,1960,1670,970,1200,.72],[1190,1815,1450,820,900,.82],
  [1590,1800,1460,620,620,.8],[1630,2210,1475,820,840,.76],
  [1980,2340,1510,860,860,.72],[2490,2400,1390,910,810,.67],
  [2920,2670,1430,820,970,.65],[3230,2480,1050,830,800,.65],
  [1900,2620,1260,1600,1350,.85],[2260,1540,866,1215,985,.82],
  [1205,1090,1085,620,760,.72],[1400,670,920,620,800,.61],
  [1390,210,731,506,522,.39],[1470,-410,490,650,785,.62],
  [905,1450,990,650,900,.7],[882,856,725,455,890,.71],
  [2225,1580,650,610,810,.81],[3450,1620,875,830,1030,.54],
  [-1320,-530,490,1150,1330,.82],[-1240,1180,420,855,1150,.6]
]
export function tributary(y: number) {
  return 0.19 * y - 179 + 42 * sin(y * 0.008) + 21 * sin(y * 0.026) + 6 * sin(y * 0.082)
}
function alpine(x: number, y: number, out: V3) {
  const n = fractal(x + 287, y, 196),
    h = fractal(x, y + 21, 455)
  // Overlapping spurs and cross-cut strata break up the outline of the massif.
  const xx = x + n * 49 + 21 * noise(x * 0.015, y * 0.013),
    yy = y + 72 * h
  let ridge = 0
  for (const [cx, cy, top, w, l, k] of peaks) {
    const dx = (xx - cx) / w,
      dy = (yy - cy) / l,
      d = dx * dx + dy * dy
    if (d < 1) ridge = max(ridge, top * (1 - Math.pow(d, k)))
  }
  // Broad, snow-catching shoulder in front of the summit.
  const terrace = ((xx - 1380) / 508) ** 2 + ((yy - 193) / 518) ** 2
  ridge = max(ridge, 688 - 639 * terrace * terrace)
  const r = fractal(x * 0.88 + y * 0.32, y * 0.67, 53)
  const edge = smooth(280, 910, ridge)
  ridge +=
    edge *
    (49 * n +
      16 * r -
      49 * abs(fractal(x + y * 0.31, y * 0.77, 92)) -
      18 * abs(noise((x + y * 0.34) * 0.043, y * 0.015)) +
      6 * noise(x * 0.054, y * 0.041))
  const cap = smooth(0.32, 0.08, terrace)
  ridge += cap * (704 + 11 * r + 17 * n - ridge)
  const radius = sqrt(((x + 0.18 * y + 36 * h) / 351) ** 2 + ((y + 116) / 640) ** 2)
  const bank = (radius - 1) * 335 + n * 37 + r * 12 + 18 * sin(0.018 * y + x * 0.007)
  const far = smooth(2500, 8700, max(abs(x), abs(y - 850)))
  const base = 6 + 46 * h + 10 * r + max(0, bank) * 0.102 + 0.063 * max(0, abs(x) - 382)
  const hills = max(0, base) * smooth(0, 486, bank) + clamp(bank * 0.22, -66, 30)
  // Suppress wavelengths that the outer, non-uniform grid cannot resolve.
  const coarse = smooth(3500, 9400, max(abs(x - 790), abs(y - 820)))
  const rolling = noise(x / 1920, y / 1920) + 0.5 * noise(y / 960 + 12, -x / 960)
  const distant = 531 + 512 * rolling + (1 - coarse) * (508 * (fractal(x, y, 1920) - rolling) + 48 * n)
  out[0] = max(ridge - 1, hills) * (1 - far) + max(110, distant) * far
  if (bank < 0 && ridge < 2) out[0] = max(-90, bank * 0.22)
  const meadow = smooth(1.16, 0.46, ((x + 575) / 268) ** 2 + ((y + 280) / 413) ** 2)
  out[1] =
    smooth(-0.34, 0.12, fractal(y + 110, x, 285) + 0.34 * h + 0.23 * sin(0.006 * x - 0.003 * y)) *
    (1 - meadow)
  if (y > 350 && y < 2450) {
    const stream = abs(x - tributary(y))
    const ravine = smooth(138, 6, stream) * smooth(2450, 1820, y)
    out[0] -= max(0, out[0] - max(0, (y - 544) * 0.073)) * ravine
    out[1] *= smooth(15, 123, stream)
  }
  if (Math.abs(x) > 1610 || Math.abs(y) > 1870)
    out[1] = max(out[1], 0.76 * smooth(1300, 2150, max(abs(x), abs(y))))
  out[2] = bank
}
// prettier-ignore
const leftBank = profile([-2300,-1370,-900,-1050,-680,-981,-522,-952,-412,-891,-268,-857,-54,-801,160,-711,380,-516,736,-297,998,-214,1380,-46,1760,43,2010,-170,2460,97,3000,156,4000,213,5200,125,6300,542,7500,439,9850,1202,16000,1310])
// prettier-ignore
const rightBank = profile([-2300,-320,-1270,-570,-636,-597,-266,-319,187,-121,343,122,562,608,843,991,1177,1420,1555,1690,1830,1330,2140,792,2434,564,2701,817,3650,920,4650,700,5740,1400,7530,829,9680,1935,15500,1962])
function dusk(x: number, y: number, out: V3) {
  const n = fractal(x + 31, y, 142),
    small = fractal(x, y, 43)
  const banks = max(leftBank(y) - x, x - rightBank(y))
  const axis = x - 0.89 * (y - 664) - 171
  const island = 1 - (((y - 1056) / 597) ** 2 + (axis / 373) ** 2)
  const islet = 1 - (((y - 1990) / 98) ** 2 + ((x - 275) / 192) ** 2)
  const dist = max(banks, island * 151, islet * 38, 28 - abs(x + 178 - 0.6 * (y - 411)) - abs(y - 411) * 0.35)
  const variation = smooth(0, 490, dist)
  const d = dist + (9 + smooth(-370, 700, y) * 24) * n + 3 * small
  const hills = fractal(x + 77, y, 535) * 0.47 + 0.55
  const upland = variation * (116 + 89 * fractal(x, y, 330) + 109 * hills) + 61 * smooth(56, 815, d)
  const promontory = 148 * exp(-((x - 1077) ** 2 + (y - 297) ** 2) * 0.000009)
  out[0] =
    min(22, d * 0.34) +
    smooth(-1, 121, d) * (small * 3 + 10 * n + upland * 0.47 + promontory) +
    smooth(4000, 14400, max(abs(x), abs(y))) * max(94, 621 + 235 * fractal(x, y, 2380))
  out[1] = smooth(-0.69, 0.52, hills + n * 0.44)
  out[2] = d
}

// Inner tiles are uniformly spaced for planting and refraction. Extra rings
// become progressively coarser beyond the flight corridor, out to the horizon.
const layouts = [
  [0, -35, 448, 1.02, 24],
  [790, 820, 656, 7.65, 88],
  [-4, 0, 448, 0.77, 20],
  [0, 800, 568, 8.8, 84],
]
const solvers = [winter, alpine, tropical, dusk]
export const sunlight: V3[] = [
  [0.87, 0.44, 0.57],
  [-0.89, -0.22, 0.69],
  [0.75, 0.51, 1.26],
  [0.407, 0.917, 0.076],
]
export function makeGround(region: Region) {
  const [cx, cy, n, step, pad] = layouts[region],
    span = step * n
  const side = n + 1 + 2 * pad,
    count = side * side,
    stride = 8
  const vertices = new Float32Array(count * stride)
  const indices = new Uint32Array((side - 1) * (side - 1) * 6)
  const chart = new Uint8Array(n * n * 4)
  const survey = solvers[region],
    p: V3 = [0, 0, 0]
  const coord = (i: number) => {
    const d = i - (side - 1) / 2,
      outside = max(0, abs(d) - n / 2)
    return d * step + Math.sign(d) * outside ** 3 * (pad > 50 ? 0.036 : 0.008)
  }
  for (let j = 0, e = 0; j < side; j++) {
    const y = cy + coord(j)
    for (let i = 0; i < side; i++) {
      const x = cx + coord(i),
        v = i + j * side,
        k = v * stride
      survey(x, y, p)
      vertices[k] = x
      vertices[k + 1] = y
      vertices[k + 2] = p[0]
      vertices[k + 3] = p[1]
      if (i && j) {
        indices[e++] = v - side - 1
        indices[e++] = v - side
        indices[e++] = v
        indices[e++] = v - side - 1
        indices[e++] = v
        indices[e++] = v - 1
      }
      if (i >= pad && j >= pad && i < pad + n && j < pad + n) {
        const w = (i - pad + (j - pad) * n) * 4
        chart[w] = clamp(0.25 + p[2] / (region === 2 ? 112 : 560)) * 255
        chart[w + 1] = 255 // Waterline distance to nearest emergent boulder.
        chart[w + 2] = clamp(0.5 + p[0] / (region === 2 ? 14 : 128)) * 255
        chart[w + 3] = p[1] * 255
      }
    }
  }
  for (let j = 0; j < side; j++)
    for (let i = 0; i < side; i++) {
      const k = (i + j * side) * stride
      const x0 = k - (i ? stride : 0),
        x1 = k + (i < side - 1 ? stride : 0)
      const y0 = k - (j ? side * stride : 0),
        y1 = k + (j < side - 1 ? side * stride : 0)
      const a = (vertices[x0 + 2] - vertices[x1 + 2]) / (vertices[x1] - vertices[x0])
      const b = (vertices[y0 + 2] - vertices[y1 + 2]) / (vertices[y1 + 1] - vertices[y0 + 1])
      const inv = 1 / sqrt(a * a + b * b + 1)
      vertices[k + 4] = a * inv
      vertices[k + 5] = b * inv
      vertices[k + 6] = inv
      // Approximate ambient occlusion from the slope of the nearby horizon.
      let sum = 0
      for (let d = 1; d <= 16; d *= 4) {
        if (i < d || j < d || i + d >= side || j + d >= side) break
        const offset = d * stride
        sum +=
          max(
            0,
            vertices[k - offset + 2] +
              vertices[k + offset + 2] +
              vertices[k - offset * side + 2] +
              vertices[k + offset * side + 2] -
              4 * vertices[k + 2],
          ) /
          (d * step)
      }
      vertices[k + 7] = 1 / (1 + 0.117 * sum)
    }
  // Bilinear samples from the actual mesh, so plants follow its simplified slopes.
  function ground(x: number, y: number, attr = 2) {
    const a = clamp((x - cx) / step + n * 0.5, 0, n - 0.001),
      b = clamp((y - cy) / step + n * 0.5, 0, n - 0.001)
    const u = floor(a),
      v = floor(b),
      du = a - u,
      dv = b - v
    const k = (u + pad + (v + pad) * side) * stride + attr,
      r = side * stride
    return (
      ((1 - du) * vertices[k] + du * vertices[k + stride]) * (1 - dv) +
      ((1 - du) * vertices[k + r] + du * vertices[k + r + stride]) * dv
    )
  }
  function rockMark(x: number, y: number, radius: number) {
    const a = (x - cx) / step + n / 2,
      b = (y - cy) / step + n / 2,
      w = (radius + 6) / step
    for (let j = max(0, floor(b - w)); j <= min(n - 1, b + w); j++)
      for (let i = max(0, floor(a - w)); i <= min(n - 1, a + w); i++) {
        const d = sqrt((i - a) ** 2 + (j - b) ** 2) * step - radius * 0.87,
          k = (i + j * n) * 4 + 1
        chart[k] = min(chart[k], clamp(d / 6) * 255)
      }
  }
  // Include exposed rock shelves as well as individual stones in the surf survey.
  if (region === 2) {
    for (let j = 1; j < n - 1; j++)
      for (let i = 1; i < n - 1; i++) {
        const k = (i + j * n) * 4
        if (chart[k + 3] < 52 || chart[k + 2] < 127) continue
        if (min(chart[k + 2 - 4], chart[k + 2 + 4], chart[k + 2 - 4 * n], chart[k + 2 + 4 * n]) > 127)
          continue
        rockMark(cx + (i - n / 2) * step, cy + (j - n / 2) * step, 1.07)
      }
  }
  return { region, vertices, indices, chart, n, cx, cy, span, ground, rockMark }
}
export type Ground = ReturnType<typeof makeGround>
