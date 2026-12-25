// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Where to stand and what to look at. East is +x and north is −z, in metres; bearings run
// clockwise from north, in degrees.

export interface View {
  id: string;
  name: string;
  x: number;
  z: number;
  bearing: number;
  tilt: number;
  /** Height of the picture in degrees when it is held upright, three wide by four high. */
  tall: number;
}

/** Height of a visitor's eyes above the ground, as in the photographs. */
export const EYE = 1.55;

const view = (id: string, name: string, x: number, north: number, bearing: number, tilt: number, tall: number): View => ({
  id,
  name,
  x,
  z: -north,
  bearing,
  tilt,
  tall,
});

/** The first eight repeat the photographs; the last two look along the streets that lead away. */
export const views: View[] = [
  view('lane', 'Down the lane', -9.79, 4.15, -87.6, 2.3, 71.3),
  view('gate', 'The timber gate', -9.93, 3.08, -43.7, 3.9, 70.8),
  view('eaves', 'Gate and long wall', -9.94, 3.1, -43.3, 5.1, 103.7),
  view('fork', 'At the fork', -8.84, 3.86, 90.7, 3.7, 104.8),
  view('juniper', 'The old juniper', -9.88, 3.94, -160.1, 4.7, 104.8),
  view('canopy', 'Juniper and eaves', -9.74, 4.14, -89.2, 11.2, 103),
  view('end', 'The end of the lane', -9.94, 4.14, -87.8, 2.7, 40.1),
  view('door', 'Door of 19-12', -18.93, 5.58, -96.5, 4.5, 35.7),
  view('back', 'Back to the fork', -21, 5.3, 96, 4, 78),
  view('south', 'From the south', -9.2, -7.5, 0, 6, 82),
  view('hill', 'Up the hill', -4.6, 21.5, 13, 5, 70),
  view('street', 'The street east', -7.2, -21.8, 83, 4, 68),
];

const tan = (degrees: number) => Math.tan((degrees * Math.PI) / 360);

/** The vertical field of view that keeps a view's subject in a window of any shape. */
export function fieldOfView(tall: number, aspect: number): number {
  const wide = aspect >= 0.75;
  const half = tan(tall) * (0.75 / aspect) ** (wide ? 0.5 : 0.4);
  const limit = wide ? tan(66 + 26 * Math.max(0, 1.2 - aspect)) : tan(104);
  return (Math.atan(Math.min(half, limit)) * 360) / Math.PI;
}

/** A slow walk along the lane: position, then where the head turns. */
export interface Stop {
  x: number;
  z: number;
  bearing: number;
  tilt: number;
  /** Seconds to stand still here. */
  rest: number;
}
const stop = (x: number, north: number, bearing: number, tilt: number, rest = 0): Stop => ({ x, z: -north, bearing, tilt, rest });

/** One loop. Bearings are written without jumps, so the head never spins the long way round. */
export const stroll: Stop[] = [
  stop(-9.8, 4.1, -88, 2.5, 2.5),
  stop(-10.2, 3.5, -52, 5, 3),
  stop(-12.2, 4.2, -30, 7, 2.5),
  stop(-14.6, 4.3, -70, 3),
  stop(-17.6, 4.4, -96, 3, 1.5),
  stop(-20.4, 4.9, -98, 4, 4),
  stop(-21.6, 4.6, -150, 2),
  stop(-20.2, 4.2, -255, 3),
  stop(-16.4, 4, -262, 3),
  stop(-12.6, 3.6, -226, 8, 1),
  stop(-10.6, 1.9, -178, 6, 1.5),
  stop(-9.9, -2, -170, 3),
  stop(-9.9, -8.6, -184, 3),
  stop(-10.9, -13, -190, 4),
  stop(-11.4, -17.6, -230, 5),
  stop(-9.2, -20.9, -268, 4),
  stop(-6.6, -21.6, -277, 4, 3.5),
  stop(-8.6, -20.4, -322, 6),
  stop(-11, -16.6, -352, 5),
  stop(-10.4, -11.6, -346, 4),
  stop(-9.4, -7.4, -352, 4),
  stop(-9.2, -4, -356, 5),
  stop(-8.8, 0.6, -380, 6),
  stop(-8.4, 3, -300, 5, 2.5),
  stop(-7, 4, -276, 4),
  stop(-4.6, 3.9, -270, 4),
  stop(-3.8, 4.1, -290, 3, 2),
  stop(-5.3, 6.4, -340, 5),
  stop(-5.6, 10.4, -346, 6),
  stop(-5, 15.6, -349, 5),
  stop(-4.6, 20.8, -347, 5, 3.5),
  stop(-5, 19, -440, 3),
  stop(-5.3, 15, -528, 4),
  stop(-5.6, 9.6, -534, 6),
  stop(-6.2, 6, -500, 5),
  stop(-7.6, 4.6, -456, 4),
  stop(-9.8, 4.1, -448, 2.5),
];

export interface Pose {
  x: number;
  z: number;
  bearing: number;
  tilt: number;
}

const PACE = 0.72;
interface Leg {
  from: number;
  start: number;
  length: number;
  end: number;
}

/** Turn the stops into a clock: a time gives a pose, and the last one is the first again. */
export function route(stops: Stop[]): { length: number; at(seconds: number): Pose } {
  const curve = (key: 'x' | 'z' | 'bearing' | 'tilt', i: number, t: number) => {
    // Catmull–Rom, held at the ends.
    const p = (k: number) => stops[Math.min(stops.length - 1, Math.max(0, k))][key];
    const [a, b, c, d] = [p(i - 1), p(i), p(i + 1), p(i + 2)];
    return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
  };
  const legs: Leg[] = [];
  let clock = 0;
  for (let i = 0; i < stops.length - 1; i++) {
    clock += stops[i].rest;
    const metres = Math.hypot(stops[i + 1].x - stops[i].x, stops[i + 1].z - stops[i].z);
    const turn = Math.abs(stops[i + 1].bearing - stops[i].bearing) / 24;
    const length = Math.max(metres / PACE, turn, 1.5);
    legs.push({ from: i, start: clock, length, end: clock + length });
    clock += length;
  }
  return {
    length: clock,
    at(seconds) {
      const s = ((seconds % clock) + clock) % clock;
      const leg = legs.find((l) => s < l.end) ?? legs[legs.length - 1];
      let t = Math.min(1, Math.max(0, (s - leg.start) / leg.length));
      // Ease only where the walk really stops.
      const halt = stops[leg.from].rest > 0,
        arrive = stops[leg.from + 1].rest > 0;
      if (halt && arrive) t = t * t * (3 - 2 * t);
      else if (halt) t = t * t * (2 - t);
      else if (arrive) t = t + t * t - t * t * t;
      return {
        x: curve('x', leg.from, t),
        z: curve('z', leg.from, t),
        bearing: curve('bearing', leg.from, t),
        tilt: curve('tilt', leg.from, t),
      };
    },
  };
}
