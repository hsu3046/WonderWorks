// SPDX-License-Identifier: GPL-3.0-only
import { file } from './files';
import { el } from './guide';

const overlay = el('load');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const controls = document.querySelectorAll<HTMLElement>('body > #scene, body > header, body > footer, #ww-tools');
let started = 0;

export function depart(field: boolean, night: boolean, returning = false) {
  started = performance.now();
  const poster = file(field ? 'plains.jpg' : 'entrance.jpg');
  overlay.style.setProperty('--poster', 'url("' + new URL(poster, document.baseURI).href + '")');
  overlay.dataset.direction = field ? 'past' : 'present';
  el('epoch').textContent = field || returning ? 'TIME SLIP' : 'FOSSIL VALLEY';
  el('destination').textContent = field
    ? '중생대로 이동 중'
    : returning
      ? '현재로 돌아오는 중'
      : night
        ? '밤이 깨어나는 중'
        : '발굴관으로 이동 중';
  const fossil = el('fossil') as HTMLImageElement;
  if (!fossil.hasAttribute('src')) fossil.src = file('plates/rex.webp');
  for (const node of controls) node.inert = true;
  overlay.hidden = false;
}

export async function arrive() {
  // A cached world needs only a short transition. Never wait for an animation
  // to finish its loop, or for a hidden tab to start painting again.
  if (!reduced.matches && !document.hidden) {
    const wait = Math.max(0, 560 - (performance.now() - started));
    if (wait) await new Promise((resolve) => setTimeout(resolve, wait));
    if (!document.hidden) {
      const fade = overlay.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: 320,
        easing: 'ease-out',
        fill: 'forwards',
      });
      await new Promise((resolve) => setTimeout(resolve, 325));
      fade.cancel();
    }
  }
  if (overlay.classList.contains('fallback')) return;
  overlay.hidden = true;
  for (const node of controls) node.inert = false;
}
