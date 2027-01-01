// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { createCue } from '../../shared/runtime/sound';
import { parsePage, renderPage } from './reader';
import { sample } from './sample';
import { SpiderWorld } from './spider';
import { mountSnapshot } from './snapshot';
import { readingPages } from './destinations';
import { createRandomPicker } from './random';
import type { Meal, PageContent, Word } from './types';

function required<T extends HTMLElement>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`Missing interface element: ${selector}`);
  return element;
}

const viewport = required('#viewport');
const article = required('#article');
const canvas = required<HTMLCanvasElement>('#spiders');
const urlInput = required<HTMLInputElement>('#url');
const errorMessage = required('#error');
const loadStatus = required('#load-status');
const crawlButton = required<HTMLButtonElement>('#crawl-button');
const randomButton = required<HTMLButtonElement>('#random-button');
const pickRandomPage = createRandomPicker(readingPages);
const pauseButton = required<HTMLButtonElement>('#pause');
const resetButton = required<HTMLButtonElement>('#reset');
const eatenCount = required('#eaten-count');
const remaining = required('#remaining-count');
const progress = required('#progress');
const bites = required('#bites');
let page: PageContent = sample;
let words: Word[] = [];
let controller: AbortController | null = null;
let resumeAfterLoad = false;
let world: SpiderWorld;
let originalFrame: HTMLIFrameElement | null = null;
const lifetime = new AbortController();
const previewMode = new URLSearchParams(location.search).has('preview');
if (previewMode) document.body.classList.add('preview');

function updateCounts(total: number): void {
  eatenCount.textContent = String(total).padStart(3, '0');
  remaining.textContent = String(Math.max(0, words.length - total));
  progress.style.width = `${words.length ? total / words.length * 100 : 0}%`;
}

const bite = createCue<number>('#pause', (mix, size) => {
  // Two quick scrapes across the type, then a longer tear as the word comes free.
  const scale = .92 + Math.min(size, 20) * .012;
  for (const [i, delay] of [0, .059, .112].entries()) {
    const last = i === 2, hz = (i === 1 ? 5300 : 3900) / scale;
    mix.burst({hz, to: hz * .32, q: .54, level: last ? .42 : .30,
      attack: last ? .025 : .016, length: last ? .23 : .135, delay: delay * scale});
  }
  mix.burst({hz: 1550, to: 420, q: 1.3, level: .43, length: .067, attack: .001, delay: .17 * scale});
});

function onMeal(meal: Meal, total: number): void {
  updateCounts(total);
  bite(meal.text.length);
  bites.querySelector('.empty-bites')?.remove();
  const chip = document.createElement('span');
  chip.className = 'bite';
  chip.textContent = meal.text.length > 44 ? `${meal.text.slice(0, 41)}…` : meal.text;
  chip.title = meal.text;
  chip.style.setProperty('--bite-color', meal.color);
  bites.prepend(chip);
  while (bites.childElementCount > 7) bites.lastElementChild?.remove();
}

function updatePause(): void {
  pauseButton.setAttribute('aria-pressed', String(!world.running));
  required('#pause-label').textContent = world.running ? 'Pause' : 'Resume';
  required('#pause-symbol').textContent = world.running ? 'Ⅱ' : '▷';
  document.body.classList.toggle('paused', !world.running);
}

function showPage(next: PageContent, original?: { frame: HTMLIFrameElement; words: Word[] }): void {
  page = next;
  viewport.scrollTop = 0;
  world.setSurface(original?.frame ?? null);
  if (originalFrame !== original?.frame) originalFrame?.remove();
  originalFrame = original?.frame ?? null;
  viewport.classList.toggle('snapshot-mode', !!original);
  if (original) { article.replaceChildren(); original.frame.style.visibility = 'visible'; }
  words = original?.words ?? renderPage(next, article);
  world.setWords(words);
  updateCounts(0);
  bites.replaceChildren();
  const empty = document.createElement('span'); empty.className = 'empty-bites'; empty.textContent = 'Waiting for the first bite…'; bites.append(empty);
  required('#source-address').textContent = next.source === 'demo' ? next.url : new URL(next.url).host + new URL(next.url).pathname;
  required('#source-kind').textContent = next.source === 'demo' ? 'SAMPLE' : original ? 'ORIGINAL VIEW' : 'READER VIEW';
  const viewToggle = required<HTMLButtonElement>('#view-toggle');
  viewToggle.hidden = !next.snapshot;
  viewToggle.textContent = original ? 'Reader view' : 'Original view';
  required('#document-label').textContent = next.source === 'demo' ? 'FIELD NOTES / NO. 001' : new URL(next.url).hostname.toUpperCase();
  required('#document-detail').textContent = next.source === 'demo' ? 'A PAGE FOR THE CURIOUS' : 'READER VIEW';
  const originalLink = required<HTMLAnchorElement>('#original-link');
  originalLink.hidden = next.source !== 'live';
  if (next.source === 'live') originalLink.href = next.url; else originalLink.removeAttribute('href');
  required('#page-limit').hidden = !next.truncated;
  const links = required('#links'); links.replaceChildren();
  for (const link of next.links.slice(0, 6)) {
    const button = document.createElement('button'); button.type = 'button';
    button.textContent = `${link.title} ↗`; button.title = link.url;
    button.addEventListener('click', () => { urlInput.value = link.url; void loadPage(link.url); });
    links.append(button);
  }
  required('#no-links').hidden = next.links.length > 0;
  updatePause();
}

