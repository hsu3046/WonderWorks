// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Pre-settle the granaries, food and brood on the exact nest relief.
// The runtime can instance the results without running a second simulation.
import R from '@dimforge/rapier3d-compat'
import sharp from 'sharp'
import fs from 'node:fs'
import path from 'node:path'
import { Quaternion, Euler } from 'three'
const base = path.resolve(import.meta.dirname, '../public')
const lib = {}
for (const file of ['antscan', 'harvest']) {
  const bytes = fs.readFileSync(path.join(base, 'specimens', file + '.glb'))
  const n = bytes.readUInt32LE(12)
  const d = JSON.parse(bytes.subarray(20, 20 + n))
  for (const g of d.meshes) {
    const a = d.accessors[g.primitives[0].attributes.POSITION]
    const b = d.bufferViews[a.bufferView]
    const p = new Float32Array(
      bytes.buffer,
      bytes.byteOffset + n + 28 + (b.byteOffset || 0) + (a.byteOffset || 0),
      3 * a.count,
    )
    if (b.byteStride && b.byteStride !== 12) throw Error('Interleaved input')
    lib[g.name] = p
  }
}
let seed = 22711
const rng = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
const inside = []
const pieces = []
const scales = {
  wheat: [1, 1, 1],
  fennel: [1, 1, 1],
  sunflower: [1, 0.86, 1],
  millet: [1, 0.83, 0.77],
  egg: [1, 0.52, 0.5],
  larva: [1, 0.69, 0.58],
  weevil: [1, 1, 1],
  'dung-beetle': [1, 1, 1],
  'common-housefly': [1, 1, 1],
}
function pile(key, x, y, rx, ry, min, max, n, angle = 0.0) {
  for (let i = 0; i < n; i++) {
    const r = Math.sqrt(rng()),
      theta = rng() * 2 * Math.PI
    const u = r * Math.cos(theta) * rx,
      v = r * Math.sin(theta) * ry
    const scale = scales[key].map((s, index) => (index ? s * (0.9 + 0.18 * rng()) : s))
    const factor = key === 'egg' ? 0.61 : key === 'larva' ? 0.69 : min >= 6 ? 1 : 0.83
    const length = (min + (max - min) * rng()) * factor
    const yaw = n === 1 ? angle : rng() * Math.PI * 2
    pieces.push({
      key,
      x: x + u * Math.cos(angle) - v * Math.sin(angle),
      y: y + v * Math.cos(angle) + u * Math.sin(angle),
      scale: scale.map((s) => s * length),
      rotation: new Quaternion().setFromEuler(
        new Euler(0.66 * (rng() - 0.5), 0.19 * (rng() - 0.5), yaw, 'ZYX'),
      ),
    })
  }
}

function layout() {
  pile('dung-beetle', 45.4, 12.5, 0, 0, 7.8, 7.8, 1, -0.68)
  pile('common-housefly', 55.64, 13.8, 0, 0, 6.54, 6.54, 1, 0.32)
  pile('weevil', 67.75, -14, 0, 0, 6, 6, 1, 2.7)
  pile('wheat', -52.8, 6.73, 7.68, 2.84, 2.17, 4.12, 41, -0.17)
  pile('sunflower', -59.2, 8.6, 5.25, 3.23, 3.15, 5.28, 9, -0.38)
  pile('fennel', -44.45, 8.14, 4.2, 2.85, 2.03, 3.5, 17, -0.31)
  pile('millet', -55, 11.68, 6.8, 1.74, 0.71, 1.31, 48)
  pile('wheat', -76.7, 20.1, 3.5, 1.27, 1.36, 3.36, 8)
  pile('fennel', -78.1, 21.1, 3.75, 1, 1.6, 2.85, 8)
  pile('wheat', 9.4, -34.3, 5.5, 1.75, 2.1, 3.23, 13, -0.18)
  pile('millet', 15.7, -34.2, 4.9, 1.8, 0.7, 1.48, 22)
  pile('sunflower', 51.3, -33.7, 5.25, 2.4, 2.9, 4.7, 11)
  pile('millet', 44.9, -32.8, 4.5, 1.89, 0.66, 1.35, 22)
  pile('fennel', 56.1, -32.9, 4, 1.7, 1.87, 3.32, 9)
  pile('larva', -49.6, -24.9, 5.13, 2.84, 1.95, 3.12, 18, -0.25)
  pile('larva', -40.44, -26.1, 5.8, 2.14, 1.7, 2.86, 20, 0.12)
  pile('egg', -34.95, -22.4, 4.3, 2.22, 0.68, 1.15, 73, 0.07)
  pile('larva', -43.33, -19.6, 4.36, 1.93, 1.6, 2.67, 8)
  pile('egg', -4.4, -15.5, 2.96, 1.26, 0.71, 1.16, 28)
  pile('egg', 8.21, -15.42, 2.51, 1.31, 0.68, 1.18, 25)
  pile('larva', 10.4, -11.29, 2.8, 2.25, 1.22, 2.62, 6)
  pile('egg', -26.4, -38.8, 3.95, 1.42, 0.78, 1.38, 22)
  pile('larva', -24.2, -37.77, 2.8, 1.56, 1.62, 2.2, 5)
  pile('wheat', 53.9, 10.37, 3.72, 1.51, 1.47, 2.44, 5)
  pile('millet', 47.8, 9, 4.42, 1.78, 0.6, 1.31, 13)
  pile('egg', -5.5, -28.5, 2.84, 1.15, 0.77, 1.38, 32)
  pile('larva', -2.7, -26.6, 2.35, 1.36, 1.72, 2.91, 9)
  pile('wheat', -67.4, -13.1, 3.81, 1.58, 1.76, 3.25, 15)
  pile('millet', -68.9, -11.7, 3.13, 1.06, 0.56, 1.29, 19)
  pile('fennel', 84.6, -31.6, 3.58, 1.25, 1.81, 3.24, 15, 0.2)
  pile('sunflower', 32, -39, 2.8, 1.4, 2.7, 4.15, 5)
  pile('millet', 17.6, 13.6, 2.35, 1.3, 0.65, 1.41, 16)
  pile('wheat', 40.4, -7.8, 2.66, 1.16, 1.7, 2.94, 6)
  pile('sunflower', 64, -15.31, 2.5, 1.15, 2.21, 3.11, 4)
}

