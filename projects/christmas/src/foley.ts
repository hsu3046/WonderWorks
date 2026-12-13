// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { clamp, ease, pivots, travelTime, closedAt } from './time.ts'

// Each offset places the friction of the sheet around vertical and its impact
// as it drops onto the opposite stack. The covers have longer, heavier tails.
export const leaves = [
  { lead: 0.53, rate: 0.78, gain: 1.04 },
  { lead: 0.41, rate: 0.78, gain: 1.88 },
  { lead: 0.38, rate: 0.79, gain: 1.25 },
  { lead: 0.44, rate: 0.83, gain: 2.55 },
  { lead: 0.63, rate: 0.77, gain: 1.08 },
]

// Manual page navigation runs on a compressed clock. Omit the song in a
// skip, but schedule each real sheet, including when going back a page.
export function manualPages(from: number, to: number, lengths: number[]) {
  const events: { index: number; delay: number; backward: boolean; rate: number }[] = []
  for (const [index, mark] of pivots.entries()) {
    if (from < mark === to < mark) continue
    const distance = Math.abs(travelTime(mark) - travelTime(from))
    // Fit the contact at the end of a heavy cover before switching back
    // to the full soundtrack. Never pitch a very short interrupted turn up.
    const delay = Math.max(0, distance - leaves[index].lead * 0.82)
    const room = Math.abs(travelTime(to) - travelTime(from)) - delay - 0.035
    const rate = Math.min(1.23, Math.max(leaves[index].rate * 1.22, lengths[index] / Math.max(0.01, room)))
    events.push({ index, delay, rate, backward: to < from })
  }
  return events
}

// Times in seconds. Keep the contact with the page stack audible as
// the rustle recedes. The middle of a cue stays at unity.
type Fade = readonly [attack: number, release: number]
function envelope(frame: number, count: number, attack: number, release: number) {
  return ease(0, attack, frame) * ease(0, release, count - 1 - frame)
}

// Bake these envelopes into isolated buffers once so the same sound plays
// on the film clock and on manual turns, without fading the song underneath.
export function fadeClip(clip: AudioBuffer, [attack, release]: Fade) {
  const sr = clip.sampleRate
  for (let channel = 0; channel < clip.numberOfChannels; channel++) {
    const samples = clip.getChannelData(channel)
    for (let j = 0; j < samples.length; j++)
      samples[j] *= envelope(j, samples.length, attack * sr, release * sr)
  }
}

// Flatten dry samples onto the same stereo clock as the vocal. Mono sources
// move with the page, the sleigh and the hearth. Taper each cut at both ends.
export function place(
  out: AudioBuffer,
  clip: AudioBuffer,
  t: number,
  gain: number,
  rate = 1,
  pan = 0,
  arrival = pan,
  [attack, release]: Fade = [0.014, 0.014],
  span = clip.duration / rate,
) {
  const sr = out.sampleRate
  const start = Math.round(t * sr)
  const count = Math.min(Math.round(sr * span), Math.floor(clip.length / rate), out.length - start)
  for (let ch = 0; ch < 2; ch++) {
    const dest = out.getChannelData(ch),
      source = clip.getChannelData(ch % clip.numberOfChannels)
    for (let j = 0; j < count; j++) {
      const at = j * rate,
        k = Math.floor(at)
      const value = source[k] + ((source[k + 1] ?? 0) - source[k]) * (at - k)
      const edge = envelope(j, count, attack * sr, release * sr)
      const position = pan + (arrival - pan) * ease(0, count, j)
      dest[start + j] += value * gain * edge * Math.sqrt(1 + (ch ? 1 : -1) * position)
    }
  }
}

