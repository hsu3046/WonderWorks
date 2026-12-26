// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The mouse of a first-person game. The scene holds the pointer, so that every movement turns the
// view and no click lands beside it, until Escape gives it back.

export interface MouseHandlers {
  /** The mouse moved by so many counts to the right and down. */
  look: (right: number, down: number) => void;
  /** 0 is the left button and 2 the right one. */
  press: (button: number) => void;
  release: (button: number) => void;
  /** Escape, another window or the browser itself took the pointer back. */
  lost: () => void;
}
/** Browsers refuse the pointer for about a second after Escape. Go on asking for a little longer. */
const PATIENCE = 2200,
  PAUSE = 120;

export function holdMouse(scene: HTMLElement, { look, press, release, lost }: MouseHandlers) {
  let touch = false,
    had = false,
    /** Whether the browser has given the pointer to the scene before. */
    works = false,
    /** Counts of the mouse itself, without the acceleration that the system adds for a cursor. */
    raw = true;
  const held = () => document.pointerLockElement === scene;
  /** Ask once. Returns the name of the error if the browser refuses. */
  function ask(): Promise<string | undefined> {
    return new Promise((answer) => {
      const changed = () => finish(held() ? undefined : 'NotAllowedError'),
        failed = () => finish('NotAllowedError');
      function finish(error?: string) {
        document.removeEventListener('pointerlockchange', changed);
        document.removeEventListener('pointerlockerror', failed);
        answer(error);
      }
      document.addEventListener('pointerlockchange', changed);
      try {
        // Older browsers return nothing and only send events.
        const asked = scene.requestPointerLock(raw ? { unadjustedMovement: true } : undefined) as Promise<void> | undefined;
        if (asked) asked.then(() => finish(), (error: Error) => finish(error.name));
        else document.addEventListener('pointerlockerror', failed);
      } catch (error) {
        finish((error as Error).name);
      }
    });
  }
  /**
   * Take the pointer. False means that the browser gives it only after another click, so the game
   * has to wait. Without a mouse, or where nobody ever gets the pointer, the game goes on with drags.
   */
  async function take(): Promise<boolean> {
    if (touch || !scene.requestPointerLock) return true;
    for (const start = performance.now(); ; ) {
      if (held()) return true;
      const error = await ask();
      if (!error) return (works = true);
      if (raw && error === 'NotSupportedError') {
        raw = false;
        continue;
      }
      if (!works) return true;
      if (performance.now() - start > PATIENCE || navigator.userActivation?.isActive === false) return false;
      await new Promise((go) => setTimeout(go, PAUSE));
    }
  }
  document.addEventListener('pointerlockchange', () => {
    const before = had;
    had = held();
    if (before && !had) lost();
  });
  document.addEventListener('mousemove', (e) => {
    if (held()) look(e.movementX, e.movementY);
  });
  // A second button that goes down sends no pointer event, only one of the mouse.
  document.addEventListener('mousedown', (e) => {
    if (held()) press(e.button);
  });
  document.addEventListener('mouseup', (e) => {
    if (held()) release(e.button);
  });
  window.addEventListener(
    'pointerdown',
    (e) => {
      touch = e.pointerType === 'touch';
      // What a finger does to the scene is not for a mouse that is held.
      if (held()) e.stopImmediatePropagation();
    },
    true,
  );
  scene.addEventListener('contextmenu', (e) => e.preventDefault());
  return {
    take,
    free: () => {
      if (held()) document.exitPointerLock();
    },
    get held() {
      return held();
    },
    /** The pointer got away although the scene could have it. */
    get loose() {
      return works && !touch && !held();
    },
  };
}
