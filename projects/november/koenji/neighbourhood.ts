// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { Kit, art, type, rect, steel, cream, trim, coal, light } from './geometry';
import * as T from 'three';
import { random, tex } from '../shared/studio';
import { finish } from './finishes';
import { nameBoard } from './signs';

function catenary(k: Kit) {
  for (const x of [5.93, -5.93, -7.07 - 2, -18.93]) {
    k.box(0x423e3c, x, -1.26, -70, 3.6, 0.126, 222);
    for (const s of [-1, 1]) {
      k.box(steel, x + s * 0.536, -1.047, -70, 0.068, 0.154, 222);
      k.bar(trim, [x + s * 0.045, 4.24, 39], [x + s * 0.045, 4.24, -180], 0.014);
    }
    for (let j = 0; j < 296; j++) k.box(0x736f68, x, -1.146, 38 - j * 0.738, 2.214, 0.088, 0.201);
  }
  const pole = 0x595252;
  for (let i = -1; i < 11; i++) {
    const z = -4.13 - i * 15.6;
    for (const x of [7.812, -20.689]) {
      k.bar(pole, [x, -1.7, z], [x, 5.931, z], 0.128);
      for (const y of [1.07, 2.4, 3.67, 4.75, 5.3]) k.bar(coal, [x, y, z], [x, y + 0.077, z], 0.152);
    }
    for (const y of [4.84, 5.482]) k.box(trim, -6.42, y, z, 28.51, 0.079, 0.108);
    for (let j = 0; j < 35; j++)
      k.box(trim, 7.401 - j * 0.807, 5.161, z, 1.019, 0.063, 0.08, (j % 2 ? 1 : -1) * 0.672);
    for (const x of [5.36, -6.5, 6.459, -19.453]) {
      k.bar(trim, [x, 4.255, z], [x, 4.823, z], 0.031);
      for (let j = 0; j < 6; j++) k.bar(cream, [x, 4.45 + j * 0.048, z], [x, 4.48 + j * 0.048, z], 0.093);
      k.bar(coal, [x, 5.511, z], [x, 5.511, z - 15.6], 0.016);
    }
    // Segmented spans keep the overhead wiring under tension with a shallow sag.
    for (const x of [7.26, 7.75, 8.24, 10.04, 10.6, 11.25]) {
      const y = x > 9 ? 1.336 + (x - 10) * 1.37 : 5.61;
      const node = (n: number): [number, number, number] => [
        x,
        y - 0.42 * Math.sin((Math.PI * n) / 10),
        z - 1.56 * n,
      ];
      for (let j = 0; j < 10; j++) k.bar(coal, node(j), node(j + 1), x > 9 ? 0.028 : 0.013);
    }
    for (let j = 0; j < 7; j++) k.bar(trim, [10.62, 1.62 + j * 0.06, z], [10.62, 1.667 + j * 0.06, z], 0.226);
    k.bar(0x77685f, [10.57, -8, z], [10.57, 5.32, z], 0.147);
    k.box(trim, 10.55, 4.96, z, 2.123, 0.12, 0.138);
    for (const y of [1.36, 1.68, 2.19, 3.05, 4.79]) {
      k.bar(coal, [10.57, y, z], [10.57, y + 0.064, z], 0.161);
      k.bar(trim, [10.57, y, z], [11.25, y, z], 0.048);
    }
    for (const x of [10.08, 11.09]) {
      k.bar(0x92897d, [x, 3.09, z], [x, 4.13, z], 0.261);
      k.bar(trim, [x, 4.13, z], [x, 4.193, z], 0.292);
      k.bar(coal, [x, 4.193, z], [x, 4.962, z], 0.031);
    }
  }
  // An opening faces the shopping street. The slatted noise barrier resumes further west.
  for (const [z, len] of [
    [-56, 48],
    [12, 16],
  ]) {
    k.box(steel, 7.98, 1.73, z, 0.141, 5.91, len);
    for (let j = -len / 2; j <= len / 2; j += 2) k.box(cream, 7.848, 1.73, z + j, 0.163, 6.015, 0.134);
    for (let j = 0; j < 12; j++) k.box(cream, 7.88, -0.853 + j * 0.489, z, 0.11, 0.058, len);
  }
  k.box(trim, 7.94, -0.58, -13.99, 0.22, 1.44, 36.03);
  for (const z of [4, -9, -31, -57]) {
    k.box(steel, -13, 1.412, z, 1.97, 1.64, 0.19);
    k.face(nameBoard, -12.992, 1.57, z + 0.104, 1.899, 0.591);
  }
  const go = light(0x58ffb3, 3);
  k.box(coal, 5.793, 2.2, -71, 0.55, 1.35, 0.431);
  k.bar(steel, [5.79, -1, -71], [5.79, 1.71, -71], 0.059);
  k.dot(go, 5.79, 2.613, -70.76, 0.217, 0.218, 0.14);
}
function shops(k: Kit) {
  const rng = random(752);
  const walls = [0xdabfa3, 0x967056, 0xd5d5c7, 0x88969e].map((c) => finish(c, 'facade'));
  const ads = [
    ['カラオケ', '24H', 'KARAOKE  •  高円寺駅北口店', '#c51425', '#fffdeb', '#ffde31'],
    ['高円寺歯科', '2F', 'KOENJI DENTAL CLINIC', '#fffff9', '#164474', '#00a7a2'],
    ['くすりの北口', '薬', 'ドラッグストア　・　処方せん受付', '#ffda27', '#be1812', '#b21e23'],
    ['高円寺不動産', '3F', '賃貸・売買・管理　地域密着', '#f8fcf1', '#13674c', '#18764c'],
    ['居酒屋 大吉', '酒', '炭火焼　と　旬の地酒', '#30211d', '#ffedbc', '#ff6143'],
    ['喫茶 あさひ', '珈', 'ASAHI    COFFEE   ROASTERS', '#103e4b', '#ffeed5', '#fdc37c'],
  ].map(([name, small, sub, bg, fg, accent], idx) => [
    art(
      1024,
      248,
      (c) => {
        rect(c, bg, 0, 0, 1024, 248);
        rect(c, accent, 0, 230, 1024, 18);
        c.save();
        c.translate(116, 116);
        c.fillStyle = accent;
        c.beginPath();
        c.arc(0, 0, 85, 0, Math.PI * 2);
        c.fill();
        if (idx === 0) {
          c.rotate(0.64);
          c.fillStyle = '#99182a';
          c.beginPath();
          c.arc(0, -26, 32, 0, Math.PI * 2);
          c.fill();
          c.fill(new Path2D('M-19 9L19 9L10 67L-10 67Z'));
          rect(c, '#ffda39', -30, -30, 60, 6);
        } else if (idx === 1) {
          c.fillStyle = '#fff';
          c.fill(
            new Path2D(
              'M0 -47 C-52 -76 -59 -25 -39 8 C-29 58 -20 76 -9 24 Q0 -4 9 24 C20 76 29 58 39 8 C59 -25 52 -76 0 -47',
            ),
          );
        } else type(c, small, 0, 2, 99, idx === 2 ? '#fff' : bg, 850);
        c.restore();
        c.save();
        if (idx === 0) {
          c.shadowColor = '#6c000f';
          c.shadowOffsetX = 5;
          c.shadowOffsetY = 7;
          c.transform(1, 0, -0.15, 1, 17, 0);
        }
        type(c, name, 515, 97, 134, fg, 900, 563);
        c.restore();
        type(c, sub, 514, 193, 34, fg, 700, 560);
        rect(c, accent, 831, 27, 6, 174);
        type(c, idx < 2 ? small : idx === 2 ? '調剤' : '駅前', 923, 93, 79, accent, 900, 150);
        type(
          c,
          ['年中無休', '土日診療', '化粧品', 'ご相談', '営業中', '自家焙煎'][idx],
          921,
          170,
          32,
          fg,
          700,
          147,
        );
        const gloss = c.createLinearGradient(0, 0, 0, 248);
        gloss.addColorStop(0, '#24151e44');
        gloss.addColorStop(0.35, '#fff5d827');
        gloss.addColorStop(0.85, '#eedbcc03');
        gloss.addColorStop(1, '#230a1522');
        c.fillStyle = gloss;
        c.fillRect(0, 0, 1024, 248);
        for (let x = 256; x < 1024; x += 256) rect(c, '#1e141623', x, 0, 2, 248);
      },
      1.09,
    ),
    art(
      160,
      784,
      (c) => {
        rect(c, bg, 0, 0, 160, 784);
        rect(c, accent, 10, 10, 140, 117);
        type(c, small, 80, 71, 66, idx === 2 ? '#fff' : bg, 900, 130);
        const chars = Array.from(name.replaceAll(' ', ''));
        chars.forEach((ch, i) => type(c, ch, 80, 138 + ((i + 0.5) * 603) / chars.length, 103, fg, 810));
        rect(c, accent, 10, 754, 140, 15);
      },
      1,
    ),
  ]);
  const fixtures = 0xe3dfd0;
  const window = light(0xffce8e, 0.96);
  for (const s of [-1, 1]) {
    for (let i = -4; i < 10; i++) {
      const z = -27 - 9 * i,
        x = (s > 0 ? 22 : -33) + rng() * 2 * s,
        h = i === 0 || i === 1 ? 5.11 : rng() * 5 + 3;
      k.box(walls[(i + 4) % 4], x + s * 3.95, h / 2 - 5, z, 7.91, h + 10, 8.894);
      k.box(cream, x + s * 3.92, h, z, 8.131, 0.213, 9);
      k.box(steel, x + s * 4, h + 0.863, z + 2, 2.728, 1.61, 2.14);
      k.bar(coal, [x + s * 2, h, z - 1], [x + s * 2, h + 2.96, z - 1], 0.043);
      for (let f = h - 1.48; f > -7; f -= 2.97) {
        k.box(cream, x - s * 0.18, f - 1.151, z, 0.536, 0.193, 8.947);
        for (let j = -2; j <= 2; j++) {
          k.box(trim, x - s * 0.081, f, z + 1.641 * j, 0.164, 1.796, 1.54);
          k.box(rng() < 0.18 ? window : 0x424751, x - s * 0.174, f, z + 1.641 * j, 0.031, 1.667, 1.422);
          k.box(steel, x - s * 0.213, f, z + 1.641 * j, 0.047, 1.79, 0.052);
        }
        if (rng() < 0.6) {
          k.box(cream, x - s * 0.334, f - 0.647, z + 3, 0.584, 0.806, 1.251);
          k.bar(trim, [x - s * 0.634, f - 0.631, z + 3], [x - s * 0.659, f - 0.631, z + 3], 0.342);
        }
      }
      const [banner, vertical] = ads[(i + 6) % 6];
      k.box(trim, x - s * 0.333, h - 1.247, z, 0.206, 1.607, 6.216);
      k.face(banner, x - s * 0.443, h - 1.247, z, 6.141, 1.49, (-s * Math.PI) / 2);
      k.box(steel, x - s * 0.437, h - 2.476, z + 3.908, 0.427, 4.894, 1.037);
      k.face(vertical, x - s * 0.672, h - 2.476, z + 3.908, 0.988, 4.818, (-s * Math.PI) / 2);
      if (s > 0 && i >= -3 && i <= 5) {
        // Goose-neck lamps cast a warm line along the upper rail.
        for (const at of [-2.31, 0, 2.31]) {
          k.bar(steel, [x - 0.2, h - 0.31, z + at], [x - 0.92, h - 0.21, z + at], 0.031);
          k.box(trim, x - 0.94, h - 0.21, z + at, 0.27, 0.123, 0.423);
          k.box(fixtures, x - 0.94, h - 0.282, z + at, 0.213, 0.05, 0.362);
        }
        k.box(trim, x - 0.93, h - 2.122, z - 3.87, 1.01, 4.08, 0.234);
        k.face(vertical, x - 0.93, h - 2.122, z - 3.735, 0.88, 3.97);
        for (let t = 0; t < 4; t++)
          k.box(coal, x + 2, h + 2.91 - t * 0.11, z - 1, 0.045, 0.032, 1.66 - t * 0.22);
        k.bar(steel, [x + 1, h + 1.966, z - 1], [x + 3, h + 1.966, z - 1], 0.024);
        for (let t = 0; t < 6; t++) k.box(trim, x + 2.618, h + 0.22 + t * 0.183, z + 2, 0.045, 0.069, 1.768);
        for (const v of [-3.41, 3.21]) {
          k.bar(steel, [x - 0.18, -7, z + v], [x - 0.18, h, z + v], 0.068);
        }
      }
      const tower = 13 + rng() * 12;
      k.box(0xb6ada6, x + s * 18, h / 2 - 1.2, z, 12, tower, 8.783);
      if (s > 0 && i < 4) {
        const roof = h / 2 - 1.2 + tower / 2;
        for (let j = -3; j <= 3; j++) k.box(trim, x + 12.2, roof + 0.337, z + 1.394 * j, 0.051, 0.705, 0.041);
        k.box(steel, x + 12.2, roof + 0.703, z, 0.051, 0.053, 8.62);
        k.box(cream, x + 14.8, roof + 0.72, z - 1.5, 3, 1.44, 2.8);
        if (i % 2 === 0) {
          k.bar(steel, [x + 14.8, roof, z], [x + 14.8, roof + 3.5, z], 0.06);
          for (const a of [-0.4, 0.4]) k.box(cream, x + 14.8, roof + 2.83, z + a, 0.16, 1.22, 0.237);
        }
      }
      for (let y = h / 2 - 2.34 + tower / 2; y > 1.2; y -= 2.71) {
        if (s > 0 && i < 4) {
          for (let j = -3; j < 3; j++) {
            const phase = Math.sin(y * 8 + j * 18);
            k.box(
              phase > 0.82 ? window : phase > 0.55 ? 0x77818b : 0x4c5360,
              x + 11.79,
              y,
              z + (j + 0.5) * 1.117,
              0.048,
              1.288,
              1.076,
            );
          }
        }
        k.box(0x969391, x + s * 11.911, y, z, 0.207, 1.363, 8.423);
        k.box(0xcac3b6, x + s * 11.768, y - 0.763, z, 0.343, 0.162, 8.723);
        for (let j = -3; j <= 3; j++) k.box(0xafa69e, x + s * 11.771, y, z + j * 1.117, 0.086, 1.429, 0.073);
      }
    }
  }
  // Layer the rooftops beyond the stop fence under the receding wires.
  k.box(0x59535d, -6, -8.5, -131, 115, 1, 110);
  for (let i = 0; i < 18; i++) {
    const x = (i - 9) * 6.8,
      z = -143 - rng() * 22,
      h = 4 + rng() * 11;
    k.box(walls[i % 4], x, h / 2 - 5, z, 6.68, h + 10, 9);
    k.box(cream, x, h, z, 6.79, 0.19, 9.14);
    k.box(steel, x - 1, h + 0.73, z, 2.9, 1.45, 3);
    for (let y = 0; y < h - 1; y += 2.78) {
      k.box(cream, x, y - 0.82, z + 4.6, 6.76, 0.19, 0.68);
      for (let j = -2; j <= 2; j++)
        k.box(rng() > 0.86 ? window : 0x545465, x + j * 1.2, y, z + 4.53, 0.87, 1.24, 0.04);
    }
  }
  const leaves = tex(384, 384, (c) => {
    for (let j = 0; j < 2500; j++) {
      const a = rng() * Math.PI * 2,
        r = 167 * Math.sqrt(rng());
      const t = Math.floor((0.33 + rng() * 0.53 + 0.12 * Math.sin(a * 5)) * 165);
      c.fillStyle = 'rgb(' + t + ',' + (t + 18) + ',' + Math.round(t * 0.54) + ')';
      c.beginPath();
      c.ellipse(
        192 + Math.sin(a) * r,
        192 + Math.cos(a) * r,
        4 + rng() * 6,
        2 + rng() * 4,
        rng() * 4,
        0,
        Math.PI * 2,
      );
      c.fill();
    }
  });
  const crown = new T.MeshStandardMaterial({
    map: leaves,
    side: T.DoubleSide,
    alphaTest: 0.46,
    roughness: 0.94,
  });
  const sprig = new T.PlaneGeometry();
  for (let i = 0; i < 16; i++) {
    const z = 6 - i * 5.4,
      x = 13.16 + rng() * 3,
      h = rng() * 1.44 - 1.68;
    k.bar(trim, [x, -8, z], [x, h, z], 0.278);
    for (let j = 0; j < 95; j++) {
      const a = rng() * 6.28,
        b = rng() * 3.14,
        r = Math.pow(rng(), 0.31) * 2.11,
        d = 1.16 + rng() * 1.16;
      k.put(
        sprig,
        crown,
        x + Math.cos(a) * r * Math.sin(b),
        h + Math.cos(b) * r * 1.28,
        z + Math.sin(a) * r * Math.sin(b),
        d,
        d * 1.36,
        1,
        new T.Euler(rng() - 0.5, -rng() * 1.97, rng()),
      );
    }
  }
}
export function district(scene: T.Scene) {
  const k = new Kit();
  catenary(k);
  k.build(scene);
  // Distant facades are outside the small, high resolution platform shadow frustum.
  shops(k);
  k.build(scene, false);
}
