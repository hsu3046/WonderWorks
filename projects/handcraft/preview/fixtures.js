import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { writing } from './stylus.js'
import { T, v } from './studio.js'
import { sin, cos, PI, add, Y } from './contact.js'
import { doubleRope } from './rope.js'
function spindle(g, y, r, h, col, rr = r) {
  const o = add(g, new T.CylinderGeometry(rr, r, h, 48), col, 0.67, 0.35)
  o.position.y = y
  return o
}
const dark = 0x252e36,
  copper = 0xbd6340,
  steel = 0x7c878c
function workbench(base, center, y, width, depth) {
  base.position.set(center, y, 0)
  function block(y, w, d, h, r, color, metal) {
    const mesh = add(base, new RoundedBoxGeometry(w, h, d, 3, r), color, metal, 0.49)
    mesh.position.y = y
    return mesh
  }
  block(-0.0075, width, depth, 0.015, 0.0048, 0x404b53, 0.65)
  block(-0.017, width - 0.006, depth - 0.006, 0.004, 0.0014, 0x181e23, 0.2)
  block(-0.034, width, depth, 0.03, 0.0032, 0x242d34, 0.44)
  block(-0.009, width + 0.0004, depth + 0.0004, 0.0012, 0.00045, 0xbc6f41, 0.68)
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const bolt = add(base, new T.CylinderGeometry(0.0032, 0.0032, 0.0012, 16), 0x101720, 0.6)
      bolt.position.set((width * 0.5 - 0.011) * sx, -0.00051, (depth * 0.5 - 0.011) * sz)
      const cap = add(base, new T.CylinderGeometry(0.0022, 0.0022, 0.00035, 6), 0x818585, 0.68)
      cap.position.copy(bolt.position)
      cap.position.y = 0.00011
    }
}
function cradle(base) {
  workbench(base, 0.1, -0.112, 0.131, 0.117)
  spindle(base, 0.003, 0.03, 0.006, 0x11181b, 0.027)
  spindle(base, 0.0083, 0.027, 0.0046, steel, 0.0235)
  spindle(base, 0.013, 0.0236, 0.005, copper, 0.022)
  spindle(base, 0.019, 0.022, 0.007, 0x1b252c, 0.019)
  spindle(base, 0.024, 0.019, 0.003, steel, 0.0184)
  const pad = add(base, new T.TorusGeometry(0.014, 0.003, 18, 72), 0x29231e, 0.08, 0.77)
  pad.rotation.x = PI / 2
  pad.position.y = 0.064 - Math.sqrt(0.038 ** 2 - 0.014 ** 2)
}
function socket(g, x, y, z, r) {
  g.position.set(x, y, z)
  spindle(g, -0.003, r * 0.89, 0.006, steel)
  spindle(g, -0.009, r * 1.33, 0.006, dark)
  spindle(g, -0.015, r * 1.25, 0.0065, steel)
  spindle(g, -0.02, r * 1.16, 0.0035, copper)
  spindle(g, -0.031, r * 1.07, 0.019, 0x1a2227)
  spindle(g, -0.128, r * 0.68, 0.181, 0x576369)
  spindle(g, -0.045, r * 0.72, 0.0012, 0x283137)
}
export function fixtures(root) {
  const groups = {}
  for (let key of [
    'AdvanceLine',
    'Pinch',
    'TwistCap',
    'Cover',
    'Drum',
    'Stylus',
    'Cup',
    'Case',
    'Rail',
    'Handle',
    'Jug',
    'Loop',
    'CarryBar'
  ]) {
    const g = new T.Group()
    g.name = 'fixture_' + key
    root.add(g)
    g.visible = false
    groups[key] = g
  }
  socket(groups.Handle, 0.097, -0.086, -0.0361298, 0.016)
  socket(groups.Rail, 0.096, -0.086, -0.030205, 0.012)
  socket(groups.Jug, 0.103, -0.068, -0.032, 0.009)
  workbench(groups.Loop, 0.096, -0.148, 0.114, 0.139)
  workbench(groups.CarryBar, 0.099, -0.136, 0.196, 0.44)
  cradle(groups.Cup)
  workbench(groups.Case, 0.098, -0.177249, 0.15, 0.207)
  const braid = doubleRope(groups.AdvanceLine)
  const base = groups.Pinch
  base.quaternion.setFromUnitVectors(Y, v(-0.2, 1, 1).normalize())
  base.position.set(0.117, 0.03, -0.048)
  spindle(base, -0.104, 0.0095, 0.136, dark)
  spindle(base, -0.04, 0.0098, 0.004, steel)
  spindle(base, -0.032, 0.0058, 0.012, dark, 0.0041)
  spindle(base, -0.026, 0.0046, 0.0011, copper)
  spindle(base, -0.018, 0.00335, 0.016, dark, 0.0029)
  spindle(base, -0.0093, 0.00295, 0.0036, steel, 0.0038)
  const lip = add(base, new T.TorusGeometry(0.0033, 0.00038, 9, 56), copper, 0.57)
  lip.rotation.x = PI / 2
  lip.position.y = -0.00716
  const mount = groups.Cover
  mount.position.set(0.097, 0, -0.03613)
  spindle(mount, 0.145, 0.013, 0.123, dark)
  spindle(mount, 0.088, 0.018, 0.011, steel)
  spindle(mount, 0.105, 0.0183, 0.017, dark)
  spindle(mount, 0.117, 0.0165, 0.003, copper)
  spindle(mount, 0.198, 0.014, 0.166, steel)
  const cord = new T.CatmullRomCurve3([
    v(0.026, 0.077, 0),
    v(0.036, 0.117, 0.007),
    v(0.023, 0.16, -0.041),
    v(0.009, 0.207, -0.06)
  ])
  add(mount, new T.TubeGeometry(cord, 44, 0.003, 14, false), dark)
  const neck = groups.TwistCap
  neck.position.set(0.1, 0.0002, -0.042)
  spindle(neck, -0.007, 0.0137, 0.0158, dark)
  spindle(neck, -0.014, 0.0138, 0.0023, copper)
  spindle(neck, -0.0154, 0.0108, 0.0013, 0x0c0d0f)
  const thread = []
  for (let i = 0; i <= 120; i++) {
    let a = (PI * 6 * i) / 120
    thread.push(v(0.01374 * cos(a), -0.002 - (0.009 * i) / 120, 0.01374 * sin(a)))
  }
  add(neck, new T.TubeGeometry(new T.CatmullRomCurve3(thread), 119, 0.00068, 8, false), steel)
  const pad = groups.Drum
  const plinth = add(pad, new T.BoxGeometry(0.164, 0.149, 0.009), dark, 0.72)
  plinth.position.set(0.123, 0, -0.072)
  const rail = add(pad, new T.BoxGeometry(0.029, 0.597, 0.014), dark, 0.67)
  rail.position.set(0.112, 0, -0.082)
  const keys = [0.035, 0.01, -0.016, -0.037].map((y, i) => {
    const led = add(pad, new T.BoxGeometry(0.0036, 0.014, 0.00066), dark)
    led.position.set(0.193, y, -0.0564)
    return led
  })

  return { groups, braid, base, mount, pad, neck, keys, write: writing(groups.Stylus) }
}