// A bell's hum, prime, tierce, quint and nominal decay independently.
// The shorter high partials make the mallet audible without a sharp click.
const bellModes = [
  [0.5, 0.31, 1.18],
  [1, 1, 1],
  [1.0027, 0.26, 0.76],
  [1.196, 0.17, 0.37],
  [1.502, 0.19, 0.55],
  [2.005, 0.45, 0.57],
  [2.73, 0.1, 0.24],
  [4.16, 0.079, 0.13],
]
const glassModes = [
  [1, 1, 1],
  [1.003, 0.17, 0.81],
  [2.006, 0.33, 0.6],
  [3.97, 0.18, 0.32],
  [5.44, 0.11, 0.12],
]
function strike(
  out: AudioBuffer,
  t: number,
  hz: number,
  level: number,
  tau: number,
  pan: number,
  modes: number[][],
) {
  const sr = out.sampleRate,
    start = Math.round(sr * t)
  const l = out.getChannelData(0),
    r = out.getChannelData(1)
  // Keep a soft rise on the clock and closing bell tones.
  const attack = sr * Math.min(0.052, tau * 0.13)
  const duration = Math.min(out.length - start, Math.round(sr * tau * 7))
  for (const [ratio, weight, decay] of modes) {
    const omega = (2 * Math.PI * hz * ratio) / sr,
      loss = Math.exp(-1 / (sr * tau * decay))
    const angle = (clamp((1 + pan) / 2) * Math.PI) / 2
    const left = Math.cos(angle),
      right = Math.sin(angle)
    let gain = level * weight
    const end = Math.min(duration, Math.ceil(8 * sr * tau * decay))
    const release = Math.min(0.26 * end, sr * 0.42)
    for (let j = 0; j < end; j++) {
      const value = Math.sin(omega * j) * gain * envelope(j, end, attack, release)
      l[start + j] += value * left
      r[start + j] += value * right
      gain *= loss
    }
  }
}

// Let the sleigh lead us into the book. Keep the opening phrase short on
// manual turns, with the same natural pitch and a soft release on both clocks.
export function openingBells(out: AudioBuffer, bells: AudioBuffer) {
  const fade: Fade = out.duration < 2 ? [0.4, 0.59] : [0.69, 1.02]
  place(out, bells, 0, 0.39, 1, 0.32, -0.32, fade, out.duration)
}

// The recorded mark tree sweeps up to a bell strike 1.2 s into the cue.
// Use the same stereo take in the film and when turning to the tree by hand.
export function starChime(out: AudioBuffer, recording: AudioBuffer) {
  place(out, recording, 0, 0.67, 1, 0, 0, [0.25, 1.04])
}

export function christmas(out: AudioBuffer, bells: AudioBuffer, fire: AudioBuffer) {
  // The clock tower beyond the roofs.
  strike(out, 3.84, 392, 0.073, 0.84, -0.44, bellModes)
  strike(out, 5.15, 293.66, 0.057, 0.71, -0.31, bellModes)
  // Six alternating strokes per phrase at the carol’s pulse. Let the ring
  // of the first phrase overlap the next as the sleigh crosses centre.
  place(out, bells, 14.28, 0.285, 1, -0.65, 0.14, [0.87, 0.54])
  place(out, bells, 18.26, 0.32, 1, 0.14, 0.74, [0.49, 1.12])
  place(out, fire, 24.02, 0.158, 1, -0.21, -0.21, [1.22, 1.55], 9.46)
  place(out, bells, 37.83, 0.225, 1, -0.42, 0.67, [0.92, 1.18])
  // Resolve quietly after the binding has come to rest. Keep a little air
  // between the thud of the cover and the first note.
  strike(out, closedAt + 0.11, 587.33, 0.045, 0.67, -0.25, glassModes)
  strike(out, closedAt + 0.56, 392, 0.061, 1.03, 0.08, bellModes)
  strike(out, closedAt + 0.59, 784, 0.02, 0.77, 0.3, glassModes)
  for (let ch = 0; ch < 2; ch++) {
    const data = out.getChannelData(ch)
    for (let n = data.length - out.sampleRate; n < data.length; n++)
      data[n] *= ease(data.length - 1, data.length - out.sampleRate, n)
  }
}
