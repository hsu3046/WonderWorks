// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Keyboard and touch. One hand rides and the other hand does the tricks.
import { keys } from './tricks.ts';

/** A key keeps its place whatever the layout or the input method types with it. */
const flips: Readonly<Record<string, number>> = {
  KeyJ: keys.kick,
  KeyK: keys.shove,
  KeyL: keys.heel,
  // The same row for the left hand of a player who rides with the arrows.
  KeyZ: keys.kick,
  KeyX: keys.shove,
  KeyC: keys.heel,
};
const held = {
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  push: ['KeyW', 'ArrowUp'],
  brake: ['KeyS', 'ArrowDown'],
  grab: ['KeyI', 'KeyV'],
  manual: ['KeyU', 'KeyB'],
} as const;

// Measured in real milliseconds so lesson slow motion cannot change the hold.
export type JumpPress = { duration?: number };
type Actions = { flip: (key: number) => void; jump: (press: JumpPress) => void };

export function keyboard(on: Actions & { pause: () => void }) {
  let space: { start: number; press: JumpPress } | undefined;
  function releaseSpace(time: number) {
    if (space) space.press.duration = time - space.start;
    space = undefined;
  }
  const down = new Set<string>();
  let arrows = false;
  const button = (e: KeyboardEvent) => e.target instanceof HTMLButtonElement;
  window.addEventListener('keydown', (e) => {
    if (e.altKey || e.metaKey || e.ctrlKey) return;
    const { code } = e;
    if ((code.startsWith('Arrow') || code === 'Space') && !button(e)) e.preventDefault();
    if (code.startsWith('Arrow')) arrows = true;
    else if (['KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(code)) arrows = false;
    down.add(code);
    if (e.repeat) return;
    if (code === 'KeyP' || (code === 'Escape' && !document.getElementById('ww-guide'))) on.pause();
    else if (code === 'Space' && !button(e)) {
      space = { start: e.timeStamp, press: {} };
      on.jump(space.press);
    } else if (flips[code]) on.flip(flips[code]);
  });
  window.addEventListener('keyup', (e) => {
    // macOS sends no keyup for a letter that was let go under Command.
    if (e.code === 'Space' || e.key === 'Meta') releaseSpace(e.timeStamp);
    if (e.key === 'Meta') down.clear();
    down.delete(e.code);
  });
  const any = (codes: readonly string[]) => codes.some((c) => down.has(c));
  return {
    clear: () => {
      releaseSpace(performance.now());
      down.clear();
    },
    read: () => ({
      steer: Number(any(held.left)) - Number(any(held.right)),
      push: any(held.push),
      brake: any(held.brake),
      grab: any(held.grab),
      manual: any(held.manual),
    }),
    /** Whether the arrows, and so the left-hand trick keys, are in use. */
    arrows: () => arrows,
  };
}

const swipeLength = 26;
/** The trick for a swipe, clockwise from the right. Upwards is a grab. */
const swipes = [
  keys.heel,
  keys.shove | keys.heel,
  keys.shove,
  keys.kick | keys.shove,
  keys.kick,
  'grab',
  'grab',
  'grab',
] as const;
/** What a finger that has moved this far asks for, in screen pixels. */
export function swipe(dx: number, dy: number) {
  if (Math.hypot(dx, dy) < swipeLength) return undefined;
  return swipes[(Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) + 8) % 8];
}

/**
 * The first finger on the ground steers. A finger that comes down in the air,
 * or next to one that steers, does the tricks. A tap of either jumps.
 */
export function fingers(on: Actions) {
  let steering: { id: number; x: number; y: number; start: number } | undefined;
  let steer = 0,
    grabbing: number | undefined;
  const tricks = new Map<number, { x: number; y: number; start: number; done: boolean }>();
  return {
    start(id: number, x: number, y: number, trick: boolean, start = performance.now()) {
      if (trick || steering) tricks.set(id, { x, y, start, done: false });
      else steering = { id, x, y, start };
    },
    move(id: number, x: number, y: number) {
      if (steering?.id === id) steer = Math.min(1, Math.max(-1, (steering.x - x) / 65));
      const t = tricks.get(id);
      if (!t || t.done) return;
      const wanted = swipe(x - t.x, y - t.y);
      if (!wanted) return;
      t.done = true;
      if (wanted === 'grab') grabbing = id;
      else on.flip(wanted);
    },
    /** `tap` is false for a mouse, which only steers. */
    end(id: number, x: number, y: number, tap: boolean, time = performance.now()) {
      const from = steering?.id === id ? steering : tricks.get(id);
      if (tap && from && !tricks.get(id)?.done && Math.hypot(x - from.x, y - from.y) < 7)
        on.jump({ duration: time - from.start });
      if (steering?.id === id) {
        steering = undefined;
        steer = 0;
      }
      if (grabbing === id) grabbing = undefined;
      tricks.delete(id);
    },
    clear() {
      steering = grabbing = undefined;
      steer = 0;
      tricks.clear();
    },
    read: () => ({ steer, grab: grabbing !== undefined }),
  };
}
