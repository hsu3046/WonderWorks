// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three'
import {
  add,
  cream,
  dot,
  gold,
  line,
  paperLayer,
  pine,
  poly,
  rect,
  square,
  star,
  type Point,
  type Studio,
} from './art.ts'
import { ease } from './time.ts'

const depth = 1.69,
  seatHeight = 1.04
const rightAngle = Math.PI / 2
const velvet = '#b72335',
  wine = '#86182e',
  piping = '#f8c980'
const arch: Point[] = [
  [-50, 0],
  [50, 0],
  [50, 76],
  [47, 87],
  [39, 95],
  [23, 99],
  [0, 100],
  [-23, 99],
  [-39, 95],
  [-47, 87],
  [-50, 76],
]
const bevel: Point[] = [
  [-45, 0],
  [45, 0],
  [50, 9],
  [50, 91],
  [45, 100],
  [-45, 100],
  [-50, 91],
  [-50, 9],
]

// The front rail stays on the page. Each lid swings down from the rail,
// driving the backrest away by exactly its horizontal projection.
export function sofa(s: Studio) {
  const frame = new T.Group(),
    back = new T.Group()
  frame.add(back)
  const lids: T.Group[] = [],
    cheeks: { hinge: T.Group; side: number }[] = []
  const seatWidth = 2.39,
    armX = 1.545,
    armWidth = 0.7
  add(
    back,
    s.cut(arch, 3.77, 3.28, wine, (g) => {
      line(g, piping, 0.83, ...arch.slice(2).map(([x, y]): Point => [0.967 * x, 0.978 * y]))
      for (let i = -2; i <= 2; i++) {
        for (let j = 0; j < 2; j++) {
          const x = i * 15 + (j ? 0 : 5),
            y = 58 + j * 19
          line(g, '#721728', 0.81, [x - 3, y - 3], [x + 3, y + 3])
          line(g, '#721728', 0.81, [x - 3, y + 3], [x + 3, y - 3])
          dot(g, '#591727', x, y - 0.8, 1.85)
          dot(g, gold, x, y, 1.49)
          dot(g, cream, x - 0.36, y + 0.34, 0.58)
        }
      }
    }),
  )
  // Front rail, wooden feet and two separately creased seat pads.
  for (const side of [-1, 1]) {
    add(
      frame,
      s.cut(
        [
          [-28, 0],
          [28, 0],
          [49, 100],
          [-49, 100],
        ],
        0.43,
        0.32,
        '#69332b',
        (g) => rect(g, gold, -45, 63, 90, 12),
      ),
      side * armX,
      0,
      -0.03,
    )
  }
  add(
    frame,
    s.cut(square, 3.56, 0.49, wine, (g) => {
      rect(g, piping, -50, 19, 100, 5)
      rect(g, '#67142a', -50, 78, 100, 22)
    }),
    0,
    0.27,
  )
  for (const side of [-1, 1]) {
    const x = (side * seatWidth) / 4
    add(
      frame,
      s.cut(bevel, seatWidth / 2, 0.37, velvet, (g) => {
        line(g, piping, 3.8, [-44, 86], [44, 86])
        rect(g, '#901d2d', -50, 0, 100, 14)
      }),
      x,
      seatHeight - 0.37,
      0.025,
    )
    const deck = new T.Group()
    add(frame, deck, x, seatHeight, 0)
    add(
      deck,
      s.cut(square, seatWidth / 2, depth, '#dc4840', (g) => {
        line(g, '#ffa568', 1.4, [-46, 98], [-46, 5], [46, 5], [46, 98])
        rect(g, '#99202b', -50, 93, 100, 7)
      }),
    )
    lids.push(deck)
  }

  // Arm caps and three strips of scored paper form the curved bolsters.
  const flaps: { pivot: T.Group; side: number }[] = []
  for (const side of [-1, 1]) {
    const x = side * armX
    const end: Point[] = [
      [-45, 0],
      [45, 0],
      [50, 7],
      [50, 88],
      [28, 100],
      [-28, 100],
      [-50, 88],
      [-50, 7],
    ]
    add(
      frame,
      s.cut(end, armWidth, 1.63, '#c43238', (g) => {
        line(g, piping, 2.45, ...[...end, end[0]].map(([a, b]): Point => [a * 0.84, 4 + 0.92 * b]))
        dot(g, wine, 0, 79, 18, 7.8)
        dot(g, gold, 0, 79, 8, 3.5)
      }),
      x,
      0.24,
      0.055,
    )
    const lid = new T.Group()
    add(frame, lid, x, 1.87, 0)
    add(lid, s.cut(square, 0.392, depth, '#e45045'))
    for (const d of [-1, 1]) {
      const pivot = new T.Group()
      add(lid, pivot, d * 0.196)
      add(pivot, s.cut(square, Math.hypot(0.154, 0.196), depth, velvet), d * 0.5 * Math.hypot(0.154, 0.196))
      flaps.push({ pivot, side: d })
    }
    lids.push(lid)
    // Each side swings inward behind the fascia when the paper nest closes.
    for (const inner of [false, true]) {
      const pivot = new T.Group()
      const y = inner ? seatHeight : 0.24
      add(frame, pivot, x + side * (inner ? -0.349 : 0.349), y, inner ? -0.05 : 0)
      add(
        pivot,
        s.cut(square, depth, 1.674 - y, inner ? '#9e1c2e' : '#ad2937', (g) => {
          if (!inner) rect(g, piping, -50, 6, 100, 1.8)
        }),
        (-side * depth) / 2,
      )
      cheeks.push({ hinge: pivot, side })
    }
  }

  // The star cushion leans against the back, with a folded gusset at its base.
  const pillow = new T.Group()
  add(back, pillow, -0.42, seatHeight + 0.12)
  const pillowFace: Point[] = [
    [-42, 0],
    [42, 0],
    [49, 8],
    [47, 48],
    [50, 93],
    [43, 100],
    [-43, 100],
    [-50, 93],
    [-47, 48],
    [-49, 8],
  ]
  add(
    pillow,
    s.cut(pillowFace, 1.16, 1.14, pine, (g) => {
      line(g, piping, 1.7, ...[...pillowFace, pillowFace[0]].map(([a, b]): Point => [a * 0.91, 4 + 0.92 * b]))
      paperLayer(g, cream, star(0, 50, 34, 8, 0.46), 0.88)
      poly(g, gold, star(0, 50, 11, 4))
    }),
  )
  const gusset = new T.Group()
  add(back, gusset, -0.42, seatHeight + 0.1)
  add(gusset, s.cut(square, 1, 0.54, '#123e3d'))

  frame.userData.follow = (p: number) => {
    const angle = rightAngle * p
    back.position.z = -depth * Math.sin(angle) - 0.065
    for (const lid of lids) lid.rotation.x = -angle
    for (const { hinge, side } of cheeks) hinge.rotation.y = -side * angle
    for (const { pivot, side } of flaps) pivot.rotation.y = side * Math.atan2(0.196, 0.154) * ease(0.42, 1, p)
    const lift = ease(0.72, 1, p)
    pillow.rotation.set(-0.29 * lift, 0.13 * lift, 0.16 * lift)
    pillow.position.z = 0.05 + 0.5 * lift
    gusset.rotation.x = rightAngle * lift
    gusset.rotation.z = 0.16 * lift
  }
  return frame
}
