// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { random, tex } from '../shared/studio';
import { albums, citation, numberOf, type Album } from './catalog';

// Original screen prints. Each palette defines the paper, type and two spot inks.
export const colors = {
  teal: ['#094748', '#ffefc8', '#1e9197', '#ef643b'],
  ink: ['#11151c', '#f3ecde', '#495162', '#e96541'],
  red: ['#b7281a', '#fff4da', '#390e12', '#fb9f45'],
  blue: ['#132b56', '#fff2cd', '#207ac0', '#80ccdb'],
  ivory: ['#efe4c9', '#1b1d21', '#b9a27d', '#a22c1c'],
  rose: ['#f0ada1', '#39162c', '#c93956', '#fff3c7'],
  aqua: ['#8bd7db', '#072954', '#097b9a', '#f2efe4'],
  violet: ['#51308d', '#fff0dd', '#ac72e1', '#f377ab'],
  ice: ['#dce8ec', '#132538', '#65a5bd', '#e5563c'],
  olive: ['#263f29', '#f3e7b7', '#85a74b', '#ec802c'],
  gold: ['#f3b542', '#29191e', '#de532a', '#f7e5bb'],
  lime: ['#d9e76a', '#132d24', '#57a47b', '#fc6233'],
  rust: ['#a44221', '#ffe8c3', '#ee8b36', '#45211a'],
} as const;
type Context = CanvasRenderingContext2D;

function illustration(c: Context, album: Album, index: number) {
  const [paper, type, a, b] = colors[album.palette],
    rng = random(index * 71 + 72);
  const tau = 2 * Math.PI;
  function circle(x: number, y: number, r: number, color: string) {
    c.fillStyle = color;
    c.beginPath();
    c.arc(x, y, r, 0, tau);
    c.fill();
  }
  function lines(color: string, width: number, ...points: number[]) {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.beginPath();
    for (let i = 0; i < points.length; i += 2) c.lineTo(points[i]!, points[i + 1]!);
    c.stroke();
  }
  c.save();
  c.translate(256, 256);
  c.fillStyle = paper;
  c.fillRect(-256, -256, 512, 512);
  const inks = [a, b, type, paper];
  switch (album.motif) {
    case 'crossing':
      for (let i = -5; i <= 5; i++) {
        c.fillStyle = i === 2 ? b : a;
        c.beginPath();
        c.moveTo(i * 21, -74);
        c.lineTo(i * 21 + 11, -74);
        c.lineTo(i * 86 + 44, 260);
        c.lineTo(i * 86, 260);
        c.fill();
      }
      break;
    case 'spectrum':
      ['#ef4555', '#ff8946', '#ffda52', '#6bd4a0', '#428bd3', '#9163d6'].forEach((ink, i) => {
        lines(ink, 15, -278, 100 + i * 13, -50, 0, 114, -18 + i * 18, 270, -140 + i * 27);
      });
      break;
    case 'brass':
      for (let i = 0; i < 14; i++) {
        const x = i * 39 - 245;
        lines(i % 4 === 0 ? b : a, 15, x, 178, x, -120 + rng() * 152);
        circle(x, 180, 14, type);
      }
      for (let i = 0; i < 5; i++) lines(type, 2, -256, 20 + i * 12, 256, -35 + i * 12);
      break;
    case 'moon':
      circle(0, 44, 165, a);
      circle(-42, 1, 148, paper);
      for (let i = 0; i < 62; i++) circle(rng() * 500 - 250, rng() * 324 - 108, 1 + rng() * 3, b);
      break;
    case 'petals':
    case 'groove':
      for (let i = 0; i < 36; i++) {
        c.rotate(tau / 36);
        c.beginPath();
        c.ellipse(
          0,
          album.motif === 'groove' ? 40 : 139,
          album.motif === 'groove' ? 105 : 24,
          106,
          0,
          0,
          tau,
        );
        c.strokeStyle = i % 6 === 0 ? b : a;
        c.lineWidth = 4;
        c.stroke();
      }
      break;
    case 'rain':
    case 'slashes':
      c.rotate(album.motif === 'rain' ? 0.29 : 0.82);
      for (let i = 0; i < 68; i++) {
        const x = rng() * 650 - 325,
          y = rng() * 680 - 340;
        lines(
          inks[i % 4]!,
          album.motif === 'rain' ? 2 + rng() * 3 : 6 + rng() * 18,
          x,
          y,
          x,
          y + 30 + rng() * 180,
        );
      }
      break;
    case 'wall':
      for (let y = -5; y <= 5; y++)
        for (let x = -4; x <= 3; x++) {
          c.fillStyle = rng() < 0.09 ? b : a;
          c.fillRect(x * 82 + (y % 2) * 41, y * 42, 78, 38);
        }
      break;
    case 'city':
      circle(109, 8, 83, b);
      for (let i = 0; i < 20; i++) {
        const x = i * 26 - 256,
          y = 66 - rng() * 169;
        c.fillStyle = i % 3 === 0 ? type : a;
        c.fillRect(x, y, 24, 250);
        for (let yy = y + 6; yy < 145; yy += 12)
          if (rng() < 0.6) {
            c.fillStyle = paper;
            c.fillRect(x + 5, yy, 5, 5);
            c.fillRect(x + 14, yy, 5, 5);
          }
      }
      break;
    case 'sun':
      for (let i = 0; i < 64; i++) {
        c.rotate(tau / 64);
        lines(i % 3 === 0 ? b : a, 8, 0, 64, 0, 210 + rng() * 70);
      }
      circle(0, 0, 90, b);
      break;
    case 'tide':
    case 'ridge':
      circle(129, -36, 62, b);
      for (let i = 0; i < 12; i++) {
        c.beginPath();
        c.moveTo(-260, 280);
        for (let x = -260; x <= 260; x += 6)
          c.lineTo(
            x,
            -33 + i * 22 + Math.sin(x * 0.019 + i * 0.53) * 33 + (album.motif === 'ridge' ? rng() * 23 : 0),
          );
        c.lineTo(260, 280);
        c.fillStyle = i % 2 ? paper : a;
        c.fill();
      }
      break;
    case 'stars':
      for (let i = 0; i < 55; i++) {
        const x = rng() * 512 - 256,
          y = rng() * 420 - 160,
          r = rng() ** 3 * 37 + 4;
        c.beginPath();
        for (let j = 0; j < 8; j++)
          c.lineTo(
            x + Math.cos((j * tau) / 8) * r * (j % 2 ? 0.22 : 1),
            y + Math.sin((j * tau) / 8) * r * (j % 2 ? 0.22 : 1),
          );
        c.fillStyle = inks[i % 3]!;
        c.fill();
      }
      break;
    case 'palms':
      circle(0, 25, 122, a);
      for (let i = 0; i < 9; i++) lines(paper, 4 + i, -250, 10 + i * 17, 250, 10 + i * 17);
      for (const s of [-1, 1]) {
        lines(type, 10, 190 * s, 180, 153 * s, -15);
        for (let j = 0; j < 8; j++) {
          const theta = j * 0.83;
          lines(
            type,
            9,
            153 * s,
            -15,
            153 * s + Math.cos(theta) * 51,
            -15 + Math.sin(theta) * 51,
            153 * s + Math.cos(theta) * 95,
            18 + Math.sin(theta) * 83,
          );
        }
      }
      break;
    case 'crown':
      for (let i = -3; i <= 3; i++) {
        const y = -112 + Math.abs(i) * 24;
        lines(a, 19, i * 68, y, i * 48, 98);
        circle(i * 68, y, 18, b);
      }
      lines(b, 10, -165, 102, 165, 102);
      break;
  }
  c.restore();
}

