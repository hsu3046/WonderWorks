// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { Kit, art, type, rect, coal, steel, cream, shade, type Ink } from './geometry';

const red = '#ee4928',
  white = '#fffef8',
  black = '#161920',
  green = '#19682c';
function badge(c: Ink, x: number, y: number, n: string, r: number, local = false) {
  c.beginPath();
  c.roundRect(x - r, y - r, r * 2, r * 2, 0.19 * r);
  c.strokeStyle = local ? '#ffd116' : red;
  c.lineWidth = r * 0.19;
  c.stroke();
  type(c, local ? 'JB' : 'JC', x, y - r * 0.38, r * 0.56);
  type(c, n, x, y + r * 0.31, r * 0.93);
}

// The leading station is on the tip side. Only that neighbour is numbered.
function stationName(west: boolean, local = false) {
  return art(
    1440,
    444,
    (c) => {
      const wash = c.createLinearGradient(0, 0, 0, 444);
      for (const [at, col] of [
        [0, '#b6b3ae'],
        [0.1, '#efeee9'],
        [0.46, '#fffffc'],
        [0.77, '#f6f6f2'],
        [1, '#c5c1bd'],
      ] as const)
        wash.addColorStop(at, col);
      c.fillStyle = wash;
      c.fillRect(0, 0, 1440, 444);
      badge(c, 426, 105, local ? '06' : '07', 47, local);
      type(c, '高 円 寺', 720, 104, 117, '#101114', 800, 412);
      type(c, 'こうえんじ', 720, 195, 43, black, 800);
      type(c, '高圆寺', 1007, 77, 35, '#49494a');
      type(c, '고엔지', 1007, 135, 35, '#49494a');
      rect(c, black, 1334, 68, 49, 49);
      type(c, '区', 1358, 94, 37, white);
      c.fillStyle = green;
      c.beginPath();
      c.moveTo(16, 264);
      c.lineTo(87, 231);
      c.lineTo(1440, 231);
      c.lineTo(1440, 297);
      c.lineTo(87, 297);
      c.fill();
      rect(c, local ? '#fcc906' : '#ff631e', 689, 231, 62, 66);
      type(c, west ? '阿佐ケ谷' : '中 野', west ? 219 : 179, 265, 54, white, 760);
      type(c, west ? '中 野' : '阿佐ケ谷', 1321, 265, 42, white, 680);
      badge(c, 84, 338, local ? (west ? '05' : '07') : west ? '08' : '06', 25, local);
      type(c, west ? 'Asagaya' : 'Nakano', 194, 339, 40, black, 480);
      type(c, west ? 'Nakano' : 'Asagaya', 1321, 339, 39, black, 480);
      type(c, 'Kōenji', 720, 355, 65, black, 740);
      const rim = c.createLinearGradient(0, 0, 1440, 0);
      for (const edge of [0, 1]) {
        rim.addColorStop(edge, '#362e2b42');
        rim.addColorStop(edge ? 0.94 : 0.06, '#362e2b00');
      }
      c.fillStyle = rim;
      c.fillRect(0, 0, 1440, 444);
      rect(c, '#ffffff88', 0, 429, 1440, 3);
    },
    1.03,
  );
}
const eastBoard = stationName(false),
  westBoard = stationName(true);
