// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { tex, random } from '../shared/studio';

type Context = CanvasRenderingContext2D;
const ink = '#151a22',
  green = '#83bc35',
  paper = '#f4f6fa';
function text(c: Context, value: string, x: number, y: number, size: number, color = ink, weight = 700) {
  c.font = `${weight} ${size}px "Helvetica Neue","Hiragino Sans",sans-serif`;
  c.fillStyle = color;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(value, x, y);
}
function panel(w: number, h: number, draw: (ctx: Context) => void, level = 0.58) {
  const map = tex(w, h, (c) => {
    c.fillStyle = paper;
    c.fillRect(0, 0, w, h);
    draw(c);
  });
  map.anisotropy = 8;
  return new T.MeshBasicMaterial({ map, color: new T.Color(level, level, level) });
}
function badge(c: Context, code: string, x: number, y: number, size: number) {
  c.save();
  c.translate(x, y);
  c.scale(size / 100, size / 100);
  c.fillStyle = paper;
  c.strokeStyle = green;
  c.lineWidth = 10;
  c.beginPath();
  c.roundRect(-45, -45, 90, 90, 11);
  c.fill();
  c.stroke();
  text(c, 'JY', 0, -19, 29);
  text(c, code, 0, 16, 49);
  c.restore();
}

// The two displays above the doors have independent content. Derive every
// passenger information state from film time so seeking is reversible.
export function passengerDisplay(state: 'next' | 'soon' | 'here', opposite = false) {
  return panel(
    960,
    540,
    (c) => {
      c.fillStyle = ink;
      c.fillRect(0, 0, 960, 167);
      c.fillStyle = green;
      c.fillRect(0, 0, 17, 167);
      badge(c, '01', 91, 82, 108);
      text(c, state === 'next' ? '次は' : state === 'soon' ? 'まもなく' : 'ただいま', 261, 55, 44, paper);
      text(c, state === 'next' ? 'Next' : state === 'soon' ? 'Arriving' : 'Now at', 261, 115, 35, paper, 500);
      text(c, '東 京', 513, 86, 113, paper);
      text(c, 'Tokyo', 753, 89, 57, paper);
      text(c, '6号車', 897, 44, 28, paper);
      c.fillStyle = '#e2e9f1';
      c.fillRect(0, 167, 960, 68);
      text(c, '山手線   内回り', 171, 201, 36);
      text(c, '上野・池袋方面', 702, 201, 35);
      if (state === 'next') {
        const stations = ['新橋', '有楽町', '東京', '神田', '秋葉原'];
        c.fillStyle = green;
        c.fillRect(0, 354, 960, 24);
        c.fillStyle = '#aab0b6';
        c.fillRect(0, 354, 300, 24);
        stations.forEach((name, i) => {
          const x = i * 183 + 113;
          text(c, name, x, 284, i === 2 ? 48 : 36);
          badge(c, ['29', '30', '01', '02', '03'][i]!, x, 366, 84);
          text(c, ['Shimbashi', 'Yurakucho', 'Tokyo', 'Kanda', 'Akihabara'][i]!, x, 451, 28);
        });
        text(c, '▶', 388, 362, 60, '#cc3725');
      } else {
        c.fillStyle = '#d94d33';
        c.fillRect(0, 252, 960, 5);
        text(c, opposite ? '反対側のドアが開きます' : 'こちら側のドアが開きます', 480, 327, 57, '#be3024');
        text(c, opposite ? 'Doors open on the other side' : 'Doors open on this side', 480, 398, 39);
        for (const x of [201, 729]) {
          c.fillStyle = green;
          c.fillRect(x - 92, 475, 184, 19);
          text(c, x < 480 ? '◀' : '▶', x + (x < 480 ? -94 : 94), 480, 54, '#438c36');
        }
        text(c, '足もとにご注意ください', 468, 485, 26);
      }
    },
    0.73,
  );
}

export function stationBoard() {
  // Tokyo, platform 4. Line code and station code occupy one black enclosure.
  return panel(
    1600,
    460,
    (c) => {
      c.fillStyle = ink;
      c.beginPath();
      c.roundRect(405, 24, 159, 197, 19);
      c.fill();
      text(c, 'TYO', 484, 51, 43, paper);
      badge(c, '01', 484, 143, 139);
      text(c, '東　京', 815, 100, 143);
      text(c, 'とうきょう', 815, 200, 49);
      text(c, '东京', 1090, 81, 44, ink, 500);
      text(c, '도쿄', 1090, 145, 42, ink, 500);
      ['山', '区'].forEach((s, i) => {
        c.strokeStyle = ink;
        c.lineWidth = 6;
        c.strokeRect(1370 + i * 75, 44, 60, 60);
        text(c, s, 1400 + i * 75, 75, 45);
      });
      c.fillStyle = '#008047';
      c.beginPath();
      c.moveTo(0, 249);
      c.lineTo(1487, 249);
      c.lineTo(1562, 295);
      c.lineTo(1487, 341);
      c.lineTo(0, 341);
      c.fill();
      c.fillStyle = green;
      c.fillRect(767, 249, 77, 92);
      text(c, '有楽町', 193, 295, 59, paper, 500);
      text(c, '神 田', 1360, 295, 61, paper, 500);
      text(c, 'Yūrakuchō', 193, 399, 45, ink, 500);
      text(c, 'Tōkyō', 803, 398, 71);
      text(c, 'Kanda', 1355, 400, 48, ink, 500);
      badge(c, '02', 1490, 399, 83);
      const rng = random(119);
      for (let i = 0; i < 880; i++) {
        c.fillStyle = 'rgba(68,42,17,.065)';
        c.fillRect(rng() * 1600, 0, rng() * 4, rng() ** 5 * 193);
      }
    },
    0.49,
  );
}

