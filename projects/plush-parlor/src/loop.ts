// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// A game loop whose rules always advance by the same step, while pictures come as fast as the screen asks.
// Also what makes a run repeatable: a clock that a test can turn by hand, and seeded dice.
//
//   const loop = createLoop({ simulate: (dt) => step(state, dt), draw: (alpha) => show(before, state, alpha) });
//   loop.start();                      // in the page
//   loop.advance(2.5);                 // in a test: 2.5 s of game at once, no screen needed
//   loop.hold('menu'); loop.let('menu');

export interface LoopOptions {
  /** Seconds of one step. 1/60 is enough for walking, 1/120 for jumps, wheels and quick hits. */
  step?: number;
  /** The longest frame that is made up for. After a stall the game continues, it does not leap. */
  longest?: number;
  /** The rules. Called zero or more times a frame, always with the same `dt`. */
  simulate: (dt: number, time: number) => void;
  /**
   * The picture. `alpha` (0 to 1) is how far the clock is between the last two steps: draw
   * `before + (now - before) * alpha`. `frame` is the real time since the last picture, for cameras and effects.
   */
  draw: (alpha: number, frame: number, time: number) => void;
  /** Before the steps of a frame: turn the view here, so that aiming never waits for a step. */
  input?: (frame: number) => void;
}

export function createLoop({ step = 1 / 120, longest = 0.1, simulate, draw, input }: LoopOptions) {
  const reasons = new Set<string>();
  let rest = 0,
    time = 0,
    steps = 0,
    lost = 0,
    request = 0,
    last = -1,
    running = false;

  function advance(seconds: number, picture = true): void {
    const frame = Math.min(seconds, longest);
    lost += seconds - frame;
    turn(frame);
    if (picture) draw(rest / step, frame, time);
  }
  function turn(frame: number): void {
    input?.(frame);
    rest += frame * loop.pace;
    // The small allowance keeps 1/60 s from giving one step in some frames and three in others.
    while (rest >= step - 1e-9) {
      simulate(step, time);
      time += step;
      steps++;
      rest = Math.max(0, rest - step);
      // The rules may stop the game in the middle of a frame.
      if (reasons.size) {
        rest = 0;
        break;
      }
    }
  }
  function tick(now: number): void {
    request = requestAnimationFrame(tick);
    const seconds = last < 0 ? 0 : (now - last) / 1000;
    last = now;
    advance(Math.max(0, seconds));
  }
  function wake(): void {
    const go = running && !reasons.size;
    if (go && !request) {
      last = -1;
      request = requestAnimationFrame(tick);
    } else if (!go && request) {
      cancelAnimationFrame(request);
      request = 0;
    }
  }
  const seen = () => (document.hidden ? loop.hold('hidden') : loop.let('hidden'));

  const loop = {
    /** 1 is real time, 0.3 slow motion, 0 a stopped moment. Steps get fewer, not longer. */
    pace: 1,
    start(): void {
      running = true;
      if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', seen);
        seen();
      }
      wake();
    },
    stop(): void {
      running = false;
      if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', seen);
      wake();
    },
    /** Pause for a reason. The game goes on when every reason is gone, so closing a menu cannot wake a hidden tab. */
    hold(reason: string): void {
      reasons.add(reason);
      wake();
    },
    let(reason: string): void {
      reasons.delete(reason);
      wake();
    },
    get held(): boolean {
      return reasons.size > 0;
    },
    /** For tests: play `seconds` in frames of `frame` seconds, with one picture at the end, or one for each frame. */
    advance(seconds: number, frame = 1 / 60, pictures = false): void {
      const frames = Math.round(seconds / frame);
      for (let i = 0; i < frames && !reasons.size; i++) {
        turn(frame);
        if (pictures || i === frames - 1) draw(rest / step, frame, time);
      }
    },
    /** One picture without moving the clock, after a resize or behind a menu. */
    redraw(): void {
      draw(rest / step, 0, time);
    },
    get time(): number {
      return time;
    },
    get steps(): number {
      return steps;
    },
    /** Seconds given up after stalls. Growing all the time means the rules are too slow. */
    get lost(): number {
      return lost;
    },
    reset(): void {
      rest = time = steps = lost = 0;
    },
  };
  return loop;
}

/** Dice that give the same row for the same seed. `whole(n)` is 0 to n − 1, `pick` takes one of a list. */
export function dice(seed: number) {
  let state = seed >>> 0;
  const next = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), state | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return Object.assign(next, {
    between: (low: number, high: number): number => low + (high - low) * next(),
    whole: (n: number): number => Math.floor(next() * n),
    pick: <T>(list: readonly T[]): T => list[Math.floor(next() * list.length)]!,
    /** Bell curve, middle 0 and width 1. */
    bell: (): number => Math.sqrt(-2 * Math.log(1 - next())) * Math.cos(2 * Math.PI * next()),
  });
}
export type Dice = ReturnType<typeof dice>;