function busy(value: boolean): void {
  crawlButton.disabled = value;
  randomButton.disabled = value;
  pauseButton.disabled = value;
  resetButton.disabled = value;
  required<HTMLButtonElement>('#view-toggle').disabled = value;
  crawlButton.replaceChildren(document.createTextNode(value ? 'Reading…' : 'Explore ↗'));
  required('#scene-loader').hidden = !value;
  required('#scene').setAttribute('aria-busy', String(value));
}

async function loadPage(input: string, cached?: PageContent, preferOriginal = true): Promise<void> {
  if (!input.trim()) { errorMessage.textContent = 'Enter a website address.'; errorMessage.hidden = false; urlInput.focus(); return; }
  if (!controller) resumeAfterLoad = world.running;
  controller?.abort();
  const request = new AbortController();
  controller = request;
  world.setRunning(false);
  errorMessage.hidden = true;
  loadStatus.textContent = cached ? 'Preparing the page…' : 'Loading layout, images and fonts…';
  loadStatus.hidden = false;
  busy(true);
  try {
    let next = cached;
    let notice = '';
    if (!next) {
      const params = new URLSearchParams({ url: input.trim(), view: 'original', width: String(Math.round(viewport.getBoundingClientRect().width)), height: String(viewport.clientHeight) });
      const response = await fetch(`/api/crawl?${params}`, {
        signal: AbortSignal.any([request.signal, AbortSignal.timeout(38_000)]),
        headers: { Accept: 'application/json' },
      });
      if (!response.headers.get('content-type')?.includes('application/json')) throw new Error('Page reader unavailable. Try the sample page.');
      const data: unknown = await response.json();
      if (!data || typeof data !== 'object') throw new Error('Invalid page response.');
      if ('error' in data && typeof data.error === 'string') throw new Error(/[가-힣]/.test(data.error) ? 'Unable to read this page. Try another public website.' : data.error);
      if (!response.ok || !('html' in data) || typeof data.html !== 'string' || !('url' in data) || typeof data.url !== 'string') throw new Error('Could not open this page. Try another address.');
      next = parsePage(data.html, data.url);
      if ('notice' in data && typeof data.notice === 'string') notice = /[가-힣]/.test(data.notice) ? 'Showing the page in reader view.' : data.notice;
      if ('view' in data && data.view === 'original' && 'width' in data && typeof data.width === 'number' && Number.isFinite(data.width) && data.width >= 360 && data.width <= 1600) {
        next.snapshot = { html: data.html, width: data.width, height: viewport.clientHeight, partial: 'partial' in data && data.partial === true };
        if ('links' in data && Array.isArray(data.links)) next.links = data.links.flatMap((link: unknown) => {
          if (!link || typeof link !== 'object' || !('title' in link) || typeof link.title !== 'string' || !('url' in link) || typeof link.url !== 'string') return [];
          try { const url = new URL(link.url); return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password ? [{ title: link.title.slice(0, 70), url: url.href }] : []; } catch { return []; }
        }).slice(0, 12);
      }
    }
    if (controller !== request) return;
    let original: Awaited<ReturnType<typeof mountSnapshot>> | undefined;
    if (next.snapshot && preferOriginal) {
      try { original = await mountSnapshot(next, viewport, request.signal); }
      catch (error) { request.signal.throwIfAborted(); notice = error instanceof Error ? `${error.message} Showing reader view.` : 'Original layout unavailable. Showing reader view.'; }
    }
    if (controller !== request) { original?.frame.remove(); return; }
    showPage(next, original);
    loadStatus.textContent = notice || (original
      ? `Original view · ${words.length.toLocaleString()} words found.${next.snapshot?.partial ? ' Some content was omitted.' : ''}`
      : `${words.length.toLocaleString()} words found.`);
  } catch (error) {
    if (controller !== request || request.signal.aborted) return;
    errorMessage.textContent = error instanceof Error && error.name === 'TimeoutError'
      ? 'Page timed out. Try another address or the sample.'
      : error instanceof Error ? error.message : 'Could not load the page.';
    errorMessage.hidden = false;
    loadStatus.hidden = true;
  } finally {
    if (controller === request && !lifetime.signal.aborted) {
      controller = null;
      busy(false);
      world.setRunning(resumeAfterLoad);
      updatePause();
    }
  }
}

