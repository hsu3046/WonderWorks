// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Sweep an eye-sized probe along the main guided walks. The clearance proxy
// covers the bodies of the workers, not the articulate tips of their limbs.
import assert from 'node:assert/strict'
import game, { terrain } from './engine.mjs'
const { Colony, Observer, places, visits, distance, clamp } = game
const colony = new Colony(terrain)
const eye = new Observer(terrain, colony)
eye.resize(1280, 720)
eye.switchTo(true)
colony.visitor = eye.pawn
const seconds = Number(process.env.DURATION || 120)
let intersections = 0,
  near = 0,
  walks = 0
for (let step = 0; step < seconds * 60; step++) {
  if (!eye.auto) {
    const room = places[walks % places.length]
    assert(eye.guide(visits[room], room))
    walks++
  }
  colony.step(1 / 60)
  eye.update(1 / 60)
  const p = eye.pawn
  assert(eye.routes.legal(p.x, p.y))
  for (const w of colony.all) {
    if (w.queen || distance(p, w) > 6) continue
    const x = p.x - w.x,
      y = p.y - w.y
    const c = Math.cos(w.heading),
      s = Math.sin(w.heading)
    const u = clamp((x * c + y * s) / w.size, -0.404, 0.265)
    const lateral = Math.hypot(x - u * w.size * c, y - u * w.size * s)
    if (lateral < 0.114 * w.size + 0.35) near++
    const centre = terrain.floor(w.x, w.y) + w.size * 0.15
    if (Math.hypot(lateral, p.z - centre) < w.size * 0.118 + 0.084) intersections++
  }
}
console.log({ seconds, walks, near, intersections })
assert.equal(intersections, 0)
