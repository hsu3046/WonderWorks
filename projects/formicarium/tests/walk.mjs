// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict'
import game, { terrain } from './engine.mjs'
const { Observer, places, visits, distance, queenDistance, nodes, paths, random, wrap } = game
const eye = new Observer(terrain)
eye.resize(1300, 740)
eye.switchTo(true)
const failed = []
let arrived = 0,
  total = 0
function walk(from, to, destination, fps, label) {
  eye.setFoot(from.x, from.y, from.yaw ?? 0, from.pitch ?? 0)
  const dst = eye.routes.resolve(to)
  const path = eye.guide(to, destination)
  let iter = 0
  while (eye.auto && iter < fps * 70) {
    const { x, y } = eye.pawn
    eye.update(1 / fps)
    const p = eye.pawn
    total += distance({ x, y }, p)
    assert(eye.routes.legal(p.x, p.y))
    assert(queenDistance(p.x, p.y) > 0.8)
    assert(p.z - terrain.support(p.x, p.y) > 0.42)
    assert(p.z < -1)
    iter++
  }
  const offset = distance(eye.pawn, dst)
  if (!path || offset > 0.5) {
    failed.push([
      label,
      fps,
      offset.toFixed(2),
      eye.pawn.x.toFixed(2),
      eye.pawn.y.toFixed(2),
      path ? 'stuck' : 'no route',
    ])
  } else {
    arrived++
    if (destination) {
      assert.equal(eye.mark, destination)
      for (let i = 0; i < fps * 4; i++) eye.update(1 / fps)
      assert(Math.abs(wrap(eye.pawn.yaw - to.yaw)) < 0.01)
    }
  }
}
for (const fps of [15, 30, 60]) {
  for (const from of places)
    for (const to of places) {
      if (from !== to) walk(visits[from], visits[to], to, fps, from + ' to ' + to)
    }
}
for (const { from, to } of paths) {
  const a = eye.routes.resolve(nodes[from]),
    b = eye.routes.resolve(nodes[to])
  walk(a, b, null, 60, from + ' to ' + to)
  walk(b, a, null, 60, to + ' to ' + from)
}
// Points tapped on soil should be projected to a reachable part of the map.
const rng = random(135722)
for (let i = 0; i < Number(process.env.TAPS ?? 48); i++) {
  const a = visits[places[i % places.length]]
  const b = { x: rng() * 192 - 96, y: rng() * 88 - 49 }
  if (distance(a, eye.routes.resolve(b)) < 0.7) continue
  walk(a, b, null, 60, 'tap ' + i)
}
if (failed.length) console.table(failed.slice(0, 10))
console.log({ stuck: failed.length, arrived, millimetres: Math.round(total * game.millimetresPerUnit) })
assert.equal(failed.length, 0)
