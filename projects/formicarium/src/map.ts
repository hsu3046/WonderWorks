// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { BOTTOM, HEIGHT, LEFT, WIDTH, type Point, type Terrain, rooms, nodes, distance } from './world'
import type { Observer } from './view'
import { names, places } from './routes'

export function roomName(p: Point) {
  for (const [name, x, y, tilt] of rooms) {
    const centre = nodes[name],
      c = Math.cos(tilt),
      s = Math.sin(tilt)
    const a = p.x - centre.x,
      b = p.y - centre.y
    if (((a * c + b * s) / x) ** 2 + ((b * c - a * s) / y) ** 2 < 1.07) {
      const extra: Partial<Record<keyof typeof nodes, string>> = {
        silo: '서쪽 곡물창고',
        atrium: '중앙 광장',
        eastHall: '동쪽 채집실',
        cellar: '지하 육아실',
        deep: '깊은 저장실',
        alcove: '밀알방',
        nook: '회향 창고',
      }
      if (extra[name]) return extra[name]!
      return name in names
        ? names[name as keyof typeof names]
        : name === 'store'
          ? '아래층 창고'
          : name === 'cache'
            ? '작은 육아실'
            : name === 'loft'
              ? '채집실'
              : name === 'husk'
                ? '껍질방'
                : '작은 방'
    }
  }
  return p.y > 25 ? '지상 입구' : '연결 통로'
}

const unit = 3
const uv = (p: Point) => [(p.x - LEFT) * unit, (HEIGHT + BOTTOM - p.y) * unit] as const
function layout(terrain: Terrain) {
  const copy = document.createElement('canvas')
  copy.width = WIDTH * unit
  copy.height = HEIGHT * unit
  const g = copy.getContext('2d')!
  const raster = g.createImageData(copy.width, copy.height)
  for (let i = 0; i < raster.data.length; i += 4) {
    const x = LEFT + ((i / 4) % copy.width) / unit,
      y = HEIGHT + BOTTOM - Math.floor(i / (4 * copy.width)) / unit
    const margin = terrain.clearance(x, y)
    if (margin < -0.17 || y > terrain.top(x)) continue
    raster.data.set([254, 234, 194, margin > 0.26 ? 120 : 51], i)
  }
  g.putImageData(raster, 0, 0)
  for (const name of places) {
    const [x, y] = uv(nodes[name])
    g.fillStyle = '#ffe8b2'
    g.beginPath()
    g.arc(x, y, 7, 0, Math.PI * 2)
    g.fill()
  }
  return copy
}
export class Atlas {
  private g: CanvasRenderingContext2D
  private base?: HTMLCanvasElement
  private last = ''
  private lastRoom = ''
  constructor(
    private element: HTMLButtonElement,
    private terrain: Terrain,
    private label: HTMLElement,
  ) {
    this.g = element.querySelector('canvas')!.getContext('2d')!
  }
  toggle(expanded: boolean) {
    this.element.hidden = !expanded
    this.last = ''
  }
  locate(e: MouseEvent) {
    const b = this.element.getBoundingClientRect()
    const p = {
      x: LEFT + (WIDTH * (e.clientX - b.left)) / b.width,
      y: BOTTOM + HEIGHT * (1 - (e.clientY - b.top) / b.height),
    }
    const at = places.find((id) => distance(nodes[id], p) < 7.5)
    return { p, at }
  }
  draw(eye: Observer) {
    const p = eye.pawn
    const next = [p.x.toFixed(2), p.y.toFixed(2), p.yaw.toFixed(3), eye.route.length].join(',')
    if (next === this.last) return
    this.last = next
    const label = eye.mark ? names[eye.mark] : roomName(p)
    // Compare source labels since the gallery can translate the DOM text.
    if (this.lastRoom !== label) {
      this.lastRoom = label
      this.label.textContent = label
    }
    if (this.element.hidden) return
    const g = this.g
    if (!this.base) this.base = layout(this.terrain)
    g.clearRect(0, 0, g.canvas.width, g.canvas.height)
    g.drawImage(this.base, 0, 0)
    g.save()
    const [x, y] = uv(p)
    if (eye.auto) {
      g.beginPath()
      g.moveTo(x, y)
      for (const q of eye.route) g.lineTo(...uv(q))
      g.strokeStyle = '#f8c369'
      g.setLineDash([7, 7])
      g.lineWidth = 4
      g.stroke()
      g.setLineDash([])
      g.beginPath()
      g.arc(...uv(eye.route[eye.route.length - 1]), 11, 0, Math.PI * 2)
      g.stroke()
    }
    g.translate(x, y)
    g.rotate(-p.yaw)
    const beam = g.createLinearGradient(0, 0, 54, 0)
    beam.addColorStop(0, 'rgba(255,195,96,.95)')
    beam.addColorStop(1, 'rgba(255,191,84,.03)')
    g.fillStyle = beam
    g.beginPath()
    g.moveTo(0, 0)
    g.arc(0, 0, 54, -0.94, 0.94)
    g.closePath()
    g.fill()
    g.fillStyle = '#ffbc51'
    g.strokeStyle = '#261a0e'
    g.lineWidth = 4
    g.beginPath()
    g.moveTo(21, 0)
    g.lineTo(-11, -12)
    g.lineTo(-6, 0)
    g.lineTo(-11, 12)
    g.closePath()
    g.stroke()
    g.fill()
    g.restore()
  }
}
