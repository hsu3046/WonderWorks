// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import test from 'node:test'
import assert from 'node:assert/strict'
import { cloudVolume } from '../src/clouds.ts'
import { leaves, surfaceField } from '../src/textures.ts'

test('cloud banks have clear boundaries and independent, premultiplied daylight and dusk', () => {
  const { size, depth, data } = cloudVolume()
  const layer = size * size * 4
  assert.equal(data.length, layer * depth)
  assert.ok(data.subarray(0, layer).every((v) => v === 0))
  assert.ok(data.subarray(-layer).every((v) => v === 0))
  let different = 0
  for (let i = 0; i < data.length; i += 4) {
    const density = data[i]
    if (data[i + 1] > density || data[i + 2] > density || data[i + 3] > density)
      assert.fail('invalid cloud lighting at ' + i)
    if (Math.abs(data[i + 1] - data[i + 2]) > 20) different++
  }
  assert.ok(different > size * size)
})

test('surface normals are balanced and the leaf mask retains both gaps and detail', () => {
  const { size, data } = surfaceField()
  assert.equal(data.length, size * size * 4)
  for (const axis of [0, 1]) {
    let sum = 0,
      deviation = 0
    for (let i = axis; i < data.length; i += 4) {
      sum += data[i] - 127
      deviation += Math.abs(data[i] - 127)
    }
    assert.ok(Math.abs(sum / size ** 2) < 2)
    assert.ok(deviation / size ** 2 > 10)
  }
  const mask = leaves().filter((_, i) => i % 4 === 3)
  const coverage = mask.filter(Boolean).length / mask.length
  assert.ok(coverage > 0.25 && coverage < 0.5)
})

test('distant crowns match the planted positions and exclude rocks and short-range scenes', async () => {
  const { canopyImages } = await import('../src/canopy.ts')
  const { Kind } = await import('../src/forest.ts')
  const terrain = { region: 1, cx: 0, cy: 0, span: 768 }
  const groups = [
    { kind: Kind.Fir, values: [27, 90, 5, 18, 0, 1, 0.6, 0] },
    { kind: Kind.Stone, values: [-127, 0, 2, 10, 0, 1, 0.3, 0] },
  ]
  const { cover, detail } = canopyImages(terrain, groups)
  const coverage = (x, y) => cover.pixels[2 * ((384 + y) * 768 + x + 384)]
  assert.ok(coverage(27, 90) > 200)
  assert.equal(coverage(-127, 0), 0)
  for (const { pixels } of [cover, detail]) {
    assert.ok(pixels.some((v) => v > 0))
    assert.ok(pixels.every((v, k) => k % 2 === 0 || v <= pixels[k - 1]))
  }
  for (const region of [0, 2]) assert.equal(canopyImages({ ...terrain, region }, groups), undefined)
})
