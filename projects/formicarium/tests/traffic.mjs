// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Check actual positions against obstacles and count arrivals at trail ends.
import assert from 'node:assert/strict'
import game, { terrain } from './engine.mjs'
const { Colony, distance, queenDistance, places, Observer, visits } = game
const colony = new Colony(terrain)
const seconds = Number(process.env.DURATION || 120)
const visitor = process.env.VISITOR ? new Observer(terrain) : null
if (visitor) {
  visitor.resize(1024, 700)
  visitor.switchTo(true)
  colony.visitor = visitor.pawn
}
let turn = 0,
  passed = 0
const runs = colony.all.slice(1).map((w) => ({
  id: w.id,
  x: w.x,
  y: w.y,
  travel: w.travel,
  home: w.home,
  last: w.trail,
  stalled: 0,
  transits: 0,
  turns: 0,
  cargo: w.cargo,
  parcel: null,
}))
const delivered = { wheat: 0, fennel: 0, pearl: 0 }
let maxStack = 0
let samples = 0,
  conflicts = 0,
  queen = 0,
  walls = 0,
  outside = 0,
  cargo = 0,
  worst = 0,
  arrivals = 0,
  nurseTrips = 0,
  turns = 0
let close = 0,
  nearest = Infinity
const commuters = runs.filter((r) => !r.home).length
let longestStall = 0,
  travel = 0,
  sideways = 0,
  reversed = 0
const rooms = new Map()
for (let f = 0; f <= seconds * 60; f++) {
  if (f > 0) {
    if (visitor) {
      if (!visitor.auto) {
        const to = places[turn++ % places.length]
        if (visitor.guide(visits[to], to)) passed++
      }
      visitor.update(1 / 60)
    }
    colony.step(1 / 60)
  }
  for (const run of runs) {
    const w = colony.all[run.id]
    if (run.cargo && w.cargo !== run.cargo) {
      // A parcel must leave the jaws only after touching the right room.
      const p = run.parcel
      assert.equal(w.cargo, null)
      assert(p && colony.stores.loose.includes(p))
      assert.equal(p.kind, run.cargo)
      const allowed = p.kind === 'pearl' ? ['brood'] : ['loft', 'granary', 'low', 'store']
      assert(allowed.includes(w.trail.from))
      assert(Number.isFinite(p.x + p.y + p.z + p.pitch))
      assert(p.z + p.height * 0.5 < 0)
      maxStack = Math.max(maxStack, p.z - terrain.support(p.x, p.y))
      delivered[run.cargo]++
    }
    run.cargo = w.cargo
    run.parcel = w.dropping ? w.parcel : null
    if (w.trail !== run.last) {
      if (run.home) nurseTrips++
      else {
        // A worker can turn back mid-corridor. A U turn is only an
        // arrival when it first reached the end of the old trail.
        const debt = distance(run, run.last.points.at(-1))
        if (debt > 1.71) {
          assert.equal(w.trail.from, run.last.to)
          assert.equal(w.trail.to, run.last.from)
          run.turns++
          turns++
        } else {
          const dest = run.last.to
          worst = Math.max(worst, debt)
          rooms.set(dest, (rooms.get(dest) || 0) + 1)
          run.transits++
          arrivals++
        }
      }
      run.last = w.trail
    }
    const dx = w.x - run.x,
      dy = w.y - run.y
    const c = Math.cos(w.heading),
      s = Math.sin(w.heading)
    if (Math.abs(dx * s - dy * c) > 1e-9) sideways++
    if (!run.home) {
      const step = Math.hypot(dx, dy)
      travel += step
      if (dx * c + dy * s < 0) reversed += step
      run.stalled = f && w.wait <= 0 && step < 0.25 / 60 ? run.stalled + 1 : 0
      longestStall = Math.max(longestStall, run.stalled)
    }
    run.x = w.x
    run.y = w.y
    if (f % 12) continue
    assert(Number.isFinite(w.x + w.y + w.heading + w.speed))
    if (terrain.clearance(w.x, w.y) < 0.94) walls++
    if (w.y >= terrain.top(w.x) - 0.9) outside++
    if (queenDistance(w.x, w.y) < 0.93) queen++
    if (w.cargo) cargo++
    for (const v of colony.all) {
      if (v.id <= w.id) continue
      if (distance(v, w) < 1) conflicts++
    }
    if (visitor) {
      const d = distance(visitor.pawn, w)
      if (d < 0.22 * w.size) close++
      nearest = Math.min(nearest, d)
    }
    samples++
  }
}
const still = []
for (const r of runs) {
  const w = colony.all[r.id]
  if (w.travel - r.travel < 1 || (!w.home && !r.transits) || (w.home && !w.task)) still.push(w.id)
}
const meanSpeed = (travel * game.millimetresPerUnit) / (seconds * commuters)
assert.equal(sideways, 0)
console.log({
  sideways,
  longestStallSeconds: (longestStall / 60).toFixed(2),
  averageMmPerSecond: meanSpeed.toFixed(2),
  reverseDistance: ((100 * reversed) / travel).toFixed(2) + '%',
  workers: runs.length,
  seconds,
  samples,
  arrivals,
  nurseTrips,
  turns,
  still,
  conflicts,
  walls,
  queen,
  outside,
  carrying: Math.round((100 * cargo) / samples) + '%',
  largestArrivalOffset: worst.toFixed(2),
})
console.log(Object.fromEntries(rooms))
console.log({ delivered, maxStack: maxStack.toFixed(3) })
assert(maxStack < 3.25)
if (visitor) console.log({ guidedWalks: passed, tooClose: close, nearest: nearest.toFixed(2) })
assert.equal(queen + outside + walls, 0)
assert(conflicts < samples * 0.005)
if (seconds >= 90) {
  assert(longestStall < 60 * 6, 'Worker pinned at the same point for a full route retry')
  assert(meanSpeed > 6.5, 'Slow or congested traffic')
  assert(reversed < travel * 0.025, 'Too many backward steps')
  for (const count of Object.values(delivered)) assert(count > 0)
  for (const name of places) assert(rooms.get(name) > 0)
  assert.equal(still.length, 0)
  assert(arrivals > turns * 10)
}
