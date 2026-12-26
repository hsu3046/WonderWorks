// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// OrbitControls damps turning and panning, but applies the entire dolly to
// its perspective camera in one update. Integrate only the log of distance
// so one wheel notch feels the same at a book spine and across the room.
export class Dolly {
  private low: number;
  private high: number;
  private goal = 0;
  private value = 0;
  private velocity = 0;
  constructor(min: number, max: number) {
    this.low = Math.log(min);
    this.high = Math.log(max);
  }
  reset(radius: number) {
    this.goal = this.value = Math.log(radius);
    this.velocity = 0;
  }
  get distance() {
    return Math.exp(this.value);
  }
  get moving() {
    return this.value !== this.goal;
  }
  // The input camera starts every gesture at the displayed radius. Queue
  // ratios, including several high-resolution trackpad samples in one frame.
  request(radius: number) {
    if (!Number.isFinite(radius) || radius <= 0) return;
    const delta = Math.log(radius) - this.value;
    if (Math.abs(delta) < 1e-10) return;
    if (delta * this.velocity < 0) {
      // Don't make the user unwind leftover momentum when changing direction.
      this.velocity = 0;
      this.goal = this.value;
    }
    this.goal = Math.min(this.high, Math.max(this.low, this.goal + delta));
  }
  advance(dt: number, instant = false) {
    if (instant) this.value = this.goal;
    if (!this.moving) {
      this.velocity = 0;
      return this.distance;
    }
    // Exact critically damped solution. Time is independent of the speed,
    // pause state and simulation clock. No frame-rate dependent lerp.
    const omega = 28;
    const gap = this.value - this.goal;
    const slope = this.velocity + omega * gap;
    const decay = Math.exp(-omega * dt);
    this.value = this.goal + (gap + slope * dt) * decay;
    this.velocity = (this.velocity - omega * slope * dt) * decay;
    if (Math.abs(this.value - this.goal) < 0.00002 && Math.abs(this.velocity) < 0.0005) {
      this.value = this.goal;
      this.velocity = 0;
    }
    return this.distance;
  }
}
