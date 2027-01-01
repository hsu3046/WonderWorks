// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Opt in only after the scene has handed Escape and its settings to the gallery.
export const menuWorks = new Set(['jiwon-cafe', 'quarantine', 'commerce-globe', 'ocean', 'tension', 'labyrinth', 'good-dog',
  'small-hours', 'paragliding', 'karst', 'formicarium', 'heel-walk', 'dinosaur-museum']);
// These works make no sound, so their menu has neither a speaker nor a volume.
export const silentWorks = new Set();
const order = ['ww-sound', 'ww-camera', 'ww-fullscreen', 'ww-open'];
export const standardMenu = menuWorks.has(globalThis.document?.body?.dataset.wwWork);

// The camera arrives after the first rendered frame. Insert the original node
// so its listeners, focus order and accessible state survive either load order.
export function placeTool(button) {
  const bar = document.getElementById('ww-tools');
  const slot = order.indexOf(button.id);
  const next = [...bar.children].find(el => order.indexOf(el.id) > slot);
  bar.insertBefore(button, next ?? null);
}

function menuHeader(guide, language, back) {
  const home = document.createElement('a');
  home.id = 'ww-main';
  home.href = back.href;
  home.textContent = ['Main', '메인 화면', 'メイン'][language];
  // Use the logo's restoration logic for normal clicks. Keep native new-tab actions.
  home.addEventListener('click', event => {
    if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    back.click();
  });
  guide.querySelector('#ww-settings-title').replaceChildren(home);
  guide.querySelector('[data-ww-close]').autofocus = true;
}

function mountVolume(guide, language) {
  const key = 'ww-volume-' + document.body.dataset.wwWork;
  const row = document.createElement('div');
  row.id = 'ww-volume-row';
  row.lang = guide.lang;
  const label = document.createElement('label');
  const slider = document.createElement('input');
  const value = document.createElement('output');
  label.textContent = ['Volume', '볼륨', '音量'][language];
  label.htmlFor = slider.id = 'ww-volume';
  slider.type = 'range';
  slider.min = '0';
  slider.max = '100';
  slider.step = '1';
  slider.value = '100';
  try {
    const stored = localStorage.getItem(key);
    if (stored && /^(?:[0-9]{1,2}|100)$/.test(stored)) slider.value = stored;
  } catch { /* Private browsing can restrict storage. */ }
  const show = () => { value.value = slider.ariaValueText = slider.value + '%'; };
  show();
  slider.addEventListener('input', show);
  slider.addEventListener('change', () => {
    try { localStorage.setItem(key, slider.value); } catch { /* Keep the current session value. */ }
  });
  row.append(label, slider, value);
  guide.querySelector('#ww-actions').after(row);
  // Games can put the level next to their own settings, below the resume actions.
  guide.addEventListener('ww-menu-open', () => {
    const slot = guide.querySelector('[data-ww-volume-slot]');
    if (slot && row.parentElement !== slot) slot.prepend(row);
  });
}

export function mountWorkMenu({guide, opener, language, back, onVisibility, prepare, toggleCode, returnFocus, yields}) {
  menuHeader(guide, language, back);
  if (document.body.dataset.wwMode !== 'recording' && !silentWorks.has(document.body.dataset.wwWork)) mountVolume(guide, language);
  const bar = opener.parentElement;
  const anchor = document.createComment('ww-tools');
  bar.before(anchor);
  const available = () => !opener.hidden && !document.getElementById('ww-loading') &&
    document.body.dataset.wwMode !== 'recording';

  function open(part) {
    if (!available() || document.querySelector('dialog[open]')) return;
    prepare();
    // Opening puts focus on the window itself. Its first button would otherwise
    // wear the keyboard outline every time; Tab still moves on to that button.
    guide.tabIndex = -1;
    guide.showModal();
    guide.focus({preventScroll:true});
    guide.scrollTop = 0;
    opener.ariaExpanded = 'true';
    guide.dispatchEvent(new CustomEvent('ww-menu-open', {detail:part}));
    // Native modals make the rest of the document inert. A pointer-locked
    // game can keep the original toolbar usable above its paused view.
    if (guide.hasAttribute('data-ww-keep-tools')) guide.append(bar);
    onVisibility();
  }

  function dismiss(source) {
    // A pointer-locked game may need a user gesture and an asynchronous
    // confirmation before it can close the dialog and resume safely.
    if (guide.open && guide.dispatchEvent(new CustomEvent('ww-menu-dismiss', {cancelable:true, detail:source?.type}))) guide.close();
  }

  opener.ariaExpanded = 'false';
  opener.setAttribute('aria-keyshortcuts', 'Escape');
  opener.addEventListener('click', event => guide.open ? dismiss(event) : open());
  guide.querySelector('[data-ww-close]').addEventListener('click', dismiss);
  guide.addEventListener('cancel', event => {
    event.preventDefault();
    dismiss(event);
  });
  guide.addEventListener('close', () => {
    if (guide.open) return;
    if (bar.parentElement === guide) anchor.after(bar);
    opener.ariaExpanded = 'false';
    onVisibility();
    if (!document.querySelector('dialog[open]') && !document.pointerLockElement) {
      const target = returnFocus?.() ?? opener;
      target.focus({preventScroll:true});
    }
  });

  window.addEventListener('keydown', event => {
    const typing = event.target instanceof Element && event.target.closest('input:not([type=range],[type=checkbox]), textarea, [contenteditable]');
    const shortcut = toggleCode && event.code === toggleCode && !typing && !event.altKey && !event.metaKey && !event.ctrlKey;
    if (guide.open) {
      event.stopImmediatePropagation();
      if (event.key === 'Escape' || shortcut) {
        event.preventDefault();
        if (!event.repeat) dismiss(event);
      }
      return;
    }
    if (event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey ||
        !available() || document.querySelector('dialog[open]')) return;
    // A work without its interface, or with its own choice on screen, leaves that first.
    if (yields && document.querySelector(yields)) return;
    if (!shortcut && event.key !== 'Escape' && event.key !== '?') return;
    if (event.key !== 'Escape' && event.target instanceof Element &&
        event.target.closest('input, textarea, select, [contenteditable]')) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (!event.repeat) open(event.key === '?' ? 'help' : undefined);
  }, true);
  return {open, dismiss};
}
