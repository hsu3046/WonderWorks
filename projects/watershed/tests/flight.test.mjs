// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import test from 'node:test'
import assert from 'node:assert/strict'
import { cuts, fadeSeconds, incoming, names, shotAt, sample, worlds } from '../src/flight.ts'
import { makeGround } from '../src/terrain.ts'
import { scatter, models } from '../src/forest.ts'
import { Pacing, startTime } from '../src/playback.ts'

test('the seven cuts start on the intended frames, including non-integer seconds', () => {
  assert.deepEqual([...cuts], [0, 366, 732, 976, 1220, 1464, 1831, 2075, 2400])
  for (let i = 1; i < 8; i++) {
    assert.equal(shotAt((cuts[i] - 1) / 60), i - 1)
    assert.equal(shotAt(cuts[i] / 60), i)
  }
  assert.equal(names[shotAt(startTime(null))], 'Reef')
  assert.deepEqual([null, '28', '0', '-1', '100', 'NaN'].map(startTime), [28, 28, 0, 0, 39.999, 28])
  assert.deepEqual(sample(28).eye.map(Math.round), [6, 13, 121])
})

test('all eight dissolves ease into the moving destination and wrap without a jump', () => {
  assert.equal(incoming(28), null)
  for (let i = 0; i < worlds.length; i++) {
    const end = cuts[i + 1] / 60
    const start = end - fadeSeconds
    const destination = (i + 1) % worlds.length
    assert.equal(incoming(start), null)
    let last = 0
    for (let frame = 1; frame < 60; frame++) {
      const next = incoming(start + fadeSeconds * frame / 60)
      assert.equal(next.shot, destination)
      assert.ok(next.weight > last && next.weight < 1)
      if (frame === 30) assert.ok(Math.abs(next.weight - 0.5) < 1e-9)
      last = next.weight
    }
    const before = incoming(end - 1e-6)
    assert.ok(before.weight > 0.999999)
    const eye = sample(before.time, 0, 0, 1, before.shot).eye
    const target = sample(cuts[destination] / 60).eye
    assert.ok(eye.every((x, k) => Math.abs(x - target[k]) < 0.001))
    assert.notDeepEqual(sample(before.time - 0.5, 0, 0, 1, before.shot).eye, eye)
  }
})

test('every film pose is finite, orthonormal, deterministic and above the terrain', () => {
  const dot = (v, w) => v.reduce((sum, x, k) => sum + x * w[k], 0)
  for (let id = 0; id < 4; id++) {
    const g = makeGround(id)
    assert.ok(g.vertices.every(Number.isFinite))
    assert.ok(g.indices.every((i) => i < g.vertices.length / 8))
    const samples = scatter(g)
    assert.ok(samples.length > 0)
    for (const item of samples) {
      assert.ok(item.values.length % 8 === 0 && item.values.every(Number.isFinite))
      assert.ok(item.r > 0 && Number.isFinite(item.r))
    }
    for (let f = 0; f < 2400; f++) {
      const t = f / 60
      const next = incoming(t)
      if (next && worlds[next.shot] === id) {
        const [x, y, z] = sample(next.time, 0, 0, 1, next.shot).eye
        assert.ok(z > g.ground(x, y) + 20, 'incoming clearance at ' + t)
      }
      if (worlds[shotAt(t)] !== id) continue
      const {
        eye: [x, y, z],
        forward,
        up,
        right,
        lens,
      } = sample(t)
      assert.ok(lens > 0 && z > g.ground(x, y) + 20, 'clearance at ' + t)
      for (const v of [forward, up, right]) assert.ok(Math.abs(dot(v, v) - 1) < 1e-6)
      for (const [v, w] of [
        [forward, up],
        [right, forward],
        [up, right],
      ])
        assert.ok(Math.abs(dot(v, w)) < 1e-6)
    }
  }
  const prev = sample(28)
  assert.notDeepEqual(sample(28, 0.12, -0.11, 1.4), prev)
  assert.deepEqual(sample(28), prev)
  for (const m of models()) {
    assert.ok(m.vertices.every(Number.isFinite))
    assert.ok(m.indices.length % 3 === 0 && m.indices.every((i) => i < m.vertices.length / 8))
  }
})
test('pacing preserves wall time at common display refresh rates without catching up on resume', () => {
  for (const hz of [30, 60, 90, 120, 144]) {
    const timer = new Pacing()
    let elapsed = 0,
      count = 0
    for (let i = 0; i < hz * 4; i++) {
      const dt = timer.frame(1000 + (i * 1000) / hz, false)
      if (dt === null) continue
      count++
      elapsed += dt
    }
    assert.ok(Math.abs(count - 4 * Math.min(hz, 60)) <= 1, 'draw count at ' + hz)
    assert.ok(elapsed > 3950 && elapsed < 4000)
    timer.reset()
    assert.equal(timer.frame(79000, true), 0)
    if (hz === 30) assert.ok(timer.scale < 1)
    else assert.equal(timer.scale, 1)
  }
})
