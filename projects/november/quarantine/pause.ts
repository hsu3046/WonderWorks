// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The window of a paused game: go on, start again or leave, and what a player may want to set.

export const KEYS = [
  ['W A S D', 'Walk'],
  ['Mouse', 'Look'],
  ['Left click', 'Fire'],
  ['Right click', 'Aim'],
  ['R', 'Reload'],
  ['1 2', 'Switch weapon'],
  ['Shift', 'Fast walk'],
  ['Esc', 'Pause'],
] as const;
export const TOUCHES = [
  ['Left side', 'Walk'],
  ['Right side', 'Look'],
  ['Tap', 'Fire'],
  ['Tap ammo', 'Reload'],
  ['Tap weapon', 'Switch'],
] as const;

function add<Tag extends keyof HTMLElementTagNameMap>(host: Element, tag: Tag, text = '', className = '') {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  host.append(node);
  return node;
}
/** What every key and button does. */
export function legend(host: Element) {
  const list = add(host, 'dl', '', 'keys');
  for (const [key, does] of matchMedia('(pointer: coarse)').matches ? TOUCHES : KEYS) {
    const pair = add(list, 'div');
    add(pair, 'dt', key);
    add(pair, 'dd', does);
  }
  return list;
}

const STORE = 'ww-quarantine-mouse';
function remembered(): number {
  try {
    const value = Number(localStorage.getItem(STORE));
    return value >= 0.2 && value <= 4 ? value : 1;
  } catch {
    return 1;
  }
}

export interface PauseHandlers {
  resume: () => void;
  restart: () => void;
  leave: () => void;
  sound: { readonly on: boolean; toggle: () => void };
}
export function pauseWindow({ resume, restart, leave, sound }: PauseHandlers) {
  let sensitivity = remembered(),
    opened = 0;
  // The gallery owns the modal and its close paths. Standalone keeps its own window.
  const frame = document.querySelector<HTMLDialogElement>('#ww-guide');
  const dialog = frame ?? add(document.body, 'dialog');
  const body = frame ? add(frame, 'section') : dialog;
  if (frame) {
    body.id = 'ward-menu';
    frame.querySelector('#ww-description')?.remove();
    frame.removeAttribute('aria-describedby');
  } else {
    dialog.id = 'pause';
    dialog.setAttribute('aria-labelledby', 'pause-title');
    add(dialog, 'h2', 'Paused').id = 'pause-title';
  }
  const status = add(body, 'p', '', 'status');
  function choice(host: Element, label: string, act: () => void) {
    const button = add(host, 'button', label);
    button.type = 'button';
    button.addEventListener('click', act);
    return button;
  }
  const choices = add(body, 'div', '', 'choices'),
    first = choice(choices, 'Resume', resume),
    again = choice(choices, 'Restart', restart);
  status.hidden = first.hidden = again.hidden = true;
  choice(choices, 'Exit to collection', leave);

  const settings = add(body, 'div', '', 'settings');
  if (!matchMedia('(pointer: coarse)').matches) {
    const label = add(settings, 'label', 'Mouse speed'),
      range = add(label, 'input'),
      shown = add(label, 'output');
    range.type = 'range';
    // Even steps of the slider feel like even steps of the speed.
    range.min = '-2';
    range.max = '2';
    range.step = '0.1';
    range.value = String(Math.log2(sensitivity));
    const show = () => (shown.textContent = range.ariaValueText = sensitivity.toFixed(2) + '×');
    range.addEventListener('input', () => {
      sensitivity = 2 ** Number(range.value);
      show();
      try {
        localStorage.setItem(STORE, String(sensitivity));
      } catch {
        // It lasts for this visit then.
      }
    });
    show();
  }
  const syncs: Array<() => void> = [];
  if (!frame) {
    const switches = add(settings, 'div', '', 'switches');
    /** A button that says and shows whether something is on. */
    function toggle(label: string, on: () => boolean, act: () => unknown) {
      const button = choice(switches, label, async () => {
        await act();
        sync();
      });
      const sync = () => {
        button.ariaPressed = String(on());
        button.textContent = `${label} ${on() ? 'on' : 'off'}`;
      };
      return sync;
    }
    syncs.push(toggle('Sound', () => sound.on, sound.toggle));
    if (document.fullscreenEnabled) {
      const sync = toggle('Fullscreen', () => !!document.fullscreenElement, () =>
        (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {}));
      document.addEventListener('fullscreenchange', sync);
      syncs.push(sync);
    }
  }
  legend(body);

  // Escape goes on with the game where the browser allows it. Never close without the pointer.
  if (frame) {
    frame.addEventListener('ww-menu-dismiss', (event) => {
      if (first.hidden) return;
      event.preventDefault();
      // Ignore the native cancel that can follow the same Escape that freed the pointer.
      if (event instanceof CustomEvent && event.detail === 'cancel' && performance.now() - opened < 250) return;
      resume();
    });
  } else {
    dialog.addEventListener('cancel', (e) => e.preventDefault());
    dialog.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      // The press that opened the window may still be on its way.
      if (!e.repeat && performance.now() - opened > 250) resume();
    });
  }
  return {
    open(text: string) {
      if (!frame && dialog.open) return;
      status.hidden = first.hidden = again.hidden = !text;
      frame?.toggleAttribute('data-ww-keep-tools', !!text);
      opened = performance.now();
      status.textContent = text;
      for (const sync of syncs) sync();
      if (!frame) dialog.showModal();
      if (text) first.focus({ preventScroll: true });
    },
    close: () => dialog.close(),
    /** While the browser makes up its mind about the pointer. */
    wait: (on: boolean) => dialog.toggleAttribute('data-waiting', on),
    get waiting() {
      return dialog.hasAttribute('data-waiting');
    },
    get shown() {
      return dialog.open;
    },
    /** How far the view turns for the same movement of the mouse. 1 is the usual. */
    get sensitivity() {
      return sensitivity;
    },
  };
}
