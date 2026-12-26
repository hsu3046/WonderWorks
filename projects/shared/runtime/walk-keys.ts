// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The same keys walk every space that a visitor can enter. WASD moves and the arrow keys look
// around, as a drag does. Shift turns the faster pace on and off, and Space plays or pauses.
// In a game with nothing to pause, Space is the trigger.

/** A turn that starts slowly and gathers speed while the key stays down. Angles are in radians. */
export interface Aim {
  /** The angle that every press turns at once, however short it is. */
  tap: number;
  /** The speed at first, for a small correction. */
  slow: number;
  /** The speed of a key that has been down for `wait` + `rise` seconds. */
  fast: number;
  wait: number;
  rise: number;
  /** How much of that the view moves when it looks up or down. */
  nod: number;
}

export interface WalkKeyOptions {
  /** False while a dialog, or a view that nobody walks through, has the keyboard. */
  ready?: () => boolean;
  /** A key that moves or looks went down. */
  begin?: () => void;
  play: () => void;
  /** Keep calling `play` while Space is held, as a trigger does. */
  repeat?: boolean;
  /** For a work that aims at something. Without it the arrow keys turn at one steady speed. */
  aim?: Aim;
  /** What to say when Shift changes the pace. */
  fast?: string;
  steady?: string;
  say?: (text: string) => void;
}

/** Radians a second while an arrow key is down. */
const TURN = 1.4,
  NOD = 1;
const WALK = /^Key[WASD]$/,
  LOOK = /^Arrow(Up|Down|Left|Right)$/;

/** Physical keys, so that WASD also works while a Korean or Japanese input method is on. */
function named(e: KeyboardEvent): string {
  if (e.code && e.code !== 'Unidentified') return e.code;
  if (e.key === ' ') return 'Space';
  if (e.key === 'Shift') return 'ShiftLeft';
  return /^[wasd]$/i.test(e.key) ? 'Key' + e.key.toUpperCase() : e.key;
}

/** Whether the focused control needs this key for itself. */
function taken(target: EventTarget | null, code: string): boolean {
  const at = (target as Element | null)?.closest?.('input,textarea,select,button,a,summary,[contenteditable]');
  if (!at) return false;
  const type = at.matches('input') ? (at as HTMLInputElement).type : '';
  if (type === 'range') return LOOK.test(code);
  if (type === 'radio') return LOOK.test(code) || code === 'Space';
  if (type === 'checkbox' || at.matches('button,a,summary')) return code === 'Space';
  return true;
}

let note: HTMLElement | undefined,
  fading = 0;
/** A short message over the picture. */
export function announce(text: string): void {
  if (!note) {
    note = document.createElement('div');
    note.setAttribute('role', 'status');
    note.style.cssText =
      'position:fixed;left:50%;top:max(72px,calc(env(safe-area-inset-top) + 60px));z-index:30;transform:translateX(-50%);' +
      'padding:9px 16px;border-radius:99px;background:rgb(16 18 20/.72);color:#fff;font:500 14px/1.3 system-ui,sans-serif;' +
      'white-space:nowrap;pointer-events:none;opacity:0;transition:opacity .2s';
    document.body.append(note);
  }
  note.textContent = text;
  note.style.opacity = '1';
  clearTimeout(fading);
  fading = window.setTimeout(() => (note!.style.opacity = '0'), 1500);
}

export function walkKeys(options: WalkKeyOptions) {
  const { ready = () => true, begin, play, repeat = false, aim, fast: quick = 'Fast walk on', steady = 'Fast walk off', say = announce } = options;
  const held = new Set<string>();
  let fast = false,
    shifted = false;
  const axis = (more: string, less: string) => Number(held.has(more)) - Number(held.has(less));
  /** For each direction: presses that have not turned the view yet, which way it turns, and for how long. */
  const turns = [
    { more: 'ArrowLeft', less: 'ArrowRight', presses: 0, way: 0, time: 0 },
    { more: 'ArrowUp', less: 'ArrowDown', presses: 0, way: 0, time: 0 },
  ];
  function gather(turn: (typeof turns)[number], { tap, slow, fast: top, wait, rise }: Aim, dt: number): number {
    const way = axis(turn.more, turn.less),
      pressed = turn.presses * tap;
    turn.presses = 0;
    if (way !== turn.way) turn.time = 0;
    turn.way = way;
    if (!dt) return 0;
    if (!way) return pressed;
    const u = Math.min(1, Math.max(0, (turn.time + dt / 2 - wait) / rise));
    turn.time += dt;
    return pressed + way * dt * (slow + (top - slow) * u * u * (3 - 2 * u));
  }
  function change() {
    fast = !fast;
    say(fast ? quick : steady);
  }
  window.addEventListener('keydown', (e) => {
    const code = named(e);
    if (e.metaKey || e.ctrlKey || e.altKey || code === 'Tab') {
      // Shift was part of a shortcut, such as a screenshot. macOS also drops the key-up of a letter held with Command.
      if (shifted) change();
      shifted = false;
      held.clear();
      return;
    }
    if (!ready() || taken(e.target, code)) return;
    if (code.startsWith('Shift')) {
      if (e.repeat) return;
      shifted = true;
      change();
    } else if (code === 'Space') {
      e.preventDefault();
      held.add(code);
      if (!e.repeat || repeat) play();
    } else if (WALK.test(code) || LOOK.test(code)) {
      e.preventDefault();
      // A tap can be over before the next frame asks.
      if (!held.has(code)) for (const turn of turns) turn.presses += Number(code === turn.more) - Number(code === turn.less);
      held.add(code);
      begin?.();
    }
  });
  window.addEventListener('keyup', (e) => {
    const code = named(e);
    held.delete(code);
    if (code.startsWith('Shift')) shifted = false;
  });
  const release = () => {
    held.clear();
    shifted = false;
    for (const turn of turns) turn.presses = 0;
  };
  window.addEventListener('blur', release);
  document.addEventListener('visibilitychange', release);
  // A button keeps the focus after a click and would then take Space for itself. `detail` is 0 when a key pressed it.
  window.addEventListener('click', (e) => {
    if (e.detail) (e.target as Element | null)?.closest?.<HTMLElement>('button,a,summary,input:is([type=range],[type=checkbox],[type=radio])')?.blur();
  });
  return {
    /** Steps to the right and ahead: −1, 0 or 1. */
    get side() {
      return axis('KeyD', 'KeyA');
    },
    get ahead() {
      return axis('KeyW', 'KeyS');
    },
    get fast() {
      return fast;
    },
    /** Whether Space is down. Its own repeat stops as soon as another key goes down. */
    get trigger() {
      return held.has('Space');
    },
    /** Radians to turn left and up during `dt` seconds. */
    look(dt: number, zoom = 1): [number, number] {
      if (aim) return [gather(turns[0]!, aim, dt) / zoom, (gather(turns[1]!, aim, dt) * aim.nod) / zoom];
      return [(axis('ArrowLeft', 'ArrowRight') * TURN * dt) / zoom, (axis('ArrowUp', 'ArrowDown') * NOD * dt) / zoom];
    },
    release,
  };
}

/** How much longer each step is than at a walk. People lengthen their stride more than they quicken it. */
export const stretch = (speed: number): number => Math.max(1, speed / 1.55) ** 0.73;
