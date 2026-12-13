// SPDX-License-Identifier: GPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import {
  leafAngle,
  rise,
  opening,
  stackY,
  turns,
  pivots,
  halfTurn,
  duration,
  stops,
  adjacent,
  travelTime,
  turnFrame,
} from '../src/time.ts'
import { slope, vFold } from '../src/crease.ts'
import { captions } from '../src/story.ts'

const fps = 48
function closeTo(a, b, tolerance = 1e-9) {
  assert.ok(Math.abs(a - b) < tolerance, `${a} vs ${b}`)
}
test('each leaf turns once, reaches vertical on the vocal cue and settles in order', () => {
  for (const [i, pivot] of pivots.entries()) {
    assert.equal(leafAngle(i, 0), 0)
    assert.equal(leafAngle(i, duration), Math.PI)
    closeTo(leafAngle(i, pivot), Math.PI / 2)
    let prev = 0
    for (let frame = 0; frame <= fps * duration; frame++) {
      const t = frame / fps,
        a = leafAngle(i, t)
      assert.ok(a >= prev && a - prev < 0.04)
      if (i && a > 0) assert.equal(leafAngle(i - 1, t), Math.PI)
      prev = a
    }
  }
})
test('both faces sit level when open and all other spreads stay closed', () => {
  for (const [i, t] of stops.slice(1, -1).entries()) {
    const angles = pivots.map((_, j) => leafAngle(j, t))
    closeTo(stackY(i, angles), stackY(i + 1, angles))
    for (let j = 0; j < 4; j++) assert.equal(opening(j, t), j === i ? Math.PI : 0)
  }
})
test('the two rigid V-fold panels share a crease and their feet follow both leaves', () => {
  const axis = (x, y, z) => new Vector3(x, y, z)
  for (let frame = 0; frame <= duration * fps; frame++) {
    const t = frame / fps
    for (let i = 0; i < 4; i++) {
      const left = leafAngle(i, t),
        right = leafAngle(i + 1, t)
      const a = vFold(left, right, -1),
        b = vFold(left, right, 1)
      closeTo(
        axis(0, 5, 0)
          .applyMatrix4(a)
          .distanceTo(axis(0, 5, 0).applyMatrix4(b)),
        0,
      )
      for (const [matrix, side, angle] of [
        [a, -1, left],
        [b, 1, right],
      ]) {
        const foot = axis(Math.cos(angle), Math.sin(angle), -slope).normalize()
        closeTo(axis(side, 0, 0).applyMatrix4(matrix).distanceTo(foot), 0)
        closeTo(matrix.determinant(), 1)
        closeTo(foot.dot(axis(0, 1, 0).applyMatrix4(matrix)), 0)
      }
    }
  }
})
test('cards unfold and refold during the turn and respect the opposite leaf', () => {
  for (let i = 0; i < 4; i++)
    for (const [lag, gap, z] of [
      [0.08, 0.02, -3],
      [0.38, 0.16, 0],
      [0.6, 0.48, 2],
      [0.93, 1, 3],
    ]) {
      assert.equal(rise(i, turns[i], lag, gap, z), 0)
      assert.equal(rise(i, stops[i + 1], lag, gap, z), 1)
      closeTo(rise(i, turns[i + 1] + 2 * halfTurn, lag, gap, z), 0)
      const atRightAngle = rise(i, pivots[i], lag, gap, z)
      assert.ok(atRightAngle > 0 && atRightAngle < 1)
      closeTo(atRightAngle, rise(i, pivots[i + 1], lag, gap, z))
      let prev = 0
      for (let f = 0; f <= duration * fps; f++) {
        const t = f / fps,
          p = rise(i, t, lag, gap, z),
          angle = opening(i, t)
        assert.ok(p >= 0 && p < 1.025)
        assert.ok(Math.abs(p - prev) < 0.06)
        if (angle < Math.PI / 2) assert.ok(Math.tan((p * Math.PI) / 2) <= gap * Math.tan(angle) + 1e-8)
        if (t >= turns[i + 1]) assert.ok(p <= prev + 1e-9)
        prev = p
      }
    }
})
test('lyrics and scene navigation agree on each side of a turn', () => {
  assert.equal(adjacent(0, -1), 0)
  assert.equal(adjacent(duration, 1), duration)
  for (let i = 0; i < 4; i++) {
    const [first, last] = captions.slice(i * 2, i * 2 + 2)
    assert.ok(first[0] > pivots[i] && last[1] < pivots[i + 1])
    assert.ok(first[0] < first[1] && first[1] <= last[0] && last[0] < last[1])
    assert.equal(adjacent(last[1], 1), stops[i + 2])
    assert.equal(adjacent(first[0], -1), stops[i])
  }
})
test('manual turns reserve over 1.6 seconds for the fold in both directions', () => {
  for (const [i, start] of turns.entries()) {
    const a = stops[i],
      b = stops[i + 1]
    const seconds = travelTime(b) - travelTime(a)
    assert.ok(seconds > 1.8 && seconds < 2.5)
    assert.ok(travelTime(start + 2 * halfTurn) - travelTime(start) > 1.6)
    let prev = a
    for (let j = 0; j <= 100; j++) {
      const u = j / 100,
        t = turnFrame(a, b, u)
      assert.ok(t >= prev)
      closeTo(t, turnFrame(b, a, 1 - u), 1e-6)
      closeTo(travelTime(t) - travelTime(a), u * seconds, 1e-6)
      prev = t
    }
    assert.equal(prev, b)
  }
})
