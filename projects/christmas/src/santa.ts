// SPDX-License-Identifier: GPL-3.0-only
import * as T from 'three'
import {
  type Studio,
  type Point,
  add,
  cream,
  dot,
  gold,
  ink,
  line,
  oval,
  paperLayer,
  pine,
  poly,
  rect,
  red,
  star,
} from './art.ts'
import { ease, mix } from './time.ts'
import { Binding } from './binding.ts'
import { gift } from './village.ts'

// Collar, beard, hat and sleeves are separate laminations. The mitten pivots at the shoulder.
export function santa(s: Studio) {
  const actor = new T.Group()
  const boot: Point[] = [
    [-43, 0],
    [46, 0],
    [50, 33],
    [38, 60],
    [16, 68],
    [15, 100],
    [-47, 100],
  ]
  for (const x of [-0.53, 0.53])
    add(
      actor,
      s.cut(boot, 0.97, 0.72, ink, (g) => rect(g, '#50282a', -50, 8, 100, 10)),
      x,
      0,
      0.01,
    )
  const coat = s.cut(
    [
      [-44, 0],
      [45, 0],
      [49, 13],
      [42, 52],
      [32, 83],
      [16, 100],
      [-16, 100],
      [-33, 84],
      [-47, 44],
      [-50, 19],
    ],
    2.58,
    2.2,
    red,
    (g) => {
      rect(g, cream, -50, 0, 100, 12)
      rect(g, cream, -6, 0, 12, 100)
      rect(g, ink, -50, 26, 100, 14)
      rect(g, gold, -11, 23, 22, 20)
      rect(g, ink, -6, 29, 12, 8)
      dot(g, ink, 0, 53, 3)
    },
  )
  add(actor, coat, 0, 0.44, 0.05)
  const hood = new T.Group()
  add(actor, hood, 0.03, 1.82, 0.19)
  add(
    hood,
    s.cut(oval(0, 50, 49, 50), 2.27, 2.14, cream, (g) => {
      dot(g, '#edac82', 0, 54, 42, 36)
      for (const x of [-17, 17]) {
        if (x < 0) {
          dot(g, ink, x, 56, 4, 5)
          dot(g, cream, x - 1, 58, 1.2)
        }
        dot(g, '#df6250', x * 1.55, 44, 8, 5)
        line(g, cream, 5, [x - 6, 65], [x, 68], [x + 6, 67])
      }
    }),
    0,
    0.05,
  )
  const eye = add(
    hood,
    s.cut(oval(0, 50, 50), 0.184, 0.211, ink, (g) => dot(g, cream, -10, 68, 14)),
    0.386,
    1.144,
    0.041,
  )
  const beard: Point[] = [
    [-48, 90],
    [-37, 77],
    [-21, 83],
    [0, 90],
    [20, 83],
    [37, 77],
    [48, 90],
    [50, 59],
    [43, 38],
    [34, 37],
    [27, 18],
    [15, 19],
    [4, 0],
    [-12, 11],
    [-22, 10],
    [-31, 26],
    [-42, 32],
    [-41, 47],
    [-49, 58],
  ]
  add(
    hood,
    s.cut(beard, 2.11, 1.27, '#fff6dd', (g) => {
      dot(g, '#782428', 0, 53, 10, 12)
      rect(g, cream, -12, 56, 24, 10)
      for (const side of [-1, 1]) {
        paperLayer(
          g,
          cream,
          [
            [0, 87],
            [side * 13, 84],
            [side * 33, 59],
            [side * 21, 55],
            [side * 10, 59],
            [0, 72],
          ],
          2,
        )
        line(g, '#edd1aa', 2, [side * 27, 46], [side * 23, 35], [side * 12, 32])
      }
    }),
    0,
    -0.23,
    0.084,
  )
  add(
    hood,
    s.cut(oval(0, 50, 50), 0.47, 0.33, '#e56449', (g) => dot(g, '#ffbe8f', -12, 69, 14)),
    0,
    0.9,
    0.14,
  )
  add(
    hood,
    s.cut(
      [
        [-46, 0],
        [47, 0],
        [48, 21],
        [38, 28],
        [30, 64],
        [11, 96],
        [-12, 99],
        [-34, 85],
        [-55, 46],
        [-46, 37],
        [-24, 49],
        [-36, 22],
        [-47, 21],
      ],
      2.21,
      1.38,
      red,
      (g) => {
        rect(g, cream, -49, 0, 99, 23)
        poly(g, '#a02231', [
          [-54, 37],
          [-19, 75],
          [-33, 22],
        ])
        line(g, '#fa6145', 4, [9, 84], [25, 62], [29, 35])
        poly(g, gold, star(7, 45, 12))
      },
    ),
    0,
    1.53,
    0.16,
  )
  add(hood, s.cut(oval(0, 50, 50), 0.56, 0.56, cream), -1.1, 1.79, 0.21)
  const arms = [-1, 1].map((sign) => {
    const arm = new T.Group()
    add(actor, arm, sign * 1.01, 2.07, 0.11)
    add(
      arm,
      s.cut(
        [
          [-38, 0],
          [38, 0],
          [45, 53],
          [40, 85],
          [22, 100],
          [-22, 100],
          [-42, 85],
          [-45, 29],
        ],
        0.78,
        1.29,
        red,
        (g) => {
          rect(g, cream, -50, 0, 100, 25)
          line(g, '#fb6243', 5, [-32, 32], [-29, 74])
        },
      ),
      0,
      -1.08,
    )
    add(
      arm,
      s.cut(oval(0, 50, 48), 0.64, 0.67, pine, (g) => poly(g, gold, star(0, 52, 20, 5))),
      0,
      -1.56,
      0.021,
    )
    add(arm, s.cut(oval(0, 50, 48), 0.25, 0.36, pine), -0.25 * sign, -1.33, 0.032)
    return arm
  })
  function move(t: number, ride: boolean) {
    eye.rotation.x = 1.46 * ease(3.7, 3.87, t) * ease(4.18, 4.02, t)
    hood.rotation.z = 0.09 * Math.sin(2.1 * t)
    arms[0].rotation.z = ride ? -1.48 : -0.32 - 0.97 * ease(3.1, 4.5, t) * ease(7.6, 6, t)
    arms[1].rotation.z = ride ? 1.41 : 0.38 + ease(4.2, 5.4, t) * (1.96 + 0.32 * Math.sin(6 * t))
  }
  return { actor, move }
}
function deer(s: Studio, k: number) {
  const root = new T.Group(),
    c = k % 2 ? '#a45228' : '#c2793a'
  const legs = [-1, 1, -1, 1].map((sign, j) => {
    const knee = new T.Group()
    add(root, knee, sign * 0.34, 0.68, j < 2 ? -0.05 : 0.05)
    add(
      knee,
      s.cut(
        [
          [-47, 0],
          [29, 0],
          [15, 18],
          [41, 72],
          [24, 100],
          [-32, 100],
          [-26, 65],
          [-50, 28],
        ],
        0.21,
        0.69,
        j < 2 ? '#793522' : c,
        (g) => rect(g, ink, -50, 0, 100, 21),
      ),
      0,
      -0.64,
    )
    return knee
  })
  add(
    root,
    s.cut(
      [
        [-50, 84],
        [-27, 73],
        [4, 70],
        [24, 92],
        [38, 100],
        [46, 68],
        [38, 19],
        [17, 2],
        [-27, 4],
        [-41, 22],
        [-42, 59],
      ],
      1.33,
      0.81,
      c,
      (g) => {
        paperLayer(g, cream, [
          [-50, 96],
          [-23, 73],
          [-42, 56],
        ])
        poly(g, '#f7c681', [
          [16, 8],
          [33, 78],
          [45, 63],
          [42, 6],
        ])
        line(g, red, 8, [21, 86], [44, 66])
        dot(g, gold, 39, 59, 5, 8)
        for (const x of [-31, -21, -11]) dot(g, cream, x, 54, 2.6, 4)
      },
    ),
    0,
    0.43,
  )
  const head = new T.Group()
  add(root, head, 0.47, 1.07, 0.06)
  for (let side = 0; side < 2; side++) {
    const branch = s.cut(
      [
        [-16, 0],
        [-24, 32],
        [-48, 50],
        [-48, 64],
        [-36, 67],
        [-18, 56],
        [-16, 96],
        [-5, 100],
        [3, 96],
        [7, 72],
        [26, 88],
        [37, 78],
        [27, 62],
        [5, 46],
        [16, 0],
      ],
      0.48,
      0.68,
      gold,
    )
    branch.rotation.z = 0.16 + side * 0.6
    add(head, branch, -0.06 + side * 0.19, 0.27, -0.07 * side)
  }
  add(
    head,
    s.cut(
      [
        [-49, 96],
        [-22, 84],
        [-4, 92],
        [19, 83],
        [24, 58],
        [49, 46],
        [49, 24],
        [33, 10],
        [-3, 4],
        [-23, 21],
        [-31, 52],
        [-48, 69],
      ],
      0.89,
      0.68,
      c,
      (g) => {
        poly(g, '#fdd295', [
          [1, 33],
          [24, 52],
          [53, 45],
          [52, 6],
          [-7, 3],
        ])
        dot(g, ink, 5, 62, 5, 7)
        dot(g, cream, 4, 65, 1.8)
        line(g, '#6c3531', 2.7, [8, 24], [17, 18], [26, 19])
      },
    ),
    0.12,
    -0.04,
    0.03,
  )
  add(head, s.cut(oval(0, 50, 50), 0.175, 0.17, ink), 0.54, 0.18, 0.053)
  function gallop(t: number) {
    legs.forEach(
      (leg, j) =>
        (leg.rotation.z =
          (j % 2 ? 1 : -1) * (0.75 + 0.53 * Math.sin(t * 6 + j * 0.37 + k * 1.72) * (j < 2 ? 1 : -1))),
    )
    head.rotation.z = 0.13 * Math.sin(6 * t + k)
    root.rotation.z = 0.086 * Math.sin(5 * t + k)
  }
  return { root, gallop }
}
export function flight(b: Binding, s: Studio, i: number) {
  const final = i === 3
  const train = new T.Group()
  const { actor, move } = santa(s)
  actor.scale.setScalar(0.568)
  add(train, actor, 0.1, 0.22)
  add(
    train,
    s.cut(oval(0, 50, 47), 1.32, 1.36, '#af6231', (g) => poly(g, gold, star(0, 55, 24))),
    -0.82,
    0.68,
    -0.05,
  )
  add(train, gift(s, 0.61, 1), -0.97, 1.6, -0.09).rotation.z = 0.26
  const sled = s.cut(
    [
      [-48, 97],
      [-29, 100],
      [-25, 79],
      [-11, 62],
      [19, 61],
      [30, 76],
      [45, 79],
      [50, 72],
      [47, 54],
      [38, 49],
      [32, 8],
      [-25, 2],
      [-39, 15],
    ],
    3.12,
    1.18,
    '#ad1827',
    (g) => {
      line(g, gold, 6, [-51, 93], [-32, 96], [-26, 73], [-12, 57], [19, 57], [34, 73], [46, 70])
      line(g, gold, 4, [-41, 26], [-27, 11], [34, 14])
      for (let x = -23; x <= 19; x += 14) poly(g, cream, star(x, 35, 8, 4))
    },
  )
  add(train, sled, 0, 0.22, 0.22)
  add(
    train,
    s.cut(
      [
        [-50, 0],
        [37, 0],
        [47, 17],
        [50, 50],
        [47, 77],
        [42, 82],
        [41, 66],
        [44, 51],
        [41, 30],
        [34, 21],
        [-48, 21],
      ],
      3.48,
      0.52,
      gold,
    ),
    0.06,
    0,
    0.19,
  )
  for (const x of [-0.7, 0.65])
    add(
      train,
      s.cut(
        [
          [-38, 0],
          [38, 0],
          [42, 100],
          [-42, 100],
        ],
        0.16,
        0.44,
        gold,
      ),
      x,
      0.05,
      0.18,
    )
  const team = Array.from({ length: 4 }, (_, k) => {
    const d = deer(s, k)
    add(train, d.root, 2.37 + k * 1.76, 0.32 + 0.13 * k, -0.21)
    return d
  })
  const reins = new T.Mesh(
    new T.PlaneGeometry(6.57, 0.045),
    new T.MeshBasicMaterial({ color: gold, side: T.DoubleSide }),
  )
  add(train, reins, 4.36, 1.36, -0.25)
  reins.rotation.z = 0.049
  const tab = new T.Group()
  const scale = final ? 0.44 : 0.94
  train.scale.setScalar(scale)
  add(tab, train)
  b.mount(
    i,
    tab,
    -3.6,
    -1.03,
    0,
    (p, t) => {
      const u = ease(2.45, 8.96, t)
      const x = final ? mix(-7.85, 4.05, u) : mix(-7.28, -0.09, u)
      train.position.x = 3.6 + x
      train.position.y =
        (final ? 4.37 : 2.96) + p * (Math.sin(u * Math.PI) * (final ? 2.04 : 0.76) + 0.19 * Math.sin(3 * t))
      train.rotation.z = 0.08 * Math.cos(u * Math.PI) * p
      team.forEach(({ root, gallop }, k) => {
        root.position.y = 0.32 + 0.13 * k + 0.1 * Math.sin(6 * t + k * 1.2)
        gallop(t)
      })
      move(t, true)
      // Paper slider settles into its closed register before the leaf turns.
      const parked = t > 5.4 ? (final ? 4.05 : 1.78) : final ? -5.38 : -8.14
      train.position.x = 3.6 + mix(parked, x, ease(0.23, 0.95, p))
    },
    0.6,
    true,
  )
}
