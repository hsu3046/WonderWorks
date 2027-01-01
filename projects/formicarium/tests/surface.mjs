// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict'
import game, { terrain } from './engine.mjs'

const { Observer, nodes, rooms, visits, wrap, distance, random } = game
const eye = new Observer(terrain)
const p = eye.pawn,
  s = eye.surface
eye.resize(1280, 720)
eye.switchTo(true)
let climbs = 0,
  turns = 0
const tick = (seconds) => {
  for (let i = 0; i < Math.round(seconds * 60); i++) eye.update(1 / 60)
}
const mount = () => {
  eye.stop()
  eye.setFoot(visits.queen.x, visits.queen.y, -Math.PI / 2, 0)
  eye.input.press('KeyW')
}
// Sweep all chambers with different approaches. A successful ascent has an
// actual wall interval and a continuous eye frame at both rounded corners.
function climbFrom(x, y, yaw, pitch, fps, label) {
  eye.stop()
  eye.mark = null
  eye.setFoot(x, y, yaw, pitch)
  assert.equal(s.contact, 'floor')
  assert(eye.ascend(), label)
  const q = eye.camera.quaternion.clone(),
    pos = eye.camera.position.clone()
  let wall = false
  for (let frame = 0; eye.ascending && frame < 13 * fps; frame++) {
    eye.update(1 / fps)
    if (s.contact === 'wall') wall = true
    assert(terrain.clearance(p.x, p.y) > 0.46, label)
    assert(terrain.ceiling(p.x, p.y) - p.z > 0.28, label)
    assert(p.z - terrain.support(p.x, p.y) > 0.25, label)
    const angle = q.angleTo(eye.camera.quaternion)
    assert(angle < 4.4 / fps, label + ' sudden roll ' + angle)
    turns = Math.max(turns, angle * fps)
    assert(pos.distanceTo(eye.camera.position) < 12 / fps, label + ' eye jump')
    q.copy(eye.camera.quaternion)
    pos.copy(eye.camera.position)
    if (!s.active) continue
    assert(Math.abs(s.up.lengthSq() - 1) < 1e-7)
    assert(Math.abs(s.forward.lengthSq() - 1) < 1e-7)
    assert(Math.abs(s.up.dot(s.forward)) < 1e-7)
  }
  assert(wall && !eye.ascending, label)
  assert.equal(s.contact, 'ceiling', label)
  assert(eye.camera.up.z < -0.99, label)
  assert.equal(eye.groundVisitor, undefined)
}
for (const [room] of rooms) {
  const a = visits[room] ?? { ...nodes[room], yaw: 0, pitch: 0 }
  for (const calm of [false, true]) {
    const fps = calm ? 30 : 60
    eye.calm = calm
    for (let i = 0; i < 8; i++) {
      climbFrom(a.x, a.y, a.yaw + (i * Math.PI) / 4, a.pitch, fps, room + ' / ' + i + ' / ' + fps)
      climbs++
    }
  }
}
eye.calm = false
// A tracked worker can be right at the wall. Exercise the first step from
// such locations and steep starting pitches, as well as chamber centres.
const rng = random(55)
const samples = Number(process.env.STARTS || 128)
let nearWall = 0
for (let i = 0; i < samples;) {
  const x = rng() * 185 - 92.5,
    y = rng() * 78 - 44
  if (!eye.routes.legal(x, y)) continue
  if (terrain.clearance(x, y) < 2.23) nearWall++
  i++
  climbFrom(x, y, rng() * Math.PI * 2, 1.46 * Math.sin(i * 53), 60, 'start ' + i + ' at ' + x + ',' + y)
}
// The same forward input must carry the walker all the way around a chamber.
mount()
tick(2.35)
assert.equal(s.contact, 'wall')
assert(Math.abs(s.up.z) < 0.05)
assert.equal(eye.groundVisitor, undefined)
tick(1.35)
assert.equal(s.contact, 'ceiling')
const crossed = { ...p }
tick(1)
assert(distance(p, crossed) > 4)
tick(2.1)
assert.equal(s.contact, 'wall')
tick(1.45)
assert.equal(s.active, false)
assert.equal(eye.groundVisitor, p)
// Releasing the stick on a wall maintains contact. Travel laterally, then
// reverse down the same side without turning the world upright early.
mount()
tick(2.25)
eye.input.release('KeyW')
tick(0.7)
assert.equal(s.contact, 'wall')
const onWall = { ...p }
tick(1.1)
assert(distance(onWall, p) < 0.001 && Math.abs(onWall.z - p.z) < 0.002)
eye.input.push(0.62, 0)
tick(0.36)
eye.input.push(0, 0)
tick(0.4)
assert(distance(onWall, p) > 0.3)
assert.equal(s.contact, 'wall')
eye.input.press('KeyS')
tick(1.8)
assert.equal(s.contact, 'floor')
eye.stop()
// Turning left on the underside of the roof reverses the map azimuth.
eye.visit('queen')
assert(eye.ascend())
tick(6)
assert.equal(s.contact, 'ceiling')
assert(Math.abs(p.yaw) < 0.12)
const prior = p.yaw
eye.turn(0.25, 0)
tick(1 / 60)
assert(Math.abs(wrap(p.yaw - prior) + 0.25) < 0.001)
assert(eye.guide(visits.brood, 'brood'))
assert.equal(s.active, false)
assert(eye.auto)
eye.stop()
// The preference governs contact while walking. The explicit climb still
// works, can be interrupted on the wall and has an instant floor shortcut.
eye.allowClimbing = false
mount()
tick(3.6)
assert(!s.active)
eye.visit('queen')
assert(eye.ascend())
tick(3.1)
assert.equal(s.contact, 'wall')
eye.turn(0.1, 0)
tick(1 / 60)
assert(!eye.ascending)
eye.floor()
assert.equal(s.contact, 'floor')
assert(eye.routes.legal(p.x, p.y))
assert.equal(eye.camera.up.z, 1)
eye.switchTo(false)
assert.equal(eye.groundVisitor, undefined)
console.log({
  climbs,
  samples,
  nearWall,
  maxRadiansPerSecond: +turns.toFixed(3),
  manual: 'floor – wall – ceiling – wall – floor',
})
