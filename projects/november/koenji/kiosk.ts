// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { Kit, art, light, rect, type, shade, cream, steel, coal, trim, type Ink } from './geometry';
import { stock, machineZ, shelf, spacing } from './drinks';
import { selections, products, drawLabel } from './labels';
import { finish } from './finishes';
import { umbrella } from './umbrella';
import { varnish } from './glazing';

const enamel = finish(0xe3e4df, 'enamel');
enamel.roughness = 0.29;
const cold = light(0xc9f5ff, 2),
  hot = light(0xff5929, 2),
  pane = varnish(0.133, 0x416a81);
const trimWhite = light(0xe5f9ff, 0.83);
function logo(c: Ink, x: number, y: number, size: number, color: string) {
  c.save();
  c.translate(x, y);
  c.transform(1, 0, -0.26, 1, 0, 0);
  type(c, 'acure', 0, 0, size, color, 800);
  c.restore();
}
const header = art(
  1152,
  148,
  (c) => {
    const grad = c.createLinearGradient(0, 0, 0, 148);
    grad.addColorStop(0, '#acc4cb');
    grad.addColorStop(0.16, '#f5fbfc');
    grad.addColorStop(0.82, '#fbfeff');
    grad.addColorStop(1, '#aebfc0');
    c.fillStyle = grad;
    c.fillRect(0, 0, 1152, 148);
    logo(c, 183, 65, 112, '#008fb5');
    type(c, 'ア キ ュ ア', 190, 124, 18, '#007c94');
    type(c, 'いつもの場所で、いつもと違うひととき。', 731, 72, 34, '#374655');
    rect(c, '#0697b4', 1065, 0, 65, 148);
    type(c, '24h', 1096, 76, 30, '#fff');
  },
  0.93,
);
const ad = art(
  640,
  860,
  (c) => {
    const g = c.createRadialGradient(383, 298, 21, 330, 367, 486);
    g.addColorStop(0, '#ff5c39');
    g.addColorStop(0.64, '#a01724');
    g.addColorStop(1, '#260e1c');
    c.fillStyle = g;
    c.fillRect(0, 0, 640, 860);
    type(c, 'ひと息、深く。', 320, 72, 71, '#fff9df', 800);
    type(c, '極深煎りのコクと、澄んだ後味。', 320, 147, 27, '#fff3df');
    c.save();
    c.translate(328, 452);
    c.rotate(0.22);
    c.fillStyle = '#121418';
    c.beginPath();
    c.roundRect(-138, -182, 276, 454, 34);
    c.fill();
    c.beginPath();
    c.moveTo(-137, -151);
    c.lineTo(-77, -220);
    c.lineTo(77, -220);
    c.lineTo(137, -151);
    c.fill();
    rect(c, '#171415', -78, -268, 156, 58);
    type(c, 'K', 0, -95, 124, '#edc375', 900);
    type(c, 'K I S S A', 0, -12, 30, '#fff3ad');
    type(c, 'BLACK', 0, 61, 76, '#fff7da');
    type(c, '深 煎 り   無 糖', 0, 157, 30, '#edd8b8');
    const gloss = c.createLinearGradient(-137, 0, 137, 0);
    gloss.addColorStop(0, '#fdb94f0a');
    gloss.addColorStop(0.24, '#fff9da4f');
    gloss.addColorStop(0.66, '#00000011');
    gloss.addColorStop(0.96, '#eeeaff46');
    c.fillStyle = gloss;
    c.fillRect(-137, -160, 274, 411);
    c.restore();
    rect(c, '#bf9a57', 27, 764, 586, 3);
    type(c, 'K I S S A    C O F F E E', 320, 809, 39, '#fff8ed');
  },
  0.61,
);
const panel = art(
  720,
  316,
  (c) => {
    const g = c.createLinearGradient(0, 0, 0, 316);
    g.addColorStop(0, '#0077b4');
    g.addColorStop(0.65, '#9cf3f7');
    g.addColorStop(1, '#3f879b');
    c.fillStyle = g;
    c.fillRect(0, 0, 720, 316);
    for (let i = 0; i < 3; i++) {
      c.beginPath();
      c.moveTo(0, 320);
      for (let j = 0; j <= 720; j += 4)
        c.lineTo(j, 199 + Math.sin(j * 0.017 + i) * 24 + Math.sin(j * 0.12) * 6 + i * 34);
      c.lineTo(720, 320);
      c.fillStyle = ['#61a4ba', '#387793', '#125476'][i];
      c.fill();
    }
    type(c, '水のふるさとへ。', 268, 81, 59, '#fff', 750);
    type(c, '信州の天然水', 262, 155, 54, '#093d65');
    type(c, '北 ア ル プ ス の 雪 ど け 水', 257, 267, 22, 'white');
    c.save();
    c.translate(611, 160);
    c.rotate(0.18);
    rect(c, '#b9f5ff', -48, -107, 96, 238);
    rect(c, '#e2f6ff', -20, -141, 40, 36);
    c.scale(0.46, 0.39);
    c.translate(-256, -235);
    c.beginPath();
    c.rect(146, 0, 220, 512);
    c.clip();
    drawLabel(c, 0);
    c.restore();
  },
  0.81,
);
const reader = art(320, 404, (c) => {
  rect(c, '#13151e', 0, 0, 320, 404);
  rect(c, '#f0feff', 20, 26, 280, 137);
  type(c, 'ご利用可能な電子マネー', 160, 54, 18);
  for (let i = 0; i < 8; i++) {
    rect(
      c,
      ['#44ae3a', '#ee5073', '#2780cc', '#eac73a', '#8a51b8', '#278092', '#67b5ee', '#d05925'][i],
      32 + (i % 4) * 67,
      78 + 37 * Math.floor(i / 4),
      54,
      28,
    );
  }
  c.strokeStyle = '#6596aa';
  c.lineWidth = 7;
  c.beginPath();
  c.arc(160, 272, 81, 0, 7);
  c.stroke();
  type(c, 'IC', 161, 263, 46, '#80ffff', 800);
  type(c, 'タッチ', 160, 313, 21, '#fff');
  rect(c, '#73fe96', 110, 369, 100, 8);
});
const payments = art(
  360,
  288,
  (c) => {
    rect(c, '#fafbf4', 0, 0, 360, 288);
    type(c, 'お 問 い 合 わ せ', 180, 32, 31);
    rect(c, '#253345', 14, 60, 332, 4);
    for (let j = 0; j < 5; j++) rect(c, '#59636e', 23, 78 + j * 11, 301 - (j % 3) * 55, 6);
    type(c, '自動販売機番号  KT-0724', 180, 172, 24);
    rect(c, '#323240', 17, 198, 329, 76);
    type(c, 'おつりをお忘れなく', 181, 236, 28, 'white');
  },
  0.64,
);
const backdrop = art(
  576,
  184,
  (c) => {
    const g = c.createLinearGradient(0, 0, 0, 184);
    g.addColorStop(0, '#43ddfa');
    g.addColorStop(0.22, '#109bc1');
    g.addColorStop(0.94, '#043b77');
    g.addColorStop(1, '#051733');
    c.fillStyle = g;
    c.fillRect(0, 0, 576, 184);
    for (let i = 0; i < 12; i++) {
      const l = c.createRadialGradient(i * 48 + 24, 6, 1, i * 48 + 24, 6, 27);
      l.addColorStop(0, '#fff');
      l.addColorStop(1, '#72efff00');
      c.fillStyle = l;
      c.fillRect(i * 48, 0, 48, 37);
    }
  },
  1.14,
);
const offer = art(
  336,
  128,
  (c) => {
    rect(c, '#fffce9', 0, 0, 336, 128);
    rect(c, '#df2e36', 6, 6, 324, 116);
    type(c, '期間限定', 168, 44, 54, '#fff');
    type(c, 'おすすめ！', 168, 97, 43, '#fff596');
  },
  0.92,
);
const strip = [false, true].map((warm) =>
  art(512, 121, (c) => {
    rect(c, warm ? '#bd221c' : '#023f60', 0, 0, 512, 121);
    rect(c, '#0f2028', 0, 0, 512, 40);
    type(c, warm ? 'あ た た か い' : 'つ め た い', 256, 82, 53, '#f1fcff');
  }),
);
const plate = art(
  896,
  555,
  (c) => {
    rect(c, '#eef1eb', 0, 0, 896, 555);
    c.fillStyle = '#0787ac';
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(616, 0);
    c.bezierCurveTo(419, 129, 260, 293, 195, 555);
    c.lineTo(0, 555);
    c.fill();
    logo(c, 608, 256, 99, '#0089ab');
    type(c, 'JR  EAST   CROSS  STATION', 723, 496, 20, '#07854a');
    for (let i = 0; i < 40; i++) rect(c, '#172636', 230 + i * 10, 526, 6, 22);
    rect(c, '#19252a', 43, 398, 85, 86);
    for (let j = 0; j < 7; j++) rect(c, '#fff', 51, 412 + j * 8, 71, 3);
  },
  0.62,
);
const prices = new Map<number, T.MeshBasicMaterial>();
function button(price: number) {
  if (!prices.has(price)) {
    const m = art(
      196,
      100,
      (c) => {
        c.beginPath();
        c.ellipse(98, 50, 96, 49, 0, 0, Math.PI * 2);
        const g = c.createLinearGradient(0, 0, 0, 100);
        g.addColorStop(0, '#8ba7b6');
        g.addColorStop(0.21, '#19222c');
        g.addColorStop(1, '#04050b');
        c.fillStyle = g;
        c.fill();
        type(c, '' + price, 89, 51, 62, '#ffefb5', 750);
        type(c, '円', 154, 61, 23, '#fff0b6');
      },
      1.49,
    );
    m.alphaTest = 0.35;
    prices.set(price, m);
  }
  return prices.get(price)!;
}
function machine(k: Kit, z: number, offset: number) {
  shade(k, 0.152, z, 2.6, 2.43);
  k.box(coal, 0.19, 0.123, z, 0.9, 0.18, 1.124);
  k.soft(enamel, 0.081, 1.023, z, 0.866, 1.878, 1.238);
  k.box(0x335561, 0.53, 1.335, z, 0.041, 0.983, 1.16);
  k.box(enamel, 0.605, 0.476, z, 0.235, 0.686, 1.2);
  k.face(plate, 0.724, 0.477, z, 1.174, 0.681, Math.PI / 2);
  k.box(enamel, 0.636, 1.881, z, 0.234, 0.182, 1.217);
  k.face(header, 0.755, 1.881, z, 1.174, 0.148, Math.PI / 2);
  k.face(ad, 0.091, 1.314, z + 0.624, 0.699, 0.941);
  for (const s of [-1, 1]) {
    k.box(enamel, 0.617, 1.034, z + 0.59 * s, 0.235, 1.802, 0.053);
    k.box(trimWhite, 0.643, 1.299, z + 0.558 * s, 0.026, 0.972, 0.011);
    k.box(trim, 0.737, 1.299, z + 0.563 * s, 0.012, 0.97, 0.006);
    for (const y of [0.15, 0.765, 1.754, 1.93])
      k.bar(steel, [0.734, y, z + s * 0.589], [0.739, y, z + s * 0.589], 0.005);
  }
  for (let row = 0; row < 3; row++) {
    const y = shelf(row);
    k.face(backdrop, 0.555, y + 0.166, z, 1.121, 0.29, Math.PI / 2);
    k.box(trimWhite, 0.624, y + 0.034, z, 0.185, 0.026, 1.127);
    k.box(enamel, 0.728, y + 0.009, z, 0.044, 0.071, 1.125);
    k.face(pane, 0.719, y + 0.163, z, 1.119, 0.233, Math.PI / 2);
    k.box(cold, 0.668, y + 0.291, z, 0.036, 0.009, 1.116);
    k.box(trim, 0.722, y + 0.051, z, 0.018, 0.009, 1.116);
    for (const [i, id] of selections[offset][row].entries()) {
      const p = z + (5.5 - i) * spacing;
      const heated = row === 2 && i > 5;
      k.face(strip[heated ? 1 : 0], 0.751, y + 0.041, p, 0.085, 0.019, Math.PI / 2);
      k.dot(0x232528, 0.752, y + 0.003, p, 0.021, 0.04, 0.069);
      k.face(button(products[id][8]), 0.764, y + 0.004, p, 0.064, 0.034, Math.PI / 2);
      k.box(heated ? hot : cold, 0.761, y - 0.015, p, 0.009, 0.004, 0.039);
      if ((row === 2 && (i === 2 || i === 8 || i === 10)) || (row === 1 && i === 5)) {
        k.face(offer, 0.616, y + (row === 2 ? 0.253 : 0.274), p, 0.09, 0.033, Math.PI / 2);
      }
    }
  }
  k.box(steel, 0.731, 0.662, z + 0.294, 0.017, 0.257, 0.514);
  k.face(panel, 0.743, 0.662, z + 0.294, 0.494, 0.238, Math.PI / 2);
  k.soft(coal, 0.758, 0.661, z - 0.064, 0.091, 0.197, 0.156);
  k.face(reader, 0.805, 0.661, z - 0.064, 0.141, 0.181, Math.PI / 2);
  k.soft(coal, 0.746, 0.765, z - 0.242, 0.049, 0.075, 0.163);
  k.box(steel, 0.775, 0.765, z - 0.242, 0.019, 0.032, 0.143);
  k.box(coal, 0.786, 0.772, z - 0.242, 0.009, 0.009, 0.123);
  k.face(payments, 0.736, 0.626, z - 0.239, 0.16, 0.128, Math.PI / 2);
  k.soft(coal, 0.737, 0.774, z - 0.065, 0.03, 0.039, 0.15);
  k.box(lightGreen, 0.756, 0.772, z - 0.089, 0.005, 0.011, 0.064);
  k.soft(0x14181f, 0.741, 0.717, z - 0.443, 0.053, 0.143, 0.228);
  k.bar(steel, [0.763, 0.732, z - 0.487], [0.79, 0.732, z - 0.487], 0.05);
  k.bar(0xc8b487, [0.79, 0.732, z - 0.487], [0.798, 0.732, z - 0.487], 0.039);
  k.box(coal, 0.804, 0.732, z - 0.487, 0.012, 0.006, 0.069);
  k.bar(coal, [0.766, 0.682, z - 0.399], [0.798, 0.682, z - 0.399], 0.036);
  k.soft(0xf99622, 0.804, 0.687, z - 0.402, 0.027, 0.027, 0.086, 0);
  k.soft(steel, 0.73, 0.347, z + 0.04, 0.05, 0.178, 0.746);
  k.soft(coal, 0.754, 0.347, z + 0.04, 0.052, 0.157, 0.717);
  k.box(0x414953, 0.785, 0.358, z + 0.04, 0.014, 0.068, 0.693);
  k.face(pane, 0.796, 0.349, z + 0.04, 0.686, 0.135, Math.PI / 2);
  k.soft(0xffab24, 0.749, 0.284, z - 0.455, 0.061, 0.126, 0.12);
  k.soft(coal, 0.771, 0.29, z - 0.455, 0.042, 0.098, 0.091);
}
const lightGreen = light(0x41ff71, 1.62);
export function fixtures(k: Kit) {
  stock(k);
  machineZ.forEach((z, i) => machine(k, z, i));
  const bin = art(
    512,
    84,
    (c) => {
      rect(c, '#fff', 0, 0, 512, 84);
      rect(c, '#009584', 0, 0, 512, 36);
      type(c, 'CANS・BOTTLES         PET BOTTLES', 256, 21, 22, '#fff');
      type(c, 'あきカン・びん　　　ペットボトル', 256, 62, 26);
    },
    0.7,
  );
  const recycle = art(
    160,
    168,
    (c) => {
      rect(c, '#164537', 0, 0, 160, 168);
      type(c, 'リサイクル', 80, 25, 22, 'white');
      type(c, '♻', 80, 90, 92, 'white');
      type(c, 'Recycle', 80, 146, 19, 'white');
    },
    0.59,
  );
  shade(k, 0.427, -5.884, 1.22, 1.13);
  const binBody = finish(0x373c40, 'enamel');
  k.soft(binBody, 0.425, 0.477, -5.86, 0.493, 0.944, 0.599);
  k.box(0x15181a, 0.433, 0.052, -5.86, 0.48, 0.084, 0.584);
  k.box(trim, 0.677, 0.281, -5.86, 0.012, 0.379, 0.538);
  k.box(binBody, 0.686, 0.282, -5.86, 0.01, 0.367, 0.524);
  k.bar(steel, [0.69, 0.412, -5.671], [0.704, 0.412, -5.671], 0.019);
  k.box(coal, 0.705, 0.414, -5.671, 0.004, 0.004, 0.023);
  for (const side of [-1, 1]) {
    k.box(trim, 0.43, 0.494, -5.86 + side * 0.299, 0.382, 0.012, 0.007);
    for (const y of [0.126, 0.465, 0.868])
      k.bar(steel, [0.58, y, -5.86 + side * 0.297], [0.58, y, -5.86 + side * 0.306], 0.008);
  }
  for (const p of [-5.993, -5.727]) {
    k.bar(cream, [0.669, 0.771, p], [0.697, 0.771, p], 0.109);
    k.bar(0x141114, [0.697, 0.771, p], [0.7, 0.771, p], 0.089);
  }
  k.face(bin, 0.676, 0.59, -5.86, 0.546, 0.089, Math.PI / 2);
  k.face(recycle, 0.425, 0.635, -5.557, 0.236, 0.251);
  k.box(trim, 0.687, 0.497, -5.86, 0.026, 0.032, 0.548);
  for (const z of [-13.84, -35, -48]) {
    for (const s of [-1, 1]) {
      const x = s * 0.389;
      shade(k, x, z, 2.2, 4.39);
      k.box(coal, x, 0.314, z, 0.28, 0.13, 3.211);
      for (const p of [-1.26, 1.26]) {
        k.box(trim, x, 0.187, z + p, 0.127, 0.369, 0.096);
        k.soft(coal, x, 0.038, z + p, 0.63, 0.071, 0.129);
      }
      for (let i = -2; i <= 2; i++) {
        const at = z + i * 0.627;
        k.soft(0xe0a760, x, 0.448, at, 0.537, 0.124, 0.59, 0.066 * s);
        k.soft(0xe4ad67, x - s * 0.247, 0.683, at, 0.119, 0.524, 0.579, s * 0.182);
        k.soft(0xe8b878, x - s * 0.284, 0.892, at, 0.122, 0.126, 0.574, s * 0.182);
      }
      for (const p of [-1.568, -0.314, 1.568]) {
        k.box(coal, x, 0.513, z + p, 0.057, 0.314, 0.038);
        k.soft(trim, x, 0.68, z + p, 0.45, 0.073, 0.066);
      }
    }
  }
  umbrella(k);
  k.box(0xb12821, 0.319, 1.27, -10.44, 0.186, 0.535, 0.312);
  k.bar(cream, [0.423, 1.269, -10.44], [0.438, 1.269, -10.44], 0.065);
}
