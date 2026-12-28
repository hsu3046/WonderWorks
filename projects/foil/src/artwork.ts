// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
export function canvas(width: number, height: number): HTMLCanvasElement {
  const surface = document.createElement('canvas'); surface.width = width; surface.height = height; return surface;
}
export function context(surface: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = surface.getContext('2d'); if (!ctx) throw new Error('Your browser could not prepare the card artwork.'); return ctx;
}
/** The colour of the sheet a picture is drawn on. A cream or tinted sheet counts when one plain
 *  bright colour fills much of the picture; anything else, such as a photo, is taken as white. */
export function sheetColour(data: Uint8ClampedArray): [number, number, number] {
  const counts = new Uint32Array(32 ** 3), bright = (i: number): boolean => Math.min(data[i]!, data[i + 1]!, data[i + 2]!) > 178;
  let most = 0;
  for (let i = 0; i < data.length; i += 4) if (bright(i)) {
    const bin = (data[i]! >> 3) << 10 | (data[i + 1]! >> 3) << 5 | data[i + 2]! >> 3;
    if (++counts[bin]! > counts[most]!) most = bin;
  }
  if (!counts[most]) return [255, 255, 255];
  const middle = [most >> 10, most >> 5 & 31, most & 31].map(value => value * 8 + 4), sum: [number, number, number] = [0, 0, 0];
  let near = 0;
  const [red, green, blue] = middle as [number, number, number];
  for (let i = 0; i < data.length; i += 4) if (Math.abs(data[i]! - red) <= 10 && Math.abs(data[i + 1]! - green) <= 10 && Math.abs(data[i + 2]! - blue) <= 10) {
    near++; sum[0] += data[i]!; sum[1] += data[i + 1]!; sum[2] += data[i + 2]!;
  }
  return near * 4 >= data.length / 4 ? [sum[0] / near, sum[1] / near, sum[2] / near] : [255, 255, 255];
}
/** Lets the chosen paper show wherever the picture's own sheet does. Cream flowers are as pale as
 *  the sheet, so each has a circle around it (centre and radius in pixels): its heart stays as
 *  drawn, and towards the edge anything shaded or warmer than the sheet counts as a petal. */
