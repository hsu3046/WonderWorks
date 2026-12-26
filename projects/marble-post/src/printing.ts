// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// All packaging, cancels and the post office cat are drawn for this workshop.
import { ink, pi, tau, rand, type Ctx } from './kit.ts';
import { redSheep, printYear, mountainStamp } from './greeting.ts';

export const cream = '#fff4d7',
  navy = '#163747',
  red = '#c23623',
  marigold = '#e6aa43';
const random = rand(371);
export function type(
  c: Ctx,
  label: string,
  x: number,
  y: number,
  size: number,
  color = navy,
  style = 'bold',
  face = 'Georgia, "Hiragino Mincho ProN", serif',
) {
  c.fillStyle = color;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = style + ' ' + size + 'px ' + face;
  c.fillText(label, x, y);
}
export function lines(c: Ctx, color: string, width: number, ...path: [number, number][]) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.beginPath();
  path.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.stroke();
}
export function dot(c: Ctx, x: number, y: number, r: number, fill: string) {
  c.beginPath();
  c.arc(x, y, r, 0, tau);
  c.fillStyle = fill;
  c.fill();
}
function wear(c: Ctx, w: number, h: number, grain = random) {
  for (let i = 0; i < (w * h) / 19; i++) {
    c.fillStyle = i % 3 === 0 ? 'rgba(69,36,7,.11)' : 'rgba(255,244,205,.13)';
    c.fillRect(grain() * w, grain() * h, grain() * 3, grain() * 2);
  }
}
export function circle(c: Ctx, x: number, y: number, r: number, color: string, width: number) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.beginPath();
  c.arc(x, y, r, 0, tau);
  c.stroke();
}
export function heart(c: Ctx, x: number, y: number, r: number, color = red) {
  c.save();
  c.translate(x, y);
  c.scale(r, r);
  c.beginPath();
  c.moveTo(0, 0.83);
  c.bezierCurveTo(-2, -0.3, -0.58, -1.45, 0, -0.6);
  c.bezierCurveTo(0.58, -1.45, 2, -0.3, 0, 0.83);
  c.fillStyle = color;
  c.fill();
  c.restore();
}
function mailCat(c: Ctx, x: number, y: number, size: number) {
  c.save();
  c.translate(x, y);
  c.scale(size / 200, size / 200);
  c.fillStyle = navy;
  c.beginPath();
  c.moveTo(-87, -12);
  c.lineTo(-85, -95);
  c.lineTo(-40, -58);
  c.bezierCurveTo(-20, -65, 12, -65, 37, -57);
  c.lineTo(83, -93);
  c.lineTo(86, -14);
  c.bezierCurveTo(107, 60, 49, 77, -2, 77);
  c.bezierCurveTo(-50, 77, -102, 55, -87, -12);
  c.fill();
  for (const s of [-1, 1]) {
    dot(c, 38 * s, -5, 18, cream);
    dot(c, 38 * s + 4, -10, 10, navy);
    dot(c, 38 * s + 8, -14, 3, cream);
    c.fillStyle = red;
    c.beginPath();
    c.moveTo(61 * s, -50);
    c.lineTo(76 * s, -74);
    c.lineTo(74 * s, -38);
    c.fill();
    for (const j of [-1, 0, 1]) lines(c, navy, 3, [s * 79, 18 + j * 7], [s * 114, 17 + j * 15]);
  }
  c.fillStyle = cream;
  c.beginPath();
  c.moveTo(-25, 75);
  c.quadraticCurveTo(-24, 35, 0, 10);
  c.quadraticCurveTo(24, 35, 25, 75);
  c.fill();
  heart(c, 0, 14, 9, '#f67859');
  c.lineCap = 'round';
  lines(c, navy, 3, [-9, 32], [0, 26], [9, 32]);
  c.fillStyle = red;
  c.fillRect(-60, 67, 120, 13);
  dot(c, 0, 82, 13, marigold);
  dot(c, 0, 87, 3, navy);
  c.restore();
}
function cancel(c: Ctx, x: number, y: number, r: number) {
  c.save();
  c.globalAlpha = 0.85;
  c.translate(x, y);
  c.rotate(-0.27);
  c.scale(r / 96, r / 96);
  circle(c, 0, 0, 90, navy, 4);
  circle(c, 0, 0, 76, navy, 2);
  type(c, 'A I B', 0, -42, 23);
  type(c, '12 • 26', 0, 0, 32);
  type(c, 'P O S T', 0, 46, 18);
  for (const a of [-24, 24]) lines(c, navy, 2, [-72, a], [72, a]);
  for (let i = 0; i < 4; i++) {
    c.beginPath();
    c.moveTo(94, i * 20 - 30);
    c.bezierCurveTo(160, i * 20 - 76, 202, i * 20 + 12, 281, i * 20 - 42);
    c.stroke();
  }
  c.restore();
}
export function postage(c: Ctx, x: number, y: number, s: number, color = red) {
  c.save();
  c.translate(x, y);
  c.scale(s / 160, s / 160);
  c.fillStyle = cream;
  c.fillRect(-76, -96, 152, 192);
  for (let i = -90; i <= 90; i += 12)
    for (const sign of [-1, 1]) {
      dot(c, sign * 75, i, 4.8, cream);
      if (Math.abs(i) < 72) dot(c, i, sign * 96, 4.8, cream);
    }
  c.fillStyle = color;
  c.fillRect(-66, -86, 132, 172);
  type(c, 'P O S T', 0, -65, 17, cream);
  dot(c, 0, -1, 49, cream);
  mailCat(c, 0, -1, 76);
  type(c, '03', 0, 66, 24, cream);
  c.restore();
}
export function airBorder(c: Ctx, w: number, h: number) {
  for (let i = 0; i < 2; i++) {
    c.save();
    if (i) {
      c.translate(w, 0);
      c.rotate(pi / 2);
    }
    const W = i ? h : w,
      H = i ? w : h;
    for (const y of [0, H - 16]) {
      c.save();
      c.translate(0, y);
      c.transform(1, 0, -0.58, 1, 0, 0);
      for (let j = 0; j < W + 50; j += 84) {
        c.fillStyle = red;
        c.fillRect(j, 0, 28, 16);
        c.fillStyle = navy;
        c.fillRect(j + 42, 0, 28, 16);
      }
      c.restore();
    }
    c.restore();
  }
}
function wallPrint() {
  return ink(1024, 640, (c, w, h) => {
    c.fillStyle = '#fff2d1';
    c.fillRect(0, 0, w, h);
    airBorder(c, w, h);
    dot(c, 284, 286, 202, '#ebaa49');
    mailCat(c, 284, 299, 312);
    for (const d of [-1, 1]) dot(c, 285 + d * 94, 455, 22, navy);
    lines(c, '#beac88', 2, [529, 61], [529, 577]);
    type(c, 'A I B   P O S T', 283, 551, 31);
    heart(c, 722, 195, 69);
    type(c, 'For you', 759, 335, 99, navy, 'italic');
    type(c, 'お た よ り で す', 766, 452, 37, red);
    c.save();
    c.translate(912, 100);
    c.rotate(0.11);
    postage(c, 0, 0, 94);
    c.restore();
    for (const y of [401, 506]) lines(c, '#a69773', 2, [581, y], [945, y]);
    type(c, 'Nº  8277     •     PAR  AVION', 773, 558, 21);
    wear(c, w, h);
  });
}
// A separate print keeps the surprise out of the wall frame. Its grain is
// independent of the workshop, including in a full-resolution card export.
export function card(scale = 2) {
  const w = 1024,
    h = 640;
  return ink(w * scale, h * scale, c => {
    c.scale(scale, scale);
    c.fillStyle = '#fff2d1';
    c.fillRect(0, 0, w, h);
    airBorder(c, w, h);
    redSheep(c);
    printYear(c);
    type(c, 'A I B   P O S T', 270, 548, 31);
    for (const x of [124, 416]) dot(c, x, 546, 4, '#bc8228');
    wear(c, w, h, rand(2027));
  });
}
function parcel(greeting = false) {
  return ink(768, 432, (c, w, h) => {
    c.fillStyle = cream;
    c.fillRect(0, 0, w, h);
    airBorder(c, w, h);
    c.fillStyle = navy;
    c.fillRect(43, 45, 197, 55);
    type(c, 'AIR MAIL', 141, 75, 27, cream);
    if (greeting) mountainStamp(c, 659, 106, 0.98);
    else postage(c, 659, 106, 101);
    cancel(c, 531, 121, 75);
    type(c, 'Mademoiselle Minou', 358, 232, 43, navy, 'italic');
    type(c, '27, Rue des Fleurs', 381, 315, 36, navy, 'italic');
    for (const y of [267, 354]) lines(c, '#b99e79', 2, [110, y], [610, y]);
    wear(c, w, h, greeting ? rand(127) : random);
  });
}
const titles = [
  '花と果実',
  '小さな図鑑',
  'PAPER & INK',
  '世界の切手',
  '図  案  集',
  'Botanica',
  'TRAVEL NOTES',
  'くらしの手帖',
  '月と星の地図',
  'LE JARDIN',
  '道具の本',
  'Coffee Atlas',
];
export const spines = [
  '#934634',
  '#375551',
  '#ad7d36',
  '#355067',
  '#8a3729',
  '#676b44',
  '#8c6444',
  '#344a62',
  '#9b6b32',
  '#297575',
  '#733932',
  '#535657',
];
function spine(title: string, index: number) {
  return ink(768, 96, (c, w, h) => {
    c.fillStyle = spines[index];
    c.fillRect(0, 0, w, h);
    for (const x of [17, 25, 110, 665, 743, 751]) lines(c, '#d8b278', 2, [x, 5], [x, h - 5]);
    const gradient = c.createLinearGradient(0, 0, 0, h);
    gradient.addColorStop(0, '#0005');
    gradient.addColorStop(0.45, '#fff1');
    gradient.addColorStop(1, '#0006');
    c.fillStyle = gradient;
    c.fillRect(0, 0, w, h);
    type(c, String(1906 + index * 7), 68, h / 2, 22, cream);
    type(c, title, 386, h / 2 + 2, 44, cream);
    circle(c, 702, 48, 22, cream, 2);
    type(c, 'M', 702, 49, 23, cream);
    wear(c, w, h);
  });
}
// Faded gilt on the bookcloth. The base fabric is visible through the ink.
function jacket(j: number) {
  return ink(
    896,
    576,
    (c, w, h) => {
      const gold = '#e1bf80';
      for (const i of [21, 30, 47]) {
        c.strokeStyle = i === 30 ? '#eac890' : gold;
        c.lineWidth = i === 30 ? 3 : 1.4;
        c.strokeRect(i, i, w - i * 2, h - i * 2);
      }
      for (const x of [47, w - 47])
        for (const y of [47, h - 47]) {
          const dx = x < w / 2 ? 1 : -1,
            dy = y < h / 2 ? 1 : -1;
          dot(c, x, y, 5.2, gold);
          c.save();
          c.translate(x, y);
          c.scale(dx, dy);
          lines(c, gold, 2, [0, 99], [12, 68], [12, 12], [68, 12], [99, 0]);
          lines(c, gold, 2, [1, 59], [56, 1]);
          dot(c, 22, 22, 3.4, gold);
          c.restore();
        }
      c.save();
      c.translate(214, 242);
      circle(c, 0, 0, 104, gold, 3);
      circle(c, 0, 0, 97, gold, 1.5);
      for (let i = 0; i < 24; i++) {
        c.rotate(tau / 24);
        lines(c, gold, i % 3 ? 1.7 : 3.8, [0, 106], [0, i % 3 ? 115 : 124]);
        if (i % 3 === 0) dot(c, 0, 129, 3.74, gold);
      }
      if (j === 0) {
        c.beginPath();
        c.arc(-4, 0, 70, 0.92, 5.32);
        c.bezierCurveTo(-62, -57, -56, 62, 38, 56);
        c.fillStyle = gold;
        c.fill();
      } else if (j === 1) {
        for (let i = 0; i < 8; i++) {
          c.rotate(pi / 4);
          c.beginPath();
          c.ellipse(0, 38, 14, 31, 0, 0, tau);
          c.stroke();
        }
      } else {
        for (let i = 0; i < 4; i++) lines(c, gold, 2.9, [-62, 31 + i * 8], [-5, -48 + i * 8], [58, 31 + i * 8]);
      }
      c.restore();
      lines(c, gold, 1.6, [75, 436], [304, 436]);
      type(c, ['M O O N    /    0 3', 'F L O R A    /    0 5', 'A L P S    /    0 7'][j], 186, 473, 18, gold);
      c.globalCompositeOperation = 'destination-out';
      for (let i = 0; i < 12500; i++)
        c.fillRect(Math.floor(random() * w), Math.floor(random() * h), random() * 3, random() * 1.56);
    },
    true,
  );
}
function tin(name: string, sub: string, base: string, spot: string, seq: number) {
  return ink(1536, 768, (c, w, h) => {
    c.fillStyle = base;
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 66; i++) {
      const x = i * 24;
      lines(c, '#fff2', 1, [x, 40], [x, h - 40]);
      for (const y of [83, 686]) dot(c, x, y, 5, cream);
    }
    for (const y of [21, 38, 56, 706, 730, 744]) lines(c, '#fde0a1', y === 38 ? 8 : 3, [0, y], [w, y]);
    for (const x of [384, 1152]) {
      c.save();
      c.translate(x, 0);
      dot(c, 0, 379, 256, spot);
      circle(c, 0, 379, 249, cream, 4);
      circle(c, 0, 379, 266, marigold, 6);
      circle(c, 0, 379, 235, cream, 1);
      type(c, 'E S T .   1 9 2 6', 0, 236, 26, cream);
      type(c, name, 0, 364, seq ? 80 : 86, cream);
      lines(c, cream, 3, [-176, 431], [176, 431]);
      type(c, sub, 0, 482, 27, cream);
      for (let i = -2; i <= 2; i++) dot(c, i * 21, 540, 4, cream);
      for (const s of [-1, 1]) {
        c.strokeStyle = marigold;
        c.lineWidth = 3;
        c.beginPath();
        c.moveTo(s * 225, 638);
        c.quadraticCurveTo(s * 371, 471, s * 323, 235);
        c.stroke();
        for (let j = 0; j < 9; j++) {
          const a = j * 0.23 - 0.6;
          c.save();
          c.translate(s * (278 + 48 * Math.cos(a)), 244 + j * 39);
          c.rotate(0.46 * s * (j % 2 ? 1 : -1));
          c.fillStyle = marigold;
          c.beginPath();
          c.ellipse(0, 0, 8, 24, 0, 0, tau);
          c.fill();
          c.restore();
        }
      }
      c.restore();
    }
    wear(c, w, h);
  });
}
function ruler() {
  return ink(2048, 186, (c, w, h) => {
    c.fillStyle = '#e1af69';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 800; i++) {
      c.fillStyle = 'rgba(99,45,23,' + random() * 0.09 + ')';
      c.fillRect(random() * w, random() * h, random() * 660, random() * 1.4);
    }
    for (let i = 0; i <= 560; i++) {
      const x = 24 + (i * 2000) / 560;
      lines(c, '#341e12', i % 10 === 0 ? 2.4 : 1.4, [x, 0], [x, i % 10 === 0 ? 46 : i % 5 ? 17 : 30]);
      if (i % 10 === 0) type(c, String(i / 10), x, 68, 22, i % 100 === 0 ? red : '#341e12');
      if (i % 5 === 0) lines(c, '#351d13', 1.6, [x, h - 4], [x, h - (i % 10 ? 18 : 29)]);
    }
    type(c, 'A I B     •     A R T    S U P P L Y      /      Nº  05', w / 2, 126, 21, red);
    wear(c, w, h);
  });
}
export function prints() {
  return {
    wallPrint: wallPrint(),
    card: card(),
    cardBack: parcel(true),
    parcel: parcel(),
    ruler: ruler(),
    spines: titles.map(spine),
    covers: [0, 1, 2].map(jacket),
    keys: ink(
      1024,
      128,
      c => {
        for (let i = 0; i < 8; i++) {
          const x = 64 + 128 * i;
          circle(c, x, 64, 51, '#fbe8bf', 3.8);
          circle(c, x, 64, 44, '#fbe8bf', 1.6);
          type(c, String(i + 1).padStart(2, '0'), x, 66, 51, cream);
        }
        c.globalCompositeOperation = 'destination-out';
        for (let i = 0; i < 4241; i++) c.fillRect(random() * 1024, random() * 128, random() * 2, random() * 2);
      },
      true,
    ),
    pencil: ink(
      1024,
      72,
      c => {
        type(c, 'HINOKI   •   COLOUR   2700    JAPAN    HB', 512, 36, 37, '#402012');
      },
      true,
    ),
    mail: ink(
      512,
      144,
      c => {
        type(c, 'A I B    P O S T', 256, 76, 44, cream);
      },
      true,
    ),
    tins: [
      tin('珈 琲', 'K I S S A   •   K O B E', '#1e4340', '#94352b', 0),
      tin('月 の 茶', 'T S U K I   •   T E A', '#a02c24', '#14384b', 1),
      tin('Biscuits', 'M A I S O N   N º  1 2', '#b77835', '#154d54', 2),
    ],
    tags: [navy, red, '#468773', '#be702c', '#674558'].map((color, i) =>
      ink(366, 610, (c, w, h) => {
        c.fillStyle = cream;
        c.fillRect(0, 0, w, h);
        postage(c, 183, 318, 310, color);
        type(c, '0 0 ' + (i + 1), 183, 554, 27, color);
        wear(c, w, h);
      }),
    ),
    logo: ink(
      512,
      512,
      c => {
        dot(c, 256, 256, 250, cream);
        circle(c, 256, 256, 236, red, 10);
        mailCat(c, 256, 260, 370);
      },
      true,
    ),
    ticket: ink(512, 160, (c, w, h) => {
      c.fillStyle = '#f7dcaa';
      c.fillRect(0, 0, w, h);
      c.strokeStyle = red;
      c.lineWidth = 4;
      c.strokeRect(9, 9, w - 18, h - 18);
      type(c, '急 行    ー    ３ 番 線', 258, 60, 41, red);
      type(c, 'M A R B L E    E X P R E S S   0 3', 256, 120, 19, red);
      wear(c, w, h);
    }),
  };
}
export type Prints = ReturnType<typeof prints>;
