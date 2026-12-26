// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The sounds of the ward that are made in code, as plain samples. There is no recording in here.
// `sound.ts` puts recordings in the place of a few of them as soon as those have loaded.
/** What a bullet meets. */
export type Struck = 'body' | 'plaster' | 'stone' | 'wet' | 'metal' | 'glass' | 'wood';
/** What the hands do with the pistol, and a magazine that lands on the floor. */
export type Handled = 'empty' | 'out' | 'in' | 'slide' | 'pocket' | 'clatter' | 'pull';
export type Sample = Struck | Handled | 'shot' | 'shell' | 'fall';

type Rng = () => number;
const TAU = Math.PI * 2;

/** The same takes on every device. */
function random(seed: number): Rng {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

class Tape {
  readonly data: Float32Array<ArrayBuffer>;
  private readonly rate: number;
  private readonly rng: Rng;
  constructor(seconds: number, rate: number, rng: Rng) {
    this.data = new Float32Array(Math.ceil(seconds * rate));
    this.rate = rate;
    this.rng = rng;
  }
  private at(time: number) {
    return Math.max(0, Math.round(time * this.rate));
  }
  /** The wave from the muzzle: a jump, then a dip below the pressure of the air. */
  blast(width: number, level: number) {
    for (let i = 0; i < this.data.length; i++) {
      const t = i / this.rate / width;
      if (t > 9) break;
      this.data[i] = this.data[i]! + level * (1 - t) * Math.exp(-t);
    }
  }
  /** A struck object that rings: one decaying resonance. `ring` is the time to fall to a third. */
  tone(time: number, hz: number, level: number, ring: number) {
    const { data, rate } = this,
      w = (TAU * hz) / rate,
      r = Math.exp(-1 / (ring * rate)),
      a = 2 * r * Math.cos(w),
      b = -r * r;
    if (hz > rate * 0.45) return;
    let y1 = level * Math.sin(w),
      y2 = 0;
    for (let i = this.at(time), end = Math.min(data.length, i + Math.ceil(ring * rate * 7)); i < end; i++) {
      data[i] = data[i]! + y1;
      const y = a * y1 + b * y2;
      y2 = y1;
      y1 = y;
    }
  }
  /** A pitch that drops as it fades: the weight in a blow. */
  thump(time: number, from: number, to: number, drop: number, level: number, ring: number) {
    const { data, rate } = this,
      start = this.at(time);
    let phase = 0;
    for (let i = start; i < data.length; i++) {
      const t = (i - start) / rate,
        fade = Math.exp(-t / ring);
      if (fade < 1e-4) break;
      phase += (TAU * (to + (from - to) * Math.exp(-t / drop))) / rate;
      data[i] = data[i]! + Math.sin(phase) * level * fade * Math.min(1, t * 900);
    }
  }
  /** Noise between two frequencies. */
  noise(time: number, low: number, high: number, level: number, ring: number, attack = 0.0002) {
    const { data, rate, rng } = this,
      start = this.at(time),
      up = 1 - Math.exp((-TAU * Math.min(high, rate * 0.4)) / rate),
      down = 1 - Math.exp((-TAU * low) / rate);
    let a = 0,
      b = 0,
      under = 0;
    for (let i = start; i < data.length; i++) {
      const t = (i - start) / rate,
        fade = Math.exp(-t / ring);
      if (fade < 1e-4) break;
      a += (rng() * 2 - 1 - a) * up;
      b += (a - b) * up;
      under += (b - under) * down;
      data[i] = data[i]! + (b - under) * level * fade * Math.min(1, t / attack);
    }
  }
  /** Grit, drops or splinters that land one after another, fewer and fewer. */
  crumbs(time: number, count: number, spread: number, low: number, high: number, level: number, ring: number) {
    for (let i = 0; i < count; i++) {
      const late = -Math.log(1 - 0.98 * this.rng()) * spread,
        hz = low * (high / low) ** this.rng();
      this.tone(time + late, hz, level * (0.25 + this.rng()) * Math.exp(-late / (spread * 2.5)), ring * (0.5 + this.rng()));
    }
  }
  /** Bend the peaks over, as overloaded air and ears do, and scale the loudest to `peak`. */
  finish(peak: number, drive = 0): Float32Array<ArrayBuffer> {
    const { data } = this;
    let top = 0;
    for (const v of data) top = Math.max(top, Math.abs(v));
    const press = (v: number) => (drive ? Math.tanh(v * drive) / Math.tanh(drive) : v),
      tail = Math.round(this.rate * 0.012);
    for (let i = 0; i < data.length; i++)
      data[i] = press(data[i]! / (top || 1)) * peak * Math.min(1, (data.length - i) / tail);
    return data;
  }
}

const recipes: Record<Sample, { takes: number; seconds: number; make: (tape: Tape, rng: Rng, take: number) => [peak: number, drive?: number] }> = {
  shot: {
    takes: 5,
    seconds: 0.62,
    make(tape, rng) {
      const vary = (by: number) => 1 + (rng() * 2 - 1) * by;
      tape.blast(0.00042 * vary(0.2), 1.5);
      tape.noise(0, 1800, 15000, 3.4 * vary(0.15), 0.005);
      tape.noise(0.0006, 500, 5200, 2.9 * vary(0.15), 0.026 * vary(0.2));
      // The body of the sound, from the chest down.
      tape.thump(0, 260 * vary(0.06), 82 * vary(0.05), 0.02, 0.85, 0.055 * vary(0.12));
      tape.noise(0.001, 90, 520, 2.6, 0.05 * vary(0.12), 0.002);
      tape.noise(0.004, 220, 2600, 0.85, 0.11 * vary(0.12), 0.004);
      // The slide runs back, and forward again.
      for (const [time, level, pitch] of [[0.031, 0.075, 0.82], [0.074, 0.11, 1]] as const) {
        const at = time * vary(0.1);
        for (const hz of [1390, 2270, 3480, 5130, 7420])
          tape.tone(at, hz * pitch * vary(0.05), level * vary(0.4), 0.007 + 14 / hz);
        tape.noise(at, 2400, 9000, level * 2.4, 0.006);
      }
      return [1, 2.1];
    },
  },
  // A brass case on the floor: it bounces lower, quicker and less loudly each time.
  shell: {
    takes: 4,
    seconds: 0.95,
    make(tape, rng) {
      const size = 0.93 + rng() * 0.14;
      let time = 0.002,
        gap = 0.17 + rng() * 0.07,
        level = 1;
      while (gap > 0.016 && time < 0.8) {
        for (const [hz, part, ring] of [[2960, 0.5, 0.03], [4870, 1, 0.05], [7110, 0.75, 0.036], [9650, 0.5, 0.024], [12400, 0.3, 0.015]] as const)
          tape.tone(time, hz * size * (0.985 + rng() * 0.03), level * part * (0.35 + rng()), ring);
        tape.noise(time, 1500, 8000, level * 0.7, 0.003);
        time += gap;
        gap *= 0.52 + rng() * 0.14;
        level *= 0.55 + rng() * 0.12;
      }
      return [1];
    },
  },
  // Cloth and weight. Nothing wet.
  body: {
    takes: 4,
    seconds: 0.26,
    make(tape, rng) {
      tape.thump(0, 170 + rng() * 40, 68, 0.016, 1.1, 0.036);
      tape.noise(0, 300, 2100 + rng() * 900, 1.9, 0.014);
      tape.noise(0.012 + rng() * 0.01, 180, 900, 1.2, 0.034, 0.004);
      return [0.9, 1.4];
    },
  },
  // Somebody goes down: knees, then shoulders, on a thin sheet of water.
  fall: {
    takes: 3,
    seconds: 1.05,
    make(tape, rng) {
      const second = 0.19 + rng() * 0.07;
      for (const [time, level] of [[0, 0.62], [second, 1], [second + 0.11 + rng() * 0.05, 0.36]] as const) {
        tape.thump(time, 118 + rng() * 25, 47, 0.03, level * 1.2, 0.075);
        tape.noise(time, 60, 520, level * 2.4, 0.05, 0.003);
        tape.noise(time + 0.006, 900, 5200, level * 0.42, 0.075, 0.012);
      }
      tape.crumbs(second, 26, 0.15, 900, 3600, 0.045, 0.006);
      return [0.95, 1.3];
    },
  },
  plaster: {
    takes: 4,
    seconds: 0.75,
    make(tape, rng) {
      tape.noise(0, 700, 6800, 2.3, 0.0065);
      tape.thump(0, 240 + rng() * 60, 105, 0.012, 0.7, 0.03);
      tape.noise(0.002, 180, 1500, 1.1, 0.038);
      tape.crumbs(0.03, 44, 0.14, 1100, 5200, 0.07, 0.0045);
      return [0.95, 1.3];
    },
  },
  stone: {
    takes: 4,
    seconds: 0.6,
    make(tape, rng) {
      tape.noise(0, 1600, 11000, 2.9, 0.0042);
      for (const hz of [1730, 2680, 4150]) tape.tone(0, hz * (0.93 + rng() * 0.14), 0.24, 0.011);
      tape.thump(0, 330, 140, 0.008, 0.5, 0.018);
      tape.crumbs(0.02, 30, 0.1, 1900, 7800, 0.09, 0.004);
      return [0.95, 1.3];
    },
  },
  wet: {
    takes: 3,
    seconds: 0.62,
    make(tape, rng) {
      tape.noise(0, 1400, 9000, 2.3, 0.0045);
      tape.thump(0, 300, 120, 0.01, 0.55, 0.022);
      tape.noise(0.004, 700, 5200 + rng() * 1500, 0.9, 0.06, 0.007);
      tape.crumbs(0.05, 38, 0.12, 750, 3300, 0.075, 0.0065);
      return [0.95, 1.3];
    },
  },
  metal: {
    takes: 4,
    seconds: 1.2,
    make(tape, rng, take) {
      const size = 0.86 + rng() * 0.3;
      tape.noise(0, 1800, 12000, 1.9, 0.0035);
      for (const [hz, level, ring] of [[412, 0.2, 0.15], [987, 0.42, 0.15], [1583, 0.42, 0.13], [2449, 0.36, 0.09], [3711, 0.3, 0.055], [5392, 0.22, 0.03]] as const)
        tape.tone(0, hz * size * (0.98 + rng() * 0.04), level * (0.6 + rng() * 0.6), ring);
      // Now and then the bullet leaves again.
      if (take % 2) tape.thump(0.012, 3400 + rng() * 700, 1250, 0.16, 0.2, 0.13);
      tape.crumbs(0.05, 9, 0.12, 2400, 6800, 0.05, 0.01);
      return [0.9, 1.2];
    },
  },
  glass: {
    takes: 3,
    seconds: 0.85,
    make(tape, rng) {
      tape.noise(0, 2600, 14000, 2.2, 0.005);
      for (const hz of [2140, 3310, 4730, 6890]) tape.tone(0, hz * (0.92 + rng() * 0.16), 0.3, 0.03);
      tape.crumbs(0.015, 40, 0.16, 3000, 11000, 0.13, 0.016);
      return [0.8];
    },
  },
  wood: {
    takes: 3,
    seconds: 0.4,
    make(tape, rng) {
      tape.noise(0, 700, 5200, 1.7, 0.006);
      for (const hz of [308, 587, 941, 1490]) tape.tone(0, hz * (0.92 + rng() * 0.16), 0.55, 0.02);
      tape.crumbs(0.01, 14, 0.05, 900, 3600, 0.09, 0.004);
      return [0.9, 1.2];
    },
  },
  // The hammer falls on nothing.
  empty: {
    takes: 3,
    seconds: 0.16,
    make(tape, rng) {
      clack(tape, rng, 0, 0.5, 1.25);
      clack(tape, rng, 0.021 + rng() * 0.004, 1, 1);
      return [0.8, 1.1];
    },
  },
  // The catch is pressed and the magazine slides out of the grip.
  out: {
    takes: 2,
    seconds: 0.34,
    make(tape, rng) {
      clack(tape, rng, 0, 0.8, 1.1);
      tape.noise(0.02, 1300, 6200, 0.75, 0.07, 0.03);
      clack(tape, rng, 0.13 + rng() * 0.02, 0.35, 0.8);
      return [0.75, 1.2];
    },
  },
  // Metal finds the edge of the well, runs up and is struck home with the palm.
  in: {
    takes: 2,
    seconds: 0.42,
    make(tape, rng) {
      clack(tape, rng, 0, 0.3, 0.9);
      tape.noise(0.01, 1100, 5400, 0.6, 0.05, 0.03);
      const home = 0.1 + rng() * 0.012;
      tape.thump(home, 190, 82, 0.014, 0.95, 0.034);
      tape.noise(home, 260, 2400, 1.6, 0.011);
      clack(tape, rng, home, 1, 0.78);
      return [0.95, 1.5];
    },
  },
  // The slide springs forward and takes the first round along.
  slide: {
    takes: 2,
    seconds: 0.36,
    make(tape, rng) {
      clack(tape, rng, 0, 0.45, 1.2);
      tape.noise(0.004, 1500, 7000, 0.7, 0.02, 0.006);
      const shut = 0.036 + rng() * 0.004;
      clack(tape, rng, shut, 1.2, 0.86);
      tape.thump(shut, 260, 130, 0.01, 0.6, 0.02);
      return [0.95, 1.4];
    },
  },
  // Picked up and put away: cloth, and a tap against the magazine beside it.
  pocket: {
    takes: 2,
    seconds: 0.4,
    make(tape, rng) {
      tape.noise(0, 420, 3800, 1, 0.05, 0.022);
      clack(tape, rng, 0.06, 0.5, 0.95);
      tape.noise(0.13, 300, 2600, 0.9, 0.045, 0.02);
      clack(tape, rng, 0.17 + rng() * 0.02, 0.8, 1.06);
      return [0.8, 1.1];
    },
  },
  // A sheet steel box that falls on tiles, turns over and lies still.
  clatter: {
    takes: 3,
    seconds: 0.8,
    make(tape, rng) {
      let time = 0,
        level = 1;
      for (let i = 0; i < 6; i++) {
        clack(tape, rng, time, level, 0.7 + rng() * 0.14);
        tape.thump(time, 310, 150, 0.01, level * 0.35, 0.02);
        time += (0.13 + rng() * 0.05) * 0.72 ** i;
        level *= 0.6;
      }
      return [0.9, 1.2];
    },
  },
  // A leather glove closes on the slide and drags it back against its spring.
  pull: {
    takes: 2,
    seconds: 0.26,
    make(tape, rng) {
      tape.thump(0, 170, 96, 0.012, 0.55, 0.02);
      tape.noise(0, 320, 2300, 1.3, 0.012);
      tape.noise(0.018, 1700, 7600, 0.8, 0.028, 0.02);
      clack(tape, rng, 0.082 + rng() * 0.006, 0.75, 0.94);
      return [0.8, 1.2];
    },
  },
};
/** Two small pieces of steel meet. */
function clack(tape: Tape, rng: Rng, time: number, level: number, size: number) {
  tape.noise(time, 2000, 10500, level * 1.5, 0.0035);
  for (const [hz, part, ring] of [[1180, 0.4, 0.011], [2140, 0.5, 0.012], [3390, 0.42, 0.009], [5260, 0.3, 0.006], [7900, 0.16, 0.004]] as const)
    tape.tone(time, hz * size * (0.95 + rng() * 0.1), level * part * (0.6 + rng() * 0.6), ring);
}

/** All takes of every sound. A different one plays each time. */
export function foley(rate = 48000): Record<Sample, Float32Array<ArrayBuffer>[]> {
  const result = {} as Record<Sample, Float32Array<ArrayBuffer>[]>;
  (Object.keys(recipes) as Sample[]).forEach((name, n) => {
    const { takes, seconds, make } = recipes[name];
    result[name] = Array.from({ length: takes }, (_, take) => {
      const rng = random(4057 + n * 131 + take * 977);
      for (let i = 0; i < 8; i++) rng();
      const tape = new Tape(seconds, rate, rng);
      return tape.finish(...make(tape, rng, take));
    });
  });
  return result;
}

/**
 * How the ward answers one clap: walls, floor and ceiling first, then a tail that spreads and
 * grows duller. Two channels, so that the answer comes from around the listener.
 */
export function corridorEcho(rate: number, seconds = 2.9): [Float32Array<ArrayBuffer>, Float32Array<ArrayBuffer>] {
  const width = 5.1,
    height = 3.8,
    ear = 1.5,
    sound = 343,
    rng = random(9241);
  for (let i = 0; i < 8; i++) rng();
  const sides = [0, 1].map(() => new Float32Array(Math.ceil(rate * seconds)));
  // The first answers, from mirror images of the gun behind each surface.
  for (let across = -5; across <= 5; across++)
    for (let up = -3; up <= 3; up++) {
      if (!across && !up) continue;
      const x = across * width + (across % 2 ? 0.12 * Math.sign(across) : 0),
        y = up % 2 ? up * height + (up > 0 ? height - 2 * ear : 2 * ear - height) : up * height,
        away = Math.hypot(x, y),
        bounces = Math.abs(across) + Math.abs(up),
        level = (2.1 / (away + 1.6)) * 0.74 ** bounces,
        side = x / (away + 0.001);
      sides.forEach((data, ear) => {
        const lean = ear ? side : -side,
          start = ((away + 0.1 * lean * -1 + rng() * 0.05) / sound) * rate,
          // Rough walls smear every answer a little more than the one before.
          smear = 1 + bounces * 1.6;
        for (let k = 0; k < smear * 6; k++) {
          const at = Math.floor(start + k);
          if (at < data.length) data[at] = data[at]! + (level * (0.62 + 0.38 * lean) * Math.exp(-k / smear) * (k ? rng() * 2 - 1 : 1)) / Math.sqrt(smear);
        }
      });
    }
  // The tail: low sound stays for seconds, high sound is gone in a moment.
  const bands = [
    { low: 70, high: 260, level: 0.028, fall: 2.3 },
    { low: 260, high: 1100, level: 0.085, fall: 2.2 },
    { low: 1100, high: 3800, level: 0.19, fall: 1.5 },
    { low: 3800, high: 9500, level: 0.24, fall: 0.7 },
  ];
  for (const data of sides)
    for (const { low, high, level, fall } of bands) {
      const up = 1 - Math.exp((-TAU * high) / rate),
        down = 1 - Math.exp((-TAU * low) / rate),
        // Narrow bands of the same noise are quieter. Level them first.
        gain = (level * 0.075) / Math.sqrt((high - low) / rate),
        decay = Math.exp(-6.91 / (fall * rate));
      let a = 0,
        b = 0,
        under = 0,
        fade = 1;
      for (let i = 0; i < data.length; i++) {
        a += (rng() * 2 - 1 - a) * up;
        b += (a - b) * up;
        under += (b - under) * down;
        // It gathers while the sound fills the corridor, and flutters between the two long walls.
        const t = i / rate,
          gather = Math.min(1, t / 0.045),
          flutter = 1 + 0.5 * Math.exp(-t * 7) * Math.cos((TAU * t * sound) / width);
        data[i] = data[i]! + (b - under) * gain * fade * gather * gather * flutter;
        fade *= decay;
      }
    }
  const last = Math.round(rate * 0.3);
  for (const data of sides)
    for (let i = 1; i <= last; i++) data[data.length - i] = data[data.length - i]! * (i / last);
  return sides as [Float32Array<ArrayBuffer>, Float32Array<ArrayBuffer>];
}
