// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { finish, floorStock } from './finishes';
import { DoorPair, Kit, art, light, rect, type, shade, cream, steel, coal, trim, orange } from './geometry';
import { stripe, pillar } from './signs';

const yellow = 0xf3b620,
  lit = light(0xc6ffce, 2.2),
  tube = new T.MeshStandardMaterial({ color: 0xe8e7da, roughness: 0.32 });
const concrete = finish(0xb8afa2, 'cement'),
  collar = finish(0x8f8577, 'steel');
const channels = finish(0x4e7766, 'pillar'),
  iron = finish(0x635953, 'steel');
const washer = new T.CylinderGeometry(0.021, 0.021, 0.004, 18);
const nut = new T.CylinderGeometry(0.014, 0.014, 0.012, 6);
const cap = new T.CylinderGeometry(0.007, 0.007, 0.006, 10);
const clips = new T.Euler(Math.PI / 2, 0, 0);
const flank = new T.Euler(0, 0, -Math.PI / 2);
function printed(sign: T.MeshBasicMaterial) {
  const m = finish(0xeeeae5, 'paint');
  m.map = sign.map;
  m.emissiveMap = sign.map;
  m.emissive.setScalar(0.184);
  m.roughness = 0.425;
  return m;
}
const plate = pillar.map(printed);
const danger = printed(stripe);
const cabinet = finish(0xc8b99f, 'pillar');
const panel = finish(0xe4e2da, 'enamel'),
  column = finish(0xcac7b6, 'pillar'),
  mint = finish(0x9db9a4, 'pillar'),
  purlin = finish(0x817f77, 'pillar');
