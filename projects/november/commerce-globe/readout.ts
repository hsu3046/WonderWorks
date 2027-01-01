// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The name of the last trick, what it was worth, and the score so far.
import { words } from './moves.ts';
import { doing, type Tricks } from './tricks.ts';

const element = <T extends HTMLElement>(id: string) => {
  const e = document.getElementById(id);
  if (!e) throw new Error(`The page has no #${id}.`);
  return e as T;
};
export function readout() {
  const score = element('score'),
    board = element('trick'),
    name = element('trick-name'),
    points = element('trick-points'),
    needle = element('balance');
  const write = (e: HTMLElement, value: string) => {
    if (e.textContent !== value) e.textContent = value;
  };
  score.setAttribute('aria-label', words().score);
  let total = -1,
    shown = 0,
    left = 0;
  /** While a lesson is `asking`, only its own card speaks. */
  return (b: Tricks, dt: number, asking: boolean) => {
    const now = doing(b);
    left = Math.max(0, left - dt);
    if (b.award && b.award.id !== shown) {
      shown = b.award.id;
      const { points: worth, combo, mark } = b.award;
      write(name, b.award.miss ? words().miss[b.award.miss] : b.award.name);
      write(points, worth ? `+${worth.toLocaleString('en')}${combo > 1 ? `  ×${Math.min(combo, 8)}` : ''}` : '');
      board.dataset.mark = mark;
      left = 1.7;
      // Play the entrance again for every trick.
      board.classList.remove('landed');
      void board.offsetWidth;
      board.classList.add('landed');
    } else if (asking) left = 0;
    else if (now && !(left > 1.2)) {
      // Something that is held shows its name while it lasts.
      write(name, now);
      write(points, '');
      board.dataset.mark = 'clean';
      left = 0.25;
    }
    board.hidden = !left;
    needle.hidden = !b.manual;
    if (b.manual) needle.style.setProperty('--tilt', b.tilt.toFixed(3));
    if (b.score !== total) {
      total = b.score;
      const value = total.toLocaleString('en');
      write(score, value);

    }
  };
}
