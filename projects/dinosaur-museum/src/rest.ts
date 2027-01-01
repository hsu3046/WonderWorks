// SPDX-License-Identifier: GPL-3.0-only
import { MathUtils } from 'three';

export interface Gesture {
  idle: number;
  scan: number;
  sip?: number;
}

// Slow down to a planted pose, look around and resume the route. Redistribute
// the travel time over the adjacent strides, leaving the long-range crossing
// timetable untouched. Work in seconds of gait so pauses don't drift on replay.
export function restSchedule(first: number, spacing: number, hold: number, brake: number, period: number) {
  const lead = Math.min(first - 2.5, spacing / 2, 3.5 * hold + 4 * brake);
  return (t: number, pose?: Gesture) => {
    const n = Math.round((t - first) / spacing);
    const stop = first + n * spacing;
    if (n < 0 || Math.abs(t - stop) >= lead) return t / period;
    return restAt(t, stop, n, period, hold, brake, lead, pose);
  };
}

function restAt(
  t: number,
  stop: number,
  n: number,
  period: number,
  hold: number,
  brake: number,
  lead: number,
  pose?: Gesture,
) {
  const half = hold / 2,
    extra = half + brake / 2,
    d = t - stop;
  const { smoothstep } = MathUtils;
  const u = Math.max(0, Math.abs(d) - half);
  // Integral of the linear deceleration. Zero speed at both ends of the hold.
  const ramp = u < brake ? (u * u) / (2 * brake) : u - brake / 2;
  const offset = ramp + extra * smoothstep(Math.abs(d), half + brake, lead);
  if (pose) {
    pose.idle = 1 - smoothstep(u, 0, brake);
    pose.scan = (n % 2 ? -1 : 1) * MathUtils.clamp(0.5 + d / (hold + 2 * brake), 0, 1);
  }
  return (stop + Math.sign(d) * offset) / period;
}

// Preserve the time spent lowering and raising the neck when extending the sips.
export const sipExtension = 1.65;
export const drinkHalf = (tall: boolean) => (tall ? 7.3 : 5.7) + sipExtension;

// Schedule a long pause at the same river bend on *every* circuit. The
// circumference is not a multiple of a stride. Snap each arrival to the
// nearest four-foot stance so the muzzle never drifts while drinking.
export function riverStops(
  id: string,
  metres: number,
  period: number,
  stride: number,
  planted: number,
  calf: boolean,
) {
  const tall = id === 'brachio';
  const count = tall ? 3 : 5,
    spacing = (metres * period) / stride / count;
  // Metres from the trailhead to the two drinking sites. Allow for
  // the first half-stride used to accelerate out of the standing pose.
  const first = ((tall ? 17.51 : 58.26) / stride + 0.5) * period;
  const lead = spacing * 0.5 - period * 0.25;
  return (t: number, pose?: Gesture) => {
    const n = Math.round((t - first) / spacing);
    const stop = (Math.round(2 * ((first + n * spacing) / period - planted)) * 0.5 + planted) * period;
    const delta = t - stop;
    if (stop <= 0 || Math.abs(delta) >= lead) return t / period;
    const river = n % count === 0;
    const hold = river ? 2 * drinkHalf(tall) - (calf ? 1.3 : 0) : 3.25;
    if (pose && river && !calf && Math.abs(delta) < hold * 0.5) pose.sip = delta;
    return restAt(t, stop, n, period, hold, 1.04, Math.min(lead, stop - 1), pose);
  };
}