const rib = new T.CylinderGeometry(0.011, 0.013, 0.005, 9);
const bumps = new T.MeshStandardMaterial({ color: 0xf4bb3e, roughness: 0.39 });
const glass = new T.MeshStandardMaterial({
  color: 0x7e9cac,
  roughness: 0.18,
  transparent: true,
  opacity: 0.18,
  depthWrite: false,
});
const warning = art(
  384,
  192,
  (c) => {
    rect(c, '#fff', 0, 0, 384, 192);
    rect(c, '#ffc12c', 0, 0, 384, 79);
    type(c, '⚠  ホームドアに注意', 192, 45, 33);
    type(c, 'かけこみ乗車はおやめください', 192, 114, 22);
    type(c, 'Stand clear of the doors', 192, 157, 21);
  },
  0.64,
);
const grating = art(
  128,
  256,
  (c) => {
    rect(c, '#9c9893', 0, 0, 128, 256);
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 2; j++) {
        rect(c, '#403e37', j * 62 + 8, i * 64 + 11, 47, 12);
        rect(c, '#dfdacf', j * 62 + 8, i * 64 + 23, 47, 3);
      }
  },
  0.36,
);
function edge(k: Kit, s: number, doors: DoorPair) {
  const x = 4 * s,
    side = (-s * Math.PI) / 2;
  k.box(steel, x - s * 0.03, 0, -29, 0.52, 0.022, 98);
  k.box(coal, x - s * 0.31, 0.003, -29, 0.065, 0.015, 98);
  for (let j = 0; j < 98; j++) k.face(grating, x - s * 0.16, 0.013, 19.5 - j, 0.27, 1, 0, -Math.PI / 2);
  const labels = Array.from({ length: 12 }, (_, i) =>
    art(
      320,
      344,
      (c) => {
        rect(c, '#fff', 0, 0, 320, 344);
        rect(c, '#252832', 0, 0, 320, 153);
        type(c, 8 - Math.floor(i / 4) + '号車 ' + ((i % 4) + 1) + '番ドア', 160, 83, 42, '#fff');
        for (let j = 0; j < 4; j++) {
          c.beginPath();
          c.arc(j * 76 + 47, 216, 29, 0, 7);
          c.strokeStyle = '#bd3924';
          c.lineWidth = 6;
          c.stroke();
          c.save();
          c.translate(j * 76 + 47, 216);
          // Printed pictograms for leaning, touching, baggage and umbrellas.
          const shape = [
            'M-7 -17a6 6 0 1 1 0 12a6 6 0 1 1 0 -12M-12 -4L-1 -5L8 14L1 17L-5 6L-9 18L-15 15ZM11 -17H16V18H11Z',
            'M-9 13L-19 -2L-15 -5L-9 0V-13H-5V-2H-3V-18H1V-2H3V-16H7V0H9V-11H13V6L7 17H-5Z',
            'M-15 -7H15V14H-15ZM-6 -16H6V-9H2V-13H-2V-9H-6Z',
            'M-20 -3Q0 -30 20 -3H2V10Q-1 24 -10 12L-7 9Q-2 15 -2 9V-3Z',
          ][j];
          c.fillStyle = '#23242a';
          c.fill(new Path2D(shape));
          c.rotate(-Math.PI / 4);
          rect(c, '#bd3924', -2, -28, 4, 56);
          c.restore();
        }
        type(c, '手を触れないでください', 160, 299, 22);
      },
      0.56,
    ),
  ).map(printed);
  const caution = printed(warning);
  for (let j = -4; j < 16; j++) {
    const z = -5 * j + 0.45;
    // Closed sliding leaves, glazed above the kick plate, between the fixed pockets.
    for (const sign of [-1, 1]) {
      const p = z + sign * 0.625;
      const leaf = s === -1 ? doors.leaf(sign) : k;
      leaf.box(glass, x, 0.655, p, 0.021, 0.939, 1.22);
      leaf.box(steel, x, 0.159, p, 0.064, 0.136, 1.23);
      leaf.box(panel, x, 1.181, p, 0.082, 0.161, 1.23);
      leaf.box(orange, x - s * 0.043, 1.178, p, 0.008, 0.072, 1.218);
      leaf.box(trim, x, 0.681, z + sign * 0.028, 0.079, 1.13, 0.042);
      leaf.box(yellow, x - s * 0.043, 0.689, z + sign * 0.038, 0.008, 0.89, 0.019);
      const a = z + sign * 1.51;
      k.box(panel, x, 0.68, a, 0.31, 1.36, 0.52);
      k.box(coal, x, 0.663, a - sign * 0.265, 0.261, 1.303, 0.016);
      k.box(steel, x, 1.37, a, 0.321, 0.037, 0.526);
      k.box(coal, x - s * 0.16, 1.311, a, 0.023, 0.041, 0.27);
      k.box(lit, x - s * 0.173, 1.311, a, 0.004, 0.019, 0.214);
      k.box(trim, x - s * 0.158, 0.671, a, 0.008, 0.009, 0.49);
      k.box(steel, x, 0.042, a, 0.372, 0.082, 0.577);
      k.box(coal, x - s * 0.161, 0.515, a + sign * 0.154, 0.017, 0.12, 0.044);
      if (Math.abs(z + 35) < 42) {
        // Pocket reveals, recessed service pull, keyed lock and ventilation slots.
        k.box(steel, x - s * 0.159, 1.344, a, 0.016, 0.009, 0.494);
        k.box(steel, x - s * 0.16, 0.657, a, 0.011, 0.006, 0.488);
        k.box(iron, x - s * 0.157, 0.51, a + sign * 0.154, 0.009, 0.146, 0.062);
        k.box(steel, x - s * 0.173, 0.519, a + sign * 0.154, 0.009, 0.094, 0.013);
        k.bar(
          steel,
          [x - s * 0.154, 0.566, a - sign * 0.143],
          [x - s * 0.166, 0.566, a - sign * 0.143],
          0.021,
        );
        k.box(coal, x - s * 0.167, 0.569, a - sign * 0.143, 0.005, 0.004, 0.024);
        for (let vent = 0; vent < 5; vent++) {
          k.box(trim, x - s * 0.156, 0.157 + vent * 0.016, a - sign * 0.098, 0.004, 0.006, 0.155);
          k.box(steel, x - s * 0.158, 0.163 + vent * 0.016, a - sign * 0.098, 0.006, 0.005, 0.153);
        }
        for (const dz of [-0.238, 0.238]) {
          k.box(steel, x - s * 0.157, 0.38, a + dz, 0.008, 0.555, 0.008);
          for (const level of [0.201, 0.58, 1.216])
            k.box(collar, x - s * 0.163, level, a + dz, 0.015, 0.056, 0.016);
        }
        for (const y of [0.115, 0.634, 1.25])
          for (const dz of [-0.196, 0.196])
            k.bar(steel, [x - s * 0.155, y, a + dz], [x - s * 0.161, y, a + dz], 0.011);
        k.face(
          sign === s ? labels[(j + 13) % 12] : caution,
          x - s * 0.164,
          0.976,
          a,
          0.313,
          sign === s ? 0.329 : 0.167,
          side,
        );
      }
    }
    const m = z + 2.5;
    k.box(panel, x, 0.391, m, 0.172, 0.609, 1.453);
    k.box(panel, x, 1.21, m, 0.169, 0.246, 1.453);
    k.box(orange, x - s * 0.088, 1.194, m, 0.008, 0.083, 1.453);
    k.box(steel, x, 1.332, m, 0.183, 0.03, 1.453);
    k.box(trim, x - s * 0.089, 1.288, m, 0.011, 0.011, 1.451);
    for (const dz of [-0.595, 0.595]) {
      k.box(steel, x - s * 0.09, 0.416, m + dz, 0.009, 0.442, 0.012);
      k.box(coal, x - s * 0.099, 0.47, m + dz * 0.85, 0.018, 0.119, 0.045);
    }
    k.box(trim, x, 0.69, m, 0.184, 0.028, 1.453);
    for (let i = -5; i <= 5; i++) k.box(panel, x, 0.893, m + i * 0.126, 0.044, 0.402, 0.03);
    k.box(steel, x, 0.081, m, 0.175, 0.053, 1.45);
  }
}
function canopy(k: Kit, off: number) {
  k.box(0x605e59, off, 4.201, -29, 9.13, 0.095, 98);
  for (let i = -9; i <= 9; i++) {
    k.box(purlin, off + i * 0.49, 4.135, -29, 0.045, 0.078, 98);
  }
  for (const h of [3.616, 3.654, 3.692]) {
    for (const s of [-1, 1]) k.bar(0x393637, [off + s * 2.115, h, -78], [off + s * 2.115, h, 20], 0.018);
  }
  for (let i = 0; i < 80; i++) {
    const z = 19 - i * 1.22;
    k.box(0x766e69, off, 4.013, z, 9.06, 0.24, 0.073);
    k.box(0x9d9586, off, 3.902, z, 9.09, 0.034, 0.13);
  }
  for (const s of [-1, 1]) {
    const x = off + s * 3.17;
    k.box(trim, x, 3.846, -29, 0.208, 0.201, 98);
    k.box(steel, off + s * 4.54, 4.03, -29, 0.086, 0.326, 98);
    k.box(0x7daba1, off + s * 4.5, 3.839, -29, 0.187, 0.067, 98);
    for (const d of [-1, 1]) {
      k.bar(steel, [off + s * 1.45 + d * 0.246, 3.72, -78], [off + s * 1.45 + d * 0.246, 3.72, 20], 0.037);
      k.bar(coal, [off + s * 1.45 + d * 0.148, 3.78, -78], [off + s * 1.45 + d * 0.148, 3.78, 20], 0.057);
    }
    for (let j = 0; j < 170; j++) k.box(steel, off + s * 1.45, 3.681, 19 - j * 0.57, 0.54, 0.025, 0.046);
    for (let j = 0; j < 40; j++) {
      const z = 18 - j * 2.4;
      // Daylight. The frosted tubes and reflector pick up only light from the station.
      k.box(0xadaba4, x, 3.712, z, 0.234, 0.068, 2.31);
      k.box(0x797775, x, 3.673, z, 0.213, 0.018, 2.283);
      for (const dx of [-0.056, 0.056]) {
        k.bar(tube, [x + dx, 3.631, z - 1.072], [x + dx, 3.631, z + 1.072], 0.0195);
        for (const end of [-1, 1]) {
          k.bar(steel, [x + dx, 3.631, z + end * 1.07], [x + dx, 3.631, z + end * 1.094], 0.021);
          k.box(0xc1bcb1, x + dx, 3.648, z + end * 1.117, 0.049, 0.082, 0.046);
        }
      }
      for (const end of [-1, 1]) k.box(0xb9b5ac, x + 0.118 * end, 3.673, z, 0.012, 0.049, 2.31, 0.23 * end);
    }
  }
  for (let i = -2; i < 10; i++) {
    const z = -2.2 - i * 8.25;
    k.box(0xb3a996, off, 3.554, z, 8.85, 0.26, 0.152);
    k.box(cream, off, 3.419, z, 8.91, 0.039, 0.268);
    const split = i === 3 || i === 4;
    for (const x of split ? [off - 1.52, off + 1.52] : [off]) {
      k.box(column, x, 1.73, z, 0.434, 3.46, 0.42);
      k.box(mint, x, 1.331, z, 0.441, 1.393, 0.43);
      k.box(iron, x, 0.18, z, 0.5, 0.192, 0.496);
      k.box(concrete, x, 0.049, z, 0.64, 0.095, 0.637);
      k.box(collar, x, 0.103, z, 0.556, 0.022, 0.562);
      k.box(trim, x, 0.269, z, 0.508, 0.022, 0.504);
      k.box(steel, x, 0.282, z, 0.518, 0.008, 0.514);

      shade(k, x, z, 1.85, 1.76);
      for (const y of [0.687, 2.37, 2.641])
        k.box(y === 2.641 ? cream : channels, x, y, z, 0.449, y === 2.641 ? 0.177 : 0.067, 0.438);
      for (const s of [-1, 1]) {
        k.box(0x948e7f, x + s * 0.73, 3.177, z, 1.336, 0.105, 0.109, s * 0.391);
        k.face(danger, x + s * 0.226, 2.641, z, 0.431, 0.171, (s * Math.PI) / 2);
        k.face(danger, x, 2.641, z + s * 0.221, 0.45, 0.171, s === 1 ? 0 : Math.PI);
      }
      k.face(plate[off === 0 ? 0 : 1], x + 0.225, 1.63, z, 0.231, 1.326, Math.PI / 2);
      k.face(plate[off === 0 ? 0 : 1], x, 1.63, z + 0.225, 0.231, 1.326);
      k.box(coal, x, 2.181, z + 0.217, 0.268, 0.268, 0.015);
      for (const s of [-1, 1]) {
        k.bar(steel, [x + s * 0.186, 0.24, z + 0.222], [x + s * 0.186, 2.34, z + 0.222], 0.008);
        for (const y of [0.336, 0.409, 2.91, 3.005])
          k.bar(trim, [x + s * 0.143, y, z + 0.204], [x + s * 0.143, y, z + 0.227], 0.021);
      }
      k.box(cabinet, x, 0.386, z, 0.469, 0.214, 0.451);
      if (off === 0 && i >= -1 && i < 10) {
        // Thin folded lips, layered shoes and real fasteners at pedestrian eye level.
        for (const sign of [-1, 1]) {
          const lip = x + 0.213 * sign;
          k.box(steel, lip, 1.47, z + 0.215, 0.014, 1.945, 0.012);
          k.box(steel, x + 0.22, 1.47, z + 0.209 * sign, 0.01, 1.945, 0.013);
          k.box(iron, x + 0.184 * sign, 0.18, z + 0.251, 0.033, 0.136, 0.008);
          k.box(iron, x + 0.252, 0.18, z + 0.168 * sign, 0.008, 0.136, 0.037);
          for (const y of [0.136, 0.225, 0.331, 0.453, 0.695, 2.335, 2.855, 2.971]) {
            const foot = y < 0.28,
              cover = y < 0.49;
            const face = foot ? 0.254 : cover ? 0.227 : 0.22,
              side = foot ? 0.254 : cover ? 0.236 : 0.226;
            const u = 0.173 * sign;
            for (const [g, material, offset] of [
              [washer, collar, 0.002],
              [nut, steel, 0.008],
              [cap, iron, 0.014],
            ] as const) {
              k.put(g, material, x + u, y, z + face + offset, 1, 1, 1, clips);
              k.put(g, material, x + side + offset, y, z + u, 1, 1, 1, flank);
            }
          }
          k.put(nut, steel, x + sign * 0.262, 0.118, z + 0.261, 1, 1.4, 1);
          k.put(nut, steel, x + sign * 0.262, 0.118, z - 0.261, 1, 1.4, 1);
          // Enamel station name strip raised just above the paintwork.
          k.box(collar, x + 0.222, 1.63, z + sign * 0.118, 0.009, 1.337, 0.005);
          k.box(collar, x + sign * 0.118, 1.63, z + 0.221, 0.005, 1.337, 0.009);
          for (const h of [1.002, 2.255]) {
            k.put(cap, steel, x + sign * 0.091, h, z + 0.226, 0.63, 1, 0.63, clips);
            k.put(cap, steel, x + 0.226, h, z + sign * 0.091, 0.63, 1, 0.63, flank);
          }
        }
        k.box(iron, x, 0.498, z, 0.473, 0.011, 0.456);
        k.box(steel, x, 0.506, z, 0.471, 0.008, 0.454);
        k.box(steel, x, 2.528, z, 0.447, 0.018, 0.433);
        for (const d of [-1, 1]) {
          k.box(iron, x + d * 0.265, 3.147, z, 0.115, 0.343, 0.118, d * 0.377);
          k.box(steel, x + d * 0.236, 3.195, z, 0.107, 0.31, 0.123, d * 0.377);
          for (let j = 0; j < 3; j++)
            k.put(nut, steel, x + d * (0.228 + j * 0.023), 3.225 - j * 0.062, z + 0.069, 1, 1, 1, clips);
        }
        // Flexible service conduit and retaining saddles on the back edge.
        k.bar(0x5e6059, [x - 0.237, 0.24, z - 0.211], [x - 0.237, 3.38, z - 0.211], 0.016);
        for (const h of [0.58, 1.21, 2.15, 3.21]) k.box(steel, x - 0.23, h, z - 0.209, 0.057, 0.025, 0.055);
      }
    }
  }
}
export function platform(k: Kit) {
  const ground = floorStock(),
    path = floorStock(true);
  for (const x of [0, -13]) {
    for (const z of [-76.8, 19.74]) {
      for (let i = -18; i <= 18; i++) k.box(trim, x + i * 0.204, 0.653, z, 0.028, 1.291, 0.05);
      for (const y of [0.15, 0.961, 1.29]) k.box(steel, x, y, z, 7.44, 0.065, 0.068);
    }
    canopy(k, x);
    for (const s of [-1, 1]) {
      k.box(0x444344, x + s * 4.093, -0.51, -29, 0.212, 1, 98);
      k.face(path, x + s * 3.376, 0.017, -29, 0.6, 98, 0, -Math.PI / 2);
      // Actual relief for nearby tiles. The bump texture carries the same pitch into the distance.
      if (x === 0)
        for (let i = 0; i < 10; i++)
          for (let j = 245; j < 1620; j++) {
            k.put(rib, bumps, s * 3.376 + (i - 4.5) * 0.06, 0.019, 20 - ((j + 0.5) * 98) / 1640, 1, 1, 1);
          }
      k.box(steel, x + s * 3.69, 0.01, -29, 0.024, 0.021, 98);
    }
    // Keep a real opening in the slab down to the stair landing.
    for (const [xc, z, w, d] of [
      [0, 0, 8, 40],
      [0, -54, 8, 48],
      [-2.67, -25, 2.66, 10],
      [2.67, -25, 2.66, 10],
    ]) {
      k.box(0x4f4a49, x + xc, -0.294, z, w, 0.55, d);
      const m = finish(0xffffff, 'floor');
      m.bumpScale = ground.bumpScale;
      m.roughness = ground.roughness;
      m.map = ground.map!.clone();
      m.map.repeat.set(w / 3, d / 3);
      m.bumpMap = m.map;
      k.face(m, x + xc, 0, z, w, d, 0, -Math.PI / 2);
    }
    for (const s of [-1, 1]) {
      k.box(concrete, x + s * 1.38, 0.46, -25, 0.162, 0.952, 10);
      k.box(steel, x + s * 1.38, 0.947, -25, 0.194, 0.056, 10);
      k.box(trim, x + s * 1.38, 0.152, -25, 0.174, 0.29, 10);
      k.bar(steel, [x + s * 1.23, 0.889, -20], [x + s * 1.23, -3.13, -27.5], 0.041);
    }
    k.box(cream, x, 0.45, -30, 2.71, 0.91, 0.155);
    k.box(trim, x, -2.51, -30, 2.71, 5.03, 0.155);
    for (const s of [-1, 1]) {
      k.box(trim, x + s * 1.38, -2.51, -25, 0.164, 5, 10);
      k.box(steel, x + s * 1.38, 1.14, -25, 0.059, 0.059, 9.94);
      for (let j = 0; j < 6; j++) k.box(steel, x + s * 1.38, 1.05, -20.2 - 1.9 * j, 0.048, 0.224, 0.046);
    }
    k.box(coal, x, -4.22, -25, 2.77, 0.14, 10);
    for (let i = 0; i < 26; i++) k.box(steel, x, -0.081 - i * 0.16, -20.15 - i * 0.312, 2.694, 0.159, 0.312);
  }
  const doors = new DoorPair();
  edge(k, -1, doors);
  edge(k, 1, doors);
  const mark = [8, 7, 6].map((no) =>
    art(
      448,
      128,
      (c) => {
        rect(c, '#d44423', 0, 0, 448, 128);
        type(c, no + ' 号車 乗車口  ▶', 224, 68, 42, 'white');
      },
      0.52,
    ),
  );
  for (let i = 0; i < 12; i++)
    for (const s of [-1, 1])
      k.face(
        mark[Math.floor(i / 4)],
        s * 2.881,
        0.012,
        5.45 - i * 5,
        0.59,
        0.17,
        (s * Math.PI) / 2,
        -Math.PI / 2,
      );
  return doors;
}
