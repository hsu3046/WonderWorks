// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The rounds on the screen, and the line under the reticle that says what to do about them.
import { MAGAZINE, type Rounds } from './ammo.ts';
import { SEGMENTS } from './vitals.ts';

/** Health stays beside the magazine even when the gallery hides its own controls. */
export function healthMeter(host: Element) {
  const meter = document.createElement('div'),
    bars = Array.from({ length: SEGMENTS }, () => document.createElement('span'));
  meter.id = 'health';
  meter.hidden = true;
  meter.setAttribute('role', 'meter');
  meter.setAttribute('aria-label', 'Health');
  meter.setAttribute('aria-valuemin', '0');
  meter.setAttribute('aria-valuemax', String(SEGMENTS));
  meter.append(...bars);
  host.append(meter);
  let previous = -1;
  return (left: number, playing: boolean) => {
    if (meter.hidden === playing) meter.hidden = !playing;
    if (left === previous) return;
    previous = left;
    meter.setAttribute('aria-valuenow', String(left));
    meter.setAttribute('aria-valuetext', `${left} of ${SEGMENTS} hits remaining`);
    meter.toggleAttribute('data-low', left <= 2);
    bars.forEach((bar, i) => bar.toggleAttribute('data-empty', i >= left));
  };
}

export function roundsCounter(host: Element, change: () => void) {
  const touch = matchMedia('(pointer: coarse)').matches,
    button = document.createElement('button'),
    loaded = document.createElement('strong'),
    spare = document.createElement('b'),
    line = document.createElement('p');
  button.id = 'rounds';
  button.type = 'button';
  button.hidden = true;
  // Partial reloads transfer individual rounds. Both columns use the same unit.
  for (const [name, value] of [['Loaded', loaded], ['Reserve', spare]] as const) {
    const column = document.createElement('span'),
      label = document.createElement('small');
    label.textContent = name;
    column.append(label, value);
    button.append(column);
  }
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
        spare.textContent = String(gun.spare);
        button.ariaLabel = `Reload. ${gun.loaded} of ${MAGAZINE} rounds loaded, ${gun.spare} in reserve`;
        button.toggleAttribute('data-low', gun.loaded <= 5);
      }
      button.toggleAttribute('data-busy', gun.changing);
      if (button.hidden === running) button.hidden = !running;
      const how = touch ? 'Tap ammo to reload' : 'R to reload';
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
