import { T, v as V } from './studio.js'
import { handSign, s, PI, sin, cos } from './contact.js'
const { lerp: mix } = T.MathUtils
const Q = () => new T.Quaternion()
const pitchScale = PI / 180,
  x = V(1, 0, 0)
const ease = (u) => u * u * (3 - 2 * u)
const duration = 20 / 60,
  g = 9.81,
  spread = 0.234,
  dx = spread / duration,
  dy = (g * duration) / 2,
  height = -0.013
function curve(t, ...p) {
  if (t <= p[0][0]) return p[0][1]
  let i = 1
  while (i < p.length && p[i][0] < t) i++
  if (i === p.length) return p.at(-1)[1]
  const sec = (j) => (p[j + 1][1] - p[j][1]) / (p[j + 1][0] - p[j][0])
  const m = (j) => {
    if (p[j][2] !== undefined) return p[j][2]
    if (j === 0) return sec(0)
    if (j === p.length - 1) return sec(j - 1)
    let a = sec(j - 1),
      b = sec(j)
    return a * b > 0 ? (2 * a * b) / (a + b) : 0
  }
  const a = p[i - 1],
    b = p[i],
    d = b[0] - a[0],
    u = (t - a[0]) / d
  return mix(a[1], b[1], ease(u)) + d * u * (1 - u) * ((1 - u) * m(i - 1) - u * m(i))
}
function basis(d, pitch, yaw, roll) {
  const a = pitch * pitchScale,
    b = yaw * pitchScale
  const f = V(d * cos(b) * cos(a), sin(a), sin(b) * cos(a))
  const n = V(cos(b) * sin(a), -d * cos(a), d * sin(b) * sin(a))
  const m = new T.Matrix4().makeBasis(f, n.clone().cross(f), n)
  return Q()
    .setFromRotationMatrix(m)
    .multiply(Q().setFromAxisAngle(x, -d * roll * pitchScale))
}
function cast(u, d) {
  const pitch = curve(
    u,
    [-1.4, 20],
    [-1, 26],
    [-0.54, 18],
    [-0.205, 2],
    [-0.084, -14],
    [-0.032, -14],
    [0, -10, 220],
    [0.088, 12, 89],
    [0.14, 14, 0],
    [0.42, 2],
    [0.85, -12]
  )
  const fore = curve(
    u,
    [-1.4, 31],
    [-1, 36],
    [-0.56, 33],
    [-0.104, 12, 0],
    [0, 26, 205],
    [0.086, 34, 0],
    [0.29, 27],
    [0.94, 15]
  )
  const yaw = curve(u, [-1.4, 18], [-0.95, 23], [-0.26, 15], [0, 12], [0.15, 10], [0.71, 21])
  const roll = curve(u, [-1.4, 8], [-0.86, 16], [-0.21, 4], [0, 3], [0.22, 8], [0.79, 15])
  const center = V(
    curve(
      u,
      [-1.4, -136, 16],
      [-0.94, -121, 0],
      [-0.41, -142, -70],
      [-0.12, -158, 0],
      [0, -117, dx * 1000],
      [0.087, -86, 0],
      [0.24, -112, -194],
      [0.6, -144],
      [1.11, -137, 0]
    ),
    curve(
      u,
      [-1.4, -4, 20],
      [-0.98, 7, 0],
      [-0.58, -5, -48],
      [-0.31, -41, -220],
      [-0.105, -100, 0],
      [0, -13, dy * 1000],
      [0.052, 24, 0],
      [0.21, -6, -261],
      [0.61, -56, 0],
      [1, -42, 0]
    ),
    curve(u, [-1.4, -11], [-0.81, 9], [-0.21, -12], [0, 0, 75], [0.18, 7], [0.73, -10])
  ).multiplyScalar(0.001)
  center.x *= d
  return { center, hand: basis(d, pitch, yaw, roll), arm: basis(d, fore, yaw + 3, roll * 0.68) }
}
function receive(v, d) {
  const pitch = curve(
    v,
    [-1.8, 18],
    [-1.15, 8],
    [-0.67, -6],
    [-0.21, 1],
    [-0.032, -10],
    [0, -11, 0],
    [0.074, -16, 0],
    [0.21, 6, 155],
    [0.59, 38, 26],
    [0.88, 42, 0],
    [1.37, 38, 0],
    [2.3, 41],
    [4.9, 40, 0]
  )
  const fore = curve(
    v,
    [-1.8, 33],
    [-0.91, 19],
    [-0.23, 27],
    [-0.012, 23],
    [0.084, 15, 0],
    [0.5, 43, 30],
    [0.87, 47, 0],
    [1.49, 45],
    [3.6, 46, 0]
  )
  const yaw = curve(
    v,
    [-1.8, 17],
    [-0.92, 13],
    [-0.36, 19],
    [0, 11],
    [0.13, 19],
    [0.62, 31],
    [1.32, 28],
    [3, 29, 0]
  )
  const roll = curve(
    v,
    [-1.8, 19],
    [-0.62, 12],
    [0, 4],
    [0.13, 11],
    [0.88, 23],
    [1.49, 19],
    [2.6, 21],
    [5.1, 20, 0]
  )
  const center = V(
    curve(
      v,
      [-1.8, 186, -31],
      [-1.23, 177],
      [-0.72, 153],
      [-0.34, 122],
      [-0.054, 110, 0],
      [0, 117, 241],
      [0.083, 138, 0],
      [0.33, 128, -60],
      [0.82, 115, 0],
      [1.5, 120],
      [2.8, 118, 0],
      [5.1, 119, 0]
    ),
    curve(
      v,
      [-1.8, -56, 34],
      [-1.25, -41],
      [-0.71, -43],
      [-0.22, -20, 82],
      [-0.041, -8, 0],
      [0, -13, -300],
      [0.013, -29, -1190],
      [0.081, -64, 0],
      [0.19, -54, 158],
      [0.55, -16, 40],
      [0.79, -11, 0],
      [1.47, -18, 0],
      [2.48, -13, 0],
      [4.7, -14, 0]
    ),
    curve(v, [-1.8, -16], [-0.42, 8], [0, 0, 0], [0.2, 8], [0.74, 18], [1.7, 13], [3.4, 14, 0])
  ).multiplyScalar(0.001)
  center.x *= -d
  return { center, hand: basis(d, pitch, yaw, roll), arm: basis(d, fore, yaw + 3, roll * 0.68) }
}
function blend(p, q, t) {
  p.center.lerp(q.center, t)
  p.hand.slerp(q.hand, t)
  p.arm.slerp(q.arm, t)
}
function restOnPalm(actor, pose, seat, staged) {
  const { hand, fore, side } = actor
  if (staged) {
    fore.quaternion.copy(pose.arm)
    hand.quaternion.copy(pose.arm).invert().multiply(pose.hand)
  } else fore.quaternion.copy(pose.hand).multiply(hand.quaternion.clone().invert())
  const local = V(0.1, 0, -handSign(side) * (0.048 - 0.0016 * seat))
  fore.position.copy(pose.center).sub(local.applyQuaternion(pose.hand))
}
const launch = (side) => cast(0, side).hand
const landing = (side) => receive(0, side).hand
const spin = (d, t) => Q().setFromAxisAngle(V(-0.13, 0.24 * d, -d).normalize(), t * 5.36)
function path(t, d) {
  return V(d * (-spread * 0.5 + dx * t), height + dy * t - 0.5 * g * t * t, 0)
}
function turn(d, t) {
  return spin(d, t).multiply(launch(d))
}
function catchRotation(d, t, pose) {
  return pose.hand
    .clone()
    .multiply(landing(-d).invert())
    .multiply(turn(d, duration + 0.019 * (1 - Math.exp(-t / 0.019))))
}
export function companion(id, f) {
  if (id === 'Toss') return ['Catch', Math.min(102, Math.max(0, f - 20))]
  if (f < 104) return ['Toss', curve(f, [0, 20, 1], [58, 78, 1], [104, 148, 0])]
  return ['Catch', curve(f, [104, 0, 0], [147, 47, 1], [192, 92, 1])]
}
export function ballMotion(actors, m, f, side, pair, state) {
  const show = state.prop,
    staged = pair && state.wrist
  const first = m.id === 'Toss'
  const t = first ? f : f + 20,
    d = handSign(side) * (first ? 1 : -1)
  const sender = actors[d > 0 ? 'r' : 'l'],
    receiver = actors[d > 0 ? 'l' : 'r']
  const u = (t - 58) / 60,
    v = (t - 78) / 60
  const back = (t - 158) / 60,
    received = (t - 178) / 60
  const a = cast(u, d),
    b = receive(v, -d)
  if (!first) {
    blend(a, receive(received, d), s(t, 100, 138))
    blend(b, cast(back, -d), s(t, 99, 135))
  }
  if (first || pair) {
    const close = first ? 1 : 1 - s(t - 120, 65.8, 70)
    restOnPalm(sender, a, s(t, 42, 46.5) * close, staged)
  }
  if (!first || pair) {
    const release = first ? 0 : s(f, 116, 129)
    restOnPalm(receiver, b, 1 - s(t - 20, 65.8, 70) + release, staged)
  }
  const obj = actors[side].extras.get(m.id)
  if (pair) {
    relax(
      sender.restPose,
      s(u, -0.018, 0.105) * (0.64 - 0.28 * s(u, 0.24, 0.61)) * (first ? 1 : 1 - s(received, -0.35, -0.085)),
      s(u, 0, 0.1) * 0.75 * (first ? 1 : 1 - s(received, -0.4, -0.12))
    )
    const open = 1 - s(v, -0.115, -0.018)
    relax(
      receiver.restPose,
      open * (0.58 - 0.23 * s(v, -0.64, -0.11)) + (first ? 0 : 0.55 * s(back, 0.012, 0.124)),
      open * (0.86 - 0.56 * s(v, -0.63, -0.09)) + (first ? 0 : 0.63 * s(back, 0.024, 0.16))
    )
    const partner = actors[side === 'l' ? 'r' : 'l']
    for (const prop of partner.extras.values()) prop.holder.visible = false
  }
  obj.holder.visible = show
  if (!show) return
  let center, rotation
  if (u < 0 && (pair || first)) {
    center = a.center
    rotation = a.hand
  } else if (v < 0 || (first && !pair)) {
    center = path(u, d)
    rotation = turn(d, u)
  } else if (back < 0 || first) {
    center = b.center
    rotation = catchRotation(d, v, b)
  } else {
    const base = landing(-d)
      .invert()
      .multiply(turn(d, duration + 0.019))
    if (received < 0 || !pair) {
      center = path(back, -d)
      rotation = turn(-d, back).multiply(base)
    } else {
      center = a.center
      rotation = catchRotation(-d, received, a).multiply(base)
    }
  }
  const parent = first ? a : b
  const r = parent.hand.clone().invert().multiply(rotation)
  obj.node.position.copy(obj.holder.worldToLocal(center.clone()))
  obj.node.scale.setScalar(1.00685)
  const sign = handSign(side)
  obj.node.quaternion.set(-sign * r.x, -sign * r.y, r.z, r.w)
}

