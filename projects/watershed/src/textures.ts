// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { noise, random } from './terrain.ts'
import { clamp } from './flight.ts'

// Tileable fields. R fractal density, G fine detail, B local variation,
// A distance from the edges of the cells in the foam / foliage pattern.
export function textureField() {
  const size = 512,
    data = new Uint8Array(size * size * 4)
  const rng = random(130)
  const sites = Float32Array.from({ length: 64 * 64 * 2 }, rng)
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const k = (y * size + x) * 4,
        u = x / size,
        v = y / size
      let value = 0,
        weight = 0.24
      for (let f = 8; f <= 256; f *= 2) {
        value += weight * noise(u * f, v * f, f - 1)
        weight *= 0.709
      }
      data[k] = clamp(0.5 + value) * 255
      data[k + 1] = rng() * 255
      data[k + 2] = clamp(0.5 + 0.34 * noise(u * 128, v * 128, 127) + 0.23 * noise(v * 64, u * 64, 63)) * 255
      let d = 9,
        second = 9
      for (let i = (x >> 3) - 1; i <= (x >> 3) + 1; i++)
        for (let j = (y >> 3) - 1; j <= (y >> 3) + 1; j++) {
          const a = ((i & 63) + (j & 63) * 64) * 2
          const dd = (i + sites[a] - x / 8) ** 2 + (j + sites[a + 1] - y / 8) ** 2
          if (dd < d) {
            second = d
            d = dd
          } else if (dd < second) second = dd
        }
      data[k + 3] = clamp((Math.sqrt(second) - Math.sqrt(d)) * 3) * 255
    }
  return { data, size }
}

// A branch spray cutout in tangent space. Store the projected leaf normals,
// local occlusion and coverage independently so light stays in world space.
export function leaves() {
  const size = 256,
    rgba = new Uint8Array(size * size * 4),
    rng = random(33)
  const zBuffer = new Float32Array(size * size).fill(-1000)
  const tau = Math.PI * 2
  for (let cluster = 0; cluster < 82; cluster++) {
    const angle = rng() * tau,
      d = Math.sqrt(rng()) * (94 + 10 * Math.cos(5 * angle))
    const x0 = 128 + Math.cos(angle) * d,
      y0 = 128 + Math.sin(angle) * d
    const elevation = 45 * (1 - d / 105) + rng() * 22
    const tone = 0.53 + rng() * 0.45
    for (let leaf = 0; leaf < 25; leaf++) {
      const a = rng() * tau,
        radius = Math.sqrt(rng()) * 20
      const ca = Math.cos(a),
        sa = Math.sin(a)
      const x = x0 + ca * radius,
        y = y0 + sa * radius,
        z = elevation + 13 - radius * 0.35 + rng() * 4
      const length = 2.6 + rng() * 4.2,
        width = 0.88 + rng() * 1.46
      const value = tone * (0.61 + rng() * 0.41) * (1 - d * 0.002)
      for (let j = Math.max(0, Math.floor(y - length)); j <= Math.min(size - 1, y + length); j++)
        for (let i = Math.max(0, Math.floor(x - length)); i <= Math.min(size - 1, x + length); i++) {
          const u = ((i - x) * ca + (j - y) * sa) / length,
            v = ((i - x) * sa - (j - y) * ca) / width
          const k = j * size + i
          if (Math.abs(v) + u * u > 1 || zBuffer[k] > z) continue
          zBuffer[k] = z
          rgba[k * 4] =
            clamp(value * (1 - 0.26 * Math.abs(v) + 0.16 * u + (Math.abs(v) < 0.14 ? 0.13 : 0))) * 255
          rgba[k * 4 + 1] = clamp(0.5 + (i - 128) / 480 + 0.23 * ca + 0.17 * v * sa) * 255
          rgba[k * 4 + 2] = clamp(0.5 + (j - 128) / 480 + 0.23 * sa - 0.17 * v * ca) * 255
          rgba[k * 4 + 3] = 255
        }
    }
  }
  return rgba
}

// Signed slopes (RG), eroded height (B) and oriented capillary waves (A).
// Differencing the same continuous surface keeps highlights attached to
// edges. Mipmapping the slopes filters sub-pixel facets at a distance.
export function surfaceField() {
  const size = 512,
    mask = size - 1
  const heights = new Float32Array(size * size)
  const data = new Uint8Array(size * size * 4)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x
      const u = x / size,
        v = y / size
      const bend = noise(u * 8, v * 8, 7) * 0.019 + noise(u * 32, v * 32, 31) * 0.004
      const vein = Math.abs(noise(32 * u, 64 * (v + bend), 31))
      const crack = Math.abs(noise(32 * (u + bend), 32 * v, 31))
      const chips = noise(u * 64, v * 64, 63) + 0.46 * noise(u * 128, v * 128, 127)
      const h =
        0.42 +
        0.23 * chips +
        0.22 * vein +
        0.13 * crack -
        0.19 * Math.exp(-12 * crack) -
        0.17 * Math.exp(-14 * vein)
      heights[i] = h
      data[4 * i + 2] = clamp(h) * 255
      const phase = 2 * Math.PI * (13 * u + 53 * v + bend * 7)
      const wave = Math.sin(phase) * 0.13 + Math.sin(phase * 2 + 2 * Math.PI * (9 * u - 17 * v)) * 0.07
      data[4 * i + 3] = 255 * clamp(0.5 + wave + 0.29 * noise(u * 32, v * 128, 31))
    }
  }
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x
      const dx = heights[y * size + ((x - 1) & mask)] - heights[y * size + ((x + 1) & mask)]
      const dy = heights[((y - 1) & mask) * size + x] - heights[((y + 1) & mask) * size + x]
      data[4 * i] = clamp(0.5 + dx * 1.45) * 255
      data[4 * i + 1] = clamp(0.5 + dy * 1.45) * 255
    }
  }
  return { data, size }
}
