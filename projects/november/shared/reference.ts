// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
export function referencePlayer() {
  const link = document.querySelector<HTMLAnchorElement>('header a');
  if (!link) return;
  const direct = link.dataset.demo ?? link.href;
  const post = new URL(link.href).pathname.split('/').pop();
  if (!post || !/^\d+$/.test(post)) return;
  const dialog = document.createElement('dialog');
  dialog.className = 'original-view';
  const nav = document.createElement('div');
  nav.className = 'original-nav';
  const close = document.createElement('button');
  close.textContent = 'Back to study';
  close.type = 'button';
  const source = document.createElement('a');
  source.href = direct;
  source.target = '_blank';
  source.rel = 'noopener noreferrer';
  source.textContent = 'Open original ↗';
  source.className = 'control-link';
  nav.append(close, source);
  dialog.append(nav);
  document.body.append(dialog);
  let frame: HTMLIFrameElement | undefined;
  link.href = direct;
  link.textContent = link.dataset.demo ? 'Original demo' : 'Original film';
  link.ariaHasPopup = 'dialog';
  link.addEventListener('click', (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    frame = document.createElement('iframe');
    frame.title = link.dataset.demo ? 'Original interactive experience' : 'Original post and film';
    frame.allow = 'autoplay; fullscreen; gamepad';
    frame.referrerPolicy = 'strict-origin-when-cross-origin';
    frame.src = link.dataset.demo ?? 'https://platform.twitter.com/embed/Tweet.html?id=' + post;
    dialog.append(frame);
    dialog.showModal();
    document.dispatchEvent(new Event('study-visibility'));
  });
  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    frame?.remove();
    frame = undefined;
    document.dispatchEvent(new Event('study-visibility'));
    link.focus();
  });
}
export function studyHidden() {
  return document.hidden || !!document.querySelector('.original-view[open]');
}
