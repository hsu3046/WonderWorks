// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Optical and timing references: Leon Lin, Watershed. See SOURCE_NOTICE.md.
export const cuts = [0, 366, 732, 976, 1220, 1464, 1831, 2075, 2400] as const
export const names = ['Rapids', 'Ascent', 'Basin', 'Descent', 'Breakers', 'Reef', 'Flight', 'Last light']
export const worlds = [0, 1, 1, 1, 2, 2, 3, 3] as const
export type Region = (typeof worlds)[number]
export type V3 = [number, number, number]
export const duration = 40
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))
export function smooth(a: number, b: number, v: number) {
  const x = clamp((v - a) / (b - a))
  return x * x * (3 - 2 * x)
}
export function shotAt(t: number) {
  let i = 0
  while (i < 7 && t >= cuts[i + 1] / 60) i++
  return i
}
export const fadeSeconds = 1

// Finish each dissolve on the original cut. Use a negative clock for the
// opening shot's lead-in so its river and camera stay continuous at 40 → 0.
export function incoming(time: number, shot = shotAt(time)) {
  const end = cuts[shot + 1] / 60
  if (time <= end - fadeSeconds) return null
  const next = (shot + 1) % worlds.length
  return {
    shot: next,
    time: next === 0 ? time - duration : time,
    weight: smooth(end - fadeSeconds, end, time),
  }
}

// World coordinates in metres, +Z up. Equal time spacing within each take.
// East, north, altitude, compass bearing, elevation, bank. The low flight
// over the lake needs extra knots to keep the horizon reveal on the cut.
type Key = [number, number, number, number, number, number]
// prettier-ignore
const tracks: Key[][] = [
  [[-102,-118,143,93,-59,0],[-80,-89,121,79.6,-58.1,1.3],[-54.5,-61.5,98.5,65.6,-55.5,6],[-24,-36.4,76.25,50.6,-50.6,7.25],[10,-13,54,35,-44,0]],
  [[1697,-815,909,-20.8,-5.2,0],[1493,-374,987,-16.4,-3.5,-4.8],[1308,39,1080,-11.2,-2.5,-6.8],[1150,411,1193,-5.1,-2.8,-4.8],[1012,755,1322,3.0,-5.2,0]],
  [[-218,-3109,2144,13.3,-26.91,0],[55,-2916,2056,8.28,-26.3,-1.38],[328,-2749,1968,3.25,-25.74,-1.95],[600,-2618,1879,-1.78,-25.15,-1.38],[873,-2513,1791,-6.8,-24.56,0]],
  [[-472,-1230,683,23,-21,0],[-302,-710,471,16.1,-23.7,4.3],[-198,-307,307,0.6,-28.7,8.35],[-179,-22,191,-16.4,-33.7,7.5],[-226,146,122,-27,-36.4,0]],
  [[48,-132,35.5,-14.5,-33.5,0],[42.6,-103.75,35.25,-19.4,-33.88,3.54],[35.4,-75.5,33.75,-24.25,-34.25,5],[25.6,-47.25,30.5,-29.1,-34.62,3.54],[14,-19,26,-34,-35,0]],
  [[5,-51,104,-42,-82,0],[5.25,-24,111.25,-34.75,-83.25,1.41],[5.5,3,118.5,-27.5,-84.5,2],[5.75,30,125.75,-20.25,-85.75,1.41],[6,57,133,-13,-87,0]],
  [[-968,-657,138,-20.8,-64.7,0],[-955,-633,121,-15.2,-60.1,-5.2],[-937,-598,107,-6.7,-51.1,-7.8],[-918,-564,94,3.9,-40.3,-8.9],[-890,-519,83,13.6,-28.2,-7.3],[-854,-468,74,19.2,-17.1,-4.1],[-803,-406,65,19.0,-9.6,-.6],[-758,-350,58,14.8,-6,.7],[-726,-314,54,13,-4.1,0]],
  [[-411,-1880,580,11.78,-6.29,0],[-300,-1693,628,8.78,-7.22,-.57],[-161,-1457,688,5.02,-7.47,-.8],[-52,-1272,736,2.06,-6.88,-.57],[-13,-1206,753,1,-5.75,0]]
]
const fields = [78, 83, 82, 84, 82, 79, 70, 77]
const radians = Math.PI / 180
export type Pose = { eye: V3; right: V3; up: V3; forward: V3; lens: number }

export function sample(time: number, azimuth = 0, tilt = 0, zoom = 1, i = shotAt(time)): Pose {
  const track = tracks[i],
    last = track.length - 1
  const t = Math.min(1, (time * 60 - cuts[i]) / (cuts[i + 1] - cuts[i])) * last
  const n = clamp(Math.floor(t), 0, last - 1),
    u = t - n
  // Hermite interpolation, continuing the end tangents instead of stopping at cuts.
  function channel(k: number) {
    const p = track[n][k],
      q = track[n + 1][k],
      d = q - p
    // Extend the opening tangent without extrapolating the cubic backwards.
    if (t < 0) return p + t * d
    const m = n > 0 ? (q - track[n - 1][k]) * 0.5 : d
    const l = n < last - 1 ? (track[n + 2][k] - p) * 0.5 : d
    return p + u * (m + u * (3 * d - 2 * m - l + u * (m + l - 2 * d)))
  }
  const a = channel(3) * radians,
    b = channel(4) * radians,
    c = channel(5) * radians
  const ra: V3 = [Math.cos(a), -Math.sin(a), 0]
  const fw: V3 = [Math.sin(a) * Math.cos(b), Math.cos(a) * Math.cos(b), Math.sin(b)]
  const top: V3 = [-Math.sin(a) * Math.sin(b), -Math.cos(a) * Math.sin(b), Math.cos(b)]
  // Apply user input in lens space, including when the lens is almost vertical.
  function rotate(x: V3, y: V3, angle: number) {
    const co = Math.cos(angle),
      si = Math.sin(angle)
    for (let j = 0; j < 3; j++) {
      const tmp = co * x[j] + si * y[j]
      y[j] = co * y[j] - si * x[j]
      x[j] = tmp
    }
  }
  rotate(ra, top, c)
  rotate(fw, ra, azimuth)
  rotate(fw, top, tilt)
  return {
    eye: [channel(0), channel(1), channel(2)],
    right: ra,
    up: top,
    forward: fw,
    lens: zoom / Math.tan((fields[i] * radians) / 2),
  }
}
