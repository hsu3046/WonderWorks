// SPDX-License-Identifier: GPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { closedAt, duration, leafAngle, pivots, starAt, treeGlow, stops, travelTime } from '../src/time.ts'
import { christmas, fadeClip, leaves, manualPages, openingBells, starChime, place } from '../src/foley.ts'

function pcm(seconds, channels = 2) {
  const sampleRate = 22050,
    length = Math.round(seconds * sampleRate)
  const data = Array.from({ length: channels }, () => new Float32Array(length))
  return {
    length,
    sampleRate,
    numberOfChannels: channels,
    duration: seconds,
    getChannelData: (ch) => data[ch],
  }
}
test('one sheet per turn and no cut-off on the last cover, forward or back', () => {
  const lengths = [1.32, 0.91, 0.85, 0.99, 1.52]
  assert.equal(leaves.length, pivots.length)
  for (const [i, pivot] of pivots.entries()) {
    const from = stops[i],
      to = Math.min(closedAt, stops[i + 1])
    assert.ok(leaves[i].lead < lengths[i] / leaves[i].rate)
    for (const [a, b] of [
      [from, to],
      [to, from],
    ]) {
      const events = manualPages(a, b, lengths)
      assert.equal(events.length, 1)
      const [{ index, delay, rate, backward }] = events
      assert.equal(index, i)
      assert.equal(backward, a > b)
      const center = Math.abs(travelTime(pivot) - travelTime(a))
      const end = delay + lengths[i] / rate
      assert.ok(delay < center && center < end)
      assert.ok(end <= Math.abs(travelTime(b) - travelTime(a)))
    }
  }
  assert.equal(manualPages(closedAt, duration, lengths).length, 0)
})
test('a page moves right to left and leaves a clean silent edge', () => {
  const mix = pcm(2),
    clip = pcm(1, 1)
  clip.getChannelData(0).fill(0.5)
  place(mix, clip, 0.5, 1, 1, 0.38, -0.38)
  const left = mix.getChannelData(0),
    right = mix.getChannelData(1)
  assert.equal(left[11025], 0)
  assert.ok(left[15000] < right[15000])
  assert.ok(left[30000] > right[30000])
  assert.equal(right[33075], 0)
})
test('the last note rings over a closed cover and decays before replay', () => {
  assert.ok(duration - closedAt > 4.5 && duration - closedAt < 5)
  assert.equal(leafAngle(4, closedAt + 0.01), Math.PI)
  const out = pcm(duration)
  christmas(out, pcm(0.01, 1), pcm(0.01, 1))
  for (let ch = 0; ch < 2; ch++) {
    const data = out.getChannelData(ch)
    const rms = (t) =>
      Math.sqrt(
        data.slice(t * out.sampleRate, (t + 0.5) * out.sampleRate).reduce((v, x) => v + x * x, 0) /
          (out.sampleRate * 0.5),
      )
    assert.ok(rms(48) > 0.008 && rms(48) > rms(49) && rms(49) > rms(50))
    assert.ok(rms(50) > 0.00065 && rms(51.5) < 0.0005)
    assert.equal(data.at(-1), 0)
  }
})
test('front cover plays the stereo sleigh take on both clocks with a clean release', () => {
  const bells = pcm(4.29)
  bells.getChannelData(0).fill(0.25)
  bells.getChannelData(1).fill(0.5)
  for (const length of [1.72, 3.51]) {
    const cue = pcm(length)
    openingBells(cue, bells)
    const mid = Math.floor(cue.length / 2)
    for (const ch of [0, 1]) {
      const samples = cue.getChannelData(ch)
      assert.equal(samples[0], 0)
      assert.equal(samples.at(-1), 0)
      assert.ok(Math.abs(samples[mid] / bells.getChannelData(ch)[mid] - 0.39) < 0.0001)
    }
  }
})

test('star rises with the tree light, shimmers across the stereo field and fades away', () => {
  const cue = pcm(3.6)
  const recording = pcm(3.6)
  // Check that the recorded stereo pair passes through without extra synth tones.
  recording.getChannelData(0).fill(0.25)
  recording.getChannelData(1).fill(0.42)
  starChime(cue, recording)
  const atFull = treeGlow.full - treeGlow.start
  assert.ok(Math.abs(starAt + atFull - 36.9) < 0.001)
  for (const ch of [0, 1]) {
    const samples = cue.getChannelData(ch)
    const rms = (t) =>
      Math.sqrt(
        samples.slice(t * cue.sampleRate, (t + 0.1) * cue.sampleRate).reduce((v, x) => v + x * x, 0) /
          (0.1 * cue.sampleRate),
      )
    assert.ok(Math.abs(rms(atFull) - 0.67 * (ch === 0 ? 0.25 : 0.42)) < 0.0001)
    assert.ok(rms(atFull) > rms(0))
    // Both test channels hold a different constant amplitude, so measure
    // the release relative to each channel's own unattenuated plateau.
    assert.ok(Math.abs(rms(atFull + 0.65) - rms(atFull)) < 1e-5)
    assert.ok(rms(3.49) < 0.016 * rms(atFull))
    assert.ok(samples.every((x) => Number.isFinite(x) && Math.abs(x) < 0.5))
    assert.equal(samples.at(-1), 0)
  }
  assert.notDeepEqual(cue.getChannelData(0), cue.getChannelData(1))
})

test('paper fades rise smoothly, retain the centre and release more slowly', () => {
  const cue = pcm(1)
  for (let ch = 0; ch < 2; ch++) cue.getChannelData(ch).fill(1)
  fadeClip(cue, [0.18, 0.3])
  const left = cue.getChannelData(0)
  assert.deepEqual(left, cue.getChannelData(1))
  assert.equal(left[0], 0)
  assert.equal(left.at(-1), 0)
  assert.ok(left[2205] > 0.5 && left[2205] < 0.65)
  assert.ok(left.at(-2206) > 0.2 && left.at(-2206) < 0.35)
  assert.equal(left[11025], 1)
  for (let k = 1; k < left.length; k++) {
    const change = left[k] - left[k - 1]
    assert.ok(Math.abs(change) < 0.0004)
    assert.ok(k < 11025 ? change >= 0 : change <= 0)
  }
})
test('the sleigh fades over multiple strokes without reducing the middle of its phrase', () => {
  const sample = pcm(4.29, 1),
    out = pcm(3.51)
  sample.getChannelData(0).fill(1)
  openingBells(out, sample)
  const level = (t) => {
    const j = Math.round(t * out.sampleRate)
    return Math.hypot(out.getChannelData(0)[j], out.getChannelData(1)[j]) / Math.SQRT2
  }
  assert.ok(level(0.3) > 0.1 && level(0.3) < 0.19)
  assert.ok(Math.abs(level(1.7) - 0.39) < 0.0001)
  assert.ok(level(3.21) > 0.05 && level(3.21) < 0.12)
  assert.ok(level(3.49) < 0.001)
})
