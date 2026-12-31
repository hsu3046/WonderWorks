// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import game, { terrain } from './engine.mjs'

const items = JSON.parse(readFileSync('public/specimens/rest.json'))
function scene(mode) {
  const colony = new game.Colony(terrain)
  const eye = new game.Observer(terrain, colony)
  eye.resize(1250, 740)
  if (mode === 'haul' || mode === 'glass') eye.track(colony.haul.team[2])
  if (mode === 'haul') {
    eye.switchTo(true)
    eye.setFoot(-61.9, 25.97, 1.44, -0.13)
  }
  if (mode === 'eggs') eye.broodCloseup()
  if (mode === 'climb') {
    eye.switchTo(true)
    eye.visit('queen')
    eye.ascend()
  }
  eye.snap()
  eye.pose()
  const events = []
  let time = 0
  const sound = game.macroSounds(eye, colony, terrain, items, (key, take) =>
    events.push({ time, key, ...take }),
  )
  sound(0, 0.72, true)
  function run(duration, volume = 0.72) {
    for (let i = 0; i < Math.round(duration * 60); i++) {
      time += 1 / 60
      colony.visitor = eye.groundVisitor
      colony.step(1 / 60)
      eye.update(1 / 60)
      sound(time, volume, false)
    }
  }
  return { events, eye, run }
}
const max = (events) => Math.max(...events.map((e) => e.level))
const counts = (events) => events.reduce((c, e) => ({ ...c, [e.key]: (c[e.key] || 0) + 1 }), {})
const kind = (events, key) => events.filter((e) => e.key === key)
const all = scene('all'),
  glass = scene('glass'),
  haul = scene('haul'),
  eggs = scene('eggs'),
  climb = scene('climb')
for (const [mode, s] of Object.entries({ all, glass, haul, eggs, climb })) {
  s.run(10)
  console.log(mode, counts(s.events), s.events.length ? max(s.events) : 0)
  for (const e of s.events)
    assert(e.level > 0 && e.level < 0.35 && Math.abs(e.pan) < 1 && e.speed > 0 && e.speed < 2)
}
assert(!all.events.length)
assert(game.perspective(false, 32) === 0 && game.perspective(false, 11) <= 0.075)
assert(max(glass.events) < 0.1 * max(haul.events))
for (const s of [glass, haul]) {
  assert(kind(s.events, 'drag').length > 7)
  assert.equal(kind(s.events, 'land').length, 1)
  assert(kind(s.events, 'jaw').length >= 3)
  assert(kind(s.events, 'drag').every((e) => e.time > 1.7 && e.time < 8.2))
}
const scrapes = kind(haul.events, 'drag')
assert(scrapes[0].pan < -0.1 && scrapes.at(-1).pan > 0.1)
assert(kind(eggs.events, 'silk').length >= 2)
assert(kind(eggs.events, 'run').length > 0)
assert(kind(eggs.events, 'foot').length === 0)
assert(kind(climb.events, 'brush').length >= 2)
assert(kind(climb.events, 'foot').length > 5)
const n = eggs.events.length
eggs.run(1.5, 0)
assert.equal(n, eggs.events.length)
