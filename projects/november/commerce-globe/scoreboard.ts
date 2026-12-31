// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { box, material, mesh, point, rod, tex } from '../shared/studio';
import { halfDepth } from './lines';
import { clock, type Challenge } from './challenge';

// Seven bars, clockwise from the top, followed by the centre bar.
const segments = ['abcdef', 'bc', 'abdeg', 'abcdg', 'bcfg', 'acdfg', 'acdefg', 'abc', 'abcdefg', 'abcdfg'];
const bars = [
  [78, 12, 0], [144, 78, 1], [144, 210, 1], [78, 276, 0],
  [12, 210, 1], [12, 78, 1], [78, 144, 0],
] as const;

function paint(c: CanvasRenderingContext2D, value: string, timer = '', record = 0) {
  const { width, height } = c.canvas;
  c.fillStyle = '#07162a';
  c.fillRect(0, 0, width, height);
  c.fillStyle = '#e1fbff';
  c.font = '900 italic 64px Helvetica, Arial, sans-serif';
  c.textAlign = 'center';
  c.fillText('SCORE', width / 2, 71);
  if (timer) {
    c.fillStyle = '#59e8d6';
    c.textAlign = 'left';
    c.fillText(timer, 32, 71);
    c.textAlign = 'right';
    c.font = 'bold 50px Helvetica, Arial, sans-serif';
    c.fillStyle = '#ff9c75';
    c.fillText('BEST ' + record.toLocaleString('en'), width - 32, 68, 378);
  } else for (const side of [-1, 1]) {
    c.save();
    c.translate(width / 2, 49);
    c.scale(side, 1);
    c.transform(1, 0, -.45 * side, 1, 0, 0);
    c.fillStyle = side < 0 ? '#ff7654' : '#48ddd1';
    for (let i = 0; i < 3; i++) c.fillRect(155 + i * 42, -17, 27, 34);
    c.fillRect(281, -17, 247, 34);
    c.restore();
  }

  // Centre short scores and fit long sessions without rolling over the counter.
  const advance = (char: string) => char === ',' ? 50 : 188;
  const length = [...value].reduce((n, digit) => n + advance(digit), 0);
  c.save();
  c.translate(width / 2, 100);
  c.scale(Math.min(1, (width - 72) / length), 1);
  c.translate(-length / 2, 0);
  const bar = new Path2D('M-62 0 L-49 -13 H49 L62 0 L49 13 H-49 Z');
  for (const digit of value) {
    c.fillStyle = '#ffda68';
    c.shadowColor = '#ff9200';
    c.shadowBlur = 12;
    if (digit === ',') {
      c.fill(new Path2D('M10 259 H40 V282 L21 307 H6 L15 283 H10 Z'));
    } else {
      const active = segments[Number(digit)]!;
      bars.forEach(([x, y, vertical], i) => {
        c.save();
        c.translate(x + 16, y);
        if (vertical) c.rotate(Math.PI / 2);
        if (!active.includes('abcdefg'[i]!)) {
          c.fillStyle = '#15263b';
          c.shadowBlur = 0;
        }
        c.fill(bar);
        c.restore();
      });
    }
    c.translate(advance(digit), 0);
  }
  c.restore();
  // Shallow seams between LED modules stay subtle through the mip levels.
  c.fillStyle = 'rgba(3, 9, 23, .21)';
  for (let x = 0; x < width; x += 6) c.fillRect(x, 0, 1, height);
  for (let y = 0; y < height; y += 6) c.fillRect(0, y, width, 1);
}

export function scoreboard(scene: T.Scene) {
  // Piles sit just beyond the deck so the full plaza remains rideable.
  const x = 1.6, y = 4.5, z = -halfDepth - .65;
  const navy = material('#172c52', .48, .35);
  const ivory = material('#fff1d5', .45, .15);
  const red = material('#ff6742', .5);
  const metal = material('#a0b2c4', .38, .67);
  for (const sign of [-1, 1]) {
    const post = x + sign * 3.15;
    rod(scene, navy, point(post, -2, z), point(post, y, z), .24, .19, 16);
    for (const level of [.12, .5, 2.34])
      rod(scene, ivory, point(post, level, z), point(post, level + .13, z), .25, .25, 16);
    for (const lean of [-1, 1])
      rod(scene, metal, point(post, 1.38, z), point(post + lean * 1.27, 2.59, z), .092);
  }
  box(scene, navy, x, y, z, 9.96, 3.95, .68);
  box(scene, ivory, x, y, z, 9.76, 3.76, .72);
  box(scene, navy, x, y, z, 9.5, 3.6, .76);
  box(scene, red, x, y + 1.98, z, 10.06, .13, 1.06);
  box(scene, navy, x, y - 1.98, z, 10.06, .15, .95);

  const map = tex(1152, 420, c => paint(c, '0'));
  map.anisotropy = 4;
  const display = new T.MeshBasicMaterial({ map, toneMapped: false });
  const face = new T.PlaneGeometry(9.216, 3.36);
  // Read correctly from the return route as well as the plaza.
  for (const side of [-1, 1]) {
    const panel = mesh(scene, face, display, x, y, z + side * .39);
    if (side < 0) panel.rotation.y = Math.PI;
  }
  let last = 0, time = '', best = 0;
  return (score: number, round: Challenge | undefined, record: number) => {
    const timer = round ? clock(round.remaining) : '';
    if (last === score && time === timer && best === record) return;
    last = score;
    time = timer;
    best = record;
    paint(map.image.getContext('2d')!, score.toLocaleString('en'), timer, record);
    map.needsUpdate = true;
  };
}