try {
  world = new SpiderWorld(canvas, viewport, onMeal, state => {
    const labels = { hunting: 'ON THE HUNT', paused: 'TAKING A BREATH', complete: 'A VERY GOOD MEAL', waiting: 'EXPLORING · SCROLL FOR MORE' };
    required('#scene-state').textContent = labels[state];
    required('#scene').dataset.state = state;
    if (world) updatePause();
  });
  showPage(sample);
  if (previewMode) world.setCount(2);
  const signal = lifetime.signal;
  randomButton.title = `Choose one of ${readingPages.length} pages from the reading list.`;
  randomButton.addEventListener('click', () => {
    try {
      const next = pickRandomPage([page.url, urlInput.value]);
      urlInput.value = next.url;
      void loadPage(next.url);
    } catch (error) {
      errorMessage.textContent = error instanceof Error ? error.message : 'Could not choose a page. Try again.';
      errorMessage.hidden = false;
    }
  }, { signal });
  required<HTMLFormElement>('#url-form').addEventListener('submit', event => { event.preventDefault(); void loadPage(urlInput.value); }, { signal });
  required('#demo-button').addEventListener('click', () => {
    const resume = controller ? resumeAfterLoad : world.running;
    controller?.abort(); controller = null;
    busy(false); errorMessage.hidden = true; loadStatus.hidden = true;
    urlInput.value = '';
    showPage(sample); world.setRunning(resume); updatePause();
  }, { signal });
  document.querySelectorAll<HTMLButtonElement>('[data-url]').forEach(button => button.addEventListener('click', () => {
    urlInput.value = button.dataset.url!; void loadPage(urlInput.value);
  }, { signal }));
  pauseButton.addEventListener('click', () => { world.setRunning(!world.running); updatePause(); }, { signal });
  resetButton.addEventListener('click', () => { void loadPage(page.url, page, !!originalFrame); }, { signal });
  required('#view-toggle').addEventListener('click', () => { void loadPage(page.url, page, !originalFrame); }, { signal });
  document.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach(button => button.addEventListener('click', () => {
    world.setMode(button.dataset.mode === 'sentence' ? 'sentence' : 'word');
    document.querySelectorAll('[data-mode]').forEach(item => { item.classList.toggle('selected', item === button); item.setAttribute('aria-pressed', String(item === button)); });
  }, { signal }));
  document.querySelectorAll<HTMLButtonElement>('[data-count]').forEach(button => button.addEventListener('click', () => {
    world.setCount(Number(button.dataset.count));
    document.querySelectorAll('[data-count]').forEach(item => { item.classList.toggle('selected', item === button); item.setAttribute('aria-pressed', String(item === button)); });
    required('#colony-label').textContent = button.dataset.count === '1' ? 'LONE EXPLORER' : 'A LITTLE COMPANY';
  }, { signal }));
  required<HTMLInputElement>('#speed').addEventListener('input', event => {
    const value = Number((event.target as HTMLInputElement).value);
    world.setSpeed(value); required<HTMLOutputElement>('#speed-value').value = `${value.toFixed(1)}×`;
  }, { signal });
  required<HTMLInputElement>('#silk').addEventListener('change', event => world.setSilk((event.target as HTMLInputElement).checked), { signal });
  window.addEventListener('keydown', event => {
    if (event.code !== 'Space' || event.target instanceof HTMLInputElement || event.target instanceof HTMLButtonElement || event.target instanceof HTMLAnchorElement || controller) return;
    event.preventDefault(); world.setRunning(!world.running); updatePause();
  }, { signal });
  window.addEventListener('pagehide', () => {
    // Retire the request before its finally callback can restore playback.
    controller?.abort(); controller = null;
    busy(false); loadStatus.hidden = true;
    world.setRunning(false); updatePause();
  }, { signal });
  window.addEventListener('pageshow', event => { if (event.persisted) updatePause(); }, { signal });
  if (import.meta.hot) import.meta.hot.dispose(() => { lifetime.abort(); controller?.abort(); world.dispose(); originalFrame?.remove(); });
  // Read-only diagnostics are local-development only, never in the public build.
  if (import.meta.env.DEV) Object.defineProperty(window, '__crawler', { configurable: true, get: () => ({ words: words.length, eaten: world.consumed, frames: world.frameCount, running: world.running, source: page.source, view: originalFrame ? 'original' : 'reader' }) });
} catch (error) {
  errorMessage.textContent = error instanceof Error ? error.message : 'Unable to start Web Crawler.';
  errorMessage.hidden = false;
  crawlButton.disabled = true; randomButton.disabled = true; pauseButton.disabled = true; resetButton.disabled = true;
}
