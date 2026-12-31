// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict'
import game, { terrain } from './engine.mjs'

const { Colony, Traffic, motion, wrap, clearWorker } = game
const dt = 1 / 60

// The available corridor is the strip left to the workers' centres after
// subtracting the wall margin. Offset the two bodies about its centreline.
const cases = [
  [1.95, 2.6, 2.6, 0],
  [1.45, 2.72, 2.22, 0],
  [1.28, 2.45, 2.41, 0.05],
  [1.05, 2.18, 2.17, 0],
  [1.3, 2.25, 3.51, 0],
  [1.15, 2.6, 2.6, -0.4],
  [0.88, 2.65, 2.21, 0],
]
function encounter(pair, legal, plan, passed, label) {
  const traffic = new Traffic(pair, legal)
  const [a, b] = pair
  for (let frame = 0; frame < 360 && !passed(); frame++) {
    for (const [j, w] of pair.entries()) plan(traffic, w, j)
    for (const w of pair) {
      const { x, y, heading } = w
      traffic.move(w, dt)
      const sideways = (w.x - x) * Math.sin(w.heading) - (w.y - y) * Math.cos(w.heading)
      assert(Math.abs(sideways) < 1e-10, 'Worker slid across the tunnel')
      assert(Math.abs(wrap(w.heading - heading)) <= 0.12, 'Heading jumped in one tick')
      assert(legal(w.x, w.y), 'Worker exited the corridor')
      assert(clearWorker(a.x, a.y, Math.cos(a.heading), Math.sin(a.heading), a.size, b), 'Bodies intersected')
    }
  }
  assert(passed(), 'Workers did not get clear at ' + label)
}
for (const [halfWidth, left, right, offset] of cases) {
  const pair = [
    { id: 1, x: -6, y: 11 + offset, size: left, heading: 0 },
    { id: 2, x: 6, y: 11 - offset, size: right, heading: Math.PI },
  ].map((w) => ({ ...w, speed: 0, travel: 0, motion: motion(), stale: 0 }))
  const legal = (_, y) => Math.abs(y - 11) < halfWidth
  encounter(
    pair,
    legal,
    (traffic, w, i) => traffic.plan(w, (1 - 2 * i) * 2.7, 11 - w.y, 6.1, dt),
    () => pair[0].x > 5 && pair[1].x < -5,
    'corridor of half-width ' + halfWidth,
  )
}

// Replay two near-wall jams, starting with the workers already wedged.
// A whole stride is impossible until one of them has pivoted in place.
const pinches = [
  [
    [-3.945, -2.96, 2.207, -2.941],
    [-5.694, -3.943, 2.269, 3.107],
    [-1.5, -8.5],
  ],
  [
    [-83.598, 19.877, 3.397, 1.608],
    [-85.411, 18.406, 2.17, 3.07],
    [-83.391, 15.283],
  ],
]
for (const [a, b, goal] of pinches) {
  const start = [a, b]
  const pair = start.map(([x, y, size, heading], i) => ({
    id: i + 1,
    x,
    y,
    size,
    heading,
    speed: 0,
    travel: 0,
    motion: motion(),
    stale: 0,
  }))
  const legal = (x, y) =>
    terrain.clearance(x, y) > 0.95 &&
    terrain.pile(x, y) < 2.44 &&
    y < terrain.top(x) - 0.91 &&
    game.queenDistance(x, y) > 0.94
  encounter(
    pair,
    legal,
    (traffic, w) => traffic.plan(w, goal[0] - w.x, goal[1] - w.y, 5.9, dt),
    () => pair.every((w, i) => Math.hypot(w.x - start[i][0], w.y - start[i][1]) > 1.5),
    'wall near ' + goal.join(', '),
  )
}

// Compare actual progress over equal wall-clock periods. Pivots do not
// contribute to distance, and time spent waiting counts towards each run.
function distanceAt(rate) {
  const colony = new Colony(terrain)
  colony.rate = rate
  const workers = colony.all.filter((w) => !w.home && !w.queen)
  const pos = workers.map(({ x, y }) => ({ x, y }))
  let path = 0
  for (let frame = 0; frame < 180; frame++) {
    colony.step(dt)
    workers.forEach((w, i) => {
      path += Math.hypot(w.x - pos[i].x, w.y - pos[i].y)
      pos[i].x = w.x
      pos[i].y = w.y
    })
  }
  return path / workers.length
}
const distances = [0.5, 1, 1.5].map(distanceAt)
assert(distances[0] > 0 && distances[1] > distances[0] * 1.6 && distances[2] > distances[1] * 1.3)
console.log({
  headOnPasses: cases.length,
  wallEscapes: pinches.length,
  meanDistances: distances.map((v) => v.toFixed(2)),
})
