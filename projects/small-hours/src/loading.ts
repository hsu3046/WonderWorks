// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The loading picture that every work of the collection opens with (projects/shared/loading.js and .css):
// a poster, the name, a line and a bar. That one goes away for good after the first frame, so the work
// brings its own for the rooms. It has the id the shared one waits for, and stays below it.
import bath from './assets/bath.webp';
import kitchen from './assets/kitchen.webp';
import living from './assets/living.webp';
import type {RoomName, Words} from './words';

const posters: Record<RoomName, string> = {kitchen, living, bath};
const panel = document.querySelector<HTMLElement>('#loading')!, find = (q: string) => panel.querySelector<HTMLElement>(q)!;
const line = find('[role=status]'), bar = find('[role=progressbar]'), number = find('#percent'), help = find('#wait');
let shown = -1, since = 0, slow = 0;

/** Let the page draw what has changed so far. */
export const breathe = () => new Promise<void>(done => {
  // A hidden page draws nothing, and must not wait for it either.
  if (document.hidden) setTimeout(done); else requestAnimationFrame(() => setTimeout(done));
});
export function label(name: RoomName, w: Words) {
  find('.room').textContent = w.rooms[name].room; find('.name').textContent = w.title;
  line.textContent = w.rooms[name].loading; bar.setAttribute('aria-label', w.rooms[name].loading);
  find('#wait span').textContent = w.wait; find('#wait a').textContent = w.retry;
}
export async function open(name: RoomName, w: Words) {
  shown = -1; since = performance.now();
  panel.style.setProperty('--poster', `url("${posters[name]}")`); panel.style.setProperty('--loaded', '0');
  bar.removeAttribute('aria-valuenow'); number.textContent = ''; help.hidden = true;
  label(name, w); panel.hidden = false; panel.classList.remove('leaving');
  clearTimeout(slow); slow = window.setTimeout(() => { help.hidden = false; }, 20000);
  await breathe();
  panel.classList.add('on');
}
/** How much is done, from 0 to 1. It never goes back, and leaves the last step to `close`. */
export function reach(share: number) {
  const percent = Math.min(99, Math.floor(share * 100));
  if (percent <= shown) return;
  shown = percent;
  panel.style.setProperty('--loaded', String(percent / 100)); number.textContent = percent + '%'; bar.setAttribute('aria-valuenow', String(percent));
}
/** A room that was built before is there at once. A picture that only flashes by would look like a mistake. */
export async function close(least: number) {
  const left = least - (performance.now() - since);
  if (left > 0) await new Promise(done => setTimeout(done, left));
  clearTimeout(slow);
  panel.style.setProperty('--loaded', '1'); number.textContent = '100%'; bar.setAttribute('aria-valuenow', '100');
  await new Promise(done => setTimeout(done, 180));
  // The shared loader watches for this word.
  panel.classList.remove('on'); panel.classList.add('leaving');
  setTimeout(() => { if (!panel.classList.contains('on')) panel.hidden = true; }, 700);
  // The other rooms are likely next.
  for (const src of Object.values(posters)) new Image().src = src;
}
/** Either a file did not arrive, which is worth another try, or the browser cannot show the scene. */
export function failed(w: Words, missing: boolean) {
  clearTimeout(slow);
  line.textContent = missing ? w.missing : w.failed; bar.hidden = number.hidden = true; help.hidden = false; find('#wait span').textContent = missing ? w.advice : '';
  panel.hidden = false; panel.classList.add('on', 'failed');
}
find('#wait a').addEventListener('click', e => { e.preventDefault(); location.reload(); });
