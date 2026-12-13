// SPDX-License-Identifier: GPL-3.0-only
import * as T from 'three'
import { boxFold } from '../vendor/paperkit-3d.js'
import {
  add,
  type Studio,
  type Point,
  type Brush,
  type Print,
  bulbs,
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
  print,
  rect,
  red,
  star,
} from './art.ts'
import { panelWidth } from './crease.ts'
import { Binding } from './binding.ts'
import { ease, random, treeGlow } from './time.ts'

function sky(s: Studio, side: number, final: boolean) {
  const rng = random(51 + side)
  const silhouette: Point[] = [
    [-50, 0],
    [50, 0],
  ]
  for (let j = 0; j <= 50; j++) {
    const x = 50 - 2 * j
    silhouette.push([x, 74 + 23 * Math.sin(Math.PI * (j / 50) ** (side === -1 ? 0.57 : 1.8))])
  }
  return s.cut(silhouette, panelWidth, 6.4, final ? '#283763' : '#173359', (g, l) => {
    for (let j = 0; j < 135; j++) {
      const x = rng() * 100 - 50,
        y = rng() * 85 + 9,
        r = j % 7 === 1 ? 1.6 + rng() * 1.2 : 0.22 + rng() * 0.44
      poly(g, j % 3 ? cream : gold, star(x, y, r, 4, 0.31))
      dot(l, '#fff', x, y, r * 0.39)
    }
    for (let j = 0; j < 3; j++) {
      const points: Point[] = [
        [-55, -1],
        [55, -1],
      ]
      for (let k = 0; k <= 50; k++)
        points.push([50 - k * 2, 48 - 10 * j + 8 * Math.sin(k * 0.12 + j * 2) + Math.cos(k * 0.24) * 4])
      paperLayer(g, ['#344973', '#526d95', '#6f94ad'][j], points)
    }
  })
}
function mountain(s: Studio, w: number, h: number, k: number) {
  const x = k % 2 ? -6 : 8
  return s.cut(
    [
      [-50, 0],
      [-29, 44],
      [x - 17, 70],
      [x - 3, 98],
      [x + 1, 100],
      [x + 5, 96],
      [30, 46],
      [36, 40],
      [50, 0],
    ],
    w,
    h,
    k % 2 ? '#4d7a9f' : '#678eb1',
    (g) => {
      poly(g, '#3c567c', [
        [x, 99],
        [53, 0],
        [6, 0],
        [x - 6, 38],
      ])
      for (let i = -2; i <= 2; i++)
        poly(g, '#94b9d1', [
          [x + i * 4, 66],
          [i * 18, 5],
          [i * 14, 13],
        ])
      paperLayer(g, ice, [
        [-33, 54],
        [x, 107],
        [39, 45],
        [23, 57],
        [17, 50],
        [x, 70],
        [-6, 57],
        [-12, 61],
        [-25, 44],
      ])
      poly(g, '#bad4e5', [
        [x, 99],
        [31, 51],
        [x + 4, 71],
        [x - 3, 62],
      ])
    },
  )
}
function pane(g: Brush, l: Brush, x: number, y: number, w: number, h: number) {
  rect(g, ink, x - 2, y - 3, w + 4, h + 6)
  rect(g, gold, x, y, w, h)
  for (let i = 0; i < 2; i++)
    for (let j = 0; j < 2; j++) {
      const a = x + 1 + (i * w) / 2,
        b = y + 1 + (j * h) / 2
      rect(g, cream, a, b, w / 2 - 2, h / 2 - 2)
      rect(l, '#fff', a, b, w / 2 - 2, h / 2 - 2)
    }
  rect(g, cream, x - 3, y - 5, w + 6, 4)
}
function house(s: Studio, w: number, h: number, k: number) {
  const d = w * 0.48,
    roofH = w * 0.28
  const c = ['#b23d37', '#155659', '#c8863d', '#285679', '#ae5141'][k % 5]
  const wall = (p: Print, front: boolean) => {
    p.fill(c)
    print(p, p.box.w, p.box.h, (g, l) => {
      for (let j = 0; j < 11; j++) {
        line(g, '#3e202b4d', 1.9, [-50, j * 10], [50, j * 10])
        for (let x = -50 + (j % 2) * 12; x < 50; x += 25)
          line(g, '#f1b67c69', 1.1, [x, j * 10], [x, j * 10 + 10])
      }
      if (front) {
        rect(g, cream, -13, 0, 26, 56)
        rect(g, pine, -10, 0, 20, 54)
        dot(g, gold, 6, 22, 2.4)
        for (const x of [-36, 18]) pane(g, l, x, 22, 18, 30)
        if (h > w * 0.6) for (const x of [-36, -9, 18]) pane(g, l, x, 65, 18, 23)
        else bulbs(g, -49, 93, 98, 15, 15)
        dot(g, '#123c33', 0, 51, 10)
        dot(g, '#83ad6e', 0, 51, 7)
        dot(g, pine, 0, 51, 4)
        dot(g, red, 0, 44, 4)
      } else pane(g, l, -16, 17, 32, 27)
      rect(g, cream, -50, 0, 100, 3)
      for (const x of [-49, 46]) rect(g, cream, x, 0, 3, 99)
    })
  }
  const home = boxFold({
    paper: s.paper,
    seed: s.seed++,
    w,
    d,
    wallH: h,
    roofH,
    overhang: w * 0.056,
    thickness: 0.036,
    edgeWidth: 0.032,
    print: { pxPerUnit: 84 },
    paints: {
      front: (p) => wall(p, true),
      gable: (p) => wall(p, false),
      roof: (p) => {
        p.fill('#85323a')
        print(p, p.box.w, p.box.h, (g) => {
          for (let j = 0; j < 4; j++)
            for (let x = -55 + (j % 2) * 6; x < 55; x += 12) dot(g, '#b44437', x, j * 19 + 16, 5.8, 15)
          const bank: Point[] = [
            [-60, 110],
            [60, 110],
          ]
          for (let j = 0; j <= 50; j++)
            bank.push([50 - j * 2, 22 + 7 * Math.sin(j * 0.6 + k) + 4 * Math.sin(j * 1.7)])
          paperLayer(g, ice, bank, 2)
          for (let j = 0; j < 5; j++) dot(g, '#abcbdc', j * 21 - 43, 48 + Math.sin(j + k) * 9, 5, 3)
        })
      },
    },
  })
  const stack = s.cut(
    [
      [-32, 0],
      [32, 0],
      [32, 74],
      [46, 74],
      [46, 100],
      [-46, 100],
      [-46, 74],
      [-32, 74],
    ],
    w * 0.17,
    w * 0.26,
    '#983832',
    (g) => {
      rect(g, ice, -50, 83, 100, 17)
      for (let j = 1; j < 5; j++) rect(g, '#602534', -40, j * 16, 80, 3)
    },
  )
  add(home.userData.ridge, stack, w * (k % 2 ? 0.27 : -0.25))
  return home
}
function tower(s: Studio) {
  return s.cut(
    [
      [-35, 0],
      [35, 0],
      [35, 64],
      [50, 64],
      [11, 94],
      [0, 100],
      [-11, 94],
      [-50, 64],
      [-35, 64],
    ],
    2.15,
    5.2,
    '#d19254',
    (g, l) => {
      for (let i = 0; i < 11; i++) rect(g, '#ad623d', -38, 6 * i, 76, 0.8)
      rect(g, red, -50, 63, 100, 37)
      for (let i = 0; i < 4; i++) rect(g, gold, -50, 66 + 8 * i, 100, 1.3)
      rect(g, ice, -50, 62, 100, 4)
      dot(g, ink, 0, 49, 28, 11.6)
      dot(g, gold, 0, 49, 25, 10.3)
      dot(g, cream, 0, 49, 22, 9.1)
      dot(l, '#666', 0, 49, 22, 9.1)
      line(g, ink, 3, [0, 56], [0, 49], [-10, 53])
      pane(g, l, -13, 12, 26, 17)
    },
  )
}
export function gift(s: Studio, w: number, k: number) {
  const c = [red, pine, '#e59336', '#3f6992'][k % 4]
  const ribbon = k % 2 ? red : cream
  return s.cut(
    [
      [-44, 0],
      [44, 0],
      [44, 59],
      [50, 59],
      [50, 78],
      [30, 78],
      [35, 96],
      [15, 100],
      [0, 83],
      [-13, 100],
      [-35, 96],
      [-28, 78],
      [-50, 78],
      [-50, 59],
      [-44, 59],
    ],
    w,
    w * 0.94,
    c,
    (g) => {
      for (let i = 0; i < 5; i++)
        for (let j = 0; j < 3; j++) poly(g, gold, star(i * 17 - 34, j * 16 + 13, 4, 4))
      rect(g, '#4b162869', -45, 53, 90, 7)
      rect(g, ribbon, -8, 0, 16, 100)
      rect(g, ribbon, -40, 78, 80, 23)
      for (const x of [-19, 19]) dot(g, c, x, 88, 9, 5)
      dot(g, gold, 0, 81, 9)
    },
  )
}
function lamp(s: Studio) {
  return s.cut(
    [
      [-27, 0],
      [27, 0],
      [12, 13],
      [9, 57],
      [31, 60],
      [43, 86],
      [50, 86],
      [0, 100],
      [-50, 86],
      [-43, 86],
      [-31, 60],
      [-9, 57],
      [-12, 13],
    ],
    0.83,
    2.32,
    ink,
    (g, l) => {
      rect(g, gold, -5, 2, 4, 61)
      rect(g, gold, -34, 54, 68, 6)
      for (const x of [-28, 4]) {
        rect(g, gold, x, 63, 24, 20)
        rect(l, cream, x, 63, 24, 20)
      }
      rect(g, ice, -50, 88, 100, 5)
    },
    false,
    2.3,
  )
}
function snowman(s: Studio) {
  return s.cut(
    [
      [-26, 0],
      [26, 0],
      [46, 10],
      [50, 27],
      [42, 43],
      [24, 52],
      [37, 64],
      [34, 76],
      [47, 78],
      [47, 82],
      [23, 82],
      [23, 100],
      [-25, 100],
      [-25, 82],
      [-46, 82],
      [-46, 78],
      [-32, 76],
      [-36, 64],
      [-25, 53],
      [-43, 43],
      [-50, 25],
      [-46, 11],
    ],
    1.08,
    1.94,
    ice,
    (g) => {
      rect(g, ink, -50, 77, 100, 23)
      rect(g, red, -30, 83, 58, 5)
      for (const x of [-16, 10]) dot(g, ink, x, 70, 4.1, 2.4)
      poly(g, '#dc6525', [
        [0, 67],
        [29, 62],
        [0, 61],
      ])
      for (let i = 0; i < 3; i++) dot(g, ink, 0, 14 + i * 11, 4.6, 2.7)
      rect(g, red, -39, 46, 78, 10)
      rect(g, red, 14, 24, 13, 26)
      rect(g, gold, 14, 27, 13, 3)
    },
  )
}
export function village(book: Binding, s: Studio, i: number) {
  const final = i === 3,
    flying = i === 1
  const plant = (model: T.Object3D, x: number, z: number, yaw = 0) => book.mount(i, model, x, z, yaw)
  const wings = [new T.Group(), new T.Group()]
  for (const side of [-1, 1]) {
    const wing = wings[side === -1 ? 0 : 1]
    add(wing, sky(s, side, final), (side * panelWidth) / 2)
    for (let j = 0; j < 3; j++)
      add(
        wing,
        mountain(s, 3.62 + (j % 2), [3.8, 3.65, 3.2][j] - (flying ? 0.64 : 0), j + i),
        side * (1.9 + 2.53 * j),
        0,
        0.14 + j * 0.12,
      )
  }
  const moon = s.cut(
    oval(0, 50, 50),
    2.56,
    2.56,
    '#ffdc84',
    (g, l) => {
      dot(g, cream, 0, 50, 45)
      dot(l, '#ddd', 0, 50, 48)
      for (const [x, y, r] of [
        [-20, 29, 8],
        [-26, 47, 4],
        [27, 67, 6],
      ])
        dot(g, '#ecbf70', x, y, r)
    },
    false,
    0.64,
  )
  add(wings[final ? 0 : 1], moon, final ? -4.9 : 4.9, 3.56, 0.066)
  book.backdrop(i, -1, wings[0])
  book.backdrop(i, 1, wings[1])
  if (!flying && !final) plant(tower(s), -1.61, -2.34)
  const homes = final
    ? [
        [-6.8, -0.7, 3.1, 2.2],
        [5.9, -1.2, 3.4, 2.45],
      ]
    : flying
      ? [
          [-7, 0.6, 2.6, 1.62],
          [-3.4, 1.4, 3, 1.6],
          [1.86, 1.26, 3.1, 1.75],
          [6.15, 0.2, 3.45, 1.98],
        ]
      : [
          [-6.3, -0.54, 3.27, 2.43],
          [3.4, 0.5, 4.45, 2.75],
          [7.62, -1.77, 2.15, 2.12],
        ]
  homes.forEach(([x, z, w, h], j) => plant(house(s, w, h, i + 2 * j), x, z, -Math.sign(x) * 0.19))
  const rng = random(i + 35)
  for (const side of [-1, 1]) {
    for (const [j, [x, z, h]] of [
      [8.2, -2.6, 4.38],
      [5, -2.4, 3.86],
      [3.2, -2.58, 3.35],
      [8.84, 0.72, 3.7],
      [7.35, 2.27, 2.52],
      [8.56, 3.67, 2.02],
      [5.72, 3.71, 1.37],
      [6.51, 3.1, 1.46],
      [3.65, 4.1, 1],
    ].entries()) {
      if (!flying && !final && side === 1 && j === 0) continue
      plant(
        fir(s, h * (0.91 + rng() * 0.2) * (flying ? 0.68 : 1), j + i),
        x * side,
        z + 0.35 * rng(),
        side * (0.32 + 0.26 * rng()),
      )
    }
    for (let j = 0; j < 3; j++) {
      const bank = s.cut(
        [
          [-50, 0],
          [-46, 32],
          [-33, 68],
          [-14, 80],
          [10, 100],
          [31, 86],
          [44, 48],
          [50, 0],
        ],
        2 + j * 0.34,
        0.63 + rng() * 0.24,
        ice,
        (g) => {
          paperLayer(g, '#bfd6e1', [
            [-55, 0],
            [-42, 58],
            [-21, 32],
            [4, 43],
            [50, 13],
            [54, -8],
          ])
        },
      )
      plant(bank, (8 - j * 1.8) * side, 4.84 - j * 0.2)
    }
    if (!final) {
      const fence = s.cut(
        [
          [-50, 0],
          [50, 0],
          [50, 81],
          [42, 100],
          [35, 80],
          [-35, 80],
          [-42, 100],
          [-50, 81],
        ],
        2,
        0.8,
        '#793538',
        (g) => {
          for (let x = -48; x < 50; x += 21) rect(g, '#b15d39', x, 0, 13, 85)
          for (const y of [17, 68]) rect(g, '#ede2ce', -50, y, 100, 9)
        },
      )
      plant(fence, side * 4.67, 2.81, side * 0.24)
    }
    plant(lamp(s), side * (final ? 4.5 : 3.16), final ? 2.09 : 2.93)
  }
  if (final) {
    const tree = fir(s, 5.95, 1, true)
    add(
      tree,
      s.cut(star(0, 50, 50), 1.22, 1.22, gold, (g, l) => {
        poly(g, cream, star(0, 50, 36))
        poly(l, '#fff', star(0, 50, 42))
      }),
      0,
      5.7,
      0.052,
    )
    book.mount(
      i,
      tree,
      -0.34,
      -0.15,
      0.38,
      (_, t) => {
        tree.traverse((o) =>
          o.userData.setGlow?.(ease(treeGlow.start, treeGlow.full, t) * (1.92 + 0.54 * Math.sin(3 * t))),
        )
      },
      0.38,
    )
    for (let j = 0; j < 7; j++)
      plant(gift(s, 0.7 + rng() * 0.68, j), j - 3.25, 2 + rng() * 1.25, (rng() - 0.5) * 0.65)
  }
  plant(snowman(s), final ? 3.04 : -2.24, final ? 1.72 : 1.88)
}
