// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Small tools for motion curves sampled at one fixed rate.

export const clamp = (x: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, x));
export const mix = (a: number, b: number, k: number): number => a + (b - a) * k;
export const smooth = (k: number): number => { const x = clamp(k, 0, 1); return x * x * x * (x * (6 * x - 15) + 10); };
export const ramp = (t: number, from: number, to: number): number => smooth((t - from) / (to - from));

export type Curve = Float64Array;

/** Gaussian blur. Ends repeat their last value, so a standing figure stays still. */
export function blur(curve: Curve, sigma: number): Curve {
  const reach = Math.ceil(sigma * 3.2), out = new Float64Array(curve.length);
  if (reach < 1) return curve.slice();
  const kernel = Array.from({length: reach + 1}, (_, i) => Math.exp(-.5 * (i / sigma) ** 2));
  const total = kernel.reduce((a, b) => a + 2 * b, -kernel[0]!);
  const last = curve.length - 1;
  for (let i = 0; i <= last; i++) {
    let sum = curve[i]! * kernel[0]!;
    for (let k = 1; k <= reach; k++) sum += kernel[k]! * (curve[Math.max(0, i - k)]! + curve[Math.min(last, i + k)]!);
    out[i] = sum / total;
  }
  return out;
}

/** Shift a curve later by a number of samples, which need not be whole. */
export function delay(curve: Curve, samples: number): Curve {
  const last = curve.length - 1;
  return curve.map((_, i) => {
    const at = clamp(i - samples, 0, last), low = Math.floor(at);
    return mix(curve[low]!, curve[Math.min(last, low + 1)]!, at - low);
  });
}

/**
 * A weight on a spring that a curve pulls along: it sets off late, swings a little too far and comes to rest.
 * `hz` is how fast it would swing alone, `damping` how soon it stops (1 never swings over). Without `hz` it is stiff.
 */
export function follow(goal: Curve, step: number, hz: number, damping: number): Curve {
  if (!hz) return goal.slice();
  const w = 2 * Math.PI * hz; let x = goal[0]!, v = 0;
  return goal.map(to => { v += (w * w * (to - x) - 2 * damping * w * v) * step; x += v * step; return x; });
}

/** The lowest value within `reach` samples on either side. */
export function lowest(curve: Curve, reach: number): Curve {
  return curve.map((_, i) => {
    let low = Infinity;
    for (let k = Math.max(0, i - reach); k <= Math.min(curve.length - 1, i + reach); k++) low = Math.min(low, curve[k]!);
    return low;
  });
}

/**
 * The highest curve below another one that never turns upwards harder than `pull` (per sample, twice). Where the limit
 * dips it is touched, and on both sides the curve leaves the dip along a parabola, like a body that is caught and pushed up again.
 */
export function beneath(curve: Curve, pull: number): Curve {
  const last = curve.length - 1, reach = Math.ceil(Math.sqrt(2 * (Math.max(...curve) - Math.min(...curve)) / pull));
  return curve.map((v, i) => {
    let low = v;
    for (let k = Math.max(0, i - reach); k <= Math.min(last, i + reach); k++) low = Math.min(low, curve[k]! + pull / 2 * (k - i) ** 2);
    return low;
  });
}

/** Interpolate keys without overshooting them (Fritsch–Carlson slopes). */
export function keyed(keys: readonly (readonly [number, number])[]): (t: number) => number {
  const n = keys.length, slope = new Array<number>(n).fill(0);
  const rise = (i: number): number => (keys[i + 1]![1] - keys[i]![1]) / (keys[i + 1]![0] - keys[i]![0]);
  for (let i = 1; i < n - 1; i++) {
    const a = rise(i - 1), b = rise(i);
    if (a * b <= 0) continue;
    const before = keys[i]![0] - keys[i - 1]![0], after = keys[i + 1]![0] - keys[i]![0];
    slope[i] = 3 * (before + after) / ((2 * after + before) / a + (after + 2 * before) / b);
  }
  return t => {
    if (t <= keys[0]![0]) return keys[0]![1];
    if (t >= keys[n - 1]![0]) return keys[n - 1]![1];
    let i = 0;
    while (t > keys[i + 1]![0]) i++;
    const [t0, a] = keys[i]!, [t1, b] = keys[i + 1]!, h = t1 - t0, u = (t - t0) / h, v = 1 - u;
    return a * (1 + 2 * u) * v * v + slope[i]! * h * u * v * v + b * u * u * (3 - 2 * u) - slope[i + 1]! * h * u * u * v;
  };
}

/** From one place and velocity to another. It starts without a push and arrives with the push `ab`. */
export function quintic(a: number, va: number, b: number, vb: number, span: number, ab = 0): (t: number) => number {
  const d = b - a - va * span, e = (vb - va) * span, f = ab * span * span;
  const c3 = 10 * d - 4 * e + f / 2, c4 = -15 * d + 7 * e - f, c5 = 6 * d - 3 * e + f / 2;
  return t => { const u = t / span; return a + va * t + u * u * u * (c3 + u * (c4 + u * c5)); };
}

/**
 * The path of a body balancing over a moving point of support, as an inverted pendulum:
 * height/g · x″ = x − support. Solved over the whole walk at once, so the body starts to
 * lean before the first foot leaves and is already slowing before the last one lands.
 */
export function balance(support: Curve, step: number, height: number): Curve {
  const n = support.length, k = height / 9.81 / step ** 2;
  const c = new Float64Array(n), x = support.slice();
  for (let i = 1; i < n - 1; i++) {
    const pivot = 1 + 2 * k + k * c[i - 1]!;
    c[i] = -k / pivot;
    x[i] = (support[i]! + k * x[i - 1]!) / pivot;
  }
  for (let i = n - 2; i > 0; i--) x[i] = x[i]! - c[i]! * x[i + 1]!;
  return x;
}
