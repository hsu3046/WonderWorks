// SPDX-License-Identifier: GPL-3.0-only
import * as T from 'three'
import {
  type Brush,
  type Studio,
  add,
  cream,
  dot,
  gold,
  ice,
  ink,
  line,
  oval,
  path,
  pine,
  poly,
  rect,
  red,
  star,
  tau,
} from './art.ts'
import { leafAngle, random, rise, turns, clamp, ease, stackY, opening } from './time.ts'

import { vFold } from './crease.ts'

function texture(s: Studio, w: number, h: number, paint: (g: Brush) => void) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d')!
  g.save()
  paint(g)
  g.restore()
  g.globalCompositeOperation = 'multiply'
  g.fillStyle = g.createPattern(s.paper.sheet, 'repeat')!
  g.fillRect(0, 0, w, h)
  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 8
  return new T.MeshLambertMaterial({ map })
}
function plane(parent: T.Object3D, mat: T.Material, w: number, h: number, x: number, y: number, z: number) {
  const m = new T.Mesh(new T.PlaneGeometry(w, h), mat)
  m.rotation.x = -Math.PI / 2
  m.receiveShadow = true
  add(parent, m, x, y, z)
}
function sprig(g: Brush, x: number, y: number, a: number, len: number, seed: number) {
  const rand = random(seed)
  g.save()
  g.translate(x, y)
  g.rotate(a)
  line(g, '#855932', len * 0.028, [0, 0], [len, 0])
  for (let i = 0; i < 26; i++)
    for (const sign of [-1, 1]) {
      const t = i / 26,
        b = len * t,
        r = (0.86 + rand() * 0.3) * len * (1.15 - t)
      poly(g, ['#1a4b40', '#296850', '#438062', '#82a169'][Math.floor(rand() * 4)], [
        [b, 0],
        [b + 0.2 * r, sign * r * (0.1 + 0.12 * rand())],
        [b + 0.07 * r, sign * 0.015 * r],
      ])
    }
  g.restore()
}
function foil(g: Brush, x: number, y: number, a: number) {
  for (let j = 0; j < 3; j++) {
    g.save()
    g.translate(x, y)
    g.rotate(a + (j - 1) * 0.82)
    poly(g, j === 1 ? '#f6d180' : '#cd953e', [
      [0, 0],
      [25, 13],
      [39, 36],
      [57, 23],
      [86, 24],
      [100, 11],
      [138, 0],
      [100, -11],
      [86, -24],
      [57, -23],
      [39, -36],
      [25, -13],
    ])
    line(g, '#74242b', 3, [0, 0], [102, 0])
    g.restore()
  }
  for (const [u, v] of [
    [-12, -12],
    [18, -7],
    [0, 16],
  ]) {
    dot(g, '#85212c', x + u, y + v, 19)
    dot(g, cream, x + u, y + v, 15)
    dot(g, '#b14032', x + u, y + v, 10)
  }
}
function cover(g: Brush, back: boolean) {
  rect(g, '#8b162a', 0, 0, 1000, 1200)
  const rng = random(1024)
  for (let j = 0; j < 23500; j++)
    rect(g, rng() > 0.5 ? '#3c11251a' : '#f9b16c20', rng() * 1000, rng() * 1200, 2, 3)
  g.shadowColor = '#330919'
  g.shadowOffsetY = 4
  g.shadowBlur = 3
  for (const b of [34, 47, 77]) {
    g.strokeStyle = b === 47 ? cream : gold
    g.lineWidth = b === 47 ? 2 : 6
    g.strokeRect(b, b, 1000 - 2 * b, 1200 - 2 * b)
  }
  for (let i = 0; i < 2; i++)
    for (let j = 0; j < 2; j++) {
      g.save()
      g.translate(1000 * i, 1200 * j)
      g.scale(1 - 2 * i, 1 - 2 * j)
      for (let k = 0; k < 10; k++) {
        poly(g, gold, star(98 + 42 * k, 62, 8, 4))
        poly(g, gold, star(62, 98 + 50 * k, 8, 4))
      }
      foil(g, 115, 115, 0.785)
      g.restore()
    }
  const text = (word: string, y: number, font: string, c = cream) => {
    g.fillStyle = c
    g.textAlign = 'center'
    g.font = font
    g.fillText(word, 500, y, 780)
  }
  if (back) {
    for (let i = 0; i < 22; i++) {
      const a = (i * tau) / 22
      sprig(g, 500 + 320 * Math.sin(a), 560 + 320 * Math.cos(a), -a, 166, i + 7)
    }
    for (let i = 0; i < 7; i++)
      foil(g, 500 + 316 * Math.cos((i * tau) / 7), 560 + 316 * Math.sin((i * tau) / 7), (i * tau) / 7 + 1.5)
    poly(g, gold, star(500, 424, 85, 8, 0.32))
    text('The End', 648, 'italic bold 113px Baskerville, Georgia, serif')
    text('M E R R Y    C H R I S T M A S', 736, 'bold 24px Georgia', gold)
    text('© 2026 AIB Inc.    ·    www.aib.vote', 1032, '27px Georgia', gold)
    return
  }
  poly(g, gold, star(500, 166, 70, 8, 0.27))
  for (const x of [365, 635]) line(g, gold, 4, [x - 52, 166], [x + 52, 166])
  text('The Night', 357, 'bold italic 148px Baskerville, Georgia, serif')
  text('B E F O R E', 440, 'bold 52px Georgia', gold)
  text('Christmas', 583, 'bold 154px Baskerville, Georgia, serif')
  g.save()
  path(g, oval(500, 826, 310, 197, 100))
  g.clip()
  rect(g, '#112f45', 180, 610, 640, 420)
  for (let i = 0; i < 88; i++) poly(g, cream, star(178 + 650 * rng(), 613 + 335 * rng(), 3 + rng() * 9, 4))
  dot(g, gold, 584, 767, 98)
  dot(g, cream, 584, 767, 88)
  for (let k = 0; k < 3; k++) {
    const y = 915 + 42 * k
    dot(g, [ice, '#9bced4', cream][k], k === 1 ? 760 : 350, y, 465, 98)
    for (let j = 0; j < 8; j++) {
      const x = rng() * 635 + 170,
        h = rng() * 155 + 78
      if (x > 400 && x < 640) continue
      for (let t = 0; t < 3; t++) {
        const b = y - 32 - t * h * 0.22,
          r = h * (0.31 - t * 0.055)
        poly(g, [pine, '#1f6261', ink][k], [
          [x - r, b],
          [x, b - h * 0.54],
          [x + r, b],
        ])
      }
    }
  }
  rect(g, red, 410, 849, 181, 94)
  rect(g, ink, 485, 878, 40, 65)
  for (const x of [427, 546]) rect(g, gold, x, 875, 27, 36)
  rect(g, red, 548, 775, 21, 65)
  poly(g, cream, [
    [372, 859],
    [502, 752],
    [628, 859],
  ])
  poly(g, '#a02226', [
    [402, 862],
    [502, 783],
    [599, 862],
  ])
  dot(g, cream, 500, 831, 20)
  dot(g, gold, 500, 831, 14)
  g.restore()
  g.beginPath()
  g.ellipse(500, 826, 310, 197, 0, 0, tau)
  g.strokeStyle = gold
  g.lineWidth = 10
  g.stroke()
  for (const x of [203, 797]) foil(g, x, 937, x < 500 ? -0.96 : 4.1)
  text('A   P O P - U P   S T O R Y', 1081, 'bold 28px Georgia', gold)
}
function page(g: Brush, i: number, left: boolean) {
  const r = random(i + 310)
  rect(g, cream, 0, 0, 1000, 1200)
  g.save()
  if (!left) g.translate(-1000, 0)
  g.strokeStyle = '#b48a4a'
  g.lineWidth = 4
  g.strokeRect(22, 22, 1956, 1156)
  g.beginPath()
  g.roundRect(42, 42, 1916, 1116, 54)
  g.clip()
  rect(g, ['#afc8db', '#91b5d1', '#b86a41', '#b3d0d7'][i], 0, 0, 2000, 1200)
  if (i === 2) {
    for (let n = 0; n < 19; n++) {
      line(g, '#703325', 4, [0, 65 * n], [2000, 65 * n])
      for (let j = 0; j < 6; j++) {
        const x = (n % 2) * 190 + j * 408
        line(g, '#7c3528', 5, [x, 65 * n], [x, 65 * (n + 1)])
        for (let k = 0; k < 9; k++) {
          const y = n * 65 + r() * 65
          line(g, '#e4a96977', 2, [x + r() * 180, y], [x + 193, y + 2], [x + 200 + r() * 190, y])
        }
      }
    }
    for (const [j, c] of [ink, gold, red, cream, '#a3292a', '#db993f', '#25595a'].entries())
      dot(g, c, 970, 798, 733 - j * 19, 315 - j * 17)
    for (let j = 0; j < 29; j++)
      poly(g, gold, star(970 + 557 * Math.cos((j * tau) / 29), 798 + 157 * Math.sin((j * tau) / 29), 25, 4))
    for (let j = 0; j < 4; j++) poly(g, j % 2 ? gold : red, star(970, 798, 146 - j * 27, 8, 0.66))
  } else {
    for (let j = 0; j < 21; j++) {
      const x = r() * 2100
      dot(g, '#f3f6fc50', x, r() * 1140, 80 + r() * 330, 30 + r() * 70)
    }
    for (let j = 0; j < 1040; j++) {
      const x = r() * 2000,
        y = r() * 1200
      if (j % 13 === 1) poly(g, ice, star(x, y, 11, 6, 0.27))
      else dot(g, '#fff9e4aa', x, y, 1 + r() * 4)
    }
    for (let j = 0; j < 26; j++) {
      const y = 1200 - j * 28,
        x = 935 + 240 * Math.sin(y * 0.006 + i) + (j % 2) * 39
      dot(g, '#6993b077', x, y, 12, 19)
      dot(g, '#f1faff', x - 1, y + 6, 10, 15)
    }
  }
  g.restore()
  const gradient = g.createLinearGradient(left ? 1000 : 0, 0, left ? 853 : 147, 0)
  gradient.addColorStop(0, '#2b15297d')
  gradient.addColorStop(0.23, '#51364724')
  gradient.addColorStop(1, '#63456300')
  g.fillStyle = gradient
  g.fillRect(0, 0, 1000, 1200)
}
function table(g: Brush) {
  const r = random(277)
  g.translate(1800, 1800)
  rect(g, '#133737', -1800, -1800, 3600, 3600)
  for (let i = 0; i < 1700; i++) {
    const x = r() * 3600 - 1800,
      y = r() * 2800 - 1400
    poly(g, i % 4 ? '#92a28a48' : '#f3cc7299', star(x, y, r() ** 4 * 12 + 1.4, 4))
  }
  for (const side of [-1, 1])
    for (const top of [-1, 1]) {
      g.save()
      g.scale(side, top)
      g.shadowColor = '#091826bf'
      g.shadowBlur = 13
      g.shadowOffsetY = 10
      for (let i = 0; i < 11; i++) {
        const x = 530 + r() * 1000
        sprig(g, x, 890 + (r() - 0.5) * 140, 3 + r() * 0.95, 250 + r() * 185, 10 + i)
        sprig(g, 1410, 600 - i * 107, 2.6 + r() * 1.5, 245 + r() * 137, 50 + i)
      }
      for (let i = 0; i < 7; i++) {
        const x = 600 + r() * 720,
          y = 710 + r() * 150
        for (let j = 0; j < 3; j++)
          dot(g, j === 1 ? '#c5282d' : '#a41e29', x + Math.sin(j * 2.1) * 19, y + Math.cos(j * 2.1) * 19, 18)
      }
      for (let i = 0; i < 12; i++) {
        const x = 120 + r() * 1260,
          y = 660 + r() * 360
        poly(g, i % 3 ? gold : cream, star(x, y, 18 + r() * 34, i % 2 ? 5 : 8, 0.48))
      }
      g.restore()
    }
}
export type Update = (progress: number, time: number) => void
export class Binding {
  leaves: T.Group[] = []
  updates: ((t: number) => void)[] = []
  private world: T.Scene
  // The two paper surfaces bound the storage pocket of each pop-up.
  private pockets = turns.slice(1).map(() => [new T.Plane(), new T.Plane()])
  private attachPocket(i: number, object: T.Object3D) {
    object.traverse((child) => {
      if (!(child instanceof T.Mesh)) return
      const materials: T.Material[] = Array.isArray(child.material) ? child.material : [child.material]
      for (const mat of materials) {
        mat.clippingPlanes = this.pockets[i]
        mat.clipShadows = true
      }
    })
  }
  constructor(scene: T.Scene, s: Studio) {
    this.world = scene
    plane(scene, texture(s, 3600, 3600, table), 36, 36, 0, -0.96, 0)
    const extension = new T.Mesh(
      new T.PlaneGeometry(250, 250),
      new T.MeshLambertMaterial({ color: '#133737' }),
    )
    extension.rotation.x = -Math.PI / 2
    add(scene, extension, 0, -0.97)
    const board = new T.MeshLambertMaterial({ color: '#8d1c2d' })
    const ends = texture(s, 256, 128, (g) => {
      rect(g, cream, 0, 0, 256, 128)
      for (let y = 0; y < 128; y += 12) rect(g, '#ad8043', 0, y, 256, 4)
    })
    for (let i = 0; i < turns.length; i++) {
      const leaf = new T.Group()
      scene.add(leaf)
      this.leaves.push(leaf)
      const top = new T.Group(),
        bottom = new T.Group()
      bottom.rotation.z = Math.PI
      leaf.add(top, bottom)
      const stock = new T.Mesh(new T.BoxGeometry(10, 0.16, 12), ends)
      stock.castShadow = true
      stock.receiveShadow = true
      add(leaf, stock, 5)
      for (const [side, back] of [
        [top, false],
        [bottom, true],
      ] as const) {
        const sign = back ? -1 : 1
        if (i === (back ? 4 : 0)) {
          const hard = new T.Mesh(new T.BoxGeometry(10.26, 0.165, 12.48), board)
          hard.castShadow = true
          add(side, hard, sign * 5.12, 0.163)
          plane(
            side,
            texture(s, 1200, 1440, (g) => {
              g.scale(1.2, 1.2)
              cover(g, back)
            }),
            10.24,
            12.46,
            sign * 5.12,
            0.248,
            0,
          )
        } else {
          plane(
            side,
            texture(s, 1000, 1200, (g) => page(g, i - Number(!back), back)),
            10,
            12,
            sign * 5,
            0.083,
            0,
          )
        }
      }
      leaf.userData = { top, bottom }
    }
  }
  backdrop(i: number, side: number, panel: T.Group) {
    this.attachPocket(i, panel)
    const layers = panel.children.map((obj) => obj.position.z)
    this.world.add(panel)
    panel.matrixAutoUpdate = false
    this.updates.push((t) => {
      const theta = opening(i, t)
      panel.visible = theta > 0
      if (!panel.visible) return
      const a = this.leaves[i],
        b = this.leaves[i + 1]
      panel.children.forEach(
        (part, j) => (part.position.z = layers[j] * (0.09 + 0.91 * ease(1.92, 3.14, theta))),
      )
      panel.matrix.copy(vFold(a.rotation.z, b.rotation.z, side))
      panel.matrix.setPosition(0, 0.086 * Math.sin(theta * 0.5) + (a.position.y + b.position.y) / 2, -3.78)
      panel.matrixWorldNeedsUpdate = true
    })
  }
  mount(
    i: number,
    model: T.Object3D,
    x: number,
    z: number,
    yaw = 0,
    tick?: Update,
    delay?: number,
    rail = false,
  ) {
    const left = x < 0,
      sheet = this.leaves[i + Number(!left)]
    const side: T.Group = left ? sheet.userData.bottom : sheet.userData.top
    const base = new T.Group(),
      hinge = new T.Group()
    base.position.set(x, 0.088, z)
    base.add(hinge)
    hinge.add(model)
    const lag = delay ?? 0.06 + (0.5 - 0.05 * z) * 0.46 + 0.018 * Math.abs(x)
    this.attachPocket(i, model)
    const direction = z < 1.6 ? 1 : -1
    // Measure the folded net, including nested roof panels and the star. A sliding
    // foot brings wide pop-ups back onto their own half before the page lifts.
    base.rotation.y = 0
    model.userData.follow?.(0)
    tick?.(0, 0)
    hinge.rotation.x = (direction * Math.PI) / 2
    base.updateWorldMatrix(true, true)
    const net = new T.Box3().setFromObject(hinge, true)
    const dx = left
      ? Math.max(-9.92 - net.min.x, Math.min(-0.06 - net.max.x, 0))
      : Math.max(0.06 - net.min.x, Math.min(9.92 - net.max.x, 0))
    const dz = Math.max(-5.9 - net.min.z, Math.min(5.9 - net.max.z, 0))
    const span = Math.max(0.1, net.max.z - net.min.z)
    const setback = left ? -(net.max.x + dx) : net.min.x + dx
    const clearance = (setback + 0.14) / span
    const storedSide = side
    const landing: T.Group = this.leaves[i + 1].userData.top
    side.add(base)
    this.updates.push((t) => {
      const p = rise(i, t, lag, clearance, z)
      const arrive = rail && t > turns[i] + 5.4
      const carrier = arrive ? landing : storedSide
      if (base.parent !== carrier) carrier.add(base)
      base.visible = opening(i, t) > 0
      if (!base.visible) return
      // Keep the stacked cutouts above the paper as the page turns.
      const spread = ease(0.32, 0.99, p)
      base.rotation.y = yaw * spread
      base.position.set(
        x + (arrive ? 0 : dx) * (1 - spread),
        0.089 + (1 - clamp(p)) * (0.021 + lag * 0.07),
        z + dz * (1 - spread),
      )
      hinge.rotation.x = direction * (Math.PI / 2 - 0.004) * (1 - p)
      model.userData.follow?.(model.userData.parts ? ease(0.25, 0.95, p) : ease(0.26, 1, p))
      tick?.(p, t - turns[i])
    })
  }
  show(t: number) {
    const angles = turns.map((_, i) => leafAngle(i, t))
    this.leaves.forEach((leaf, i) => {
      leaf.rotation.z = angles[i]
      leaf.position.y = stackY(i, angles)
    })
    this.pockets.forEach((planes, i) => {
      for (const [j, plane] of planes.entries()) {
        const sheet = this.leaves[i + j],
          a = sheet.rotation.z,
          sign = j === 0 ? -1 : 1
        plane.normal.set(-Math.sin(a) * sign, Math.cos(a) * sign, 0)
        plane.constant = -plane.normal.y * sheet.position.y - 0.064
      }
    })
    for (const update of this.updates) update(t)
  }
}