export function ontoPaper(data: Uint8ClampedArray, width: number, paper: readonly number[], flowers: readonly (readonly [number, number, number])[] = []): void {
  const sheet = sheetColour(data), clamp = (value: number): number => Math.max(0, Math.min(1, value));
  const count = data.length / 4, height = count / width, heart = new Float32Array(flowers.length && count), edge = new Float32Array(heart.length);
  for (const [x, y, radius] of flowers) {
    for (let down = Math.max(0, Math.ceil(y - radius)); down < Math.min(height, y + radius); down++) {
      for (let across = Math.max(0, Math.ceil(x - radius)); across < Math.min(width, x + radius); across++) {
        const away = Math.hypot(across - x, down - y) / radius, i = down * width + across;
        heart[i] = Math.max(heart[i]!, clamp((.8 - away) / .1)); edge[i] = Math.max(edge[i]!, clamp((1 - away) / .05));
      }
    }
  }
  // A drawn sheet has grain, so slightly darker spots still count as bare paper.
  const span = sheet.every(value => value === 255) ? .3 : .25;
  for (let i = 0; i < count; i++) {
    const at = i * 4, red = data[at]! / sheet[0], blue = data[at + 2]! / sheet[2], light = Math.min(red, data[at + 1]! / sheet[1], blue);
    let bare = clamp((light - .7) / span);
    if (!bare) continue;
    if (edge[i]) bare *= (1 - heart[i]!) * (1 - edge[i]! * clamp(Math.max((.975 - light) / .03, (red - blue - .01) / .012)));
    data[at] = data[at]! * (1 - bare) + paper[0]! * bare;
    data[at + 1] = data[at + 1]! * (1 - bare) + paper[1]! * bare;
    data[at + 2] = data[at + 2]! * (1 - bare) + paper[2]! * bare;
  }
}
/** Text with even letter spacing, which canvas cannot do in every browser. */
function spaced(c: CanvasRenderingContext2D, text: string, x: number, y: number, gap: number): void {
  const widths = [...text].map(letter => c.measureText(letter).width);
  let at = x - (widths.reduce((sum, width) => sum + width, 0) + gap * (widths.length - 1)) / 2;
  c.textAlign = 'left'; [...text].forEach((letter, index) => { c.fillText(letter, at, y); at += widths[index]! + gap; });
}
/** The mark on the back: two linked rings under a small glint. */
export function backMark(c: CanvasRenderingContext2D, x: number, y: number): void {
  c.save(); c.translate(x, y); c.lineWidth = 1.7; c.lineCap = 'round';
  const radius = 25, apart = 16, crossing = Math.acos(apart / radius), gap = .13;
  // Each ring passes under the other once, at the top and at the bottom.
  for (const [side, under] of [[-1, -crossing], [1, Math.PI - crossing]] as const) {
    c.beginPath(); c.arc(side * apart, 0, radius, under + gap, under + Math.PI * 2 - gap); c.stroke();
  }
  c.beginPath(); c.moveTo(0, -53);
  for (const [toX, toY] of [[11, -42], [0, -31], [-11, -42], [0, -53]] as const) c.quadraticCurveTo(0, -42, toX, toY);
  c.fill(); c.restore();
  c.textAlign = 'center'; c.font = 'italic 29px Georgia, serif'; c.fillText('With love, always.', x, y + 92);
  c.globalAlpha = .75; c.font = '12px Georgia, serif'; spaced(c, 'A LITTLE WONDER', x, y + 125, 3.8);
}
export function sampleArtwork(index: number): HTMLCanvasElement {
  const surface = canvas(900, 1200), c = context(surface);
  c.fillStyle = '#fffdf5'; c.fillRect(0, 0, 900, 1200);
  c.strokeStyle = '#d2c099'; c.lineWidth = 1.4;
  c.strokeRect(39, 39, 822, 1122); c.strokeRect(47, 47, 806, 1106);
  c.textAlign = 'center';
  c.fillStyle = '#8d6c38'; c.font = '17px Georgia';
  c.fillText(['FOR SOMEONE WONDERFUL', 'A SMALL NOTE TO SAY', 'SOME THINGS ARE MAGIC'][index]!, 450, 119);
  c.font = 'italic 106px Georgia';
  const words = [['A little', 'wonder.'], ['You make', 'life lovely.'], ['Stay', 'curious.']][index]!;
  c.fillText(words[0]!, 450, 271); c.fillText(words[1]!, 450, 385);
  c.font = 'italic 22px Georgia'; c.fillStyle = '#858a6d';
  c.fillText(['The world is brighter with you in it.', 'Today, tomorrow, and all the little days.', 'There is beauty in the smallest things.'][index]!, 450, 449);
  const random = (n: number): number => { const x = Math.sin(n * 91.7 + index * 17) * 43758.5453; return x - Math.floor(x); };
  const leaf = (x: number, y: number, angle: number, size: number, tint: string): void => {
    c.save(); c.translate(x, y); c.rotate(angle); c.beginPath(); c.moveTo(0, 0);
    c.bezierCurveTo(-size * .6, -size * .55, -size * .2, -size * 1.1, 0, -size * 1.6);
    c.bezierCurveTo(size * .7, -size, size * .55, -size * .3, 0, 0);
    c.fillStyle = tint; c.fill(); c.strokeStyle = '#596c46'; c.lineWidth = .8; c.stroke();
    c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -size * 1.4); c.stroke(); c.restore();
  };
  // Original botanical illustration; no artwork is extracted from the reference recording.
  for (let i = 0; i < 15; i++) {
    const x = 160 + random(i + 1) * 580, top = 550 + random(i + 30) * 350;
    const base = 420 + (random(i + 90) - .5) * 160;
    c.beginPath(); c.moveTo(base, 1100); c.bezierCurveTo(base - 50, 850, x + 35, top + 170, x, top);
    c.strokeStyle = '#727d50'; c.lineWidth = 2.3; c.stroke();
    for (let j = 1; j < 5; j++) {
      const t = j / 5, lx = base + (x - base) * t, ly = 1100 + (top - 1100) * t;
      leaf(lx, ly, (j % 2 ? -1 : 1) * (.65 + random(i + j) * .6), 24 + random(i * 7 + j) * 25, ['#8c9a6b','#a7b18a','#748660'][i % 3]!);
    }
    if (i % 3 === 0) {
      for (let j = 0; j < 7; j++) {
        c.save(); c.translate(x + Math.sin(j * 2.4) * 13, top + j * 12); c.rotate(j * .7);
        c.fillStyle = index === 2 ? '#c4b6d5' : '#d6ba79'; c.strokeStyle = '#9b8758'; c.lineWidth = 1;
        c.beginPath(); c.ellipse(0, 0, 7, 15, 0, 0, Math.PI * 2); c.fill(); c.stroke(); c.restore();
      }
    }
  }
  const flower = (x: number, y: number, radius: number, seed: number): void => {
    c.save(); c.translate(x, y);
    for (let layer = 0; layer < 4; layer++) {
      const r = radius * (1 - layer * .22), count = 7 - layer;
      for (let j = 0; j < count; j++) {
        const angle = j / count * Math.PI * 2 + layer * 1.2;
        c.save(); c.rotate(angle); const g = c.createRadialGradient(0, -r * .1, 0, 0, -r * .5, r);
        g.addColorStop(0, index === 1 ? '#e3b06f' : '#cf7e85'); g.addColorStop(.7, index === 1 ? '#f1d2a0' : '#efbbc0'); g.addColorStop(1, '#fae4d9');
        c.fillStyle = g; c.strokeStyle = '#a57461'; c.lineWidth = 1.4;
        c.beginPath(); c.moveTo(0, 8); c.bezierCurveTo(-r * .6, -r * .1, -r * .8, -r * .85, -r * .24, -r);
        c.bezierCurveTo(r * .2, -r * 1.15, r * .8, -r * .65, 0, 8); c.fill(); c.stroke();
        c.strokeStyle = '#ae797055'; c.lineWidth = .7;
        for (let k = 0; k < 5; k++) { c.beginPath(); c.moveTo(0, -5); c.quadraticCurveTo((k - 2) * r * .12, -r * .3, (k - 2) * r * .1, -r * .8); c.stroke(); }
        c.restore();
      }
    }
    for (let j = 0; j < 20; j++) { const a = j * 2.4, r = random(seed + j) * radius * .17; c.fillStyle = '#937138'; c.beginPath(); c.arc(Math.cos(a) * r, Math.sin(a) * r, 2.8, 0, Math.PI * 2); c.fill(); }
    c.restore();
  };
  flower(443, 775, 143, 11); flower(225, 896, 89, 23); flower(640, 927, 105, 31); flower(632, 602, 61, 43);
  c.font = '16px Georgia'; c.fillStyle = '#8c805e'; c.fillText('S E N T   W I T H   L O V E', 450, 1130);
  return surface;
}
export async function loadImage(source: string): Promise<HTMLImageElement> {
  const image = new Image(); image.src = source;
  try { await image.decode(); } catch { throw new Error('This picture could not be opened. Try a JPG, PNG or WebP.'); }
  if (!image.naturalWidth || image.naturalWidth * image.naturalHeight > 48_000_000) throw new Error('Please use a picture smaller than 48 megapixels.');
  return image;
}
export async function importImage(file: File): Promise<HTMLCanvasElement> {
  if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type)) throw new Error('Choose a JPG, PNG, WebP or GIF picture.');
  if (file.size > 15 * 1024 * 1024) throw new Error('Please use a picture smaller than 15 MB.');
  const url = URL.createObjectURL(file);
  try {
    const image = await loadImage(url), scale = Math.min(1, 1200 / Math.max(image.naturalWidth, image.naturalHeight));
    const result = canvas(Math.max(1, Math.round(image.naturalWidth * scale)), Math.max(1, Math.round(image.naturalHeight * scale)));
    const c = context(result); c.fillStyle = '#fff'; c.fillRect(0, 0, result.width, result.height); c.drawImage(image, 0, 0, result.width, result.height); return result;
  } finally { URL.revokeObjectURL(url); }
}
export function shareImage(source: HTMLCanvasElement): string {
  const scale = Math.min(1, 380 / Math.max(source.width, source.height));
  const surface = canvas(Math.max(1, Math.round(source.width * scale)), Math.max(1, Math.round(source.height * scale)));
  context(surface).drawImage(source, 0, 0, surface.width, surface.height);
  for (const quality of [.75, .55, .35]) { const data = surface.toDataURL('image/jpeg', quality); if (data.length < 95_000) return data; }
  throw new Error('This picture is too detailed for a link. Save a picture instead.');
}
