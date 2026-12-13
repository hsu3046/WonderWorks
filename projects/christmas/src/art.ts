// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three'
import { makeCard, crossCard, type Stock, type Point, type Brush, type Print } from '../vendor/paperkit-3d.js'
export type { Point, Brush, Print }
export const gold = '#f1bc5c',
  cream = '#fff1cf',
  red = '#d83731',
  ink = '#13283f',
  pine = '#135250',
  ice = '#e1eff4'
export const tau = Math.PI * 2
export function oval(x: number, y: number, rx: number, ry = rx, n = 32): Point[] {
  return Array.from({ length: n }, (_, i) => [
    x + rx * Math.cos((i * tau) / n),
    y + ry * Math.sin((i * tau) / n),
  ])
}
export function star(x: number, y: number, r: number, n = 5, inside = 0.46): Point[] {
  return Array.from({ length: n * 2 }, (_, i) => {
    const a = (i * Math.PI) / n,
      d = i % 2 ? r * inside : r
    return [x + Math.sin(a) * d, y + Math.cos(a) * d]
  })
}
export function path(g: Brush, pts: Point[]) {
  g.beginPath()
  for (const [x, y] of pts) g.lineTo(x, y)
}
export function poly(g: Brush, c: string, pts: Point[]) {
  path(g, pts)
  g.closePath()
  g.fillStyle = c
  g.fill()
}
export function line(g: Brush, c: string, w: number, ...pts: Point[]) {
  path(g, pts)
  g.strokeStyle = c
  g.lineWidth = w
  g.lineCap = 'round'
  g.lineJoin = 'round'
  g.stroke()
}
export function dot(g: Brush, c: string, x: number, y: number, r: number, h = r) {
  g.fillStyle = c
  g.beginPath()
  g.ellipse(x, y, r, h, 0, 0, tau)
  g.fill()
}
export function rect(g: Brush, c: string, x: number, y: number, w: number, h: number) {
  g.fillStyle = c
  g.fillRect(x, y, w, h)
}
export function paperLayer(g: Brush, c: string, pts: Point[], d = 1) {
  g.save()
  g.translate(d, -1.6 * d)
  poly(g, '#310d1555', pts)
  g.translate(-d * 1.4, 2.35 * d)
  poly(g, '#fff3d4c4', pts)
  g.translate(0.4 * d, -0.75 * d)
  poly(g, c, pts)
  g.restore()
}
export function bulbs(g: Brush, x: number, y: number, w: number, d: number, n = 9) {
  const drape = Array.from({ length: n }, (_, i): Point => [
    x + (w * i) / (n - 1),
    y - Math.sin((i * Math.PI) / (n - 1)) * d,
  ])
  line(g, '#633423', 1.5, ...drape)
  drape.forEach(([x, y], i) => {
    dot(g, i % 3 === 0 ? red : i % 3 === 1 ? gold : cream, x, y, 2.15)
    dot(g, '#fffbd7', x - 0.5, y + 0.5, 0.8)
  })
}
export type Draw = (g: Brush, glow: Brush) => void
// Draw prints in the same 100-unit coordinate system as their cutting paths.
export function print(p: Print, w: number, h: number, draw: Draw) {
  const { g, box: b } = p

  function place(ctx: Brush) {
    ctx.save()
    ctx.translate(b.x0 + b.w / 2, b.y0)
    ctx.scale(w / 100, h / 100)
  }
  p.glow((light) => {
    place(g)
    place(light)
    draw(g, light)
    g.restore()
    light.restore()
  })
}
export class Studio {
  paper: Stock
  seed = 200
  constructor(stock: Stock) {
    this.paper = stock
  }
  cut(pts: Point[], w: number, h: number, base: string, draw: Draw = () => {}, cross = false, glow = 1.2) {
    const outline: Point[] = pts.map(([x, y]) => [(x * w) / 100, (y * h) / 100])
    const painter = (p: Print) => {
      p.fill(base)
      print(p, w, h, draw)
    }
    const options = {
      paper: this.paper,
      paint: painter,
      seed: this.seed++,
      thickness: Math.min(0.041, h * 0.038),
      edgeWidth: Math.min(0.036, w * 0.038),
      back: 'mirror',
      pxPerUnit: Math.max(56, Math.min(144, 330 / Math.max(w, h))),
      glowColor: '#ffbf50',
      glow,
    }
    return cross ? crossCard(outline, options) : makeCard(outline, options)
  }
}
export function add(parent: T.Object3D, child: T.Object3D, x = 0, y = 0, z = 0) {
  child.position.set(x, y, z)
  parent.add(child)
  return child
}
export const square: Point[] = [
  [-50, 0],
  [50, 0],
  [50, 100],
  [-50, 100],
]
export function fir(s: Studio, h: number, k: number, festive = false) {
  const w = h * (festive ? 0.78 : 0.54 + 0.045 * (k % 4))
  const tiers = festive ? 6 : 4
  const side: Point[] = [
    [6, 0],
    [6, 10],
  ]
  const greens = ['#135354', '#216960', '#24606a', '#214356', '#316758']
  const layers: Point[][] = []
  for (let j = 0; j < tiers; j++) {
    const y = 10 + (j * 76) / tiers,
      r = 49 - (j * 37) / tiers
    const branch: Point[] = [
      [r * 0.64, y + 3],
      [r * 0.76, y],
      [r, y + 2],
      [r * 0.84, y + 6],
      [r * 0.51, y + 76 / tiers + 3],
    ]
    side.push(...branch)
    layers.push([
      ...branch.slice(0, 4),
      [0, j === tiers - 1 ? 100 : y + 34],
      ...branch
        .slice(0, 4)
        .reverse()
        .map(([x, y]): Point => [-x, y]),
    ])
  }
  const outline: Point[] = [...side, [0, 100], ...side.reverse().map(([x, y]): Point => [-x, y])]
  return s.cut(
    outline,
    w,
    h,
    '#713d30',
    (g, l) => {
      line(g, gold, 1.8, [-3, 0], [-3, 14])
      layers.forEach((pts, j) => {
        const [r, y] = pts[2]
        paperLayer(g, greens[(j + k) % 5], pts, 1.2)
        for (let i = -3; i <= 3; i++) line(g, '#9ed4af70', 1.9, [i * r * 0.16, y + 8], [i * r * 0.21, y + 3])
        if (festive) {
          bulbs(g, -r * 0.87, y + 7, r * 1.74, 5, 13 - j * 2)
          for (let i = 0; i < 9 - j; i++) {
            const x = (i / (8 - j) - 0.5) * r * 1.36
            dot(l, '#fff', x, y + 6 - 4 * Math.cos((x / r) * 2), 1.05)
            if (i % 2 === 0) {
              dot(g, i % 4 === 0 ? red : gold, x, y + 10, 2.6, 1.9)
              dot(g, cream, x - 0.7, y + 10.5, 0.83, 0.65)
            }
          }
        } else {
          const a = r * 0.94
          paperLayer(g, '#b2cfdb', [
            [-a, y + 3],
            [-r * 0.2, y + 19],
            [0, y + 25],
            [r * 0.89, y + 3],
            [a * 0.5, y + 5],
            [0, y + 3],
            [-a * 0.3, y + 7],
          ])
          paperLayer(
            g,
            ice,
            [
              [-a, y + 4],
              [0, y + 24],
              [a * 0.87, y + 5],
              [a * 0.42, y + 7],
              [a * 0.2, y + 5],
              [-a * 0.21, y + 9],
              [-a * 0.54, y + 5],
            ],
            0.65,
          )
        }
      })
    },
    true,
  )
}
