import { strain } from './rope.js'
import { v } from './studio.js'
import { fixtures } from './fixtures.js'
import { s, load, wave, rotate, handSign, Y, Z } from './contact.js'

function align(actor, prop, position) {
  actor.fore.position.add(position.clone().sub(prop.getWorldPosition(v())))
}
function haul(scene, actors, side, f, pair, role) {
  const sign = handSign(side) * (role ? -1 : 1)
  scene.groups.AdvanceLine.scale.y = sign
  const grips = scene.braid.pullLine(f, pair ? null : role)
  for (let i = 0; i < 2; i++) {
    if (!pair && i !== role) continue
    const a = actors[(i === 0) === sign > 0 ? 'r' : 'l']
    const { point, open, weight, slope } = grips[i]
    point.y *= sign
    const old = v(0.105, a.hand.getWorldPosition(v()).y, -0.043)
    rotate(a.fore, old, Y, 0.11 * weight - 0.16 * open + 0.019 * wave(f, i ? 150 : 69))
    rotate(a.fore, old, Z, -sign * Math.atan(slope))
    a.fore.position.add(point.sub(old))
  }
}
function unscrew(scene, actors, side, f, pair, role) {
  const sign = handSign(side) * (role ? 1 : -1)
  scene.neck.position.y = 0.0002 * sign
  scene.neck.scale.y = sign
  if (!pair && !role) return
  const cap = actors[sign > 0 ? 'r' : 'l']
  const lift = s(f, 145, 173)
  const seal = s(f, 64, 83) * 0.0015 + s(f, 115, 144) * 0.0028
  const point = v(
    0.1 + 0.037 * s(f, 169, 199),
    -sign * (0.0725 + 0.039 * lift + seal),
    -0.042 + 0.015 * s(f, 170, 198)
  )
  align(cap, cap.extras.get('TwistCap').node, point)
}
function touch(scene, a, id, f, sign) {
  let depth = 0
  if (id === 'Drum') {
    for (let i = 0; i < 4; i++) {
      const pulse = (t) => load(f, t - 3, t, t + 2, t + 9)
      const force = pulse([73, 62, 51, 38][i]) + (i === 0 ? pulse(107) : 0)
      scene.keys[i].material.emissive.setHex(0xff5c27).multiplyScalar(force * 1.55)
      depth += 0.0015 * force
    }
    scene.pad.scale.y = sign
    scene.pad.position.z = -depth
  } else {
    const contact = { Tap: [42], DoubleTap: [37, 57], ThumbSlide: [83], Press: [59] }[id]
    for (const t of contact || []) {
      const press = id === 'Press'
      depth +=
        (press ? 0.0021 : 0.0008) *
        load(f, t - (press ? 14 : 3), t, t + (press ? 46 : 2), t + (press ? 59 : 9))
    }
  }
  a.fore.position.z -= depth
}
const lifts = {
  Token: [66, 87, 115, 139, 0.018],
  Card: [61, 81, 106, 127, 0.012]
}
export function carry(id, f, home, manual) {
  const timing = lifts[id]
  if (!timing) return home
  const [a, b, c, d, travel] = timing
  const held = load(f, a, b, c, d)
  const recoil = wave(f, b, 8) * held
  const give = 0.001
  const desired = home.clone().lerp(manual, 0.71 * held)
  desired.z += travel * held - give * recoil
  return desired
}
export function dynamics(root, actors) {
  const scene = fixtures(root)
  const { groups, base, mount, braid } = scene
  function apply(m, f, side, pair, state) {
    const { id, group, synchronization: sync } = m
    const layout = sync?.layout
    const visible =
      layout === 'bar'
        ? 'CarryBar'
        : layout === 'line'
          ? 'AdvanceLine'
          : layout === 'cap'
            ? 'TwistCap'
            : id === 'RollGrip'
              ? 'Rail'
              : group === 'Climbing' && !['Nub', 'Crimp', 'Sloper'].includes(id)
                ? 'Jug'
                : id
    for (const [key, g] of Object.entries(groups))
      g.visible = key === visible && state.prop && !state.showTarget
    if (state.showTarget) return
    const a = actors[side],
      sign = handSign(side),
      prop = a.extras.get(id)?.node
    if (layout === 'line') haul(scene, actors, side, f, pair, sync.role)
    if (layout === 'cap') unscrew(scene, actors, side, f, pair, sync.role)
    if (id === 'Line') {
      const pull = strain(f) * 0.001
      const catchLoad = load(f, 46, 63, 98, 128)
      const settle = 0.016 * catchLoad + 0.005 * wave(f, 57, 13) - 0.002 * wave(f, 116, 10)
      a.fore.position.x += 0.984808 * pull - 0.173648 * settle
      a.fore.position.y -= sign * (0.173648 * pull + 0.984808 * settle)
    }
    if (id === 'Stylus') scene.write(a, prop, f)
    if (id === 'Pinch') {
      base.position.y = sign * 0.03
      base.quaternion.setFromUnitVectors(Y, v(-0.2, sign, 1).normalize())
      const lift = load(f, 65, 84, 96, 116)
      align(a, prop, base.position.clone().add(v(-0.009 * lift, sign * 0.025 * lift, 0.004 * lift)))
    }
    if (id === 'Cover') {
      const roll = 0.013 * load(f, 70, 100, 110, 125) + 0.007 * wave(f, 117, 4)
      rotate(a.fore, mount.position, Y, roll)
      mount.scale.y = sign
      mount.quaternion.setFromAxisAngle(Y, roll)
    }
    if (group === 'Touch') touch(scene, a, id, f, sign)
    if (id === 'Beckon')
      a.fore.position.x +=
        0.0036 * s(f, 27, 46) - 0.0033 * s(f, 46, 61) + 0.003 * s(f, 62, 85) - 0.003 * s(f, 85, 101)
    if (id === 'Flick') {
      const kick = wave(f, 70, 5.6)
      a.fore.position.x -= 0.0041 * kick
      a.fore.quaternion.premultiply(a.fore.quaternion.clone().setFromAxisAngle(Y, 0.033 * kick))
    }
    if (group === 'Climbing') {
      const part = m.parts?.findLast((p) => p.start <= f)
      const name = part?.action ?? id,
        t = f - (part?.start ?? 0)
      const yieldAt = { TakeHold: 62, Slip: 42, Recover: 71, Crimp: 62, Sloper: 78, Nub: 76 }[name]
      const k = yieldAt ? wave(t, yieldAt, 8) : 0
      a.fore.position.x -= 0.0028 * k
      a.fore.position.z += 0.0006 * k
    }
  }
  return { apply, clearance: braid.clearance }
}
