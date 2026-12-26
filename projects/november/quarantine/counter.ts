// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The rounds on the screen, and the line under the reticle that says what to do about them.
import { MAGAZINE, type Rounds } from './ammo.ts';

export function roundsCounter(host: Element, change: () => void) {
  const touch = matchMedia('(pointer: coarse)').matches,
    button = document.createElement('button'),
    loaded = document.createElement('strong'),
    spare = document.createElement('span'),
    line = document.createElement('p');
  button.id = 'rounds';
  button.type = 'button';
  button.hidden = true;
  button.append(loaded, spare);
  button.addEventListener('click', change);
  // The keys of the game stay with the game.
  button.tabIndex = -1;
  line.id = 'prompt';
  line.setAttribute('role', 'status');
  line.hidden = true;
  host.append(button, line);
  let shown = '',
    said = '',
    notice = '',
    until = 0;
  return {
    /** Say this for a moment. */
    say(text: string, time: number) {
      notice = text;
      until = time + 1.6;
    },
    clear() {
      until = 0;
    },
    show(gun: Rounds, running: boolean, time: number) {
      const now = `${gun.loaded}/${gun.spare}`;
      if (now !== shown) {
        shown = now;
        loaded.textContent = String(gun.loaded);
        spare.textContent = `/ ${gun.spare}`;
        button.ariaLabel = `${gun.loaded} rounds loaded, ${gun.spare} more. Reload`;
        button.toggleAttribute('data-low', gun.loaded <= 5);
      }
      button.toggleAttribute('data-busy', gun.changing);
      if (button.hidden === running) button.hidden = !running;
      const how = touch ? 'Tap the rounds to reload' : 'R to reload';
      let text = '';
      if (running) {
        if (!gun.left) text = 'Out of rounds. Find a magazine';
        else if (time < until) text = notice;
        else if (gun.changing) text = 'Reloading';
        else if (gun.spare && gun.loaded <= MAGAZINE * 0.3) text = how;
      }
      if (text === said) return;
      said = text;
      line.hidden = !text;
      line.textContent = text;
      line.toggleAttribute('data-urgent', !gun.loaded && !gun.changing);
    },
  };
}
