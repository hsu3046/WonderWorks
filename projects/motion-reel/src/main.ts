// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { clock, films, type Film } from './films.ts';

const files = import.meta.glob<string>('./films/*.{mp4,jpg}', { eager: true, query: '?url', import: 'default' });
function file(name: string) {
  const url = files['./films/' + name];
  if (!url) throw Error('Missing ' + name + '. Run scripts/encode.sh.');
  return url;
}
function find<T extends HTMLElement>(id: string) {
  const node = document.getElementById(id);
  if (!node) throw Error('Missing #' + id);
  return node as T;
}

const theatre = find<HTMLDialogElement>('theatre'), hall = find('hall'), screen = find<HTMLVideoElement>('film');
const position = find<HTMLInputElement>('position'), time = find<HTMLOutputElement>('time');
const toggle = find('film-toggle'), sound = find('film-sound');
const still = matchMedia('(prefers-reduced-motion: reduce)');

// The wall ------------------------------------------------------------------------------------------

const tiles = films.map(film => {
  const item = document.createElement('li');
  item.style.setProperty('--ratio', String(film.ratio));
  const link = document.createElement('a');
  link.href = '#' + film.number;
  const loop = document.createElement('video');
  Object.assign(loop, { muted: true, loop: true, playsInline: true, preload: 'none', poster: file(film.number + '.jpg'), src: file(film.number + '-loop.mp4') });
  loop.setAttribute('aria-hidden', 'true');
  loop.tabIndex = -1;
  const label = document.createElement('span'), title = document.createElement('b'), kind = document.createElement('i');
  title.textContent = film.title;
  kind.textContent = film.kind;
  label.append(title, kind);
  link.append(loop, label);
  link.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    enter(film, false);
  });
  item.append(link);
  find('wall').append(item);
  return { film, link, loop, seen: false };
});

// Only the films in view run, and none of them while one is on the screen.
function runLoops() {
  for (const { loop, seen } of tiles) {
    if (seen && !theatre.open && !still.matches && !document.hidden) loop.play().catch(() => {}); // Low power mode keeps the still frame.
    else loop.pause();
  }
}
const view = new IntersectionObserver(entries => {
  for (const entry of entries) {
    const tile = tiles.find(({ link }) => link === entry.target);
    if (tile) tile.seen = entry.isIntersecting;
  }
  runLoops();
}, { rootMargin: '10% 0px' });
for (const { link } of tiles) view.observe(link);
still.addEventListener('change', runLoops);
document.addEventListener('visibilitychange', runLoops);

// The screen ----------------------------------------------------------------------------------------

let showing: Film | undefined, playingAll = false, pushed = false, scrubbing = false, resume = false, frame = 0, rest = 0;

function load(film: Film) {
  showing = film;
  screen.poster = file(film.number + '.jpg');
  screen.src = file(film.number + '.mp4');
  screen.loop = !playingAll;
  find<HTMLImageElement>('glow').src = screen.poster;
  find('film-title').textContent = film.title;
  find('film-how').textContent = film.kind + '. ' + film.how;
  const note = find('film-note');
  note.hidden = !film.note;
  note.textContent = film.note?.text ?? '';
  if (film.note?.url) {
    const link = document.createElement('a');
    Object.assign(link, { href: film.note.url, target: '_blank', rel: 'noopener', textContent: 'Source' });
    note.append(' ', link);
  }
  tick();
}
// Without a gesture, as on a shared link, a browser may refuse sound. The play button then waits.
function start() {
  screen.play().catch((error: DOMException) => { if (error.name !== 'AbortError') paint(); });
}

/** Let the tile grow into the screen, or the screen shrink back into its tile. */
function morph(film: Film, change: () => void, opening: boolean) {
  const tile = tiles.find(entry => entry.film === film)?.loop;
  if (!tile || !document.startViewTransition || still.matches) { change(); return; }
  const [from, to] = opening ? [tile, screen] : [screen, tile];
  from.style.viewTransitionName = 'film';
  const move = document.startViewTransition(() => {
    from.style.viewTransitionName = '';
    change();
    to.style.viewTransitionName = 'film';
  });
  void move.finished.finally(() => { to.style.viewTransitionName = ''; });
}

