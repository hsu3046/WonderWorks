// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {Vector2, type PerspectiveCamera} from 'three';
import {createSound} from '../../shared/runtime/sound.ts';
import {compose} from './audio.ts';
import {fonts} from './label.ts';
import {CONTAINER_ORDER, FLAVORS, SAUCES, TOPPINGS} from './menu.ts';
import {Poster, THEMES, TITLES} from './poster.ts';
import type {Item, Kind} from './shelf.ts';
import {Shop} from './shop.ts';
import {createRenderer, roomLight} from './studio.ts';
import {thumbnails} from './thumbs.ts';
import {Treat} from './treat.ts';
import {createWipe} from './wipe.ts';

const el = <T extends Element>(q: string): T => document.querySelector<T>(q)!;
const stage = el<HTMLElement>('#stage'), canvas = el<HTMLCanvasElement>('#view'), tip = el<HTMLElement>('#tip'), pour = el<HTMLButtonElement>('#pour'), serve = el<HTMLButtonElement>('#serve'), flow = el<HTMLInputElement>('#flow');
const card = el<HTMLElement>('#card'), bar = el<HTMLElement>('#bar'), words = el<HTMLInputElement>('#words'), melt = el<HTMLInputElement>('#melt'), wipe = createWipe(el<HTMLElement>('#wipe'), () => still.matches);
const still = matchMedia('(prefers-reduced-motion: reduce)');
const GROUPS: readonly {kind: Kind; name: string; key: string}[] = [{kind: 'flavor', name: 'Flavors', key: 'f'}, {kind: 'container', name: 'Cones', key: 'c'}, {kind: 'topping', name: 'Toppings', key: 't'}, {kind: 'sauce', name: 'Sauces', key: 's'}];

