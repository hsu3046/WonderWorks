import { singleRope } from './rope.js'
import { T, v } from './studio.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
const pi = Math.PI
const metal = 0xabada9,
  rose = 0xc6814b,
  graphite = 0x282f39,
  ink = 0x151a20,
  orange = 0xef5f2e,
  ivory = 0xece8d8,
  slate = 0x446170
function kit(parent) {
  function part(geo, color, mat = 0.32, rough = 0.4, p = [0, 0, 0], a) {
    const material = new T.MeshStandardMaterial({ color, metalness: mat, roughness: rough })
    const o = new T.Mesh(geo, material)
    o.position.fromArray(p)
    if (a) o.rotation.set(...a)
    o.castShadow = o.receiveShadow = true
    parent.add(o)
    return o
  }
  const box = (xyz, size, r, c, metal = 0.11, rough = 0.42) =>
    part(new RoundedBoxGeometry(...size, 4, r), c, metal, rough, xyz)
  const rod = (r, h, at, c, m = 0.56, g = 0.32) =>
    part(new T.CylinderGeometry(r, r, h, 64), c, m, g, [0, at, 0])
  const disk = (at, r, h, c, m = 0.5, g = 0.32) =>
    part(new T.CylinderGeometry(r, r, h, 48), c, m, g, at, [pi / 2, 0, 0])
  const circle = (p, r, d, c, m = 0.51, rough = 0.31) =>
    part(new T.TorusGeometry(r, d, 12, 96), c, m, rough, p)
  return { part, box, rod, disk, circle }
}
function striped(parent, s) {
  const { part, rod } = kit(parent)
  const [r, h] = s.size,
    f = s.style
  if (f === 'lever' || f === 'bracket') {
    rod(r, h, 0, f === 'lever' ? 0xb4b8b7 : graphite, 0.74, 0.26)
    if (f === 'lever') {
      rod(r * 0.98, 1.21, -h * 0.49, ink, 0.72, 0.24)
      rod(r + 0.016, 1.3, -h * 0.454, orange, 0.53, 0.29)
      rod(r + 0.016, 0.72, -h * 0.435, ink, 0.4, 0.37)
    } else {
      for (const u of [-1, 1]) {
        const a = part(
          new T.CylinderGeometry(7.8, 7.8, 12, 48),
          graphite,
          0.69,
          0.3,
          [0, (u * h) / 2, 0],
          [pi / 2, 0, 0]
        )
        for (const j of [-1, 1]) {
          part(
            new T.CylinderGeometry(5.26, 5.26, 1, 48),
            metal,
            0.85,
            0.23,
            [0, (u * h) / 2, 6.34 * j],
            [pi / 2, 0, 0]
          )
          part(
            new T.CylinderGeometry(2.95, 2.95, 0.37, 6),
            ink,
            0.64,
            0.32,
            [0, (u * h) / 2, 6.92 * j],
            [pi / 2, 0, 0]
          )
        }
      }
    }
    return
  }
  if (f === 'rope') return singleRope(parent, r)
  if (f === 'line') return
  if (f === 'stylus') {
    rod(r - 0.055, h - 21, -3.25, 0xd47a32, 0.19, 0.36)
    rod(r, 30, 39, graphite, 0.22, 0.58).material.name = 'Rubber'
    for (let i = -1; i <= 1; i++) rod(r + 0.012, 0.82, 28 + 2.51 * i, i === 0 ? metal : ink)
    rod(r, 8.2, -h / 2 + 4.28, 0x9d9584, 0.71, 0.29)
    rod(r - 0.72, 1.2, -h / 2 + 0.6, graphite)
    part(new T.CylinderGeometry(1.02, r, 11.6, 48), 0xb6986b, 0.48, 0.32, [0, 63.55, 0])
    part(new T.CylinderGeometry(0.2, 1.03, 2.15, 32), ink, 0.21, 0.51, [0, 70.425, 0])
    return
  }
  if (['token', 'coin', 'disk'].includes(f)) {
    rod(r, h, 0, rose, 0.83, 0.29)
    for (const k of [1, -1]) {
      rod(r * 0.91, 0.15, k * (h / 2 - 0.06), 0xb9874b)
      rod(r * 0.8, 0.15, k * (h / 2 - 0.041), 0x6d5339)
      rod(r * 0.72, 0.12, k * (h / 2 - 0.02), 0xdfaa6b)
      rod(r * 0.23, 0.11, k * (h / 2 - 0.013), 0xad6e36)
    }
    return
  }
  if (h === 308) {
    for (const k of [-1, 1]) {
      rod(13.2, 38, k * 169, metal, 0.72, 0.25)
      rod(22, 7, k * 150, ink, 0.54, 0.42)
      rod(71, 24, k * 166, 0x28333a, 0.52, 0.43)
      rod(72, 15, k * 166, 0x161f26, 0.23, 0.57).material.name = 'Rubber'
      rod(66, 2, k * 178, slate, 0.59)
      rod(58, 1.8, k * 179, 0x21292d, 0.48)
      rod(48, 1.3, k * 180, 0x5d6461, 0.51)
      rod(46, 1.2, k * 181, 0x293339, 0.54)
      rod(23, 2, k * 182, orange, 0.58)
      rod(21, 4, k * 183, metal, 0.76)
      rod(13, 5, k * 185, ink, 0.48)
      rod(8, 1.4, k * 187.5, slate, 0.7)
    }
  }
  const rubber = f === 'grip' || f === 'wheel' || f === 'cap'
  rod(r - 0.14, h, 0, graphite, 0.59, 0.44)
  rod(r, h - 31.4, 0, rubber ? graphite : slate, rubber ? 0.17 : 0.67, rubber ? 0.61 : 0.32).material.name =
    rubber ? 'Rubber' : 'Enamel'
  for (const k of [1, -1]) {
    const end = h / 2
    for (const [at, wid, col] of [
      [21, 0.8, ink],
      [17.91, 0.85, ivory],
      [14, 3.35, orange],
      [9.5, 5.1, ink],
      [4.41, 4.88, metal]
    ]) {
      rod(r + 0.021, wid, k * (end - at), col, col === orange ? 0.21 : 0.73, 0.32)
    }
    rod(r * 0.88, 1.7, k * (end - 0.87), ink, 0.2)
    rod(r * 0.61, 1.93, k * (end - 0.93), slate, 0.58)
  }
  if (f === 'cap' || f === 'tube') {
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2
      const o = part(
        new T.BoxGeometry(2, h * 0.56, 0.19),
        k === 0 ? orange : metal,
        0.54,
        0.33,
        [Math.sin(a) * (r - 0.095), 0, Math.cos(a) * (r - 0.095)],
        [0, a, 0]
      )
    }
  }
  if (rubber) {
    for (let j = -13; j <= 13; j++) rod(r + 0.018, 0.47, j * 4.3, 0x101418, 0.14, 0.59)
  } else rod(r + 0.016, 1.1, 0, 0x334751, 0.61)
}
function orb(parent, s) {
  const { part, circle } = kit(parent)
  const r = s.size[0],
    small = s.style === 'bead',
    dial = s.style === 'knob'
  const globe = part(
    new T.SphereGeometry(r, 64, 44),
    small ? 0xe69b52 : dial ? slate : 0xb94826,
    small ? 0.74 : dial ? 0.56 : 0.11,
    small ? 0.18 : 0.386
  )
  globe.material.name = small ? 'Bronze' : dial ? 'Enamel' : s.style === 'slab' ? 'Stone' : 'Leather'
  if (!small && s.style !== 'slab') {
    for (let j = 0; j < (dial ? 3 : 2); j++) {
      const o = circle([0, 0, 0], r - 0.315, 0.38, j === 0 ? ivory : graphite, 0.42, 0.44)
      o.rotation.set(j * 0.53, j * 1.35 + 0.182, 0)
    }
    if (dial) part(new T.SphereGeometry(1.5, 18, 10), orange, 0.17, 0.4, [0, 0, -r + 1.37])
  }
}
function block(parent, s) {
  const { box, circle, disk, part } = kit(parent)
  const [w, h, d, r] = s.size
  const plate = s.style === 'card'
  const shell = s.style === 'case'
  const edge = ['jug', 'hold', 'ledge', 'crimp', 'pocket', 'slab'].includes(s.style)
  const body = box(
    [0, 0, 0],
    [w, h, d],
    r,
    shell ? 0x82654e : plate ? 0xb5542e : edge ? 0xbe5c37 : graphite,
    edge ? 0.025 : 0.43,
    edge ? 0.73 : 0.36
  )
  if (edge) body.material.name = 'Stone'
  if (shell) body.material.name = 'Leather'
  if (plate) {
    for (const z of [-1, 1]) {
      box([8, 4, z * (d / 2 - 0.14)], [12, 17, 0.36], 0.17, 0xf0c075, 0.68)
      box([11, -13, z * (d / 2 - 0.12)], [18, 1, 0.27], 0.13, ivory, 0.13)
      for (const i of [-1, 0, 1])
        box([8, i * 4.31 + 4, z * (d / 2 + 0.025)], [11, 0.341, 0.06], 0.02, 0x5a331f, 0.41)
    }
    return
  }
  if (shell) {
    const trim = 0x2e383d
    for (const k of [-1, 1]) {
      box([0, k * 65, 33], [20, 10, 80], 3.2, trim, 0.62)
      box([0, k * 60, 0], [30, 10, 28], 4, 0x545e61, 0.74)
      box([0, k * 65, 72], [27, 18, 10], 3, graphite, 0.52)
      box([0, k * 65, 64], [21, 10.5, 2.8], 1, 0xad6845, 0.63)
      for (const sx of [-1, 1]) {
        box([sx * 43, k * 61, 111], [5, 15, 66], 2, trim, 0.66)
        box([sx * 45, k * 43, 95], [3.9, 21, 25], 1.8, metal, 0.77)
        box([sx * 47.1, k * 43, 97], [1.3, 15, 15], 0.6, ink, 0.5)
        box([sx * 47.55, k * 43, 95], [1.2, 12, 8], 0.5, 0xd08d58, 0.59)
      }
    }
    box([0, 0, 85], [92, 166, 20], 6, 0x5a6568, 0.62)
    box([0, 0, 96], [89, 163, 5], 2.2, ink, 0.4)
    box([0, 0, 119], [91, 165, 43], 6, 0x424c50, 0.53)
    box([0, 0, 142], [92, 166, 10], 4, 0x22292e, 0.62)
    for (const sx of [-1, 1]) {
      box([sx * 45.2, 0, 116], [1.8, 46, 21], 0.8, 0x1b2227, 0.49)
      for (let j = 0; j < 5; j++)
        box([sx * 46.1, j * 7 - 14, 116], [0.7, 3, 11], 0.3, j === 0 ? orange : 0x778184, 0.59)
    }
    for (const k of [-1, 1]) {
      box([0, k * (h / 2 - 10), -d / 2 + 0.19], [w - 8, 4.7, 0.44], 0.18, 0xeb7031)
      disk([0, k * (h / 2 - 13.6), -d / 2 + 0.26], 2.36, 0.56, 0x17181b)
    }
    return
  }
  if (edge) {
    for (const f of [-1, 1]) {
      for (const z of [-1, 1]) {
        disk([0, f * (h / 2 - r - 8.2), z * (d / 2 - 0.46)], 4.65, 0.99, graphite)
        disk([0, f * (h / 2 - r - 8.2), z * (d / 2 - 0.38)], 3, 0.89, metal)
      }
    }
    return
  }
  const panel = box([0, 0, -d / 2 + 0.32], [w - 13, h - 13, 0.676], 0.3, 0x182329, 0.32, 0.287)
  for (const z of [-1, 1]) {
    for (const x of [-1, 1]) {
      disk([x * (w / 2 - 8.9), z * (h / 2 - 8.9), -d / 2 + 0.171], 1.59, 0.44, metal)
    }
  }
  for (let j = 0; j < 9; j++) {
    box(
      [w / 2 - 13, j * 13 - 52, -d / 2 - 0.022],
      [j % 4 === 0 ? 4.4 : 2.1, 0.54, 0.077],
      0.038,
      0x74878a,
      0.3
    )
  }
  for (let j = 0; j < 4; j++) {
    box([-w / 2 + 14, j * 4 - 57, -d / 2 - 0.022], [7, 0.91, 0.078], 0.038, j === 0 ? orange : 0x6c7d82)
  }
  const dots = []
  for (let j = 0; j < 5; j++) {
    const o = new T.Group()
    parent.add(o)
    const k = kit(o)
    const line = k.circle([0, 0, 0], 9.6, 0.28, orange, 0.1, 0.36)
    const inset = k.disk([0, 0, 0.012], 4.25, 0.033, orange, 0.07)
    for (const p of [line, inset]) {
      p.material.emissive.setHex(0xd55118)
      p.castShadow = false
      p.receiveShadow = false
    }
    dots.push(o)
  }
  if (s.style === 'keys')
    for (let i = 0; i < 4; i++) {
      box([15, 30 - i * 21.3, -d / 2 - 0.022], [65, 0.31, 0.062], 0.03, 0x42545a, 0.4)
    }
  if (s.style === 'track' || s.style === 'slider') {
    box(
      [s.style === 'track' ? 15 : -22, s.style === 'track' ? 41 : 40, -d / 2 - 0.015],
      [2, 52, 0.068],
      0.032,
      0x394853,
      0.36
    )
  }
  return dots
}
export function buildProp(s) {
  const node = new T.Group(),
    holder = new T.Group()
  holder.add(node)
  const { part, circle } = kit(node)
  const secondary = (s.parts || []).map((o) => buildProp(o))
  for (const part of secondary) holder.add(part.node)
  let dots, braid
  if (s.kind === 'orb') orb(node, s)
  if (s.kind === 'rod') braid = striped(node, s)
  if (s.kind === 'block') dots = block(node, s)
  if (s.kind === 'loop') {
    const [r, t] = s.size
    circle([0, 0, 0], r, t, 0xb87946, 0.8, 0.32)
    for (const z of [-1, 1]) {
      circle([0, 0, z * t * 0.987], r, 0.16, 0xf0cb95, 0.68)
      circle([0, 0, z * t * 0.971], r + t * 0.215, 0.13, 0x703f26, 0.56)
    }
  }
  const row = []
  function sample(frame, side, pads, id) {
    braid?.(frame, id)
    for (const part of secondary) part.sample(frame, side, pads)
    holder.scale.set(0.001, 0.001, side === 'r' ? -0.001 : 0.001)
    const data = s.path
    for (let k = 0; k < 6; k++) {
      const i = data ? Math.max(0, Math.min(data.length - 2, Math.floor(frame))) : 0
      row[k] = data ? T.MathUtils.lerp(data[i][k] || 0, data[i + 1][k] || 0, Math.min(1, frame - i)) : 0
    }
    node.position.fromArray(s.center).add(v(row[0], row[1], row[2]))
    node.rotation.set(...s.rotation.map((a, i) => ((a + row[i + 3]) * pi) / 180), 'ZYX')
    if (dots) {
      for (let i = 0; i < 5; i++) {
        const d = dots[i],
          p = pads && pads[i]
        d.visible = !!p && p[3] < 1.24
        if (!d.visible) continue
        d.position.set(p[0], p[1], -s.size[2] / 2 - 0.066)
        d.scale.setScalar(0.45 + 0.59 * Math.max(0, 1 - p[3] / 1.24))
      }
    }
  }
  return { holder, node, sample }
}