function hull(key, scale) {
  if (key === 'egg' || key === 'millet') {
    const r = scale[2] * 0.5
    const shape = R.ColliderDesc.capsule(scale[0] * 0.5 - r, r)
    return shape.setRotation(new Quaternion().setFromEuler(new Euler(0, 0, Math.PI * 0.5)))
  }
  const values = lib[key === 'larva' ? 'larva-far' : key]
  const sample = Math.ceil(values.length / 510)
  const points = []
  for (let i = 0; i < values.length; i += 3 * sample) {
    for (let k = 0; k < 3; k++) points.push(values[i + k] * scale[k])
  }
  return R.ColliderDesc.convexHull(new Float32Array(points))
}

async function settle() {
  await R.init()
  const world = new R.World({ x: 0, y: 0, z: -47 })
  world.timestep = 1 / 90
  const pixels = await sharp(path.join(base, 'earth/relief.png')).raw().toBuffer()
  function field(x, y, c) {
    return pixels[(Math.round((y + 49) * 8) * 1537 + Math.round((x + 96) * 8)) * 3 + c] / 255
  }
  layout()
  const verts = [],
    idx = []
  for (let j = 0; j <= 352; j++)
    for (let i = 0; i <= 768; i++) {
      const x = i * 0.25 - 96,
        y = j * 0.25 - 49,
        v = j * 769 + i
      verts.push(x, y, field(x, y, 0) * 8 - 8)
      if (i && j && field(x, y, 1) > 0.14) idx.push(v - 770, v - 769, v, v - 770, v, v - 1)
    }
  world.createCollider(
    R.ColliderDesc.trimesh(new Float32Array(verts), new Uint32Array(idx)).setFriction(0.74),
  )
  const top = R.ColliderDesc.cuboid(96, 49, 0.3).setTranslation(0, 0, 0.25)
  world.createCollider(top)
  // Insert in small groups to avoid high initial penetration impulses.
  for (const piece of pieces) {
    const { key, x, y, scale, rotation } = piece
    if (field(x, y, 1) * 16 - 4 < 1.34) continue
    const shape = hull(key, scale)
    let z = field(x, y, 0) * 8 - 8 + scale[0] * 0.5 + 0.2
    for (const q of inside) {
      const p = q.body.translation()
      const span = 0.48 * (q.scale[0] + scale[0])
      if ((x - p.x) ** 2 + (y - p.y) ** 2 < span * span) z = Math.max(z, p.z + span * 0.91)
    }
    if (z > -0.42 * scale[0] && key !== 'dung-beetle' && key !== 'common-housefly' && key !== 'weevil') {
      for (let k = 0; k < 10; k++) world.step()
      z = -0.42 * scale[0]
    }
    if (scale[0] > 5.5) z = -3.1
    const body = world.createRigidBody(
      R.RigidBodyDesc.dynamic()
        .setTranslation(x, y, z)
        .setRotation(rotation)
        .setLinearDamping(1.64)
        .setAngularDamping(2.6),
    )
    world.createCollider(shape.setFriction(0.86).setRestitution(0.013), body)
    inside.push({ key, scale, body })
    if (inside.length % 4 === 0) for (let k = 0; k < 3; k++) world.step()
  }
  for (let k = 0; k < 230; k++) world.step()
  const result = []
  for (const { key, scale, body } of inside) {
    const { x, y, z } = body.translation(),
      q = body.rotation()
    if (z < -7 || z >= -0.12 || field(x, y, 1) < 0.26) continue
    result.push([key, ...[x, y, z, q.x, q.y, q.z, q.w, ...scale].map((v) => +v.toFixed(5))])
  }
  console.log(pieces.length, 'planned,', result.length, 'settled', result.slice(0, 3))
  fs.writeFileSync(path.join(base, 'specimens/rest.json'), JSON.stringify(result))
  world.free()
}
settle().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