async function open(): Promise<void> {
  let renderer;
  try { renderer = createRenderer(canvas); } catch { el<HTMLElement>('#fail').hidden = false; el<HTMLElement>('#loading').hidden = true; return; }
  await fonts();
  const light = roomLight(renderer), treat = new Treat(), shop = new Shop(renderer, treat, light), poster = new Poster(treat, light);
  let scene: 'shop' | 'poster' = 'shop', group: Kind = 'flavor', warming = false;
  const counts = {bites: 0, serves: 0};

  function settings(): void { shop.calm = poster.calm = treat.calm = still.matches; }
  still.addEventListener('change', settings);
  settings();

  // Size
  /** Fit a view between what covers its top and bottom. The scene goes on underneath. */
  function fit(camera: PerspectiveCamera, w: number, h: number, top: number, bottom: number): void {
    camera.aspect = w / (h - top - bottom);
    if (top + bottom) camera.setViewOffset(w, h - top - bottom, 0, -top, w, h); else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  }
  let narrow = false;
  function resize(): void {
    narrow = innerWidth < innerHeight * 1.12;
    stage.toggleAttribute('data-narrow', narrow);
    shop.narrow = narrow;
    stage.style.setProperty('--tray', narrow ? `${(scene === 'poster' ? card : el<HTMLElement>('#tray')).offsetHeight}px` : '0px');
    const {clientWidth: w, clientHeight: h} = canvas;
    if (!w || !h) return;
    renderer!.setPixelRatio(Math.min(2, devicePixelRatio));
    renderer!.setSize(w, h, false);
    // The gallery prints its name and links in the corner. Leave most of that height free.
    const corner = document.querySelector('#ww-signature')?.getBoundingClientRect().bottom ?? 0, top = Math.min(h * .12, corner * .52);
    fit(shop.camera, w, h, narrow ? top : 0, 0);
    fit(poster.camera, w, h, top, !narrow && scene === 'poster' && card.offsetHeight ? Math.min(h * .3, innerHeight - card.getBoundingClientRect().top) : 0);
    if (narrow) makeThumbs();
  }

  // The tray
  const tabs = el<HTMLElement>('#tabs'), lists = el<HTMLElement>('#lists'), buttons = new Map<Item, HTMLButtonElement>(), panes = new Map<Kind, HTMLElement>();
  for (const {kind, name} of GROUPS) {
    const tab = document.createElement('button');
    tab.type = 'button'; tab.role = 'tab'; tab.id = `tab-${kind}`; tab.textContent = name;
    tab.setAttribute('aria-controls', `pane-${kind}`);
    tab.onclick = () => show(kind);
    tabs.append(tab);
    const pane = document.createElement('div');
    pane.id = `pane-${kind}`; pane.role = 'tabpanel';
    pane.setAttribute('aria-labelledby', tab.id);
    panes.set(kind, pane);
    lists.append(pane);
    for (const item of shop.shelves.items.filter(i => i.kind === kind)) {
      const button = document.createElement('button'), label = document.createElement('span'), mark = document.createElement('b');
      button.type = 'button';
      label.textContent = item.name;
      button.append(label, mark);
      button.onfocus = () => { if (button.matches(':focus-visible')) shop.over = item; };
      button.onblur = () => { if (shop.over === item) shop.over = undefined; };
      button.onclick = () => { if (!dragged) choose(item); dragged = false; };
      bindTray(button, item);
      pane.append(button);
      buttons.set(item, button);
    }
  }
  tabs.onkeydown = e => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    const next = GROUPS[(GROUPS.findIndex(g => g.kind === group) + step + GROUPS.length) % GROUPS.length].kind;
    show(next);
    el<HTMLButtonElement>(`#tab-${next}`).focus();
    e.preventDefault(); e.stopPropagation();
  };
  function show(kind: Kind): void {
    group = kind;
    for (const g of GROUPS) {
      const on = g.kind === kind, tab = el<HTMLButtonElement>(`#tab-${g.kind}`);
      tab.setAttribute('aria-selected', String(on));
      tab.tabIndex = on ? 0 : -1;
      panes.get(g.kind)!.hidden = !on;
    }
  }
  let drawn = false;
  function makeThumbs(): void {
    if (drawn) return;
    drawn = true;
    thumbnails(renderer!, light, shop.shelves.items).forEach((picture, item) => buttons.get(item)!.prepend(picture));
  }
  function mark(): void {
    buttons.forEach((button, item) => {
      const place = shop.chosen.indexOf(item.index), on = item.kind === 'flavor' ? place >= 0 : item.kind === 'container' ? shop.containerIndex === item.index : shop.tool?.item === item;
      if (button.getAttribute('aria-pressed') !== String(on)) button.setAttribute('aria-pressed', String(on));
      const number = item.kind === 'flavor' && on && shop.chosen.length > 1 ? String(place + 1) : '';
      if (button.lastElementChild!.textContent !== number) button.lastElementChild!.textContent = number;
    });
  }
  function choose(item: Item): void {
    if (scene !== 'shop' || wipe.covered) return;
    if (treat.empty && (item.kind === 'topping' || item.kind === 'sauce')) nag = 2.6;
    shop.choose(item);
  }

  // Pointers. One finger acts and two fingers zoom.
  type Press = {id: number; x: number; y: number; lastX: number; lastY: number; far: boolean; role: 'item' | 'pour' | 'move' | 'turn' | 'orbit' | 'sticker' | 'eat'; item?: Item};
  const at = new Vector2(), fingers = new Map<number, {x: number; y: number}>();
  let press: Press | undefined, pinch = 0, dragged = false, nag = 0;
  const place = (e: {clientX: number; clientY: number}): Vector2 => {
    const r = canvas.getBoundingClientRect();
    return at.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2);
  };
  const zoomed = () => scene === 'shop' ? shop.orbit : poster.look;
  const zoom = (by: number) => { const z = zoomed(); z.zoom = Math.min(scene === 'shop' ? 2.4 : 2.6, Math.max(.75, z.zoom * by)); };

  function pull(on: boolean): void {
    if (on && (scene !== 'shop' || wipe.covered)) return;
    shop.pull(on);
    pour.setAttribute('aria-pressed', String(on));
  }
  function end(cancelled: boolean, e?: PointerEvent): void {
    const p = press;
    press = undefined;
    if (!p) return;
    canvas.dataset.cursor = '';
    if (p.role === 'pour') pull(false);
    else if (p.role === 'item' && p.item) {
      if (p.far) shop.release();
      else if (!cancelled) choose(p.item);
    } else if (p.role === 'sticker') poster.drop();
    else if (p.role === 'eat' && !p.far && !cancelled && e) bite(place(e));
  }
  canvas.addEventListener('pointerdown', e => {
    if (e.button) return;
    fingers.set(e.pointerId, {x: e.clientX, y: e.clientY});
    if (fingers.size > 1) { end(true); const [a, b] = [...fingers.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); return; }
    if (wipe.covered) return;
    canvas.setPointerCapture(e.pointerId);
    const base = {id: e.pointerId, x: e.clientX, y: e.clientY, lastX: e.clientX, lastY: e.clientY, far: false};
    if (scene === 'poster') {
      if (poster.grab(place(e))) press = {...base, role: 'sticker'};
      else press = {...base, role: 'eat'};
    } else {
      const {item, zone} = shop.hit(place(e));
      // While a key or the other thumb pours, this finger only moves the cone.
      if (shop.held) press = {...base, role: 'move'};
      else if (item) press = {...base, role: 'item', item};
      else if (zone === 'machine') { press = {...base, role: 'pour'}; pull(true); pulled = 0; }
      else press = {...base, role: zone === 'treat' ? 'turn' : 'orbit'};
    }
    canvas.dataset.cursor = 'hold';
  });
  canvas.addEventListener('pointermove', e => {
    if (fingers.has(e.pointerId)) fingers.set(e.pointerId, {x: e.clientX, y: e.clientY});
    if (fingers.size > 1) {
      const [a, b] = [...fingers.values()], now = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch) zoom(now / pinch);
      pinch = now;
      return;
    }
    if (!press) {
      if (e.pointerType === 'mouse' && !wipe.covered) {
        if (scene === 'shop') { const {item, zone} = shop.hit(place(e)); shop.over = item; canvas.dataset.cursor = item || zone === 'machine' ? 'tap' : zone ? 'pick' : ''; }
        else canvas.dataset.cursor = treat.touch(place(e), poster.camera) ? 'tap' : 'pick';
      }
      return;
    }
    if (press.id !== e.pointerId) return;
    const dx = e.clientX - press.lastX, dy = e.clientY - press.lastY;
    if (!press.far && Math.hypot(e.clientX - press.x, e.clientY - press.y) > (e.pointerType === 'mouse' ? 5 : 9)) {
      press.far = true;
      if (press.role === 'item' && press.item && !shop.grab(press.item)) { if (press.item.kind !== 'flavor') nag = 2.6; press.role = 'orbit'; }
    }
    if (press.role === 'pour') lever(press, e);
    else if (press.role === 'move') shop.guide((e.clientX - press.x) * 24 / canvas.clientHeight);
    else if (press.role === 'item' && press.far) shop.carry(place(e));
    else if (press.role === 'sticker') poster.drag(place(e));
    else if (press.role === 'turn' && press.far) { treat.angle += dx * .011; treat.spin = dx * .5; }
    else if (press.role === 'eat' && press.far) { treat.angle += dx * .011; treat.spin = dx * .5; poster.look.pitch = Math.min(.75, Math.max(-.6, poster.look.pitch + dy * .005)); }
    else if (press.role === 'orbit' && press.far) {
      shop.orbit.yaw = Math.min(.55, Math.max(-.55, shop.orbit.yaw - dx * .0022));
      shop.orbit.pitch = Math.min(.4, Math.max(-.03, shop.orbit.pitch + dy * .0018));
    }
    press.lastX = e.clientX; press.lastY = e.clientY;
  });
  const lift = (e: PointerEvent, cancelled: boolean) => { fingers.delete(e.pointerId); if (fingers.size < 2) pinch = 0; if (press?.id === e.pointerId) end(cancelled, e); };
  canvas.addEventListener('pointerup', e => lift(e, false));
  canvas.addEventListener('pointercancel', e => lift(e, true));
  canvas.addEventListener('pointerleave', () => { if (!press) shop.over = undefined; });
  canvas.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(-e.deltaY * .0014)); }, {passive: false});
  canvas.addEventListener('dblclick', () => { if (scene === 'shop') Object.assign(shop.orbit, {yaw: 0, pitch: 0, zoom: 1}); });
  addEventListener('blur', () => { end(true); pull(false); keys.clear(); });

  /** Down pulls the lever harder. The cone moves only after a clear sideways drag, so a shaky hand still pours straight. */
  const SHAKE = 32;
  let pulled = 0;
  function lever(from: {x: number; y: number}, e: PointerEvent): void {
    const dx = e.clientX - from.x, dy = e.clientY - from.y;
    // Add only the latest movement, so that the arrow keys can set the flow at the same time.
    shop.press((dy - pulled) / Math.max(110, canvas.clientHeight * .2));
    pulled = dy;
    shop.guide(Math.sign(dx) * Math.max(0, Math.abs(dx) - SHAKE) * 20 / canvas.clientHeight);
    if (Math.abs(dx) > SHAKE || Math.abs(dy) > SHAKE) shaped = true;
  }

  // Drag up from the tray to carry something into the scene. Sideways movement scrolls.
  function bindTray(button: HTMLButtonElement, item: Item): void {
    let id = -1, x = 0, y = 0, on = false;
    button.addEventListener('pointerdown', e => { id = e.pointerId; x = e.clientX; y = e.clientY; on = false; dragged = false; });
    button.addEventListener('pointermove', e => {
      if (e.pointerId !== id) return;
      if (!on && y - e.clientY > 14 && Math.abs(e.clientX - x) < y - e.clientY && scene === 'shop' && !wipe.covered) {
        on = shop.grab(item);
        dragged = on;
        if (on) button.setPointerCapture(id); else { id = -1; if (item.kind !== 'flavor') nag = 2.6; }
      }
      if (on) shop.carry(place({clientX: e.clientX, clientY: e.clientY - 40}));
    });
    const stop = () => { if (on) shop.release(); on = false; id = -1; };
    button.addEventListener('pointerup', stop);
    button.addEventListener('pointercancel', stop);
  }

  // The big button works like the lever.
  let thumb: {id: number; x: number; y: number} | undefined;
  pour.addEventListener('pointerdown', e => { if (e.button) return; pour.setPointerCapture(e.pointerId); thumb = {id: e.pointerId, x: e.clientX, y: e.clientY}; pull(true); pulled = 0; });
  pour.addEventListener('pointermove', e => { if (thumb?.id === e.pointerId) lever(thumb, e); });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) pour.addEventListener(type, () => { if (thumb) { thumb = undefined; pull(false); } });
  pour.addEventListener('contextmenu', e => e.preventDefault());
  // Assistive technology sends a click without a pointer, so pour a whole cone.
  let auto = 0;
  pour.addEventListener('click', e => { if (e.detail === 0 && !keys.has(' ')) { auto = 5.4; pull(true); } });

  // The flow stays where it was left, whichever way it was set.
  flow.oninput = () => { shop.strength = Number(flow.value) / 100; shaped = true; };
  // Give the arrow keys back to the cone after a drag.
  flow.addEventListener('pointerup', () => flow.blur());

  // Keyboard. Space pours while the arrow keys set the flow and move the cone.
  const keys = new Set<string>();
  // Shift may come up before + or - does, so both signs on a key count as one.
  const named = (e: KeyboardEvent): string => e.key === '+' ? '=' : e.key === '_' ? '-' : e.key.toLowerCase();
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.target === words || e.target === melt || (e.target === flow && /^(Arrow|Page|Home|End)/.test(e.key))) return;
    const key = named(e), onButton = e.target instanceof HTMLButtonElement && e.target !== pour;
    if ((key === ' ' || key === 'enter') && onButton) return;
    if (key === ' ') { e.preventDefault(); if (!e.repeat && scene === 'shop') { keys.add(' '); pull(true); } else if (!e.repeat) bite(at.set(0, .25)); return; }
    if (key.startsWith('arrow') || key === '-' || key === '=') { keys.add(key); if (key.startsWith('arrow')) e.preventDefault(); return; }
    if (e.repeat) return;
    if (key === 'enter') { if (scene === 'shop') void toPoster(); }
    else if (key === 'escape') { if (scene === 'poster') void toShop(); }
    else if (key === 'r') again();
    else if (scene === 'shop') {
      const tray = GROUPS.find(g => g.key === key);
      if (tray) { show(tray.kind); told = 3; }
      else if (/^[1-9]$/.test(key)) { const item = shop.shelves.items.find(i => i.kind === group && i.index === Number(key) - 1); if (item) choose(item); }
    }
  });
  addEventListener('keyup', e => { const key = named(e); if (keys.delete(key) && key === ' ') pull(false); });

  function bite(pointer: Vector2): void {
    if (treat.bites.full) { nag = 2.4; return; }
    const hit = treat.touch(pointer, poster.camera);
    if (!hit) return;
    const ball = treat.bites.take(hit.point, hit.normal);
    if (!ball) return;
    treat.crumbs.bite(ball.x, ball.y, ball.z, ball.radius);
    counts.bites++;
  }

  // Between the shop and the poster
  const canServe = () => scene === 'shop' && !wipe.busy && shop.ready && treat.pile.count > 60 && !treat.pile.busy;
  async function toPoster(): Promise<void> {
    if (!canServe()) return;
    pull(false);
    counts.serves++;
    await wipe.cross(poster.theme.ribbon, () => {
      shop.putBack();
      treat.sauce.stop(); treat.sauce.sweep(); treat.crumbs.sweep();
      if (!treat.bites.count) treat.drips.prepare(treat.pile);
      if (!poster.title) { poster.title = TITLES[Math.floor(Math.random() * TITLES.length)]; words.value = poster.title; }
      scene = 'poster';
      stage.dataset.scene = scene;
      card.hidden = false; bar.hidden = true;
      resize();
      treat.spin = 0;
      const used = [...shop.used.flavors], names = (used.length ? used : shop.chosen).map(i => FLAVORS[i].name);
      poster.open({flavors: names, cone: shop.coneName, toppings: [...shop.used.toppings], sauces: [...shop.used.sauces].map(i => SAUCES[i].name), height: treat.tall});
      warming = !still.matches;
    });
  }
  async function toShop(fresh = false): Promise<void> {
    if (scene !== 'poster' || wipe.busy) return;
    const clean = fresh || treat.bites.count > 0;
    await wipe.cross('#cfe3d8', () => {
      scene = 'shop';
      stage.dataset.scene = scene;
      card.hidden = true; bar.hidden = false;
      treat.melt = 0; treat.spin = 0;
      resize();
      shop.welcome();
      if (clean) shop.renew();
    });
  }
  function again(): void { if (scene === 'poster') void toShop(true); else if (!wipe.covered && !treat.empty) shop.renew(); }
  el<HTMLButtonElement>('#again').onclick = again;
  el<HTMLButtonElement>('#back').onclick = () => void toShop();
  serve.onclick = () => void toPoster();

  // The poster's own controls
  const themes = el<HTMLElement>('#themes');
  THEMES.forEach((theme, i) => {
    const b = document.createElement('button'), dot = document.createElement('i');
    b.type = 'button'; b.role = 'radio'; b.ariaLabel = theme.name; b.title = theme.name;
    b.style.setProperty('--a', theme.low); b.style.setProperty('--b', theme.ink);
    b.append(dot);
    b.onclick = () => paper(i);
    b.onkeydown = e => {
      const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
      if (!step) return;
      const next = (i + step + THEMES.length) % THEMES.length;
      paper(next);
      (themes.children[next] as HTMLElement).focus();
      e.preventDefault(); e.stopPropagation();
    };
    themes.append(b);
  });
  function paper(i: number): void {
    poster.theme = THEMES[i];
    stage.toggleAttribute('data-night', THEMES[i].name === 'Midnight');
    [...themes.children].forEach((b, n) => { b.ariaChecked = String(n === i); (b as HTMLElement).tabIndex = n === i ? 0 : -1; });
    if (scene === 'poster') poster.paint();
  }
  words.oninput = () => { poster.title = words.value; poster.paint(); };
  words.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) words.blur(); };
  melt.oninput = () => { warming = false; treat.melt = Number(melt.value) / 100; };
  const save = el<HTMLButtonElement>('#save');
  save.onclick = async () => {
    save.disabled = true;
    try {
      const blob = await poster.save(renderer!), url = URL.createObjectURL(blob), link = document.createElement('a');
      link.href = url; link.download = 'soft-serve.png'; link.click();
      setTimeout(() => URL.revokeObjectURL(url), 20000);
      save.textContent = 'Saved';
    } catch { save.textContent = 'Try again'; }
    save.disabled = false;
    setTimeout(() => { save.textContent = 'Save PNG'; }, 2200);
  };

  // One sentence at a time, only while it is still useful.
  let told = 0, shaped = false, ate = 0, said = '';
  function advice(dt: number): string {
    nag = Math.max(0, nag - dt); told = Math.max(0, told - dt);
    if (scene === 'poster') {
      if (treat.bites.full) return nag ? 'Leave some for the photo' : '';
      if (!counts.bites && ate < 9) { ate += dt; return 'Drag to turn it. Tap the ice cream to take a bite.'; }
      return '';
    }
    if (nag) return 'Pour some ice cream first';
    if (shop.held && !treat.pile.busy && (shop.tooTall || treat.pile.full)) return 'That is as tall as it gets';
    if (told) { const n = shop.shelves.items.filter(i => i.kind === group).length; return `${GROUPS.find(g => g.kind === group)!.name}: press 1 to ${n}`; }
    if (treat.pile.busy) return !shop.held || shaped ? '' : narrow ? 'Slide down for more, or sideways to move the cone' : 'Space pours · ↓ more · ↑ less · ← → move the cone';
    if (treat.empty) return narrow ? 'Pick two flavors, then hold to pour' : 'Pick two flavors, then hold the lever';
    if (!treat.crumbs.stuck && !treat.sauce.poured) return narrow ? 'Drag a topping up onto the cone' : 'Drag a jar over the cone and shake it';
    return '';
  }

  const sound = createSound(el<HTMLButtonElement>('#sound'), compose, {volume: .55, room: 1.1});
  let last = performance.now(), clock = 0, shadow = NaN;
  function frame(now: number): void {
    const dt = Math.min(.04, Math.max(0, (now - last) / 1000));
    last = now;
    clock += dt;
    if (auto) { auto = Math.max(0, auto - dt); if (!auto || treat.pile.full) { auto = 0; pull(false); } }
    // While it pours, the arrow keys work the lever and the cone. Afterwards ← and → turn the ice cream.
    const x = (keys.has('arrowright') ? 1 : 0) - (keys.has('arrowleft') ? 1 : 0), y = (keys.has('arrowdown') ? 1 : 0) - (keys.has('arrowup') ? 1 : 0);
    shop.push = scene === 'shop' && shop.held ? x : 0;
    if (shop.push || (scene === 'shop' && y)) shaped = true;
    if (shop.push) treat.spin = 0;
    else if (x && !shop.pouring) treat.spin += (x * 2.6 - treat.spin) * Math.min(1, dt * 10);
    if (y && scene === 'poster') poster.look.pitch = Math.min(.75, Math.max(-.6, poster.look.pitch + y * dt));
    else if (y) shop.press(y * dt * .75);
    const near = (keys.has('=') ? 1 : 0) - (keys.has('-') ? 1 : 0);
    if (near) zoom(1 + near * dt);
    if (press && (press.role === 'turn' || press.role === 'eat')) treat.spin *= Math.exp(-dt * 20);
    else treat.spin *= Math.exp(-dt * (shop.tool?.pouring ? 0 : 1.7));
    if (warming && scene === 'poster') { treat.melt = Math.min(.8, treat.melt + dt / 95); }
    if (scene === 'poster' && document.activeElement !== melt) melt.value = String(Math.round(treat.melt * 100));

    if (scene === 'shop') shop.update(dt, clock); else poster.update(dt, clock);
    // A shop where nothing moves keeps the shadows it has.
    const stir = scene === 'shop' ? shop.stir : clock;
    renderer!.shadowMap.needsUpdate = stir !== shadow;
    shadow = stir;
    renderer!.render(scene === 'shop' ? shop.scene : poster.scene, scene === 'shop' ? shop.camera : poster.camera);

    mark();
    const text = wipe.covered ? '' : advice(dt);
    // The page may show it in another language, so compare with what was said, not with what is there.
    if (said !== text) tip.textContent = said = text;
    const level = String(Math.round(shop.strength * 100));
    if (flow.value !== level) flow.value = level;
    flow.style.setProperty('--level', `${level}%`);
    pour.style.setProperty('--full', String(Math.min(1, treat.pile.count / 760)));
    const off = !canServe();
    if (serve.disabled !== off) serve.disabled = off;
    sound.update(!document.hidden, () => ({flow: treat.pile.flow, pulled: shop.held, soft: treat.crumbs.heard.soft, hard: treat.crumbs.heard.hard, sauce: treat.sauce.landing, shaking: shop.tool?.pouring && shop.tool.item.kind === 'topping' ? Math.min(1, shop.tool.speed / 50) : 0,
      picks: shop.events.pick, places: shop.events.place, chooses: shop.events.choose, bites: counts.bites, serves: counts.serves, poster: scene === 'poster', melt: treat.melt}));
    requestAnimationFrame(frame);
  }

  show('flavor');
  paper(0);
  resize();
  new ResizeObserver(resize).observe(stage);
  shop.update(.001, 0);
  await renderer.compileAsync(shop.scene, shop.camera);
  last = performance.now();
  requestAnimationFrame(now => {
    frame(now);
    el<HTMLElement>('#loading').hidden = true;
    stage.dataset.ready = '';
  });
  // Prepare the second scene while the first one is being looked at.
  setTimeout(() => {
    if (scene !== 'shop') return;
    renderer!.compileAsync(poster.scene, poster.camera).then(() => scene === 'shop' ? renderer!.compileAsync(treat.group, poster.camera, poster.scene) : undefined).catch(() => undefined);
  }, 1200);
  if (import.meta.env.DEV) Object.assign(window, {softServe: {shop, treat, poster, renderer, CONTAINER_ORDER, TOPPINGS,
    /** Run the shop without drawing it, for quick checks. */
    skip: (seconds: number) => { for (let i = 0; i < seconds * 60; i++) { clock += 1 / 60; shop.update(1 / 60, clock); } },
    pick: (name: string) => { shop.choose(shop.shelves.items.find(i => i.name === name)!); }}});
}
void open();
