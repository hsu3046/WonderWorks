// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { random, tex } from '../shared/studio';
import { rect, type, type Ink } from './geometry';

// Original packaging designed around the narrow front arc of a cylindrical label.
// The back carries a barcode, ingredients block and recycling marks.
export const products = [
  // name, small print, package, base, accent, ink, contents, lid, yen
  ['天然水', '北アルプス', 'water', '#f7feff', '#60cbf6', '#0056ad', 0xb4e7fa, 0xf9ffff, 120],
  ['しずく', '奥多摩の水', 'water', '#beecff', '#2378b1', '#193683', 0xb2dffb, 0x2b85bb, 130],
  ['SURGE', 'ION SUPPLY', 'sport', '#0748ac', '#29b7eb', '#ffffff', 0xe5f4fa, 0xffffff, 170],
  ['ON +', 'BODY CHARGE', 'sport', '#beef24', '#58ae34', '#132821', 0xe4f8d1, 0xc5e841, 170],
  ['塩レモン', '瀬戸内産', 'soda', '#fff176', '#f6b515', '#114d99', 0xffe894, 0xedea1b, 160],
  ['ラムネ', '青 空', 'soda', '#00bce7', '#185cba', '#fffffa', 0x7ae7ff, 0xf5fafa, 150],
  ['お茶', '静岡県産', 'tea', '#d9ed66', '#64a22b', '#174d28', 0xcf9c31, 0x408745, 160],
  ['濃い緑茶', '宇 治', 'tea', '#025738', '#a7d943', '#fffee7', 0x906810, 0x205638, 160],
  ['麦茶', '国産大麦', 'tea', '#ffbe56', '#ba4b15', '#3f2420', 0xc87819, 0xf4f7fc, 150],
  ['ほうじ茶', '一番茶', 'tea', '#fff3de', '#a75523', '#3c1c13', 0xa75b1c, 0xd9a360, 160],
  ['紅茶', '白桃香る', 'tea', '#fff4ea', '#e88094', '#8f2649', 0xda7e23, 0xf5eeee, 180],
  ['珈琲ラテ', '北海道ミルク', 'latte', '#fff7df', '#b77745', '#402119', 0xc7834a, 0xffffff, 190],
  ['みかん', '愛 媛', 'fruit', '#ff960c', '#ed4614', '#fffcf1', 0xfbae15, 0xfff9dc, 190],
  ['りんご', '青 森', 'fruit', '#e53234', '#9b1429', '#fff4d7', 0xf0bd60, 0xd51a2d, 180],
  ['白桃', '山 梨', 'fruit', '#fff3ee', '#f6819c', '#a61246', 0xffcfba, 0xffffff, 180],
  ['ぶどう', '山 形', 'fruit', '#934bb6', '#42205c', '#ffffff', 0x5d1936, 0x42214e, 190],
  ['BLACK', '深 煎 り', 'coffee', '#131823', '#06060c', '#edcf89', 0x2d130d, 0x35363c, 140],
  ['微糖', '直火焙煎', 'can', '#fce597', '#a86527', '#241912', 0xb18658, 0xd0ced2, 130],
  ['CAFÉ', '炭焼珈琲', 'can', '#22396c', '#0a1639', '#f7cc7c', 0x45200d, 0xd0ced2, 130],
  ['無糖', '香る珈琲', 'coffee', '#f8eed7', '#2b3441', '#172137', 0x251612, 0x292322, 150],
  ['Cola', 'CLASSIC', 'soda', '#f11b29', '#990520', '#fff9e9', 0x341414, 0xd7272b, 160],
  ['SPARK', '炭酸水', 'sport', '#222432', '#b0152a', '#ffffff', 0xbbced6, 0xc52a2e, 150],
  ['抹茶', '宇治抹茶入', 'tea', '#487440', '#123727', '#fee488', 0x759531, 0xe2c367, 170],
  ['ORBIT', 'ENERGY', 'slim', '#222139', '#643dc2', '#66f7df', 0x293043, 0xc1c2c9, 210],
] as const;
export type Product = (typeof products)[number];
export const selections = [
  [
    [0, 0, 1, 2, 2, 3, 4, 5, 21, 20, 20, 23],
    [6, 6, 7, 22, 8, 8, 9, 10, 14, 11, 16, 19],
    [13, 12, 15, 14, 4, 11, 16, 16, 17, 18, 17, 19],
  ],
  [
    [1, 0, 5, 20, 21, 23, 2, 3, 4, 12, 13, 15],
    [7, 6, 9, 8, 22, 11, 10, 3, 1, 5, 2, 4],
    [16, 17, 18, 11, 19, 18, 16, 14, 13, 12, 9, 22],
  ],
];
function ellipse(c: Ink, x: number, y: number, rx: number, ry: number, fill: string | CanvasGradient, a = 0) {
  c.fillStyle = fill;
  c.beginPath();
  c.ellipse(x, y, rx, ry, a, 0, Math.PI * 2);
  c.fill();
}
function wave(c: Ink, y: number, height: number, fill: string) {
  c.fillStyle = fill;
  c.beginPath();
  c.moveTo(0, y);
  c.bezierCurveTo(215, y + height * 2, 275, y - height * 2, 512, y);
  c.lineTo(512, 512);
  c.lineTo(0, 512);
  c.fill();
}
function leaf(c: Ink, x: number, y: number, w: number, a: number) {
  c.save();
  c.translate(x, y);
  c.rotate(a);
  const g = c.createLinearGradient(0, -w * 0.32, 0, w * 0.32);
  g.addColorStop(0, '#b8db30');
  g.addColorStop(0.48, '#607e15');
  g.addColorStop(0.53, '#c4d532');
  g.addColorStop(1, '#195928');
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(0, 0);
  c.quadraticCurveTo(w * 0.52, -w * 0.55, w, 0);
  c.quadraticCurveTo(w * 0.68, w * 0.53, 0, 0);
  c.fill();
  c.restore();
}
function vertical(c: Ink, s: string, x: number, y: number, h: number, color: string, weight = 800) {
  const chars = Array.from(s),
    size = Math.min(92, h / chars.length);
  c.save();
  c.translate(x, y);
  for (let i = 0; i < chars.length; i++) {
    c.save();
    c.translate(Math.sin(i * 2) * 4, (i - (chars.length - 1) * 0.5) * size);
    c.rotate(0.086 * Math.cos(i * 3));
    c.scale(1.08, 1);
    c.font = weight + ' ' + size + 'px "Hiragino Mincho ProN","Yu Mincho",serif';
    c.fillStyle = color;
    c.textBaseline = 'middle';
    c.textAlign = 'center';
    c.fillText(chars[i], 0, 0);
    c.restore();
  }
  c.restore();
}
function fruit(c: Ink, i: number, x: number, y: number, r: number) {
  const color =
    i === 15 ? '#6d267f' : i === 12 ? '#ff9402' : i === 13 ? '#d61113' : i === 4 ? '#ffd620' : '#ff95a1';
  const g = c.createRadialGradient(x - r * 0.4, y - r * 0.54, 2, x - r * 0.26, y - r * 0.34, r * 1.26);
  g.addColorStop(0, i === 15 ? '#dbc5ee' : '#fff7d1');
  g.addColorStop(0.49, color);
  g.addColorStop(1, i === 15 ? '#31103d' : i === 4 ? '#f38b1b' : i === 14 ? '#d14056' : '#a62507');
  ellipse(c, x, y, r, r * 0.94, g);
  ellipse(c, x - r * 0.39, y - r * 0.51, r * 0.24, r * 0.105, '#fffffa94', -0.71);
  if (i === 4 || i === 12) {
    ellipse(c, x, y, r * 0.89, r * 0.84, '#fff4ca');
    c.save();
    c.translate(x, y);
    c.scale(1, 0.94);
    for (let j = 0; j < 9; j++) {
      c.rotate((Math.PI * 2) / 9);
      c.beginPath();
      c.moveTo(5, 1);
      c.arc(0, 0, r * 0.815, 0.04, 0.65);
      c.closePath();
      c.fillStyle = j % 2 ? color : i === 4 ? '#ffed72' : '#ffb226';
      c.fill();
    }
    c.restore();
  }
}
export function drawLabel(c: Ink, id: number) {
  const [name, tag, shape, bg, accent, ink] = products[id],
    rng = random(7654 + id);
  const wash = c.createLinearGradient(0, 0, 0, 512);
  wash.addColorStop(0, accent);
  wash.addColorStop(0.23, bg);
  wash.addColorStop(0.67, bg);
  wash.addColorStop(1, accent);
  c.fillStyle = wash;
  c.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 140; i++) {
    const size = rng() ** 3 * 11 + 0.5;
    ellipse(c, rng() * 512, rng() * 512, size, size, '#ffffff34');
  }
  if (shape === 'water') {
    wave(c, 119, 63, '#f5fcff');
    for (let j = 0; j < 3; j++) {
      c.beginPath();
      c.moveTo(0, 512);
      for (let x = 0; x < 514; x += 4) {
        const ridge =
          338 +
          j * 55 +
          Math.sin(x * 0.041 + j) * 18 +
          Math.sin(x * 0.09) * 7 -
          83 * Math.exp(-((x - 311 + j * 44) ** 2) / 1250);
        c.lineTo(x, ridge - rng() * 9);
      }
      c.lineTo(512, 512);
      c.fillStyle = ['#89cbea', '#4c99d1', '#2762aa'][j];
      c.fill();
    }
    wave(c, 430, 19, '#d2f7ff');
    type(c, '水のふるさと', 256, 46, 23, '#fff');
    type(c, tag, 256, 99, 30, ink);
    vertical(c, name, 256, 230, 208, ink);
    type(c, 'NATURAL WATER', 256, 396, 20, '#fff', 800, 162);
    type(c, '軟 水  ・  550 ml', 256, 468, 20, ink);
  } else if (shape === 'sport' || shape === 'slim') {
    c.save();
    c.translate(256, 255);
    for (let i = 0; i < 24; i++) {
      c.rotate(Math.PI / 12);
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(360, 3);
      c.lineTo(360, 28);
      c.fillStyle = '#ffffff1b';
      c.fill();
    }
    c.restore();
    wave(c, 274, 64, accent);
    wave(c, 316, 69, bg);
    c.save();
    c.translate(256, 188);
    c.rotate(-0.18);
    c.transform(1, 0, -0.13, 1, 0, 0);
    type(c, name, 0, 0, 84, ink, 950, 187);
    type(c, tag, 1, 61, 24, ink, 800, 167);
    c.restore();
    type(c, '+  ELECTROLYTES', 256, 348, 19, ink, 700);
    type(c, id === 23 ? '250' : '500', 252, 423, 67, ink, 900);
    type(c, 'ml', 324, 436, 22, ink);
  } else if (shape === 'tea' || shape === 'latte') {
    for (let i = 0; i < 41; i++) {
      leaf(c, rng() * 512, 350 + rng() * 162, 35 + rng() * 79, -rng() * 3.13);
    }
    ellipse(c, 253, 189, 97, 200, '#fffbe423');
    if (shape === 'tea') {
      type(c, tag, 256, 43, 25, ink);
      vertical(c, name, 257, 216, 260, ink);
      rect(c, '#c92e20', 300, 306, 34, 62);
      vertical(c, '特選', 317, 337, 53, 'white');
      type(c, '国産茶葉使用', 251, 468, 23, '#fff', 800, 154);
    } else {
      wave(c, 266, 71, '#a36339');
      wave(c, 327, 37, '#f9ead3');
      type(c, 'CAFFÈ', 256, 119, 58, ink, 900, 180);
      type(c, 'LATTE', 256, 188, 62, ink, 900, 180);
      type(c, name, 256, 274, 31, 'white');
      type(c, tag, 256, 376, 26, ink);
      for (let j = -1; j <= 1; j++) bean(c, 256 + j * 41, 437 + j * 6, 0.77 + j * 0.44);
    }
  } else if (shape === 'fruit' || id === 4) {
    type(c, tag, 256, 46, 27, ink, 680);
    if (id === 4) vertical(c, name, 255, 181, 209, ink);
    else {
      type(c, '果汁 100%', 256, 103, 30, ink);
      vertical(c, name, 254, 215, 169, ink);
    }
    if (id === 15) {
      for (let j = 0; j < 8; j++)
        fruit(c, id, 211 + (j % 3) * 45 + Math.floor(j / 3) * 7, 338 + Math.floor(j / 3) * 41, 32);
    } else {
      fruit(c, id, 228, 388, 73);
      fruit(c, id, 302, 421, 48);
    }
    leaf(c, 250, 335, 79, -0.54);
    leaf(c, 249, 327, -59, 0.48);
  } else if (shape === 'soda') {
    c.save();
    c.translate(256, 215);
    c.rotate(-0.17);
    c.fillStyle = ink;
    c.font = 'italic 900 100px Georgia, serif';
    c.textAlign = 'center';
    c.fillText(name, 0, 0, 177);
    c.restore();
    wave(c, 302, 47, '#fff8eb');
    wave(c, 315, 36, bg);
    type(c, tag, 255, 364, 28, ink);
    type(c, '強 炭 酸', 255, 429, 32, ink);
  } else {
    for (const y of [12, 24, 465, 478]) rect(c, '#edb557', 0, y, 512, 6);
    ellipse(c, 256, 116, 59, 62, '#c99c53');
    ellipse(c, 256, 116, 52, 55, '#281c20');
    type(c, 'K', 256, 121, 82, '#f2c779', 900);
    type(c, 'K I S S A', 256, 205, 25, ink, 650);
    type(c, name, 256, 279, 73, ink, 900, 181);
    type(c, tag, 256, 353, 32, ink);
    for (let j = -1; j <= 1; j++) bean(c, 256 + j * 33, 418, 1.09 + j * 0.65);
  }
  rect(c, '#fff9ec', 27, 123, 82, 236);
  for (let i = 0; i < 21; i++) rect(c, '#291e22', 35, 136 + i * 7, 34 + rng() * 34, 2.8);
  for (let j = 0; j < 30; j++) rect(c, '#171d23', 36 + j * 2, 301, rng() * 1.8, 46);
  type(c, 'PET', 404, 395, 26, ink);
  type(c, '資源回収', 403, 430, 17, ink);
}
function bean(c: Ink, x: number, y: number, a: number) {
  c.save();
  c.translate(x, y);
  c.rotate(a);
  ellipse(c, 0, 0, 17, 26, '#5c3022');
  ellipse(c, 2, 0, 1.9, 23, '#eea95c', 0.14);
  ellipse(c, -7, -6, 5, 14, '#dae1bf47', 0.1);
  c.restore();
}
export function packaging() {
  const sheet = tex(2048, 3072, (c) => {
    for (let id = 0; id < products.length; id++) {
      c.save();
      c.translate((id % 4) * 512, Math.floor(id / 4) * 512);
      c.beginPath();
      c.rect(0, 0, 512, 512);
      c.clip();
      drawLabel(c, id);
      c.restore();
    }
  });
  sheet.anisotropy = 8;
  return sheet;
}
