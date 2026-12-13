// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { clamp, smooth } from './flight.ts'
import { noise, random, sunlight } from './terrain.ts'

// Tile a shallow volume horizontally. Each bank grows from a shared base
// into lobes of decreasing size. Precompute extinction along both sun paths
// once so the view and the lake reflection can share the same lighting.
export function cloudVolume() {
  const size = 192,
    depth = 32,
    area = size * size
  const density = new Float32Array(area * depth)
  const data = new Uint8Array(density.length * 4)
  const rng = random(90713)
  function puff(cx: number, cy: number, cz: number, radius: number, level: number) {
    const rx = radius * 1.2,
      ry = radius * 0.86,
      rz = radius * 0.69
    for (let z = Math.max(0, Math.ceil(cz - rz)); z <= Math.min(depth - 1, cz + rz); z++) {
      const zz = ((z - cz) / rz) ** 2
      for (let y = Math.ceil(cy - ry); y <= cy + ry; y++) {
        const yz = zz + ((y - cy) / ry) ** 2
        if (yz > 1) continue
        const row = z * area + ((y + size) % size) * size
        for (let x = Math.ceil(cx - rx); x <= cx + rx; x++) {
          const k = row + ((x + size) % size)
          density[k] = Math.max(density[k], 1 - yz - ((x - cx) / rx) ** 2)
        }
      }
    }
    if (!level) return
    for (let i = 0; i < 7; i++) {
      const a = rng() * Math.PI * 2,
        up = rng() * 1.14 - 0.22
      const r = Math.sqrt(1 - up * up)
      puff(
        cx + Math.cos(a) * rx * r,
        cy + Math.sin(a) * ry * r,
        cz + rz * up,
        radius * (0.28 + rng() * 0.36),
        level - 1,
      )
    }
  }
  for (let i = 0; i < 22; i++) {
    const x = rng() * size,
      y = rng() * size,
      r = 4 + rng() ** 2 * 11
    for (let j = 0; j < 5; j++) {
      const offset = (j - 2) * r
      puff(
        x + offset,
        y + offset * 0.32 + (rng() - 0.5) * r,
        4 + r * (0.32 + 0.33 * rng()),
        r * (0.42 + rng() * 0.57),
        2,
      )
    }
  }
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const base = 3 + noise(x / 6, y / 6, 31) * 1.8
      for (let z = 0, k = y * size + x; z < depth; z++, k += area) {
        density[k] *= smooth(base - 2, base + 3, z) * smooth(depth - 1, depth - 6, z)
        data[k * 4] = 255 * density[k]
        data[k * 4 + 3] = 255 * density[k] * clamp(z / 21)
      }
    }
  }
  // Near-horizontal sunset light penetrates the sides of the banks.
  for (const [channel, sun] of [sunlight[1], sunlight[3]].entries()) {
    const steps = Array.from({ length: 15 }, (_, i) => {
      const dist = (1 + i * 1.62) / Math.hypot(...sun)
      return sun.map((v) => Math.round(v * dist))
    })
    for (let k = 0; k < density.length; k++) {
      if (!density[k]) continue
      const x = k % size,
        y = Math.floor(k / size) % size,
        z = Math.floor(k / area)
      let opticalDepth = 0
      for (const [dx, dy, dz] of steps) {
        if (z + dz >= depth) break
        opticalDepth += density[(z + dz) * area + ((y + dy + size) % size) * size + ((x + dx + size) % size)]
      }
      // Store premultiplied values so empty neighbours don't darken the rim.
      data[k * 4 + 1 + channel] = 255 * density[k] * Math.exp(-0.43 * opticalDepth)
    }
  }
  return { data, size, depth }
}
