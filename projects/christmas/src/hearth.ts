// SPDX-License-Identifier: GPL-3.0-only
import * as T from 'three'
import {
  type Studio,
  type Point,
  add,
  cream,
  dot,
  fir,
  gold,
  ice,
  ink,
  line,
  oval,
  paperLayer,
  pine,
  poly,
  rect,
  red,
  star,
  tau,
} from './art.ts'
import { sofa } from './sofa.ts'
import { gift } from './village.ts'
import { panelWidth } from './crease.ts'
import { Binding } from './binding.ts'
import { santa } from './santa.ts'
import { ease, random } from './time.ts'

function wall(s: Studio, side: number) {
  const rng = random(933)
  return s.cut(
    [
      [-50, 0],
      [50, 0],
      [50, 92],
      [46, 100],
      [-46, 100],
      [-50, 92],
    ],
    panelWidth,
    6.65,
    '#1d5552',
    (g, l) => {
      for (let j = 0; j < 12; j++) {
        const x = j * 9 - 49
        line(g, '#387769', 0.85, [x, 0], [x, 100])
        for (let k = 0; k < 10; k++) poly(g, '#c0ac6a', star(x, 6 + k * 11, 1.75, 4))
      }
      rect(g, '#71332a', -50, 0, 100, 26)
      for (let j = 0; j < 9; j++) {
        rect(g, '#a15234', j * 12 - 49, 3, 10, 19)
        rect(g, '#592923', j * 12 - 48, 5, 8, 15)
      }
      for (const y of [1, 24, 96]) rect(g, gold, -50, y, 100, 1.7)
      const cx = side * 10
      rect(g, cream, cx - 19, 30, 38, 57)
      rect(g, ink, cx - 17, 33, 34, 51)
      if (side === 1) dot(g, cream, cx + 6, 70, 5.1, 7.6)
      for (let j = 0; j < 66; j++) dot(g, ice, cx + 30 * rng() - 15, 36 + rng() * 45, 0.45, 0.68)
      for (const x of [-15, -4, 8, 13])
        poly(g, '#6696b1', [
          [cx + x - 7, 33],
          [cx + x, 51 + rng() * 12],
          [cx + x + 6, 33],
        ])
      rect(g, cream, cx - 1, 32, 2, 54)
      rect(g, cream, cx - 17, 58, 34, 2)
      for (const d of [-1, 1]) {
        paperLayer(g, '#b72333', [
          [cx + d * 25, 89],
          [cx + d * 7, 89],
          [cx + d * 17, 49],
          [cx + d * 13, 29],
          [cx + d * 24, 27],
        ])
        rect(g, gold, cx + d * 20 - 4, 48, 8, 3)
      }
      for (let j = 0; j < 32; j++) {
        const x = j * 3.21 - 50,
          y = 92 - 6 * Math.abs(Math.sin(x * 0.065))
        dot(g, pine, x, y, 3.9, 5)
        dot(g, j % 2 ? red : gold, x, y, 1.13, 1.61)
        if (j % 3 === 0) dot(l, cream, x, y, 0.79, 1.22)
      }
    },
  )
}
function stocking(s: Studio, k: number) {
  return s.cut(
    [
      [-45, 0],
      [15, 0],
      [32, 12],
      [36, 77],
      [45, 77],
      [45, 99],
      [-23, 99],
      [-23, 77],
      [-15, 77],
      [-18, 38],
      [-39, 36],
      [-50, 24],
    ],
    0.84,
    1.44,
    k % 2 ? pine : red,
    (g) => {
      rect(g, cream, -40, 77, 89, 23)
      rect(g, cream, -50, 0, 23, 43)
      dot(g, gold, 34, 13, 18)
      poly(g, cream, star(9, 51, 15))
      rect(g, gold, -20, 67, 60, 5)
    },
  )
}
export function hearth(b: Binding, s: Studio) {
  const put = (model: T.Object3D, x: number, z: number, yaw = 0) => b.mount(2, model, x, z, yaw)
  for (const d of [-1, 1]) {
    const panel = new T.Group()
    add(panel, wall(s, d), (d * panelWidth) / 2)
    b.backdrop(2, d, panel)
  }
  const fire = new T.Group()
  const bricks = s.cut(
    [
      [-44, 0],
      [44, 0],
      [44, 79],
      [50, 79],
      [50, 94],
      [44, 100],
      [-44, 100],
      [-50, 94],
      [-50, 79],
      [-44, 79],
    ],
    5.43,
    4.1,
    '#ad4731',
    (g) => {
      for (let i = 0; i < 10; i++) {
        rect(g, '#df8662', -50, i * 9, 100, 1.25)
        for (let x = -44 + (i % 2) * 8; x < 44; x += 16) rect(g, '#df8662', x, i * 9, 1, 9)
      }
      rect(g, '#f2a456', -50, 83, 100, 17)
      rect(g, '#6f2822', -50, 76, 100, 8)
      rect(g, gold, -50, 77, 100, 3)
      dot(g, '#6f2e27', 0, 32, 33, 36)
      rect(g, '#6f2e27', -33, 0, 66, 34)
      dot(g, '#26192a', 0, 31, 27, 29)
      rect(g, '#26192a', -27, 0, 54, 32)
      for (let j = 0; j < 18; j++) {
        dot(g, pine, j * 5.6 - 48, 92 - Math.sin(j * 1.2) * 3, 5.5, 5)
        dot(g, j % 2 ? red : cream, j * 5.6 - 48, 90, 1.6, 2)
      }
    },
  )
  add(fire, bricks)
  const clock = s.cut(oval(0, 50, 49), 1.77, 1.77, gold, (g) => {
    dot(g, ink, 0, 50, 45)
    dot(g, cream, 0, 50, 39)
    for (let j = 0; j < 12; j++)
      dot(g, ink, 33 * Math.sin((tau * j) / 12), 50 + 33 * Math.cos((tau * j) / 12), 2)
    line(g, ink, 4, [0, 79], [0, 50], [-9, 69])
  })
  add(fire, clock, 0, 4.23, 0.033)
  for (let j = 0; j < 3; j++)
    add(fire, stocking(s, j), j * 1.44 - 1.39, 2.12, 0.1 + j * 0.01).rotation.z = 0.14
  const flames = Array.from({ length: 5 }, (_, j) => {
    const shape: Point[] = [
      [-10, 0],
      [-40, 13],
      [-49, 38],
      [-25, 61],
      [-13, 98],
      [7, 86],
      [21, 51],
      [37, 66],
      [48, 26],
      [29, 7],
    ]
    const flame = s.cut(
      shape,
      0.82,
      j === 2 ? 2.01 : 1.22,
      red,
      (g, l) => {
        poly(g, gold, [
          [-33, 5],
          [-37, 38],
          [-8, 76],
          [32, 24],
          [19, 0],
        ])
        poly(l, '#fff3a2', [
          [-33, 5],
          [-37, 38],
          [-8, 76],
          [32, 24],
          [19, 0],
        ])
      },
      false,
      2.2,
    )
    return add(fire, flame, (j - 2) * 0.41, 0.16, 0.17 + j * 0.047)
  })
  for (let j = 0; j < 3; j++)
    add(
      fire,
      s.cut(oval(0, 50, 50), 1.73, 0.38, '#692b21', (g) => line(g, '#e17542', 8, [-33, 48], [31, 48])),
      (j - 1) * 0.67,
      0.03,
      0.43 + j * 0.045,
    )
  b.mount(2, fire, -0.89, -3.27, 0, (_, t) =>
    flames.forEach((f, j) => (f.rotation.z = 0.176 * Math.sin(t * 6 + j * 1.5))),
  )
  const tree = fir(s, 5.74, 0, true)
  add(tree, s.cut(star(0, 50, 50), 0.94, 0.94, gold), 0, 5.52, 0.09)
  put(tree, 6.49, -1.47, -0.39)
  for (let j = 0; j < 5; j++) put(gift(s, 1.21 - 0.12 * (j % 3), j), 4.8 + j, 1.06 + Math.sin(j * 2) * 0.5)
  const { actor, move } = santa(s)
  b.mount(2, actor, 2.18, 0.06, -0.23, (_, t) => move(t, false))
  const present = gift(s, 1.03, 2)
  b.mount(
    2,
    present,
    0.53,
    1.3,
    0,
    (_, t) => {
      const up = ease(3.12, 4.35, t)
      present.position.y = 1.54 * up * ease(5.94, 4.91, t)
      present.rotation.z = 0.39 * up * ease(6.32, 5.14, t)
    },
    0.93,
  )
  const cat = new T.Group()
  add(
    cat,
    s.cut(oval(0, 50, 50), 2, 1.29, '#cd6a29', (g) => {
      for (let j = 0; j < 4; j++)
        poly(g, '#8e3d25', [
          [j * 19 - 44, 100],
          [j * 19 - 31, 53],
          [j * 19 - 30, 99],
        ])
      dot(g, cream, 2, 16, 38, 14)
    }),
  )
  const face = s.cut(
    [
      [-22, 0],
      [24, 0],
      [47, 27],
      [43, 98],
      [17, 80],
      [-16, 80],
      [-45, 99],
      [-48, 26],
    ],
    1.48,
    1.41,
    '#ec963f',
    (g) => {
      for (const x of [-19, 19]) {
        line(g, ink, 3, [x - 8, 48], [x, 43], [x + 8, 48])
        dot(g, cream, x * 0.51, 28, 13)
      }
      dot(g, '#702838', 0, 34, 5)
    },
  )
  add(cat, face, 0.52, 0.16, 0.09)
  b.mount(2, cat, -2.38, 1.04, 0.22, (_, t) => (face.rotation.z = 0.22 + 0.114 * Math.sin(t * 2)))
  for (const side of [-1, 1])
    for (let j = 0; j < 2; j++) put(gift(s, 1.3 - j * 0.4, j + 2), side * (7.85 - j), 3.25 + j * 0.56)
  put(sofa(s), -5.41, 0.16, 0.52)
}
