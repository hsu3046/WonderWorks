// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Opt in only after the scene has handed Escape and its settings to the gallery.
export const menuWorks = new Set(['quarantine', 'commerce-globe', 'ocean', 'tension']);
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

export function mountWorkMenu({guide, opener, onVisibility, prepare, toggleCode, returnFocus}) {
  const bar = opener.parentElement;
  const anchor = document.createComment('ww-tools');
  bar.before(anchor);
  const available = () => !opener.hidden && !document.getElementById('ww-loading') &&
    document.body.dataset.wwMode !== 'recording';

  function open() {
    if (!available() || document.querySelector('dialog[open]')) return;
    prepare();
    guide.showModal();
    guide.scrollTop = 0;
    opener.ariaExpanded = 'true';
    guide.dispatchEvent(new Event('ww-menu-open'));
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
    const shortcut = toggleCode && event.code === toggleCode && !event.altKey && !event.metaKey && !event.ctrlKey;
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
    if (!shortcut && event.key !== 'Escape' && event.key !== '?') return;
    if (event.key !== 'Escape' && event.target instanceof Element &&
        event.target.closest('input, textarea, select, [contenteditable]')) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (!event.repeat) open();
  }, true);
  return {open, dismiss};
}
