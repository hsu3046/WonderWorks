// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import type { Rider } from './physics.ts';

export const duration = 120;
export const target = 1200;
export const reward = 100;
export const recordKey = `wonderworks.seaside-skate.challenge.${duration}.best`;

export function clock(seconds: number) {
  // Ignore round-off after thousands of fractional frame intervals.
  const n = Math.ceil(seconds - 1e-8);
  return Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0');
}

export class Challenge {
  remaining = duration;
  lives = 3;
  goals = [false, false, false];
  completed = 0;
  private inWater = false;

  get cleared() { return this.completed >= 2; }
  get ended() { return !this.lives || this.remaining === 0; }

  // Only active wall time counts. A splash spans many physics ticks but costs one heart.
  update(rider: Pick<Rider, 'splash' | 'score' | 'rings' | 'landedFlips'>, elapsed: number) {
    if (this.ended) return 0;
    this.remaining = Math.max(0, this.remaining - elapsed);
    if (this.remaining < 1e-8) this.remaining = 0;
    if (rider.splash > 0 && !this.inWater) this.lives--;
    this.inWater = rider.splash > 0;
    let bonus = 0;
    const credit = (i: number, achieved: boolean) => {
      if (!achieved || this.goals[i]) return;
      this.goals[i] = true;
      this.completed++;
      bonus += reward;
    };
    credit(1, rider.rings > 0);
    credit(2, rider.landedFlips >= 2);
    credit(0, rider.score + bonus >= target);
    rider.score += bonus;
    return bonus;
  }
}
