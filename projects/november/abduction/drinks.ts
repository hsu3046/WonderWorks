// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. (https://www.aib.vote)
import * as T from 'three';
import { mesh, random, tex } from './runtime/studio';

// Each row of the profile gives height, half width and half depth relative to the base.
const profiles = {
  wine: [
    [0, 1],
    [0.61, 1],
    [0.73, 0.41],
    [0.92, 0.36],
    [0.93, 0.44],
    [1, 0.44],
  ],
  spirits: [
    [0, 1],
    [0.66, 1],
    [0.74, 0.42],
    [1, 0.42],
  ],
  soda: [
    [0, 0.91],
    [0.13, 1],
    [0.39, 0.86],
    [0.56, 1],
    [0.77, 0.39],
    [1, 0.39],
  ],
  can: [
    [0, 0.87],
    [0.07, 1],
    [0.92, 1],
    [1, 0.86],
  ],
  carton: [
    [0, 1],
    [0.83, 1],
    [0.95, 1, 0.09],
    [1, 1, 0.09],
  ],
} as const;

type Product = [keyof typeof profiles, number, string, string, string, string];
const drinks: Product[] = [
  ['wine', 0.319, 'CLARET', '#351a20', '#e1be89', '#6c2425'],
  ['wine', 0.293, 'PINE', '#20463a', '#d6dec5', '#355442'],
  ['spirits', 0.256, 'RYE', '#9e4914', '#392323', '#fbd78e'],
  ['spirits', 0.289, 'GIN', '#678a88', '#e9e5d2', '#24566a'],
  ['soda', 0.235, 'Cola', '#402019', '#cf3120', '#fff4d0'],
  ['soda', 0.268, 'Lime', '#497422', '#b7d447', '#243e20'],
  ['can', 0.165, 'FIZZ', '#eac98b', '#e05423', '#fff4d0'],
  ['can', 0.203, 'ALE', '#d6bb89', '#174d69', '#ffeabb'],
  ['carton', 0.217, 'MILK', '#f6ebd5', '#5485ae', '#fffbea'],
  ['carton', 0.194, 'OJ', '#ffc759', '#eb7b1e', '#fff4d3'],
  ['wine', 0.248, 'LAGER', '#68351b', '#d19434', '#402515'],
  ['can', 0.173, 'TONIC', '#cee0dd', '#25857e', '#fffbea'],
];

export function stockShelves(parent: T.Group, levels: number[]) {
  const rng = random(734);
  // All the labels share one texture and the whole display draws in one pass.
  const atlas = tex(512, 576, (c) => {
    drinks.forEach(([kind, , name, base, band, ink], i) => {
      c.save();
      c.translate((i % 4) * 128, Math.floor(i / 4) * 192);
      c.fillStyle = base;
      c.fillRect(0, 0, 128, 192);
      const can = kind === 'can',
        carton = kind === 'carton';
      const top = can ? 14 : carton ? 48 : 85;
      c.fillStyle = band;
      c.fillRect(0, top, 128, can ? 162 : carton ? 108 : 77);
      c.fillStyle = can ? '#d4d2ca' : ink;
      c.fillRect(0, 0, 128, can ? 10 : 17);
      c.fillStyle = ink;
      c.fillRect(0, top + 5, 128, 3);
      c.fillRect(0, can ? 166 : 149, 128, 4);
      c.textAlign = 'center';
      c.font = kind === 'soda' ? 'italic bold 31px Georgia' : '900 28px Arial';
      c.fillText(name, 64, can || carton ? 112 : 135, carton ? 87 : 43);
      if (can || carton) {
        c.beginPath();
        c.arc(64, 70, 13, 0, Math.PI * 2);
        c.fill();
      }
      // Narrow highlights keep the necks readable through the tinted windows.
      c.fillStyle = 'rgba(255,248,209,.29)';
      c.fillRect(45, 18, 4, 166);
      c.restore();
    });
  });
  atlas.anisotropy = 4;
  const xyz: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  const rows = [
    [9, 8, 8, 5, 4, 4, 9, 6, 11, 5, 8, 9, 4, 6],
    [4, 5, 9, 8, 7, 10, 4, 5, 6, 11, 8, 4, 9, 5],
    [7, 10, 6, 4, 11, 5, 7, 7, 10, 6, 4, 5, 11, 6],
    [2, 3, 1, 10, 0, 2, 3, 1, 10, 2, 0, 1, 3, 2],
    [1, 0, 2, 3, 0, 1, 1, 2, 3, 0, 2, 1, 0, 3],
  ];
  levels.forEach((level, row) => {
    for (let i = 0; i < 56; i++) {
      if (rng() < 0.075) continue;
      const id = rows[row]![Math.floor(i / 4)]!;
      const [kind, h] = drinks[id]!;
      const square = kind === 'carton' || kind === 'spirits';
      const sides = square ? 4 : 8;
      const radius = square ? 0.069 : kind === 'wine' ? 0.043 : 0.051;
      const x = -5.54 + i * 0.12,
        z = -4.206 - rng() ** 3 * 0.17;
      const turn = (rng() - 0.5) * (square ? 0.18 : 0.68) - 0.29;
      const profile: readonly (readonly [number, number, number?])[] = profiles[kind];
      profile.forEach(([height, w, d = w], j) => {
        const start = xyz.length / 3;
        for (let k = 0; k <= sides; k++) {
          const u = k / sides;
          const a = (u - 0.5) * Math.PI * 2 + (square ? Math.PI / 4 : 0);
          const dx = radius * w * Math.sin(a),
            dz = radius * d * Math.cos(a);
          xyz.push(
            x + dx * Math.cos(turn) + dz * Math.sin(turn),
            level + height * h,
            z + dz * Math.cos(turn) - dx * Math.sin(turn),
          );
          const s = square ? 1 - (k % 2) : u;
          uv.push(
            ((id % 4) + (3 + 122 * s) / 128) / 4,
            1 - (Math.floor(id / 4) + (3 + 186 * (1 - height)) / 192) / 3,
          );
          if (j > 0 && k < sides) {
            const b = start + k,
              a = b - sides - 1;
            indices.push(a, a + 1, b, b, a + 1, b + 1);
          }
        }
        if (j === profile.length - 1)
          for (let k = 1; k < sides - 1; k++) indices.push(start, start + k, start + k + 1);
      });
    }
  });
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  mesh(
    parent,
    geo,
    new T.MeshStandardMaterial({ map: atlas, roughness: 0.36, emissiveMap: atlas, emissive: 0x49423e }),
  );
}