export function fitSleeve(actor) {
  const joint = actor.tips.map((tip) =>
    [tip.parent.parent, tip.parent, tip].map((b) => [b, b.quaternion.clone()])
  )
  const casing = new T.Group()
  actor.fore.add(casing)
  casing.visible = false
  const lathe = (x1, x2, r1, r2, material) => {
    const m = new T.Mesh(
      new T.CylinderGeometry(r1, r2, x2 - x1, 64),
      actor.shell.children.find((o) => o.material?.name === material)?.material ||
        new T.MeshStandardMaterial({ color: 0x37404a })
    )
    m.rotation.z = PI * 0.5
    m.position.x = -(x1 + x2) / 2
    m.castShadow = m.receiveShadow = true
    casing.add(m)
  }
  lathe(0.147, 0.161, 0.035, 0.035, 'Lining')
  lathe(0.158, 0.161, 0.038, 0.038, 'Bronze')
  lathe(0.161, 0.173, 0.038, 0.04, 'Crease')
  lathe(0.173, 0.374, 0.04, 0.044, 'Porcelain')
  return { casing, joint }
}
function relax({ casing, joint }, amount, fan) {
  casing.visible = true
  for (let i = 0; i < joint.length; i++) {
    const part = i === 4 ? amount : fan * [0.16, 0.25, 0.38, 0.53][i]
    for (const [b, q] of joint[i]) b.quaternion.slerp(q, part)
  }
}
