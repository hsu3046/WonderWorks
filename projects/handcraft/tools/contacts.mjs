import assert from 'node:assert/strict'
import { player } from './runtime.mjs'
import { T, v } from '../preview/studio.js'
const { sqrt, max, min, abs } = Math
function skin(side) {
  const chunks = []
  player.actors[side].shell.traverse((o) => {
    if (!o.isSkinnedMesh) return
    const { position, skinIndex, skinWeight } = o.geometry.attributes
    const groups = o.skeleton.bones.map((bone, i) => ({
      bone,
      digit: bone.name.split('_')[0],
      pts: [],
      triangles: [],
      bind: o.skeleton.boneInverses[i].clone().multiply(o.bindMatrix)
    }))
    const points = []
    for (let i = 0; i < position.count; i++) {
      assert.equal(skinWeight.getX(i), 1)
      const k = groups[skinIndex.getX(i)]
      if (k.digit !== 'lowerarm') {
        points[i] = v().fromBufferAttribute(position, i).applyMatrix4(k.bind)
        k.pts.push(points[i])
      }
    }
    const index = o.geometry.index.array
    for (let i = 0; i < index.length; i += 3) {
      const a = index[i],
        b = index[i + 1],
        c = index[i + 2]
      const part = groups[skinIndex.getX(a)]
      if (!part.bone.name.includes('_03_')) continue
      const tri = new T.Triangle(points[a], points[b], points[c])
      const center = tri.getMidpoint(v())
      const radius = Math.max(...[tri.a, tri.b, tri.c].map((p) => p.distanceTo(center)))
      part.triangles.push({ tri, center, radius })
    }
    chunks.push(...groups.filter((k) => k.pts.length))
  })
  return chunks
}
export const samples = { r: skin('r'), l: skin('l') }
export function shape(node, { kind, style, size: [a, b, c, d] }, mirror) {
  const transform = node.matrixWorld.clone().invert()
  if (style === 'line') {
    transform.makeScale(1, mirror, 1)
    return [transform, (point) => player.ropeClearance(point)]
  }
  if (style === 'rope') {
    const mesh = node.children[0],
      pos = mesh.geometry.attributes.position
    transform.copy(mesh.matrixWorld).invert()
    const n = mesh.geometry.parameters.radialSegments + 1
    const steps = mesh.geometry.parameters.heightSegments
    const rows = Array.from({ length: steps + 1 }, (_, i) => ({ x: pos.getX(i * n), r: pos.getZ(i * n) }))
    return [
      transform,
      ({ x, y, z }) => {
        const u = max(0, min(steps, (0.5 - y / mesh.geometry.parameters.height) * steps))
        const i = min(steps - 1, Math.floor(u)),
          t = u - i,
          p = rows[i],
          q = rows[i + 1]
        x -= p.x + t * (q.x - p.x)
        return sqrt(x * x + z * z) - p.r - t * (q.r - p.r)
      }
    ]
  }
  return [
    transform,
    ({ x, y, z }) => {
      if (kind === 'rod') return max(sqrt(x * x + z * z) - a, abs(y) - b / 2)
      if (kind === 'orb') return sqrt(x * x + y * y + z * z) - a
      if (kind === 'loop') return sqrt((sqrt(x * x + y * y) - a) ** 2 + z * z) - b
      x = abs(x) - a / 2 + d
      y = abs(y) - b / 2 + d
      z = abs(z) - c / 2 + d
      return min(0, max(x, y, z)) + sqrt(max(0, x) ** 2 + max(0, y) ** 2 + max(0, z) ** 2) - d
    }
  ]
}
const point = v(),
  mat = new T.Matrix4()
export function gaps(hand, [transform, distance]) {
  const out = {}
  for (const { bone, digit, pts } of samples[hand]) {
    mat.multiplyMatrices(transform, bone.matrixWorld)
    let best = out[digit] ?? Infinity
    for (const p of pts) best = min(best, distance(point.copy(p).applyMatrix4(mat)))
    out[digit] = best
  }
  return out
}

const pairs = {
  Fidget: [[0, 45, 148]],
  Flick: [[0, 47, 65]],
  Circle: [[0, 43, 106]],
  Oppose: [
    [0, 38, 43],
    [1, 70, 76],
    [2, 105, 111],
    [3, 145, 150]
  ]
}
export function fingertip(id, f) {
  return pairs[id]?.find(([, first, last]) => f >= first && f <= last)?.[0]
}
const distal = new Map()
for (const side of 'rl')
  for (const bone of player.actors[side].tips) {
    const chunks = samples[side].filter((s) => s.bone === bone)
    distal.set(bone, { points: chunks.flatMap((g) => g.pts), triangles: chunks.flatMap((g) => g.triangles) })
  }
export function nearestTips(thumb, other) {
  const a = v(),
    b = v(),
    x = v(),
    y = v()
  let best = Infinity
  function measure(one, two, start, end) {
    const view = two.matrixWorld.clone().invert().multiply(one.matrixWorld)
    const { triangles } = distal.get(two)
    for (const vertex of distal.get(one).points) {
      x.copy(vertex).applyMatrix4(view)
      for (const { center, radius, tri } of triangles) {
        if (x.distanceToSquared(center) > (radius + best) ** 2) continue
        tri.closestPointToPoint(x, y)
        const gap = x.distanceTo(y)
        if (gap >= best) continue
        best = gap
        start.copy(x).applyMatrix4(two.matrixWorld)
        end.copy(y).applyMatrix4(two.matrixWorld)
      }
    }
  }
  measure(thumb, other, a, b)
  measure(other, thumb, b, a)
  return { a, b, gap: best * 1000 }
}

export function contactWindows(m, def) {
  const { id } = m
  const windows = [...m.contacts]
  if (id === 'Line')
    windows.push({ digit: 'pinky', first: 45, last: 114 }, { digit: 'ring', first: 49, last: 111 })
  if (id === 'Feed') windows.push({ digit: 'pinky', first: 61, last: 146 })
  if (def?.style === 'line') windows.push({ digit: 'pinky', first: 0, last: m.frames - 1 })
  return windows
}
