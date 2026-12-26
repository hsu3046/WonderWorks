// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
const symbols: Record<string, string> = {
  trace:
    '<circle cx="5" cy="16" r="2.35"/><circle cx="19" cy="10" r="2.35"/><path stroke-dasharray="1.1 3.3" d="M5.5 10.6C7.4 4.4 13.2 1.6 17 5.3M8 19.7c3.7 1.1 8 .1 10.2-4.1"/>',
  left: '<path d="m15 6-6 6 6 6"/>',
  right: '<path d="m9 6 6 6-6 6"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.4 9a2.7 2.7 0 1 1 4 2.4Q12 12.2 12 14m0 3h.01"/>',
  pause: '<path fill="currentColor" stroke="none" d="M5 4h5v16H5zM14 4h5v16h-5z"/>',
  play: '<path fill="currentColor" d="m7 4 13 8-13 8Z"/>',
  prev: '<path d="M5 5v14"/><path fill="currentColor" d="m18 5-10 7 10 7z"/>',
  next: '<path d="M19 5v14"/><path fill="currentColor" d="m6 5 10 7-10 7z"/>',
  reset: '<path d="M4 4v6h6m-6 0a8.25 8.25 0 1 1 .7 6"/>',
  focus:
    '<path d="M8 3H5q-2 0-2 2v3m13-5h3q2 0 2 2v3M3 16v3q0 2 2 2h3m8 0h3q2 0 2-2v-3"/><circle cx="12" cy="12" r="4.5"/>',
  overview: '<path d="m12 2 10 5-10 5L2 7ZM2 12l10 5 10-5M2 17l10 5 10-5"/>',
  full: '<path d="M3 9V4h6m6 0h6v5m0 6v5h-6M9 20H3v-5"/>',
  exit: '<path d="M9 4v5H3m18 0h-6V4M3 15h6v5m6 0v-5h6"/>',
  mute: '<path d="M12 4 6 9H3v6h3l6 5zm4 6 5 5m0-5-5 5"/>',
  music:
    '<path d="M9 18V5l12-2v13M9 9l12-2"/><ellipse cx="5.8" cy="18" rx="3.2" ry="2.5"/><ellipse cx="17.8" cy="16" rx="3.2" ry="2.5"/>',
  noMusic:
    '<path d="M9 18v-6m0-7 12-2v12M12 8.5 21 7M3 3l18 18"/><ellipse cx="5.8" cy="18" rx="3.2" ry="2.5"/><path d="M17.5 18.5c-2.4 0-3.7-2.1-2.3-3.5"/>',
  sound: '<path d="M12 4 6 9H3v6h3l6 5zm4 4q3 4 0 8m3-11q5.5 7 0 14"/>',
  loop: '<path d="m15 2 4 4-4 4m4-4H7q-4 0-4 4v2m6 10-4-4 4-4m-4 4h12q4 0 4-4v-2"/>',
  close: '<path d="m5 5 14 14m0-14L5 19"/>',
  chevron: '<path d="m5 15 7-7 7 7"/>',
};
export function icon(el: HTMLElement, name: string) {
  if (el.dataset.symbol === name && el.firstChild) return;
  el.dataset.symbol = name;
  el.innerHTML =
    '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">' +
    symbols[name] +
    '</svg>';
}
export function icons() {
  document.querySelectorAll<HTMLElement>('[data-symbol]').forEach(o => icon(o, o.dataset.symbol!));
}
