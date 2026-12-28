// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// What the foil reflects. A flat card mirrors only a small part of its surroundings at a
// time, so an evenly lit room turns it into one flat tone. This is a dim studio with slanted
// strip lights instead: at almost any angle one or two of them cross the card, and the metal
// between them stays darker than the paper, so foiled words can be read.
export type Rgb = [number, number, number];

/** Direction in degrees around the upright axis, power, and half width of each strip.
 *  0 is behind the viewer, which is what a card facing you reflects. */
const strips = [
  [-145, 1.2, 3], [-112, 1.1, 4], [-81, 1.4, 3], [-52, 1.1, 4], [-22, 1.3, 3], [8, .7, 2],
  [33, 1.3, 4], [66, 1.1, 3], [97, 1.3, 4], [130, 1, 3], [165, 1.1, 4],
] as const;
const slant = 24 * Math.PI / 180, middle = .42;

function within(distance: number, half: number, soft: number): number {
  const t = Math.max(0, Math.min(1, (half + soft - Math.abs(distance)) / (2 * soft)));
  return t * t * (3 - 2 * t);
}

/** Light arriving from a direction, in degrees around and above the card. */
export function studioLight(around: number, above: number): number {
  let light = above < 0 ? middle - .16 * Math.min(1, -above / 50) : middle + .18 * Math.min(1, above / 60);
  for (const [at, power, half] of strips) {
    const across = ((around - at + 540) % 360 - 180) * Math.cos(above * Math.PI / 180);
    light += power * within(across * Math.cos(slant) + above * Math.sin(slant), half, 6) *
      within(above * Math.cos(slant) - across * Math.sin(slant), 70, 20);
  }
  return light;
}

/** The dim parts are a little warm, as in a room; the lamps are neutral. */
export function metalLight(around: number, above: number): Rgb {
  const light = studioLight(around, above), lamp = Math.max(0, Math.min(1, (light - middle) / .5));
  return [light, light * (.94 + .045 * lamp), light * (.87 + .09 * lamp)];
}

/** Holographic foil splits the same light into soft colours that travel as the card turns. */
export function rainbowLight(around: number, above: number): Rgb {
  const light = .34 + studioLight(around, above) * .75, hue = (around * .8 + above * 1.3) / 42;
  const part = (offset: number): number => light * (.78 + .22 * Math.cos(2 * Math.PI * (hue + offset)));
  return [part(0), part(1 / 3), part(2 / 3)];
}

/** Fills an equirectangular map, row by row from below, in the layout Three.js reads. */
export function panorama(width: number, height: number, light: (around: number, above: number) => Rgb, put: (index: number, colour: Rgb) => void): void {
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const turn = ((x + .5) / width - .5) * 360;
    put(y * width + x, light(((90 - turn + 540) % 360) - 180, ((y + .5) / height - .5) * 180));
  }
}

/** Slow waves, as in foil pressed onto soft paper; 0 to 255 and seamless at the edges. */
export function wave(x: number, y: number, size: number): number {
  let height = 0;
  for (const [a, b, phase, weight] of [[1, 2, .3, 1], [3, 1, 1.7, .7], [2, 5, 4.1, .5], [5, 3, 2.2, .4], [7, 6, 5.5, .25]] as const) {
    height += weight * Math.sin(2 * Math.PI * (a * x + b * y) / size + phase) * Math.cos(2 * Math.PI * (b * x - a * y) / size + phase * 2);
  }
  return 128 + height * 44;
}