export function pillarName() {
  return panel(
    192,
    1136,
    (c) => {
      c.fillStyle = green;
      c.fillRect(0, 0, 192, 92);
      Array.from('とうきょう').forEach((s, i) => text(c, s, 96, 185 + i * 122, 113));
      c.fillStyle = ink;
      c.beginPath();
      c.roundRect(20, 763, 152, 194, 18);
      c.fill();
      text(c, 'TYO', 96, 791, 39, paper);
      badge(c, '01', 96, 880, 132);
      text(c, 'Tōkyō', 96, 996, 45);
      text(c, '东京', 96, 1053, 32);
      text(c, '도쿄', 96, 1097, 32);
    },
    0.27,
  );
}
export function platformGuide(reverse: boolean) {
  return panel(
    1728,
    258,
    (c) => {
      c.save();
      if (reverse) c.translate(864, 0);
      c.fillStyle = '#008dba';
      c.fillRect(0, 0, 864, 258);
      text(c, '3', reverse ? 768 : 98, 133, 208, paper);
      text(c, '京浜東北線', reverse ? 272 : 359, 57, 49, paper);
      text(c, '上野・大宮方面', reverse ? 379 : 490, 134, 64, paper);
      text(c, 'Keihin-Tōhoku Line   for Ueno & Ōmiya', reverse ? 379 : 490, 211, 30, paper);
      c.restore();
      if (reverse) c.translate(-864, 0);
      c.fillStyle = '#6eaa21';
      c.fillRect(864, 0, 864, 258);
      text(c, '山手線', reverse ? 1196 : 1059, 57, 49, paper);
      text(c, '上野・池袋方面', reverse ? 1348 : 1196, 134, 64, paper);
      text(c, 'Yamanote Line   for Ueno & Ikebukuro', reverse ? 1348 : 1196, 211, 30, paper);
      text(c, '4', reverse ? 961 : 1625, 133, 208, paper);
    },
    0.86,
  );
}

// Original travel art for paper posters, Train Channel and the three overhead displays.
export function travel(index: number, lit = true) {
  const board = panel(
    768,
    432,
    (c) => {
      const [sky, accent, title, sub] = [
        ['#bbcfdc', '#26455f', '信州の朝', 'SHINSHU   /   高原の旅'],
        ['#f3d6cb', '#933f53', '春、ひと駅先へ。', '上野公園    UENO'],
        ['#b8d7d0', '#145856', '海まで、列車で。', '伊豆半島    IZU'],
        ['#f0d89c', '#6d3823', '東京さんぽ', '丸の内    MARUNOUCHI'],
      ][index % 4]!;
      c.fillStyle = sky!;
      c.fillRect(0, 0, 768, 432);
      c.fillStyle = '#fff9e3';
      c.beginPath();
      c.arc(598, 139, 87, 0, Math.PI * 2);
      c.fill();
      const rng = random(332 + index);
      c.fillStyle = accent!;
      for (let j = 0; j < 3; j++) {
        c.globalAlpha = 0.17 + j * 0.26;
        c.beginPath();
        c.moveTo(0, 432);
        for (let x = 0; x <= 800; x += 16) {
          const y = 255 + j * 57 + Math.sin(x * 0.011 + j * 2) * 38 - rng() * 20;
          if (index === 3) c.fillRect(x, y - rng() * 103, 18, 400);
          else c.lineTo(x, y);
        }
        c.lineTo(800, 432);
        c.fill();
      }
      c.globalAlpha = 1;
      text(c, title!, 254, 98, index === 0 || index === 3 ? 77 : 54, accent!);
      text(c, sub!, 250, 176, 30, accent!);
      text(c, 'TRAIN   TRAVEL    /    JAPAN', 549, 394, 22, paper);
    },
    lit ? 0.32 : 0.77,
  );
  if (lit) return board;
  return new T.MeshStandardMaterial({ map: board.map, roughness: 0.61, side: T.DoubleSide });
}

export function exitSign() {
  return panel(
    960,
    180,
    (c) => {
      c.fillStyle = '#f7c229';
      c.fillRect(0, 0, 960, 180);
      text(c, '↑', 90, 81, 141);
      text(c, '中央口', 313, 63, 75);
      text(c, 'Central Exit', 308, 143, 38);
      c.fillStyle = ink;
      c.fillRect(521, 0, 439, 180);
      text(c, 'のりかえ', 740, 61, 64, paper);
      text(c, 'Transfer', 740, 139, 37, paper);
    },
    0.63,
  );
}
export function doorStripe() {
  return panel(
    80,
    1024,
    (c) => {
      c.fillStyle = '#ecac12';
      c.fillRect(0, 0, 80, 1024);
      for (let x = 0; x < 8; x++)
        for (let y = 0; y < 256; y++) {
          c.fillStyle = 'rgba(255,255,250,' + (0.03 + x * 0.119) + ')';
          if ((x + y) % 2 === 0) c.fillRect(x * 10, y * 4, 10, 4);
        }
    },
    0.39,
  );
}

export function warning() {
  return panel(
    480,
    134,
    (c) => {
      c.fillStyle = '#c53a2b';
      c.fillRect(0, 0, 88, 134);
      text(c, '!', 44, 69, 92, paper);
      text(c, 'ドアにご注意', 279, 43, 46);
      text(c, 'Mind the doors', 279, 98, 30);
    },
    0.29,
  );
}
