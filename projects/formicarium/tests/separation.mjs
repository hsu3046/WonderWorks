// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Measure sustained overlap independently of the two-dimensional steering
// model. Sample three body regions, allowing individuals to climb on food.
import assert from 'node:assert/strict'
import game, { terrain } from './engine.mjs'

const colony = new game.Colony(terrain)
const workers = colony.all.slice(1)
const seconds = Number(process.env.DURATION || 120)
const parts = [
  [0.247, 0.089],
  [0, 0.068],
  [-0.354, 0.099],
]
const positions = workers.map(() => new Float64Array(12))
const consecutive = new Uint32Array(workers.length ** 2)
let overlaps = 0,
  deep = 0,
  maximum = 0
for (let tick = 0; tick < seconds * 60; tick++) {
  if (tick) colony.step(1 / 60)
  if (tick % 6) continue
  for (const [i, w] of workers.entries()) {
    const body = positions[i]
    for (const [j, [offset, scale]] of parts.entries()) {
      const x = w.x + offset * w.size * Math.cos(w.heading),
        y = w.y + offset * w.size * Math.sin(w.heading)
      const r = scale * w.size
      const z = Math.max(terrain.height(w.x, w.y) + w.size * 0.145, terrain.support(x, y) + r)
      body.set([x, y, z, r], 4 * j)
    }
    for (let j = 0; j < i; j++) {
      const other = workers[j],
        b = positions[j]
      const key = i * workers.length + j
      if (Math.abs(other.x - w.x) > 6 || Math.abs(other.y - w.y) > 6) {
        consecutive[key] = 0
        continue
      }
      let ratio = 1
      for (let a = 0; a < 12; a += 4)
        for (let k = 0; k < 12; k += 4) {
          const d = Math.hypot(body[a] - b[k], body[a + 1] - b[k + 1], body[a + 2] - b[k + 2])
          ratio = Math.min(ratio, d / (body[a + 3] + b[k + 3]))
        }
      if (ratio < 1) overlaps++
      if (ratio < 0.51) {
        deep++
        maximum = Math.max(maximum, ++consecutive[key])
      } else consecutive[key] = 0
    }
  }
}
console.log({ seconds, overlaps, deep, longestSeconds: maximum / 10 })
assert.equal(overlaps, 0, 'Two workers shared a head, thorax or abdomen envelope')
