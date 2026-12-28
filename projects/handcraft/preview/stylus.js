import { T, v } from './studio.js'
import { add, s, sin, cos, PI, handSign } from './contact.js'

import tripod from '../library/tripod.json' with { type: 'json' }
const aligned = new T.Quaternion().fromArray(tripod.orientation)
const rest = [
  [-6, 18, 4, 26, 17],
  [1, 22, 2, 31, 19],
  [6, 28, -5, 43, 25],
  [11, 32, -8, 43, 25],
  [-106, -43, 10, 12, 9]
]
const Y = v(0, 1, 0)
const openAxis = v(1, 0.24, -0.55)
const seat = v(-0.065, 0.044, 0.004)
const axis = v(...tripod.poses[2].shaft)
  .normalize()
  .applyQuaternion(aligned)
const bookAngle = new T.Quaternion().setFromAxisAngle(v(1, 0, 0), -PI / 2)

export function progress(line, f) {
  const a = line ? 124 : 83,
    b = line ? 144 : 105
  const u = Math.min(1, Math.max(0, (f - a) / (b - a)))
  const edge = 0.18
  if (u < edge) return (u * u) / (2 * edge * (1 - edge))
  if (u > 1 - edge) return 1 - (1 - u) ** 2 / (2 * edge * (1 - edge))
  return (u - edge * 0.5) / (1 - edge)
}
function sample(line, t) {
  const a = 2 * PI * t
  const pressure =
    (line ? 0.58 + 0.17 * cos(a) : 0.62 + 0.29 * sin(a * 2.22 - 0.54) + 0.06 * cos(4 * a)) *
    s(t, 0, 0.086) *
    s(t, 1, 0.91)
  const x = line ? -0.02 + 0.047 * t : -0.027 + 0.051 * t + 0.0058 * sin(2.2 * a)
  const y = line ? -0.011 + 0.0026 * sin(PI * t) : 0.003 + 0.0051 * sin(2.2 * a - 0.6) + t * 0.0034
  return { x, y, pressure }
}
function flex(f) {
  const a = progress(0, f),
    b = progress(1, f)
  return 0.93 * sin(4.4 * PI * a - 0.6) * s(f, 76, 83) * s(f, 116, 105) + 0.47 * sin(PI * b)
}
export function tripodGrip(actor, prop, f) {
  const sign = handSign(actor.side)
  const offset = 116 * (1 - s(f, 4, 64)) + 116 * s(f, 158, 222)
  const open = Math.min(1, offset / 30)
  const u = 2 + 2 * flex(f)
  const first = Math.min(3, Math.floor(u)),
    t = u - first
  const a = tripod.poses[first],
    b = tripod.poses[first + 1]
  for (const [i, tip] of actor.tips.entries()) {
    const values = a.bend[i].map(
      (n, j) => (T.MathUtils.lerp(T.MathUtils.lerp(n, b.bend[i][j], t), rest[i][j], open) * PI) / 180
    )
    const [x, y, z, pip, dip] = values
    tip.parent.parent.rotation.set(sign * x, sign * y, z, 'XYZ')
    tip.parent.rotation.set(0, sign * pip, 0)
    tip.rotation.set(0, sign * dip, 0)
  }
  const nib = v(...a.nib)
    .lerp(v(...b.nib), t)
    .addScaledVector(openAxis, offset)
  const shaft = v(...a.shaft)
    .lerp(v(...b.shaft), t)
    .normalize()
  prop.position.copy(nib).addScaledVector(shaft, 71.5)
  prop.position.z *= -1
  prop.quaternion.setFromUnitVectors(Y, v(-shaft.x, -shaft.y, shaft.z))
}

