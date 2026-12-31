// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The rounds on the screen, which weapon they belong to, and the line under the reticle that says what to do about them.
import { SEGMENTS } from './vitals.ts';

/** Health stays beside the magazine even when the gallery hides its own controls. */
export function healthMeter(host: Element, useKit: () => void) {
  const meter = document.createElement('div'),
    bars = Array.from({ length: SEGMENTS }, () => document.createElement('span'));
  meter.id = 'health';
  meter.hidden = true;
  meter.setAttribute('role', 'meter');
  meter.setAttribute('aria-label', 'Health');
  meter.setAttribute('aria-valuemin', '0');
  meter.setAttribute('aria-valuemax', String(SEGMENTS));
  meter.append(...bars);
  const kit = document.createElement('button'),
    count = document.createElement('strong');
  kit.id = 'kits';
  kit.type = 'button';
  kit.hidden = true;
  kit.tabIndex = -1;
  kit.append(count);
  kit.addEventListener('click', useKit);
  host.append(meter, kit);
  const lang = document.querySelector<HTMLElement>('#ww-signature')?.lang ?? document.documentElement.lang;
  let previous = -1, saved = -1;
  return (left: number, kits: number, playing: boolean) => {
    if (kit.hidden === (playing && kits > 0)) kit.hidden = !(playing && kits > 0);
    if (kits !== saved) {
      saved = kits;
      count.textContent = String(kits);
      kit.ariaLabel = lang === 'ko' ? `구급약 사용, ${kits}개 보유`
        : lang === 'ja' ? `救急キットを使用、残り${kits}個` : `Use medkit, ${kits} available`;
    }
    if (meter.hidden === playing) meter.hidden = !playing;
    if (left === previous) return;
    previous = left;
    meter.setAttribute('aria-valuenow', String(left));
    meter.setAttribute('aria-valuetext', `${left} of ${SEGMENTS} hits remaining`);
    meter.toggleAttribute('data-low', left <= 2);
    bars.forEach((bar, i) => bar.toggleAttribute('data-empty', i >= left));
  };
}

/** What is in the weapon in the hands and in the pocket. */
export interface Load {
  readonly loaded: number;
  readonly spare: number;
  readonly left: number;
  readonly changing: boolean;
}
export type Weapon = 'pistol' | 'shotgun';

export function roundsCounter(host: Element, change: () => void, swap: () => void) {
  const touch = matchMedia('(pointer: coarse)').matches,
    button = document.createElement('button'),
    loaded = document.createElement('strong'),
    spare = document.createElement('b'),
    line = document.createElement('p'),
    other = document.createElement('button'),
    names = (['pistol', 'shotgun'] as const).map((weapon, i) => {
      const name = document.createElement('span'),
        key = document.createElement('kbd');
      key.textContent = String(i + 1);
      name.append(...(touch ? [] : [key]), weapon);
      return name;
    });
  other.id = 'swap';
  other.type = 'button';
  other.hidden = true;
  other.tabIndex = -1;
  other.append(...names);
  other.addEventListener('click', swap);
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
  host.append(other, button, line);
  let shown = '',
    said = '',
    notice = '',
    until = 0;
  return {
    /** Say this for a moment. */
    say(text: string, time: number, seconds = 1.6) {
      notice = text;
      until = time + seconds;
    },
    clear() {
      until = 0;
    },
    /** `left` is what the weapon that is not in the hands still has. */
    show(gun: Load, weapon: Weapon, most: number, both: boolean, left: number, running: boolean, time: number) {
      const now = `${weapon} ${gun.loaded}/${gun.spare}`,
        long = weapon === 'shotgun';
      if (other.hidden === (running && both)) other.hidden = !(running && both);
      if (now !== shown) {
        shown = now;
        loaded.textContent = String(gun.loaded);
        spare.textContent = String(gun.spare);
        button.ariaLabel = `Reload. ${gun.loaded} of ${most} ${long ? 'shells' : 'rounds'} loaded, ${gun.spare} in reserve`;
        button.toggleAttribute('data-low', gun.loaded <= most * 0.3);
        button.toggleAttribute('data-shells', long);
        names.forEach((name, i) => name.toggleAttribute('data-on', (i === 1) === long));
        other.ariaLabel = `Change to the ${long ? 'pistol' : 'shotgun'}`;
      }
      button.toggleAttribute('data-busy', gun.changing);
      if (button.hidden === running) button.hidden = !running;
      const how = touch ? 'Tap ammo to reload' : '[R] to reload';
      let text = '';
      if (running) {
        if (time < until) text = notice;
        else if (!gun.left) {
          const next = !left ? 'Find a magazine' : touch ? 'Tap the weapon to change' : long ? '[1] for the pistol' : '[2] for the shotgun';
          text = `Out of ${long ? 'shells' : 'rounds'}. ${next}`;
        }
        else if (gun.changing) text = 'Reloading';
        else if (gun.spare && gun.loaded <= most * 0.3) text = how;
      }
      if (text === said) return;
      said = text;
      line.hidden = !text;
      // Only bracketed shortcuts are keys. Pickup quantities remain ordinary text.
      line.replaceChildren(...text.split(/\[([R123])\]/).map((part, index) => {
        if (index % 2 === 0) return part;
        const key = document.createElement('kbd');
        key.textContent = part;
        return key;
      }));
      line.toggleAttribute('data-urgent', !gun.loaded && !gun.changing);
    },
  };
}
