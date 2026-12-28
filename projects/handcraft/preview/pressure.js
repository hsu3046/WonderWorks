import curves from '../library/pressure.json' with { type: 'json' }
import { T, v } from './studio.js'
import { load, wave, handSign } from './contact.js'

const profiles = {
  Rail: [[68, 79, 103, 119]],
  Handle: [
    [57, 69, 79, 97],
    [107, 124, 144, 163]
  ],
  Loop: [[66, 80, 119, 136]],
  Line: [[47, 67, 102, 119]],
  Cup: [[59, 77, 122, 137]],
  Case: [[64, 82, 137, 151]],
  Pinch: [[56, 69, 109, 122, 0.62]],
  Token: [[60, 72, 133, 145, 0.46]],
  Card: [[56, 69, 113, 129, 0.51]],
  Stylus: [
    [60, 70, 155, 166, 0.41],
    [81, 91, 100, 108, 0.26],
    [121, 131, 140, 147, 0.25]
  ],
  Dial: [
    [53, 72, 82, 94],
    [109, 124, 140, 151]
  ],
  Cover: [
    [-16, -2, 188, 199, 0.58],
    [54, 95, 107, 131, 0.42]
  ],
  Feed: [
    [54, 68, 74, 95],
    [116, 134, 144, 158]
  ],
  RollGrip: [
    [-9, 2, 65, 91],
    [100, 119, 148, 162]
  ],
  TakeHold: [[47, 73, 97, 106]],
  BearWeight: [[-18, -2, 154, 163]],
  Slip: [[-18, -3, 81, 93]],
  Recover: [[-18, -3, 110, 121]],
  LeaveHold: [[-14, 0, 7, 29]],
  Crimp: [[51, 68, 91, 121]],
  Sloper: [[69, 90, 116, 136]],
  Nub: [[65, 80, 109, 129]],
  OfferRing: [[-10, 0, 96, 121]],
  ReceiveRing: [[89, 110, 221, 235]],
  CarryBar: [
    [55, 74, 83, 103, 0.58],
    [81, 107, 168, 195]
  ],
  HelpLift: [[82, 103, 174, 198]],
  AdvanceLine: [
    [-16, -3, 16, 28],
    [55, 73, 179, 194]
  ],
  FollowLine: [
    [-16, -3, 93, 110],
    [135, 154, 180, 193]
  ],
  SteadyTube: [[-19, -1, 177, 209, 0.73]],
  TwistCap: [
    [53, 69, 80, 98],
    [104, 122, 186, 219]
  ]
}
export function effort(m, f) {
  const part = m.parts?.findLast((k) => k.start <= f)
  const id = part?.action ?? m.id
  const t = f - (part?.start ?? 0)
  if (m.group === 'Touch')
    return Math.max(...m.contacts.map((c) => load(f, c.first - 3, c.first + 1, c.last, c.last + 3))) * 0.48
  let amount = 0
  for (const [a, b, c, d, r = 1] of profiles[id] ?? []) amount += r * load(t, a, b, c, d)
  if (id === 'Cover' || id === 'Handle' || id === 'SteadyTube') amount += 0.2 * load(t, 72, 83, 135, 156)
  const pull = {
    Cup: 80,
    Case: 88,
    Loop: 85,
    AdvanceLine: 73,
    FollowLine: 155,
    Line: 70,
    CarryBar: 110,
    HelpLift: 110,
    TakeHold: 68,
    Slip: 44,
    Recover: 73,
    Crimp: 75,
    TwistCap: 77
  }[id]
  const surge = pull ? 0.24 * wave(t, pull, 13) : 0
  return Math.min(1, amount * (0.85 + surge))
}
export function seatPalm(id, force) {
  const give = {
    Cup: 1.99,
    Case: 0.14,
    Handle: 0.43,
    Rail: 0.42,
    RollGrip: 0.39,
    Line: 0.34,
    Loop: 1.8,
    CarryBar: 0.43,
    HelpLift: 0.43,
    SteadyTube: 0.43,
    TwistCap: 0.43
  }
  return (give[id] ?? 0) * force
}
const delta = new T.Quaternion()
export function compress(tip, w) {
  tip.scale.set(1 + 0.009 * w, 1 + 0.062 * w, 1 - 0.108 * w)
}
export function applyPressure(actor, id, f, show, bank = curves) {
  const tracks = show && bank[id + '_' + actor.side]
  for (const [i, tip] of actor.tips.entries()) {
    const row = tracks?.[i]
    const frame = row ? f - row[0] : -1
    let weight = 0
    if (frame >= 0 && frame <= row[1].length / 6 - 1) {
      const j = Math.floor(frame) * 6,
        k = Math.ceil(frame) * 6,
        alpha = frame % 1
      const get = (n) => T.MathUtils.lerp(row[1][j + n], row[1][k + n], alpha) / 1e5
      const x = get(0),
        y = get(1),
        z = get(2)
      tip.parent.parent.quaternion.multiply(delta.set(x, y, z, Math.sqrt(1 - x * x - y * y - z * z)))
      tip.parent.rotateY(get(3))
      tip.rotateY(get(4))
      weight = get(5)
    }
    tip.userData.pressure = weight
    compress(tip, weight)
  }
}
const upright = new T.Quaternion().setFromAxisAngle(v(1, 0, 0), -Math.PI / 2)
export function pickup(actor, id, f, home) {
  const ball = id === 'Cup',
    ring = id === 'Loop',
    sign = handSign(actor.side)
  const start = ball ? 79 : ring ? 80 : 85,
    stop = ball ? 99 : ring ? 98 : 111,
    down = ball ? 108 : ring ? 106 : 120,
    land = ball ? 129 : ring ? 125 : 143
  const lift = load(f, start, stop, down, land)
  const peak = wave(f, stop - 5, 13) * lift
  const sink = (ball ? 0.006 : 0.011) * peak
  const center = home.clone()
  center.z += Math.max(0, (ball ? 0.081 : ring ? 0.068 : 0.075) * lift - sink)
  center.x -= (ball ? 0.022 : 0.014) * load(f, start + 2, stop + 4, down, land)
  center.y += sign * (ball ? 0.012 : 0.006) * lift
  const turn = new T.Quaternion().setFromEuler(
    new T.Euler(
      sign * ((ball ? -0.53 : ring ? 0.19 : -0.13) * load(f, start, stop + 5, down, land) + 0.042 * peak),
      (ball ? -0.19 : ring ? -0.24 : 0.087) * lift,
      sign * (ball ? 0.11 : ring ? 0.31 : 0.048) * lift,
      'ZYX'
    )
  )
  actor.fore.quaternion
    .copy(upright)
    .multiply(turn)
    .multiply(actor.rest)
    .multiply(actor.hand.quaternion.clone().invert())
  return center.applyQuaternion(upright)
}
export function brace(actor, m, f, force) {
  const part = m.parts?.findLast((k) => k.start <= f)
  const id = part?.action ?? m.id,
    t = f - (part?.start ?? 0),
    sign = handSign(actor.side)
  let flex = 0,
    roll = 0
  if (id === 'Cup' || id === 'Case' || id === 'Loop') {
    const ball = id === 'Cup',
      launch = ball ? 79 : id === 'Loop' ? 80 : 85,
      land = ball ? 129 : id === 'Loop' ? 125 : 143
    flex = (ball ? 0.083 : 0.138) * force + 0.075 * wave(t, launch, 14) - 0.08 * wave(t, land, 11)
    roll = 0.063 * force
  } else if (m.group === 'Climbing') {
    flex =
      0.18 * force +
      0.075 * wave(t, { TakeHold: 60, Slip: 40, Recover: 70, Crimp: 71, Nub: 79, Sloper: 85 }[id] ?? 200, 11)
    roll = 0.07 * force
  } else if (['Rail', 'Handle', 'Line', 'Feed', 'RollGrip', 'CarryBar', 'HelpLift'].includes(id)) {
    flex = 0.14 * force
    roll = 0.07 * force
  } else if (['AdvanceLine', 'FollowLine', 'Cover', 'TwistCap', 'SteadyTube', 'Dial'].includes(id)) {
    flex = 0.088 * force
    roll = 0.055 * force
  }
  if (!flex && !roll) return
  const old = actor.hand.quaternion.clone()
  actor.hand.rotateY(sign * flex)
  actor.hand.rotateZ(roll * sign)
  actor.fore.quaternion.multiply(old).multiply(actor.hand.quaternion.clone().invert())
}