function stroke(parent, line) {
  const count = 128
  const geometry = new T.BufferGeometry()
  const attr = () => new T.BufferAttribute(new Float32Array((count + 1) * 6), 3)
  const pos = attr(),
    color = attr(),
    index = []
  for (let i = 0; i < count * 2; i += 2) index.push(i, i + 1, i + 2, i + 1, i + 3, i + 2)
  geometry.setIndex(index)
  geometry.setAttribute('position', pos)
  geometry.setAttribute('color', color)
  const ink = new T.Mesh(
    geometry,
    new T.MeshBasicMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1
    })
  )
  ink.frustumCulled = false
  ink.userData.marking = true
  parent.add(ink)
  let last = -1
  return (t) => {
    if (t === last) return
    last = t
    const n = Math.ceil(t * count)
    geometry.setDrawRange(0, n * 6)
    for (let i = 0; i <= n; i++) {
      const u = Math.min(i / count, t)
      const { x, y, pressure } = sample(line, u)
      const from = sample(line, u - 0.001),
        to = sample(line, u + 0.001)
      const dx = to.x - from.x,
        dy = to.y - from.y
      const width = (0.000135 + 0.00052 * pressure) / Math.hypot(dx, dy)
      const value = 0.021 + 0.135 * (1 - pressure) ** 2
      for (let k = 0; k < 2; k++) {
        const r = k ? width : -width
        pos.setXYZ(i * 2 + k, x - dy * r, y + dx * r, 0.000017)
        color.setXYZ(i * 2 + k, value * 0.76, value, value * 1.16)
      }
    }
    pos.needsUpdate = color.needsUpdate = true
  }
}
export function writing(root) {
  const book = new T.Group()
  root.add(book)
  book.quaternion.copy(bookAngle)
  function layer(x, y, z, w, h, d, hex) {
    const plane = add(book, new T.BoxGeometry(w, h, d), hex, 0.04, 0.79)
    plane.position.set(x, y, z)
    return plane
  }
  layer(0, 0, -0.007, 0.214, 0.163, 0.007, 0x754331).material.name = 'Leather'
  layer(0, 0, -0.002, 0.208, 0.158, 0.003, 0xb4a080)
  const paper = layer(0, 0, -0.0003, 0.206, 0.155, 0.0006, 0xe7decb)
  paper.material.name = 'Paper'
  paper.material.emissive.setRGB(0.084, 0.071, 0.059)
  const nib = (paper.material.userData.nib = v())

  const holder = new T.Group()
  holder.position.copy(seat)
  holder.quaternion.setFromUnitVectors(v(0, 1, 0), axis)
  book.add(holder)
  const stand = add(book, new T.CylinderGeometry(0.011, 0.013, 0.004, 48), 0x262b31, 0.64, 0.36)
  stand.position.set(seat.x, seat.y, 0.002)
  stand.rotation.x = PI / 2
  const profile = [
    [0, 0],
    [0.0083, -0.003],
    [0.0091, 0.001],
    [0.0078, 0.011],
    [0.0073, 0.012],
    [0.0057, 0.012],
    [0.0053, 0.0115],
    [0.0011, 0.0001],
    [0, 0.0001]
  ]
  const cup = add(
    holder,
    new T.LatheGeometry(
      profile.map((pt) => new T.Vector2(...pt)),
      48
    ),
    0x514338,
    0.67,
    0.41
  )
  cup.material.side = T.DoubleSide
  const rim = add(holder, new T.TorusGeometry(0.00655, 0.00087, 12, 48), 0xc08b57, 0.73, 0.28)
  rim.position.y = 0.01187
  rim.rotation.x = PI / 2
  const draws = [stroke(book, 0), stroke(book, 1)]
  return (actor, prop, f) => {
    const sign = handSign(actor.side)
    root.scale.x = sign
    const times = [progress(0, f), progress(1, f)]
    draws.forEach((draw, i) => draw(times[i]))
    const a = sample(0, times[0]),
      b = sample(1, times[1])
    const switchLine = s(f, 106, 122)
    const pressure = f < 114 ? a.pressure : b.pressure
    const lift = 0.0052 * s(f, 105, 112) * s(f, 124, 116)
    const pt = v(
      T.MathUtils.lerp(a.x, b.x, switchLine),
      T.MathUtils.lerp(a.y, b.y, switchLine),
      lift + 0.000031 - pressure * 0.000026
    )
    const carried = s(f, 70, 83) * s(f, 156, 144)
    const extraction = s(f, 64, 71) * s(f, 162, 155)
    pt.lerp(seat.clone().addScaledVector(axis, 0.022 * extraction), 1 - carried)
    pt.z += 0.031 * carried * (1 - carried)
    nib.set(pt.x, pt.y, pressure)
    const yaw =
      0.081 * (times[0] - 0.5) * s(f, 77, 84) * s(f, 115, 105) +
      0.061 * (times[1] - 0.5) * s(f, 117, 124) * s(f, 150, 144)
    const grip = new T.Quaternion().setFromAxisAngle(v(0, 0, 1), yaw).multiply(aligned)
    const target = bookAngle.clone().multiply(grip)
    if (sign < 0)
      target.setFromRotationMatrix(
        new T.Matrix4()
          .makeScale(-1, 1, 1)
          .multiply(new T.Matrix4().makeRotationFromQuaternion(target))
          .multiply(new T.Matrix4().makeScale(1, 1, -1))
      )
    const localTip = v(0, 71.5, 0)
      .applyQuaternion(prop.quaternion)
      .add(prop.position)
      .multiply(prop.parent.scale)
    actor.fore.position.copy(book.localToWorld(pt)).sub(localTip.applyQuaternion(target))
    actor.fore.quaternion.copy(target).multiply(actor.hand.quaternion.clone().invert())
  }
}
