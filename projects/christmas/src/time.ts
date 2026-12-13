// SPDX-License-Identifier: GPL-3.0-only
export const duration = 52
// The singer enters 0.52 s into the recorded take. Leave the cover its own pickup.
export const songOffset = 2.1
export const pivots = [2.33, 12.96, 23.59, 34.18, 45.75]
export const halfTurn = 1.48
export const closedAt = pivots[pivots.length - 1] + halfTurn
export const turns = pivots.map((t) => t - halfTurn)
// The star and its musical flourish follow the same local clock on spread four.
export const treeGlow = { start: 3, full: 4.2 }
export const starAt = turns[3] + treeGlow.start
export const stops = [0, 4.7, 15.35, 26, 36.6, duration]
export const clamp = (p: number) => Math.min(1, Math.max(0, p))
export const mix = (a: number, b: number, p: number) => a + (b - a) * p
export function ease(a: number, b: number, t: number) {
  const u = clamp((t - a) / (b - a))
  return u * u * (3 - 2 * u)
}
export function leafAngle(i: number, t: number) {
  const u = clamp((t - turns[i]) / (2 * halfTurn))
  if (u <= 0 || u >= 1) return u * Math.PI
  // Gentle acceleration at the outer edge, moderate speed across the spine.
  return (
    Math.PI *
    (u -
      (Math.sin(2 * Math.PI * u) * 0.68) / (2 * Math.PI) -
      (Math.sin(4 * Math.PI * u) * 0.32) / (4 * Math.PI))
  )
}

export function opening(i: number, t: number) {
  return leafAngle(i, t) - leafAngle(i + 1, t)
}

// A folded card is driven by the distance between the two facing leaves.
// The other half of the linkage is the closing component of that distance.
// The shortest pull tabs travel first. The last few degrees flex at the stop.
export function rise(i: number, t: number, lag: number, clearance = 1, z = 0) {
  const theta = opening(i, t)
  if (theta <= 0) return 0
  const d = 0.226 + 0.295 * clamp((z + 3.5) / 6) + 0.075 * (0.4 - lag)
  const pull = Math.sin(theta / 2)
  const compression = Math.cos(theta / 2)
  // A crease near the gutter can only rise as far as the facing page permits.
  // Round the stop conservatively around 90° to avoid snapping free at contact.
  const c = Math.cos(theta),
    pad = 0.36
  const stop = c >= pad ? c : c <= -pad ? 0 : (c + pad) ** 2 / (4 * pad)
  const pressure = stop > 0 ? (d * stop) / (2 * Math.max(0.015, clearance) * compression) : 0
  const progress =
    theta === Math.PI ? 1 : (2 / Math.PI) * Math.atan2(d * pull, Math.hypot(compression, pressure))
  // Store and release a little torque as the crease reaches full extension.
  const u = t - (turns[i] + 2 * halfTurn - 0.12)
  const flex =
    u > 0 && u < 0.56
      ? 0.036 * Math.sin(15 * u) * Math.exp(-6 * u) * ease(0, 0.05, u) * ease(0.56, 0.42, u)
      : 0
  return progress + flex
}

// While the page stack changes sides, progressively lower the leaves under it.
// This keeps both exposed faces at the same level when the spread is flat.
export function stackY(i: number, angles: number[]) {
  return -0.174 * angles.reduce((sum, a, j) => sum + (j < i ? 1 - a / Math.PI : j > i ? a / Math.PI : 0), 0)
}

export function random(seed: number) {
  return () => ((seed = (Math.imul(1664525, seed) + 1013904223) | 0) >>> 0) / 4294967296
}
export function adjacent(t: number, delta: number) {
  const current = pivots.filter((at) => t >= at).length
  return stops[Math.max(0, Math.min(current + delta, stops.length - 1))]
}

// Keep most of a manual turn for the actual hinge motion. Smooth the speed
// change over the first and last fraction of a second on either side of it.
function ramp(x: number) {
  const w = 0.32
  if (x <= -w) return 0
  if (x >= w) return x
  return (x + w) ** 2 / (4 * w)
}
export function travelTime(t: number) {
  // Collapse the still ending on reverse navigation. Forward playback lets it ring.
  let seconds = 0.085 * Math.min(t, closedAt) + 0.008 * Math.max(0, t - closedAt)
  for (const start of turns) {
    seconds += (1.46 * (ramp(t - start) - ramp(t - start - 2 * halfTurn))) / (2 * halfTurn)
  }
  return seconds
}
export function turnFrame(start: number, end: number, u: number) {
  if (u <= 0) return start
  if (u >= 1) return end
  const wanted = mix(travelTime(start), travelTime(end), u)
  let lo = Math.min(start, end),
    hi = Math.max(start, end)
  // Invert the same increasing clock in either direction, including mid-turn reversals.
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2
    if (travelTime(mid) < wanted) lo = mid
    else hi = mid
  }
  return (lo + hi) / 2
}
