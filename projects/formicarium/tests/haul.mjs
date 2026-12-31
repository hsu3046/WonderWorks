// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict'
import game, { terrain } from './engine.mjs'

const colony = new game.Colony(terrain),
  haul = colony.haul,
  team = haul.team
assert.equal(team.length, 3)
assert.equal(new Set(team).size, 3)
assert.equal(colony.all.length, 101)
assert.deepEqual(
  colony.all.filter((w) => w.bite),
  team,
)
const pickup = { ...haul.seed }
const phases = new Set()
let backing = 0,
  turned = 0
for (let i = 0; i < 39 * 60; i++) {
  const before = team.map((w) => ({ x: w.x, y: w.y, heading: w.heading }))
  colony.step(1 / 60)
  phases.add(haul.phase)
  for (const [j, w] of team.entries()) {
    const prev = before[j],
      c = Math.cos(w.heading),
      s = Math.sin(w.heading)
    assert(terrain.clearance(w.x, w.y) > 0.94 && terrain.top(w.x) - w.y > 0.92)
    assert(Math.abs(game.wrap(w.heading - prev.heading)) < 0.12, 'abrupt change in heading')
    assert(Math.abs((w.x - prev.x) * s - (w.y - prev.y) * c) < 1e-9, 'sideways step')
    for (const other of colony.all)
      if (other !== w && !other.queen)
        assert(game.clearWorker(w.x, w.y, c, s, w.size, other), 'overlap with ' + other.id)
  }
  if (haul.phase === 'carry') {
    assert(haul.seed.visible && haul.seed.lift > 0.8)
    for (const w of team) {
      assert(w.bite.weight > 0.99 && !w.cargo)
      assert(Math.hypot(w.bite.x - w.x, w.bite.y - w.y) < 1.25)
    }
    if (team.every((w) => w.speed > 0.1)) {
      assert.deepEqual(
        team.map((w) => w.motion.drive),
        [-1, -1, 1],
      )
      backing++
    }
  }
  if (haul.phase === 'return') {
    if (team[2].speed > 0.1 && team[2].motion.drive === 1) turned++
    assert(haul.deposit.visible && !haul.deposit.lift)
    assert(Math.hypot(pickup.x - haul.deposit.x, pickup.y - haul.deposit.y) > 5.7)
    assert(team.every((w) => !w.bite.weight))
  }
}
assert(backing > 240 && turned > 120)
assert.deepEqual([...phases], ['gather', 'carry', 'unload', 'return', 'rest'])
assert.equal(haul.phase, 'carry')
for (let i = 0; i < 17 * 60; i++) colony.step(1 / 60)
assert.equal(haul.phase, 'rest')
haul.call()
for (let i = 0; i < 4 * 60; i++) colony.step(1 / 60)
assert.equal(haul.phase, 'carry')
console.log('Three workers, joint pickup, transport and return, natural and requested repeats passed')