export const nameBoard = stationName(false, true);
export const stripe = art(
  512,
  64,
  (c) => {
    rect(c, white, 0, 0, 512, 64);
    c.fillStyle = '#bd3034';
    for (let x = -64; x < 512; x += 64) {
      c.beginPath();
      c.moveTo(x, 64);
      c.lineTo(x + 51, 0);
      c.lineTo(x + 86, 0);
      c.lineTo(x + 34, 64);
      c.fill();
    }
  },
  0.42,
);
export const pillar = [false, true].map((local) =>
  art(
    160,
    960,
    (c) => {
      rect(c, white, 0, 0, 160, 960);
      rect(c, local ? '#ffd116' : red, 0, 0, 160, 66);
      badge(c, 80, 151, local ? '06' : '07', 55, local);
      Array.from('こうえんじ').forEach((s, i) => type(c, s, 80, 290 + i * 110, 98));
      rect(c, '#82b946', 0, 837, 160, 123);
      type(c, '杉 並 区', 80, 899, 34, white);
    },
    0.67,
  ),
);
function departures(no: number) {
  const west = no === 3;
  return art(
    1152,
    414,
    (c) => {
      rect(c, '#181819', 0, 0, 1152, 414);

      const x = west ? 160 : 0;
      type(c, String(no), west ? 79 : 1072, 66, 121, white);
      rect(c, '#565457', west ? 154 : 993, 12, 3, 112);
      type(c, '中央線（快速）', x + 184, 46, 49, white, 700, 327);
      type(c, 'Chūō Line (Rapid)', x + 184, 102, 30, white, 540);
      rect(c, red, x + 367, 0, 89, 135);
      type(c, 'JC', x + 411, 68, 44, white, 750);
      type(c, west ? '三鷹・立川・高尾方面' : '中野・新宿・東京方面', x + 722, 47, 48, white, 650, 473);
      type(
        c,
        west ? 'for Mitaka, Tachikawa & Takao' : 'for Nakano, Shinjuku & Tōkyō',
        x + 722,
        102,
        29,
        white,
        530,
        466,
      );
      rect(c, '#080910', 15, 145, 1122, 254);
      c.shadowColor = '#ff8f365e';
      c.shadowBlur = 10;
      for (let i = 0; i < 2; i++) {
        const y = 211 + i * 120;
        rect(c, '#f27c39', 40, y - 44, 196, 84);
        type(c, '快 速', 139, y, 61, black);
        type(c, west ? ['17:26', '17:32'][i] : ['17:25', '17:29'][i], 415, y, 82, '#ffad47');
        type(c, west ? ['高　尾', '青　梅'][i] : '東　京', 715, y, 79, '#ffad47');
        type(c, '12 両', 1000, y, 69, '#acff86');
      }
      c.shadowBlur = 0;
      rect(c, '#363535', 15, 268, 1122, 4);
      for (let x = 15; x < 1138; x += 6) rect(c, '#10101375', x, 145, 2, 254);
      for (let y = 147; y < 399; y += 6) rect(c, '#10101375', 15, y, 1122, 2);
      const glass = c.createLinearGradient(45, 145, 120, 400);
      glass.addColorStop(0, '#b3c2dd1f');
      glass.addColorStop(0.46, '#fafbea08');
      glass.addColorStop(0.47, '#0806110c');
      glass.addColorStop(1, '#2f25240a');
      c.fillStyle = glass;
      c.fillRect(15, 145, 1122, 254);
    },
    1.17,
  );
}
const clock = art(512, 512, (c) => {
  c.fillStyle = '#c7ffd6';
  c.beginPath();
  c.arc(256, 256, 254, 0, Math.PI * 2);
  c.fill();
  c.translate(256, 256);
  for (let i = 0; i < 60; i++) {
    rect(c, black, -3, -247, 6, i % 5 ? 11 : 24);
    c.rotate(Math.PI / 30);
  }
  for (let n = 1; n <= 12; n++)
    type(c, String(n), 190 * Math.sin((n * Math.PI) / 6), -190 * Math.cos((n * Math.PI) / 6), 41);
  for (const [v, len, w] of [
    [23 / 60, 190, 10],
    [(5 + 23 / 60) / 12, 138, 18],
  ]) {
    c.save();
    c.rotate(v * 2 * Math.PI);
    rect(c, black, -w / 2, -len, w, len + 25);
    c.restore();
  }
});
clock.transparent = true;
export const exit = art(900, 250, (c) => {
  rect(c, '#ffd234', 0, 0, 900, 250);
  type(c, '↓', 142, 133, 190);
  type(c, '出 口', 513, 92, 135);
  type(c, 'Exit     出口     나가는 곳', 514, 201, 48);
});
export function board(
  k: Kit,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  mat: ReturnType<typeof art>,
) {
  k.box(coal, x, y, z, w + 0.045, h + 0.045, 0.13);
  k.box(steel, x, y + h / 2 + 0.017, z, w + 0.06, 0.014, 0.15);
  k.face(mat, x, y, z + 0.067, w, h);
  for (const end of [-1, 1]) {
    k.box(steel, x + end * (w / 2 + 0.012), y, z, 0.022, h + 0.023, 0.145);
    k.box(steel, x + end * w * 0.38, y + h / 2 + 0.042, z, 0.116, 0.05, 0.09);
    k.box(steel, x, y + end * (h / 2 + 0.009), z + 0.058, w, 0.012, 0.038);
    for (const edge of [-1, 1])
      k.dot(coal, x + end * (w / 2 + 0.012), y + edge * (h / 2 - 0.035), z + 0.074, 0.009, 0.009, 0.005);
  }
  for (const s of [-1, 1]) k.bar(coal, [x + s * w * 0.38, y + h / 2, z], [x + s * w * 0.38, 3.84, z], 0.016);
}
export function signs(k: Kit) {
  for (const z of [-4.35, -16.93, -39, -60]) {
    board(k, z === -4.35 ? 1.22 : -1.85, 2.89, z, 2.19, 0.68, z === -4.35 ? eastBoard : westBoard);
  }
  for (const n of [3, 4]) {
    const display = departures(n);
    for (const z of [-18.7, -55]) board(k, (n === 3 ? -1 : 1) * 1.99, 2.64, z, 2.24, 0.79, display);
  }
  k.bar(coal, [0.535, 2.64, -18.8], [0.535, 2.64, -18.59], 0.322);
  k.face(clock, 0.535, 2.64, -18.581, 0.59, 0.59);
  board(k, 0, 2.46, -22.3, 2, 0.56, exit);
  for (const n of [1, 2, 3, 4]) {
    const guide = art(896, 216, (c) => {
      rect(c, white, 0, 0, 896, 216);
      rect(c, n < 3 ? '#ffca00' : red, 207, 0, 38, 216);
      rect(c, black, 0, 0, 207, 216);
      type(c, '' + n, 102, 115, 180, white);
      type(c, n < 3 ? '中央・総武線 各駅停車' : '中央線（快速）', 567, 66, 60, black, 720, 600);
      type(
        c,
        ['三鷹方面', '中野・新宿・千葉方面', '三鷹・立川・高尾方面', '中野・新宿・東京方面'][n - 1],
        562,
        151,
        44,
      );
    });
    for (const z of [-1, -29, -50])
      if (n < 3 || z !== -1) board(k, (n < 3 ? -13 : 0) + (n % 2 ? -2.55 : 2.55), 2.61, z, 1.95, 0.47, guide);
  }
}
export function posterStand(k: Kit) {
  const poster = art(
    1200,
    700,
    (c) => {
      for (let i = 0; i < 2; i++) {
        c.save();
        c.translate(i * 610, 0);
        const sky = c.createLinearGradient(0, 0, 0, 600);
        sky.addColorStop(0, i ? '#263445' : '#2562a1');
        sky.addColorStop(0.57, i ? '#fe9860' : '#caebff');
        sky.addColorStop(1, '#294967');
        c.fillStyle = sky;
        c.fillRect(0, 0, 592, 700);
        c.fillStyle = '#fff9cc';
        c.beginPath();
        c.arc(190, 302, 42, 0, 7);
        c.fill();
        for (let j = 0; j < 5; j++) {
          c.fillStyle = ['#666398', '#405380', '#273959', '#223344', '#192334'][j];
          c.beginPath();
          c.moveTo(0, 700);
          for (let x = 0; x < 600; x += 2)
            c.lineTo(
              x,
              444 +
                j * 36 +
                Math.sin(x * 0.014 + j) * 27 +
                Math.sin(x * 0.057) * 6 -
                (178 * Math.exp(-((x - 340) ** 2) / 13900)) / (1 + 3 * j),
            );
          c.lineTo(600, 700);
          c.fill();
        }
        type(c, i ? '中央線の、その先へ。' : '旅は、つづく。', 299, 99, 49, white, 500);
        type(c, i ? '信 州   S H I N S H U' : '富 士   F U J I', 296, 591, 44, white);
        type(c, '週末、電車で出かけよう。', 296, 650, 24, white);
        c.restore();
      }
    },
    0.63,
  );
  const x = 0.19,
    z = -16.44;
  for (const s of [-1, 1]) {
    k.box(trimColor, x, 0.9, z + s * 0.95, 0.11, 1.8, 0.1);
    shade(k, x, z + s * 0.95, 0.9, 0.85);
  }
  k.box(trimColor, x, 1.49, z, 0.18, 1.42, 2.29);
  k.box(cream, x + 0.094, 1.49, z, 0.026, 1.31, 2.19);
  k.face(poster, x + 0.109, 1.49, z, 2.13, 1.24, Math.PI / 2);
}
const trimColor = 0x605950;