function titleLines(title: string) {
  if (title.length <= 18) return [title];
  const lines: string[] = [];
  for (const word of title.split(' ')) {
    const last = lines[lines.length - 1];
    if (last && last.length + word.length < (title.length > 48 ? 29 : 21))
      lines[lines.length - 1] += ' ' + word;
    else lines.push(word);
  }
  return lines;
}

export function print(index: number, back = false) {
  const album = albums[index]!,
    [paper, type, ink] = colors[album.palette];
  const texture = tex(512, 512, (c) => {
    illustration(c, album, index);
    const rng = random(index + 39);
    for (let i = 0; i < 2800; i++) {
      c.fillStyle = rng() > 0.5 ? '#ffffff1a' : '#00000016';
      c.fillRect(rng() * 512, rng() * 512, 2, 2);
    }
    c.textAlign = 'center';
    const lines = titleLines(album.title);
    const height = lines.length === 1 ? 46 : lines.length === 2 ? 36 : 28;
    const top = back ? 35 : 61;
    c.fillStyle = paper;
    c.fillRect(0, 0, 512, top + 44 + lines.length * height + 9);
    c.fillStyle = type;
    c.font = 'bold 20px Helvetica, Arial, sans-serif';
    c.fillText(album.artist.toUpperCase(), 256, top + 18, back ? 446 : 310);
    c.font = `bold ${height}px Georgia, serif`;
    lines.forEach((line, i) => c.fillText(line, 256, top + 30 + (i + 1) * height, back ? 450 : 362));
    c.fillStyle = paper;
    c.fillRect(0, back ? 303 : 377, 512, 220);
    c.fillStyle = type;
    if (back) {
      c.font = 'bold 38px Georgia, serif';
      c.fillText(String(album.year), 256, 359);
      c.font = '21px Helvetica, Arial, sans-serif';
      c.fillText(album.genre, 256, 390);
      c.fillStyle = ink;
      c.fillRect(40, 414, 432, 2);
      c.fillStyle = type;
      c.font = '17px monospace';
      c.fillText(citation(album).label + '  #' + album.rank, 256, 448, 460);
      c.fillText('AIB  /  CD–' + numberOf(index), 256, 484);
    } else {
      c.font = 'bold 19px monospace';
      c.fillText(album.year + '   /   ' + album.genre.toUpperCase(), 256, 410, 320);
      c.font = '16px monospace';
      c.fillText('AIB   •   CD–' + numberOf(index), 256, 439);
    }
  });
  texture.anisotropy = 4;
  return texture;
}
