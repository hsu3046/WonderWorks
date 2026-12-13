// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { Kind, type scatter } from './forest.ts'
import { clamp } from './flight.ts'
import { random, sunlight, type Ground } from './terrain.ts'

// Two bytes per texel: projected cover and premultiplied crown light.
// These images are built at scene load and filtered with mipmaps on the GPU.
function atlas(size: number, sx: number, sy: number, repeat: boolean) {
  const pixels = new Uint8Array(size * size * 2)
  const unit = 1 / Math.hypot(sx, sy)
  function tree(x: number, y: number, radius: number, tint: number) {
    const spread = Math.max(0.86, radius)
    for (let j = Math.ceil(y - spread); j <= y + spread; j++) {
      for (let i = Math.ceil(x - spread); i <= x + spread; i++) {
        const u = (i - x) / spread,
          v = (j - y) / spread
        const r2 = u * u + v * v
        if (r2 >= 1 || (!repeat && (i < 0 || j < 0 || i >= size || j >= size))) continue
        const k = 2 * (((j + size) % size) * size + ((i + size) % size))
        const alpha = Math.min(1, (1 - r2) * 2.7) * Math.min(radius, 1)
        const light = clamp(
          0.13 + 0.43 * Math.sqrt(1 - r2) + 0.51 * (sx * u + sy * v) * unit + 0.2 * (tint - 0.5),
        )
        pixels[k] = Math.round(255 * alpha + pixels[k] * (1 - alpha))
        pixels[k + 1] = Math.round(255 * alpha * light + pixels[k + 1] * (1 - alpha))
      }
    }
  }
  return { pixels, size, tree }
}

export function canopyImages(ground: Ground, groups: ReturnType<typeof scatter>) {
  const { cx, cy, span, region } = ground
  if (region !== 1 && region !== 3) return
  const [x, y] = sunlight[region]
  const cover = atlas(768, x, y, false)
  const scale = cover.size / span
  for (const { kind, values } of groups) {
    if (kind === Kind.Stone) continue
    for (let k = 0; k < values.length; k += 8) {
      const radius = values[k + 3] * values[k + 5] * (kind === Kind.Fir ? 0.32 : 0.56)
      cover.tree(
        (values[k] - cx) * scale + cover.size / 2 - 0.5,
        (values[k + 1] - cy) * scale + cover.size / 2 - 0.5,
        radius * scale,
        values[k + 6],
      )
    }
  }
  // A seamless, denser tile continues the canopy beyond the planted area.
  const detail = atlas(256, x, y, true)
  const rng = random(127 + region)
  for (let i = 0; i < 3200; i++)
    detail.tree(rng() * detail.size, rng() * detail.size, 1.2 + 3.8 * rng(), rng())
  return { cover, detail }
}