function enter(film: Film, all: boolean) {
  playingAll = all;
  history.pushState(null, '', '#' + film.number);
  pushed = true;
  load(film);
  start(); // Still inside the click, so the film may play with its sound.
  morph(film, () => { theatre.showModal(); toggle.focus({ preventScroll: true }); runLoops(); }, true);
}
function turn(step: number) {
  if (!showing) return;
  const film = films[(films.indexOf(showing) + step + films.length) % films.length]!;
  history.replaceState(null, '', '#' + film.number);
  load(film);
  start();
}
/** The address decides what is open: Back closes the film, and a link can open one. */
function follow() {
  const film = films.find(({ number }) => location.hash === '#' + number);
  if (film && !theatre.open) {
    playingAll = pushed = false;
    load(film);
    theatre.showModal();
    toggle.focus({ preventScroll: true });
    runLoops();
    start();
  } else if (film && film !== showing) { load(film); start(); }
  else if (!film && theatre.open) leave();
}
function leave() {
  const film = showing;
  if (!film) return;
  screen.pause();
  const tile = tiles.find(entry => entry.film === film)!.link;
  tile.scrollIntoView({ block: 'nearest' });
  morph(film, () => { theatre.close(); tile.focus({ preventScroll: true }); }, false);
}
function goBack() {
  if (document.fullscreenElement) void document.exitFullscreen();
  if (pushed) history.back();
  else { history.replaceState(null, '', location.pathname + location.search); leave(); }
  pushed = false;
}
theatre.addEventListener('cancel', event => { event.preventDefault(); goBack(); });
theatre.addEventListener('close', () => {
  showing = undefined;
  screen.removeAttribute('src');
  screen.load();
  runLoops();
});
addEventListener('popstate', follow);

// The transport ---------------------------------------------------------------------------------------

function paint() {
  const playing = !screen.paused;
  toggle.toggleAttribute('data-playing', playing);
  toggle.ariaLabel = playing ? 'Pause' : 'Play';
  toggle.title = toggle.ariaLabel + ' (Space)';
  sound.ariaPressed = String(!screen.muted);
  tick();
  wake();
}
function tick() {
  cancelAnimationFrame(frame); // One clock only, however many events ask for it.
  const length = Number.isFinite(screen.duration) ? screen.duration : showing?.seconds ?? 1;
  position.max = String(length);
  if (!scrubbing) position.valueAsNumber = screen.currentTime;
  position.style.setProperty('--played', 100 * position.valueAsNumber / length + '%');
  const label = clock(screen.currentTime) + ' / ' + clock(length);
  if (time.value !== label) time.value = label;
  if (!screen.paused) frame = requestAnimationFrame(tick);
}
const press = () => { if (screen.paused) start(); else screen.pause(); };

position.addEventListener('pointerdown', () => { scrubbing = true; resume = !screen.paused; screen.pause(); });
position.addEventListener('input', () => { screen.currentTime = position.valueAsNumber; tick(); });
for (const type of ['pointerup', 'pointercancel']) position.addEventListener(type, () => { scrubbing = false; if (resume) start(); resume = false; });
screen.addEventListener('seeked', tick);
screen.addEventListener('loadedmetadata', tick);
for (const type of ['play', 'pause', 'volumechange']) screen.addEventListener(type, paint);
screen.addEventListener('ended', () => { if (playingAll && showing !== films.at(-1)) turn(1); });
screen.addEventListener('error', () => {
  if (!showing || !screen.getAttribute('src')) return;
  find('film-note').hidden = false;
  find('film-note').textContent = 'This film could not be loaded. Check your connection and try again.';
});

type FullscreenVideo = HTMLVideoElement & { webkitEnterFullscreen?: () => void };
async function fill() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else if (hall.requestFullscreen) await hall.requestFullscreen();
    else (screen as FullscreenVideo).webkitEnterFullscreen?.(); // iPhone opens its own player.
  } catch (error) { console.warn('Fullscreen unavailable', error); }
}
function wake() {
  hall.classList.remove('idle');
  clearTimeout(rest);
  rest = window.setTimeout(() => hall.classList.toggle('idle', !screen.paused && !scrubbing), 2400);
}
for (const type of ['pointermove', 'pointerdown', 'keydown']) hall.addEventListener(type, wake, { passive: true });

const actions = {
  'film-toggle': press, film: press, 'film-before': () => turn(-1), 'film-after': () => turn(1),
  'film-sound': () => { screen.muted = !screen.muted; }, 'film-full': fill, 'film-close': goBack,
  'play-all': () => enter(films[0]!, true),
};
for (const [id, action] of Object.entries(actions)) find(id).addEventListener('click', () => void action());
theatre.addEventListener('keydown', event => {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  const onButton = event.target instanceof HTMLButtonElement || event.target instanceof HTMLAnchorElement;
  if (event.code === 'Space' && onButton || event.code.startsWith('Arrow') && event.target === position) return;
  const key = ({ Space: press, KeyM: actions['film-sound'], KeyF: fill, ArrowLeft: actions['film-before'], ArrowRight: actions['film-after'] } as Record<string, () => unknown>)[event.code];
  if (!key) return;
  event.preventDefault();
  if (!event.repeat) void key();
});

find('running-time').textContent = clock(films.reduce((sum, { seconds }) => sum + seconds, 0));
follow();
