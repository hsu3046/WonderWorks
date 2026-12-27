// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { MathUtils, Vector3, Spherical } from 'three';
import { chapter, orbitFocus, scenes } from './camera.ts';
import { Dolly } from './dolly.ts';
import { end, samples } from './track.ts';
import { filmLength, filmTime, frameStep, simulationTime } from './clock.ts';
import { foley } from './audio.ts';
import { soundtrack } from './playback.ts';
import { impacts, selection } from './observation.ts';
import { icons, icon } from './icons.ts';
import type { World } from './world.ts';

const el = <E extends HTMLElement = HTMLButtonElement>(id: string) => document.getElementById(id) as E;
const pad = (v: number) => String(v).padStart(2, '0');
const format = (s: number) => pad(Math.floor(s / 60)) + ':' + pad(Math.floor(s % 60));
const rates = [0, 1, 0.5, 0.25, 0.1];
type View = 'follow' | 'orbit' | 'free' | 'wide';
export function player(canvas: HTMLCanvasElement, world: World, signal: AbortSignal) {
  icons();
  const { camera, target, tracks } = world;
  const options = { signal };
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const proof = new URLSearchParams(location.search).has('proof');
  const ui = el<HTMLElement>('interface'),
    play = el('play'),
    speed = el('speed'),
    progress = el<HTMLInputElement>('progress');
  const follow = el('follow'),
    followText = follow.querySelector<HTMLElement>('.viewName')!,
    wide = el('wide'),
    sound = el('sound'),
    music = el('music'),
    loopButton = el('loop'),
    hold = el('holdView');
  const guide = el<HTMLDialogElement>('guideSheet'),
    strip = el('strip'),
    tip = el('tooltip'),
    hint = el('hint');
  const timer = el('time'),
    number = el('number'),
    name = el('name');
  const trace = el('trace'),
    inspection = el<HTMLElement>('inspection'),
    reticle = el<HTMLElement>('reticle');
  const beforeHit = el('beforeHit'),
    afterHit = el('afterHit'),
    goHit = el('contact');
  let tracing = false;
  let playing = !proof && !motion.matches;
  let t = 0,
    rateIndex = 0,
    elapsed = 0,
    loop = false;
  let view: View = 'follow';
  const pivot = new Vector3(),
    framing = new Vector3();
  let settling = 0;
  let orbitHint = true;
  let pending = 0,
    previous = 0,
    away = false,
    lastChapter = -1,
    lastSecond = -1;
  let hideTimer = 0,
    hintTimer = 0,
    manualHide = false,
    hovering = false;
  let quality = 1,
    count = 0,
    frameCost = 16;
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = false;
  controls.rotateSpeed = 0.68;
  controls.zoomSpeed = 0.78;
  controls.panSpeed = 0.85;
  controls.minDistance = 3.78;
  controls.maxDistance = 1660;
  controls.minPolarAngle = 0.022;
  controls.maxPolarAngle = Math.PI - 0.052;
  controls.screenSpacePanning = true;
  controls.target.copy(target);
  controls.update();
  const dolly = new Dolly(controls.minDistance, controls.maxDistance);
  let cameraFrame = 0,
    opening = 0;
  let focusMove: { from: Vector3; to: Vector3; eye: Vector3; end: Vector3; time: number } | undefined;
  function interruptFocus() {
    if (!focusMove) return;
    focusMove = undefined;
    dolly.reset(controls.getDistance());
  }
  function placeEye(radius: number) {
    camera.position.sub(controls.target).setLength(radius).add(controls.target);
  }
  // Picking, zoom and the transition to a sharp inspection view run on a
  // separate clock. They should also finish on a paused physical frame.
  function adjustCamera(now: number) {
    const dt = cameraFrame ? MathUtils.clamp((now - cameraFrame) / 1000, 0, 1 / 24) : 1 / 60;
    cameraFrame = now;
    if (view === 'follow' || view === 'wide') {
      opening = 0;
      focusMove = undefined;
      dolly.reset(controls.getDistance());
      return;
    }
    opening = motion.matches ? 0 : Math.max(0, opening - dt);
    if (focusMove) {
      const f = focusMove;
      f.time += dt;
      const u = motion.matches ? 1 : MathUtils.smootherstep(f.time, 0, 0.4);
      controls.target.lerpVectors(f.from, f.to, u);
      target.copy(controls.target);
      camera.position.lerpVectors(f.eye, f.end, u);
      camera.lookAt(target);
      dolly.reset(controls.getDistance());
      if (u === 1) focusMove = undefined;
    } else if (dolly.moving) placeEye(dolly.advance(dt, motion.matches));
  }
  const offscreen = () => away || document.hidden || guide.open || !!document.querySelector('#ww-guide[open]');
  const effects = foley(sound, tracks, offscreen);
  const score = soundtrack(sound, tracks, signal, message);
  const audio = (running: boolean, time: number) => {
    effects(running, time);
    score.update(running && !offscreen(), elapsed, rates[rateIndex]);
  };
  const duration = () => (rates[rateIndex] ? end / rates[rateIndex] : filmLength);
  const screenTime = (at: number) => (rates[rateIndex] ? at / rates[rateIndex] : filmTime(at));
  const physical = (seconds: number) => (rates[rateIndex] ? seconds * rates[rateIndex] : simulationTime(seconds));
  function label(b: HTMLButtonElement, title: string, key: string) {
    b.title = key ? title + ' (' + key + ')' : title;
    b.setAttribute('aria-label', title);
  }
  canvas.addEventListener('ww-redraw', emit, { signal });
  function emit() {
    if (pending || offscreen() || signal.aborted) return;
    pending = requestAnimationFrame(draw);
  }
  function display() {
    const i = chapter(t);
    if (i !== lastChapter) {
      lastChapter = i;
      lastSecond = -1;
      number.textContent = pad(i + 1) + ' / ' + scenes.length;
      name.textContent = scenes[i][1];
      buttons.forEach((b, k) => b.setAttribute('aria-current', String(k === i)));
      el('prev').disabled = i === 0;
      el('next').disabled = i === scenes.length - 1;
    }
    const second = Math.floor(elapsed);
    if (lastSecond !== second) {
      timer.textContent = format(elapsed) + '  /  ' + format(duration());
      progress.setAttribute('aria-valuetext', format(elapsed) + ' · ' + scenes[i][1]);
      lastSecond = second;
    }
    progress.valueAsNumber = Math.round(elapsed * 1000);
    el('elapsed').style.transform = 'scaleX(' + elapsed / duration() + ')';
  }
  function resetClock() {
    previous = 0;
    cameraFrame = 0;
    cancelAnimationFrame(pending);
    pending = 0;
    if (offscreen() || !playing) {
      cancelGesture();
      audio(false, t);
    }
    emit();
  }
  function draw(now: number) {
    pending = 0;
    if (offscreen() || signal.aborted) return;
    if (playing) {
      const dt = previous ? Math.max(0, now - previous) : 0;
      previous = now;
      if (dt > 0 && dt < 180 && !proof) {
        frameCost = frameCost * 0.924 + dt * 0.076;
        if (++count >= 85) {
          const next = MathUtils.clamp(quality + (frameCost > 26 ? -0.08 : frameCost < 18 ? 0.04 : 0), 0.6, 1);
          if (Math.abs(next - quality) > 0.01) {
            quality = next;
            world.size(quality);
          }
          count = 0;
        }
      }
      // Fixed-frame exports and silent playback use the display clock alone.
      const step = frameStep(dt * 0.001, elapsed, proof ? undefined : score.position(rates[rateIndex]));
      elapsed += step;
      if (view === 'orbit') settling = Math.max(0, settling - step);
      if (elapsed >= duration()) {
        if (loop) elapsed %= duration();
        else {
          playing = false;
          elapsed = duration();
          syncButtons();
          reveal();
        }
      }
      t = Math.min(end, physical(elapsed));
    }
    if (view === 'follow') {
      world.aim(t);
      if (tracing && !playing) {
        // The scale hits its bottom stop after the tracking camera has
        // started to look up toward the next ball. Keep the chosen contact
        // visible above the timeline on narrow displays.
        const { selected } = selection(t);
        if (selected >= 0) {
          target.lerp(impacts[selected].point, 0.65);
          camera.lookAt(target);
        }
      }
      controls.target.copy(target);
    } else if (view === 'orbit') {
      // Move the camera and pivot together. OrbitControls keeps ownership
      // of direction and distance, even across the director's scene cuts.
      orbitFocus(tracks, t, pivot).addScaledVector(framing, MathUtils.smoothstep(settling, 0, 0.36));
      camera.position.sub(controls.target).add(pivot);
      controls.target.copy(pivot);
      target.copy(pivot);
    } else target.copy(controls.target);
    adjustCamera(now);
    // Compare both clocks before drawing the frame, which can block on the GPU.
    audio(playing, t);
    world.render(t, view !== 'follow' || tracing, 1 - MathUtils.smoothstep(opening, 0, 0.22));
    display();
    updateInspection();
    if (playing || dolly.moving || focusMove || opening > 0) emit();
    else cameraFrame = 0;
  }
  function reveal() {
    clearTimeout(hideTimer);
    ui.classList.toggle('hidden', manualHide);
    if (!playing || proof || manualHide || guide.open || hovering) return;
    hideTimer = window.setTimeout(() => {
      if (playing && !guide.open && !ui.querySelector(':focus-visible')) ui.classList.add('hidden');
    }, 3300);
  }
  function message(text: string) {
    hint.textContent = text;
    hint.hidden = false;
    clearTimeout(hintTimer);
    hintTimer = window.setTimeout(() => {
      hint.hidden = true;
    }, 2400);
  }
  function syncButtons() {
    const finished = t >= end || elapsed >= duration();
    const fixed = view === 'free' || view === 'wide';
    label(play, playing ? '일시정지' : finished ? '다시 재생' : fixed ? '추적 재생' : '재생', 'Space');
    hold.hidden = view === 'follow' || playing;
    icon(play, playing ? 'pause' : finished ? 'reset' : 'play');
    follow.setAttribute('aria-pressed', String(view === 'follow'));
    followText.textContent = view === 'orbit' ? '자동 구도' : '구슬 추적';
    label(follow, view === 'orbit' ? '자동 구도로 돌아가기' : '구슬 추적', 'F');
    wide.setAttribute('aria-pressed', String(view === 'wide'));
    loopButton.setAttribute('aria-pressed', String(loop));
    ui.dataset.playing = String(playing);
    ui.dataset.view = view;
    if (!playing && quality < 1) world.size();
  }
  function setTime(value: number) {
    t = MathUtils.clamp(value, 0, end);
    elapsed = screenTime(t);
    // Commit time, the scrubber and chapter buttons in the same interaction.
    if (!proof) display();
  }
  function resume(at = t, holdView = false) {
    if (view !== 'follow' && !holdView && !motion.matches)
      canvas.animate([{ opacity: 0.45 }, { opacity: 1 }], { duration: 255, easing: 'ease-out' });
    setTime(at >= end ? 0 : at);
    playing = true;
    if (!holdView) view = 'follow';
    manualHide = false;
    hint.hidden = true;
    world.size(quality, proof);
    syncButtons();
    resetClock();
    reveal();
  }
  function pause(explain = true) {
    if (!playing) return;
    playing = false;
    manualHide = false;
    syncButtons();
    resetClock();
    reveal();
    if (explain && view === 'follow')
      message(
        matchMedia('(pointer:coarse)').matches
          ? '한 손으로 회전 · 두 손으로 확대와 이동'
          : '드래그로 회전 · 휠로 확대 · 두 번 눌러 초점 이동',
      );
  }
  function seek(at: number, stop = true, retain = false) {
    if (stop) pause(false);
    setTime(at);
    hint.hidden = true;
    if (t >= end) playing = false;
    if (!retain || view === 'follow') {
      view = 'follow';
      world.aim(t);
      controls.target.copy(target);
    }
    syncButtons();
    resetClock();
    reveal();
  }
  function manual(fixed = false) {
    // Freezing the viewpoint is independent of freezing the clock.
    hint.hidden = true;
    interruptFocus();
    if (view === 'follow' || view === 'wide') {
      dolly.reset(controls.getDistance());
      opening = view === 'follow' && !tracing ? 0.22 : 0;
    }
    if (view === 'follow' && playing && !fixed) {
      framing.copy(target).sub(orbitFocus(tracks, t, pivot));
      settling = 0.36;
      view = 'orbit';
      if (orbitHint && !manualHide) {
        orbitHint = false;
        message(
          matchMedia('(pointer:coarse)').matches
            ? '구슬 추적 중 · 두 손가락으로 밀면 시점 고정'
            : '구슬 추적 중 · V 시점 고정 · F 자동 구도',
        );
      }
    } else if (fixed || view !== 'orbit') view = 'free';
    syncButtons();
    emit();
  }
  function inspect() {
    view = 'wide';
    hint.hidden = true;
    world.frameDesk();
    controls.target.copy(target);
    controls.update();
    syncButtons();
    emit();
  }
  function relocate() {
    view = 'follow';
    hint.hidden = true;
    world.aim(t);
    controls.target.copy(target);
    syncButtons();
    emit();
  }
  controls.addEventListener('change', () => {
    if (view === 'follow' || view === 'wide') return;
    // Let OrbitControls handle wheel units, trackpad, middle button and
    // pinch. Retain its direction but defer the radius to the next frames.
    const radius = controls.getDistance();
    if (Math.abs(radius - dolly.distance) > 1e-8) {
      dolly.request(radius);
      placeEye(dolly.distance);
    }
    // OrbitControls also pans around the midpoint during a pinch. Ignore
    // the small translation of asymmetric finger movements while tracking.
    if (view === 'orbit') {
      camera.position.sub(controls.target).add(target);
      controls.target.copy(target);
    }
    camera.position.sub(controls.target);
    controls.target.clamp(minTarget, maxTarget);
    camera.position.add(controls.target);
    target.copy(controls.target);
    emit();
  });
  const minTarget = new Vector3(-153, -45, -84),
    maxTarget = new Vector3(154, 173, 85);
  function toggle() {
    if (playing) pause();
    else resume(t, view === 'orbit' && t < end);
  }
  const screenPoint = new Vector3();
  function updateInspection() {
    const opened = tracing && !playing;
    if (!opened) {
      if (!inspection.hidden) inspection.hidden = true;
      if (!reticle.hidden) reticle.hidden = true;
      return;
    }
    inspection.hidden = false;
    reticle.hidden = true;
    const { before, after, selected, next } = selection(t),
      hit = impacts[next];
    beforeHit.disabled = before < 0;
    afterHit.disabled = after < 0;
    const step = pad(next + 1) + ' / ' + impacts.length + '　' + hit.title;
    el('impactName').textContent = (selected >= 0 ? '' : after < 0 ? '마지막 · ' : '다음 · ') + step;
    el('impactData').textContent = '장치 ' + hit.time.toFixed(3) + '초　접근 속도 ' + hit.speed.toFixed(1) + ' cm/s';
    if (selected < 0) return;
    // The contact belongs to the desk, not the HUD. Reproject after each
    // orbit, pan or change of lens, and hide it behind the viewer.
    screenPoint.copy(hit.point).project(camera);
    const { x, y, z } = screenPoint;
    if (!(z > 0 && z < 1 && Math.abs(x) < 1 && Math.abs(y) < 1)) return;
    reticle.style.left = 50 * (1 + x) + '%';
    reticle.style.top = 50 * (1 - y) + '%';
    reticle.hidden = false;
  }
  function showImpacts(on: boolean) {
    tracing = on;
    if (on) pause(false);
    world.paths.toggle(on);
    trace.setAttribute('aria-pressed', String(on));
    hint.hidden = true;
    manualHide = false;
    reveal();
    emit();
  }
  function chooseHit(direction: number) {
    if (!tracing) showImpacts(true);
    const { before, after, next } = selection(t);
    const index = direction < 0 ? before : direction > 0 ? after : next;
    if (index >= 0) seek(impacts[index].time, true, true);
  }
  trace.onclick = () => showImpacts(!tracing);
  beforeHit.onclick = () => chooseHit(-1);
  afterHit.onclick = () => chooseHit(1);
  goHit.onclick = () => chooseHit(0);
  function changeSpeed() {
    const r = rates[rateIndex];
    speed.textContent = r ? r + '×' : '자동 속도';
    label(speed, '재생 속도 ' + (r ? r + '배속' : '자동') + ' · 눌러서 바꾸기', 'S');
    elapsed = screenTime(t);
    progress.max = String(Math.round(duration() * 1000));
    el('marks').replaceChildren(
      ...scenes.slice(1).map(([s]) => {
        const mark = document.createElement('i');
        mark.style.left = (screenTime(s) / duration()) * 100 + '%';
        return mark;
      }),
    );
    lastSecond = -1;
    display();
    resetClock();
  }
  const buttons = scenes.map(([at, title], i) => {
    const b = document.createElement('button'),
      n = document.createElement('span');
    n.textContent = pad(i + 1);
    b.append(n, document.createTextNode(title));
    b.onclick = () => {
      guide.close();
      seek(at, false);
    };
    el('chapters').append(b);
    return b;
  });
  const openGuide = () => {
    if (guide.open) return;
    cancelGesture();
    guide.showModal();
    resetClock();
    reveal();
  };
  guide.addEventListener(
    'close',
    () => {
      resetClock();
      reveal();
    },
    options,
  );
  guide.addEventListener(
    'click',
    e => {
      if (e.target !== guide) return;
      const r = guide.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) guide.close();
    },
    options,
  );
  el('guide').onclick = openGuide;
  el('chapter').onclick = openGuide;
  el('reset').onclick = () => resume(0);
  play.onclick = toggle;
  speed.onclick = () => {
    rateIndex = (rateIndex + 1) % rates.length;
    changeSpeed();
  };
  el('prev').onclick = () => seek(scenes[Math.max(0, chapter(t) - 1)][0], false);
  el('next').onclick = () => seek(scenes[Math.min(scenes.length - 1, chapter(t) + 1)][0], false);
  wide.onclick = () => {
    if (view === 'wide') relocate();
    else inspect();
  };
  function pinView() {
    if (view !== 'wide') manual(true);
    if (!playing) resume(t, true);
  }
  hold.onclick = pinView;
  follow.onclick = relocate;
  loopButton.onclick = () => {
    loop = !loop;
    syncButtons();
    message(loop ? '반복 재생 켬' : '반복 재생 끔');
  };
  let withMusic = true;
  const syncSound = () => {
    const enabled = sound.getAttribute('aria-pressed') === 'true';
    icon(sound, enabled ? 'sound' : 'mute');
    label(sound, enabled ? '소리 끄기' : '소리 켜기', 'M');
    music.hidden = !enabled;
    music.setAttribute('aria-pressed', String(withMusic));
    icon(music, withMusic ? 'music' : 'noMusic');
    label(music, withMusic ? '배경음악 끄기' : '배경음악 켜기', 'B');
  };
  music.onclick = () => {
    withMusic = !!music.hidden || !withMusic;
    score.setMusic(withMusic);
    if (music.hidden) sound.click();
    syncSound();
    message(withMusic ? '배경음악과 효과음 재생' : '효과음만 재생');
  };
  const watch = new MutationObserver(syncSound);
  watch.observe(sound, { attributes: true, attributeFilter: ['aria-pressed'] });
  sound.addEventListener(
    'click',
    () => {
      syncSound();
      audio(playing, t);
    },
    options,
  );
  const fs = el('full');
  if (!document.fullscreenEnabled) fs.hidden = true;
  fs.onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch (cause) {
      console.warn('Fullscreen unavailable', cause);
      message('이 브라우저에서 전체 화면을 열 수 없습니다');
    }
  };
  document.addEventListener(
    'fullscreenchange',
    () => {
      icon(fs, document.fullscreenElement ? 'exit' : 'full');
      label(fs, document.fullscreenElement ? '전체 화면 종료' : '전체 화면', '');
    },
    options,
  );
  progress.onpointerdown = () => {
    pause(false);
    progress.focus({ preventScroll: true });
  };
  progress.oninput = () => seek(physical(progress.valueAsNumber * 0.001), true, true);
  strip.onpointermove = e => {
    const r = strip.getBoundingClientRect(),
      x = MathUtils.clamp(e.clientX - r.left, 0, r.width),
      ss = (x / r.width) * duration();
    tip.hidden = false;
    tip.style.left = MathUtils.clamp(x, 97, r.width - 97) + 'px';
    tip.textContent = format(ss) + ' · ' + scenes[chapter(physical(ss))][1];
  };
  strip.onpointerleave = () => {
    tip.hidden = true;
  };
  strip.onpointerup = () => {
    tip.hidden = true;
  };
  // OrbitControls records pointerdown immediately. Only a short, stationary
  // release is a tap. Wait out a second tap so focus never stops the score.
  const pressed = new Map<number, { x: number; y: number }>();
  let tap: { x: number; y: number; time: number; id: number; pan: boolean } | undefined;
  let lastTap: { x: number; y: number } | undefined;
  let pair: { x: number; y: number; span: number } | undefined;
  let tapTimer = 0;
  function cancelTap() {
    clearTimeout(tapTimer);
    lastTap = undefined;
    tap = undefined;
  }
  function cancelGesture() {
    cancelTap();
    pair = undefined;
    if (!pressed.size) return;
    // Discard interrupted drags in OrbitControls as well as the tap detector.
    controls.disconnect();
    for (const id of pressed.keys()) if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
    pressed.clear();
    controls.connect(canvas);
  }
  function fingers() {
    const [a, b] = pressed.values();
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, span: Math.hypot(a.x - b.x, a.y - b.y) };
  }
  canvas.addEventListener(
    'pointerdown',
    e => {
      if (offscreen()) return;
      interruptFocus();
      clearTimeout(tapTimer);
      pressed.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pressed.size === 1 && e.button === 0) {
        tap = {
          x: e.clientX,
          y: e.clientY,
          time: performance.now(),
          id: e.pointerId,
          pan: e.pointerType !== 'touch' && (e.shiftKey || e.ctrlKey || e.metaKey),
        };
      } else {
        cancelTap();
        if (pressed.size === 2) pair = fingers();
      }
      canvas.focus({ preventScroll: true });
    },
    { capture: true, signal },
  );
  canvas.addEventListener(
    'pointermove',
    e => {
      const p = pressed.get(e.pointerId);
      if (!p) return;
      p.x = e.clientX;
      p.y = e.clientY;
      if (tap && Math.hypot(tap.x - p.x, tap.y - p.y) < (e.pointerType === 'touch' ? 6 : 3)) {
        e.stopPropagation();
        return;
      }
      let pan = tap?.pan || e.buttons === 2;
      // Parallel fingers move off the subject. A changing span zooms in
      // place even when the two touch events arrive one at a time.
      if (pair && pressed.size === 2) {
        const now = fingers();
        pan = Math.hypot(now.x - pair.x, now.y - pair.y) > Math.max(8, Math.abs(now.span - pair.span) * 0.75);
      }
      cancelTap();
      if (view === 'follow' || view === 'wide' || (view === 'orbit' && pan)) manual(pan);
    },
    { capture: true, signal },
  );
  canvas.addEventListener(
    'wheel',
    e => {
      if (offscreen() || e.deltaY === 0) return;
      cancelTap();
      interruptFocus();
      if (view === 'follow' || view === 'wide') manual();
      if (!manualHide) reveal();
    },
    { capture: true, passive: true, signal },
  );
  canvas.addEventListener(
    'pointerup',
    e => {
      pressed.delete(e.pointerId);
      if (pair && pressed.size) {
        // Do not turn the trailing finger of a pinch into a fresh orbit.
        cancelGesture();
        return;
      }
      pair = undefined;
      if (!tap || tap.id !== e.pointerId) return;
      const { x, y, time } = tap;
      tap = undefined;
      if (performance.now() - time > 420 || Math.hypot(x - e.clientX, y - e.clientY) > 6) {
        cancelTap();
        return;
      }
      if (lastTap && Math.hypot(x - lastTap.x, y - lastTap.y) < 32) {
        cancelTap();
        const pos = world.pick(x, y);
        if (pos) {
          manual(true);
          const dir = camera.position.clone().sub(pos);
          const d = MathUtils.clamp(dir.length() * 0.64, 6.3, 84);
          const to = pos.clamp(minTarget, maxTarget);
          focusMove = {
            from: controls.target.clone(),
            to,
            eye: camera.position.clone(),
            end: to.clone().addScaledVector(dir.normalize(), d),
            time: 0,
          };
          emit();
        }
      } else {
        lastTap = { x, y };
        const running = playing;
        tapTimer = window.setTimeout(() => {
          lastTap = undefined;
          if (!offscreen() && !pressed.size && playing === running) toggle();
        }, 280);
      }
    },
    { capture: true, signal },
  );
  canvas.addEventListener('pointercancel', cancelGesture, { capture: true, signal });
  canvas.addEventListener(
    'lostpointercapture',
    e => {
      if (pressed.has(e.pointerId)) cancelGesture();
    },
    options,
  );
  window.addEventListener('blur', cancelGesture, options);
  ui.addEventListener('pointerdown', cancelGesture, { capture: true, signal });
  function revealUi() {
    manualHide = false;
    reveal();
  }
  window.addEventListener(
    'pointermove',
    () => {
      if (!manualHide) reveal();
    },
    options,
  );
  window.addEventListener(
    'pointerdown',
    () => {
      if (!manualHide) reveal();
    },
    options,
  );
  for (const b of ui.querySelectorAll('button, input')) {
    b.addEventListener(
      'pointerenter',
      () => {
        hovering = true;
        reveal();
      },
      options,
    );
    b.addEventListener(
      'pointerleave',
      () => {
        hovering = false;
        reveal();
      },
      options,
    );
  }
  ui.addEventListener('focusin', revealUi, options);
  const spherical = new Spherical(),
    direction = new Vector3();
  window.addEventListener(
    'keydown',
    e => {
      if (offscreen() || e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key.toLowerCase();
      cancelTap();
      if (k === 'h') {
        manualHide = !manualHide;
        reveal();
        return;
      }
      revealUi();
      if (e.key === 'Tab') return;
      if (e.target instanceof HTMLInputElement && (k.startsWith('arrow') || k === 'home' || k === 'end')) return;
      if (e.code === 'Space' && e.target instanceof HTMLButtonElement && e.target.matches(':focus-visible')) return;
      if (e.code === 'Space') {
        if (!e.repeat) toggle();
      } else if (k === 't') showImpacts(!tracing);
      else if (k === '[' || k === ']') chooseHit(k === '[' ? -1 : 1);
      else if (k === 'r') resume(0);
      else if (k === 'm') sound.click();
      else if (k === 'b') music.click();
      else if (k === 'l') loopButton.click();
      else if (k === 's') speed.click();
      else if (k === '?') openGuide();
      else if (k === 'o') wide.click();
      else if (k === 'v') {
        if (playing && (view === 'free' || view === 'wide')) relocate();
        else pinView();
      } else if (k === ',' || k === '.') {
        seek((Math.round(t * samples) + (k === ',' ? -1 : 1)) / samples, true, true);
        message('장치 시간 ' + t.toFixed(3) + '초');
      } else if (k === 'f' || k === 'escape') relocate();
      else if (k === 'home') seek(0);
      else if (k === 'end') seek(end);
      else if (k === 'arrowleft' || k === 'arrowright') {
        if (e.shiftKey) el(k === 'arrowleft' ? 'prev' : 'next').click();
        else seek(physical(MathUtils.clamp(elapsed + (k === 'arrowleft' ? -1 : 1), 0, duration())), true, true);
      } else if (['a', 'd', 'w', 'x', '+', '=', '-', 'arrowup', 'arrowdown'].includes(k)) {
        manual();
        spherical.setFromVector3(direction.copy(camera.position).sub(target));
        if (k === 'a' || k === 'd') spherical.theta += k === 'a' ? -0.12 : 0.12;
        else if (k === 'w' || k === 'x' || k.startsWith('arrow'))
          spherical.phi += k === 'w' || k === 'arrowup' ? -0.095 : 0.095;
        else dolly.request(spherical.radius * (k === '-' ? 1.19 : 1 / 1.19));
        camera.position.setFromSpherical(spherical.makeSafe()).add(target);
        controls.update();
        emit();
      } else return;
      e.preventDefault();
    },
    options,
  );
  function resize() {
    cancelGesture();
    world.size(playing ? quality : 1, proof);
    if (view === 'wide') {
      world.frameDesk();
      controls.target.copy(target);
      controls.update();
    }
    emit();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  document.addEventListener('visibilitychange', resetClock, options);
  document.addEventListener('study-visibility', resetClock, options);
  window.addEventListener(
    'pagehide',
    () => {
      away = true;
      resetClock();
    },
    options,
  );
  window.addEventListener(
    'pageshow',
    () => {
      away = false;
      resetClock();
    },
    options,
  );
  motion.addEventListener(
    'change',
    () => {
      if (motion.matches) pause(false);
    },
    options,
  );
  signal.addEventListener(
    'abort',
    () => {
      cancelAnimationFrame(pending);
      clearTimeout(hideTimer);
      clearTimeout(hintTimer);
      clearTimeout(tapTimer);
      observer.disconnect();
      watch.disconnect();
      controls.dispose();
      audio(false, t);
      world.dispose();
    },
    { once: true },
  );
  if (proof) {
    ui.hidden = true;
    Object.assign(window, {
      show: (at: number) => {
        setTime(at);
        playing = false;
        interruptFocus();
        cameraFrame = opening = 0;
        view = at < 0 ? 'wide' : 'follow';
        if (view === 'wide') world.frameDesk();
        else world.aim(t);
        controls.target.copy(target);
        return world.render(t, view !== 'follow');
      },
      audit: world,
    });
  } else ui.hidden = false;
  syncButtons();
  changeSpeed();
  resize();
  reveal();
}
