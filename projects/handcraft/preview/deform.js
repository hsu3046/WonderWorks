import { PI, cos, sin } from './contact.js'

function surface(slot) {
  return { slot, pos: [], norm: [], colors: [], indices: [], weights: [] }
}
const tag = (i) => String(i).padStart(3, '0')

export function weave(sections) {
  const g = surface('Sole')
  const around = 80,
    rows = sections * 6
  for (let i = 0; i <= rows; i++) {
    const section = (i * sections) / rows
    const first = Math.floor(section),
      blend = section - first
    const weights = [['rope_' + tag(first), 1 - blend]]
    if (blend) weights.push(['rope_' + tag(first + 1), blend])
    for (let j = 0; j < around; j++) {
      const u = j / around,
        t = i / rows
      const a = u * 16 + t * 160,
        b = u * 16 - t * 160
      const strand = (Math.floor(a) + Math.floor(b)) % 2 ? a : b
      const h = Math.sqrt(Math.max(0, 1 - 4 * (strand - Math.floor(strand) - 0.5) ** 2))
      const fiber = 0.74 + 0.26 * h + 0.048 * cos(strand * 12 * PI)
      const mark = strand - 8 * Math.floor(strand / 8)
      const base = mark < 1 ? [0.94, 0.66, 0.36] : mark > 7 ? [0.22, 0.027, 0.008] : [0.53, 0.086, 0.022]
      g.colors.push(...base.map((c) => c * fiber))
      const x = sin(2 * PI * u),
        z = cos(2 * PI * u)
      const r = 0.015 - 0.00007 * (1 - h)
      g.pos.push(r * x, 0.5 - t, r * z)
      g.norm.push(x, 0, z)
      g.weights.push(weights)
      if (i === rows) continue
      const p = i * around + j,
        q = i * around + ((j + 1) % around)
      g.indices.push(p, p + around, q, q, p + around, q + around)
    }
  }
  return g
}
export function graphite(strokes, bones) {
  const g = surface('Crease')
  for (const [n, count] of strokes.entries()) {
    for (let i = 0; i <= count; i++) {
      const name = 'stroke_' + n + '_' + tag(i)
      const p = g.pos.length / 3
      for (const side of [-1, 1]) {
        const [x, y, z] = bones[name]
        g.pos.push(x, y + 0.0005 * side, z)
        g.norm.push(0, 0, 1)
        g.weights.push([[name, 1]])
        const pressure = 0.64 + 0.26 * sin(PI * ((4 * i) / count - 0.06)) + 0.074 * cos((9 * i) / count)
        const color = 0.021 + 0.135 * (1 - pressure) ** 2
        g.colors.push(color * 0.76, color, color * 1.16)
      }
      if (i) g.indices.push(p - 2, p - 1, p, p - 1, p + 1, p)
    }
  }
  return g
}
