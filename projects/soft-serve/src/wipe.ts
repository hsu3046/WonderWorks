// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
export interface Wipe {
  /** The screen is covered, so nothing under it can be used. */
  readonly covered: boolean;
  /** A change is under way, including the cover leaving. Only one runs at a time. */
  readonly busy: boolean;
  cross(color: string, change: () => void): Promise<void>;
}

/** The colored cover between the shop and the poster. */
export function createWipe(cover: HTMLElement, quick: () => boolean, wait = (ms: number): Promise<unknown> => new Promise(resolve => setTimeout(resolve, ms))): Wipe {
  let covered = false, busy = false;
  return {
    get covered() { return covered; },
    get busy() { return busy; },
    async cross(color, change) {
      if (busy) return;
      busy = covered = true;
      cover.style.setProperty('--wipe', color);
      const fast = quick(), options = {duration: fast ? 160 : 520, easing: 'cubic-bezier(.6,0,.2,1)', fill: 'forwards'} as const, own: Animation[] = [];
      const play = (frames: Keyframe[]) => { const a = cover.animate(frames, options); own.push(a); return a.finished; };
      try {
        await play(fast ? [{clipPath: 'none', opacity: 0}, {clipPath: 'none', opacity: 1}] : [{clipPath: 'circle(0% at 50% 46%)'}, {clipPath: 'circle(120% at 50% 46%)'}]);
        change();
        // Let the new scene draw once under the cover.
        await wait(fast ? 60 : 140);
        // The new scene can be used while the cover is still leaving, but not left again.
        covered = false;
        await play(fast ? [{clipPath: 'none', opacity: 1}, {clipPath: 'none', opacity: 0}] : [{clipPath: 'circle(120% at 50% 46%)', opacity: 1, transform: 'none'}, {clipPath: 'circle(120% at 50% 46%)', opacity: 1, transform: 'translateY(-101%)'}]);
      } finally {
        for (const a of own) a.cancel();
        busy = covered = false;
      }
    },
  };
}
