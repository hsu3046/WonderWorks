// SPDX-License-Identifier: GPL-3.0-only
import { flightShadows } from './shadows';
import { walking } from './stride';
import { compact, names, readProfile, remember, type Profile } from './preferences';
import { depart, arrive } from './transit';
import { fieldView } from './habitat';
import { file } from './files';
import * as T from 'three';
import { warm } from '../runtime/quality';
import { walkKeys, announce } from '../runtime/walk-keys';
import { footfalls } from './impact';
import { galleryAudio } from './sound';
import { splashes } from './river.ts';
import { plains } from './plains';
import { hall } from './hall';
import { mounts } from './mounts';
import { el, guide } from './guide';
import { Visitor, gestures } from './walk';
import { specimens } from './specimens';

async function main() {
  const params = new URLSearchParams(location.search);
  if (params.get('renderer') === 'recording') return failure(true);
  let outside = params.has('timeslip') || params.has('plains');
  let profile = readProfile(params);
  let fastMode = compact(profile);
  let traveling = true;
  depart(outside, params.has('night'));
  const gallery = new T.Scene(),
    field = new T.Scene();
  let scene = outside ? field : gallery;
  const camera = new T.PerspectiveCamera(57, 1, 0.054, 200);
  const renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  const canvas = renderer.domElement;
  canvas.tabIndex = -1;
  canvas.setAttribute('aria-label', '발굴관 3D 화면 · G 키로 전시 도감 열기');
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  el('scene').append(canvas);
  const audio = galleryAudio();
  const impact = footfalls(camera);
  const water = splashes(field);
  // Start only the requested space. Keep the first visit to the other
  // space cancellable, and reuse both worlds on subsequent visits.
  const indoorWings = flightShadows(),
    outdoorWings = flightShadows();
  const interior = () =>
    Promise.all([hall(gallery, indoorWings), mounts(gallery, audio.play, impact.land, indoorWings)] as const);
  const exterior = () =>
    Promise.all([
      plains(field, water, outdoorWings, fastMode),
      mounts(
        field,
        (cue, ...args) => {
          if (cue !== 'rattle' && cue !== 'scrape') audio.play(cue, ...args);
        },
        impact.land,
        outdoorWings,
        true,
        fastMode,
        water,
      ),
    ] as const);
  type Space = Awaited<ReturnType<typeof exterior | typeof interior>>;
  let indoors: Promise<Space> | undefined, outdoors: Promise<Space> | undefined;
  function space(open: boolean) {
    return open ? (outdoors ??= exterior()) : (indoors ??= interior());
  }
  let [light, museum] = await space(outside);
  light.setCompact(fastMode);
  let cancelTravel: (() => void) | undefined;
  function loadError(error: unknown) {
    console.error(error);
    announce('공간을 열 수 없습니다. 연결 상태를 확인한 뒤 다시 시도해 주세요.');
  }
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let shake = !reduce.matches;
  const visitor = new Visitor(museum.obstacles, outside);
  const stride = walking(visitor);
  visitor.enter();
  // Frame both approaching animals on a portrait display.
  const duelDistance = Math.max(6.6, (8.4 * innerHeight) / innerWidth);
  const viewpoints: Record<string, number[]> = {
    hide: innerWidth / innerHeight < 0.85 ? [-9.6, 52.1, -0.26, 0.124] : [-11.28, 49.64, -0.46, 0.146],
    tyrant: innerWidth / innerHeight < 0.85 ? [-4.3, 55.55, 0.275, 0.112] : [-5.54, 53.78, 0.165, 0.136],
    hunt: [-3.22, 55.7, -0.314, 0.104],
    frill: [7.51, 49.02, 0.42, 0.038],
    river: [-21, 7, 0.48, 0.013],
    plains: innerWidth / innerHeight < 0.85 ? [-5.22, 73.5, 0.257, 0.126] : [0.15, 76.1, 0.012, 0.077],
    groveEast: [37.2, 36, -1.76, 0.14],
    banner: [-15.7, 18, 0, 0.48],
    wires: [0, 23.15, Math.PI, 0.343],
    lights: [1.51, 28.1, -1.86, -0.88],
    sway: [-1.48, 7.24, -0.746, 0.168],
    hips: [15.14, -8.15, 2.21, 0.19],
    rex: [1.42, 48.9, 1.088, 0.164],
    grove: [4.84, -1.92, 0.954, 0.036],
    deck: [14.12, 23.76, 0.02, -0.43],
    rest: innerWidth / innerHeight < 0.85 ? [9.37, 16.05, 0.533, 0.302] : [9.37, 14.06, 0.52, 0.29],
    tracks: [-8.12, 42.71, -2.1, -0.58],
    prints: [11.14, 43.64, 1.68, -0.49],
    imprint: [10.12, 43.26, 1.731, -1.016],
    sand: [10.58, 0.76, 0.652, -0.176],
    steps: innerWidth / innerHeight < 0.85 ? [12.93, 4.21, 0.702, 0.098] : [11.97, 2.8, 0.922, 0.021],
    match: [-2.34, 33.25, Math.PI / 2, -0.165],
    gate: innerWidth / innerHeight < 0.85 ? [0, 39.1, Math.PI, 0.158] : [0, 45.6, Math.PI, 0.206],
    sign: [4.64, 6.02, Math.PI - 1.04, -0.352],
    close: [13.01, 6.15, 0.987, 0.56],
    trike: [8.62, 53.14, 0.05, -0.01],
    pachy: [duelDistance - 6.28, 33.25, Math.PI / 2, -Math.atan(0.87 / duelDistance)],
    raptor: [1.26, 28.7, -1.28, -0.217],
    galli: [-17.33, -6.65, 1.39, 0.017],
    compy: [4.18, 22.39, -0.367, -0.607],
    valley: [-1.54, 18.2, -0.261, 0.292],
    brachio: innerWidth / innerHeight < 0.85 ? [19.7, 6.33, 1.16, 0.373] : [18.76, 11.22, 0.768, 0.292],
    diplo: [-9.7, -40.6, -1.57, 0.094],
    tail: [0.2, -46.25, -1.57, 0.104],
    anky: innerWidth / innerHeight < 0.8 ? [-23.43, -15.08, -1.27, -0.064] : [-19.65, -15.85, -1.22, -0.105],
    aisle: [0, -28.8, 0, 0.068],
    pteranodon: [0, 42.5, -0.52, 0.66],
  };
  if (outside) {
    const portrait = innerWidth / innerHeight < 0.85;
    viewpoints.family = portrait ? [5.6, 76, -0.57, 0.01] : [12.5, 65.5, -0.42, 0.02];
    viewpoints.nursery = portrait ? [46, 82, -0.31, 0.015] : [52, 70, -0.07, 0.025];
    viewpoints.pteranodon = portrait ? [2, 82, -0.01, 0.39] : [4, 74, -0.06, 0.447];
    viewpoints.wade = portrait ? [-18.8, 2.9, 1.05, -0.04] : [-18.6, 1.8, 1.18, 0.01];
    viewpoints.giants = [-13, 10, -0.8, 0.32];
    viewpoints.drink = portrait ? [-30, 22, -0.62, 0.202] : [-13.5, 18, -0.016, 0.261];
    viewpoints.sip = [-22.7, -0.9, -2.98, -0.29];
    viewpoints.bend = portrait ? [-37, -51, -1.21, 0.054] : [-33, -54, -1.16, 0.092];
  }
  const preset = params.get('view') ?? (outside ? 'plains' : 'brachio');
  const view = viewpoints[preset];
  if (Array.isArray(view))
    [visitor.x, visitor.z, visitor.yaw, visitor.pitch] = outside ? fieldView(preset, view, specimens) : view;
  let target = Number(outside || params.has('night')),
    mix = target,
    elapsed = 0;
  let last = 0,
    frame = 0,
    shadowTime = -1;
  let ceiling = fastMode ? 0.76 : 1;
  let quality = ceiling,
    slow = 0,
    fastFrames = 0,
    waiting = false;
  const gl = renderer.getContext() as WebGL2RenderingContext;
  let lastHover = 0;
  const hover = el('hover'),
    ray = new T.Raycaster();
  const canRead = () => !traveling && !outside && !target && mix === 0;
  function pick(x: number, y: number, open: boolean) {
    if (!canRead() || panel.visible) return;
    if (!open && performance.now() - lastHover < 65) return;
    lastHover = performance.now();
    ray.setFromCamera(new T.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), camera);
    const hit = ray.intersectObjects(museum.targets, false)[0];
    canvas.style.cursor = hit ? 'pointer' : 'grab';
    hover.hidden = true;
    if (!hit) return;
    const i = hit.object.userData.exhibit;
    if (open) {
      // Restore focus to the scene when the native dialog closes, so the
      // space bar cannot activate the now-hidden close button.
      canvas.focus({ preventScroll: true });
      panel.read(i);
      return;
    }
    hover.textContent = specimens[i].name + '  ·  해설 읽기';
    hover.hidden = false;
    hover.style.left = Math.max(4, Math.min(innerWidth - hover.offsetWidth - 8, x + 16)) + 'px';
    hover.style.top = Math.max(8, y - 46) + 'px';
  }
  function notify() {
    if (!traveling && !frame && !waiting && !document.hidden) frame = requestAnimationFrame(draw);
  }
  const input = gestures(canvas, visitor, pick, notify);
  const stopWalking = () => {
    stride.stop();
    input.clear();
    visitor.stop();
    keys.release();
    hover.hidden = true;
  };
  const reset = () => {
    impact.clear();
    audio.mute(true);
    stopWalking();
    last = 0;
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
  };
  function toggleShake() {
    shake = !shake;
    panel.refreshShake();
    impact.clear();
    notify();
    return shake;
  }
  function startPosition() {
    stride.stop();
    visitor.enter();
    if (outside) [visitor.x, visitor.z, visitor.yaw, visitor.pitch] = viewpoints.plains;
  }
  const panel = guide(
    () => {
      startPosition();
      shadowTime = -1;
      notify();
    },
    stopWalking,
    notify,
    visitor,
    canRead,
    { profile: () => profile, current: () => fastMode, apply: applyProfile },
    { enabled: () => shake, toggle: toggleShake },
  );
  const keys = walkKeys({
    play: () => {},
    ready: () => !traveling && !panel.visible,
    begin: notify,
    fast: '빠른 걸음',
    steady: '보통 걸음',
    aim: { tap: 0.007, slow: 0.28, fast: 1.9, wait: 0.035, rise: 0.22, nod: 0.73 },
  });
  let applying = false;
  function qualityLabel() {
    document.body.dataset.quality = fastMode ? 'fast' : 'full';
    document.body.dataset.profile = profile;
    el('settings').title = '설정 (H) · ' + names[profile];
  }
  qualityLabel();
  async function applyProfile(next: Profile) {
    if (applying || traveling) throw new Error('Busy');
    applying = true;
    (el('settings') as HTMLButtonElement).disabled = true;
    try {
      const lower = compact(next);
      if (lower !== fastMode) {
        // Swap only skin buffers. The active scene, pose, clock and music remain live.
        if (outdoors) {
          const [lighting, animals] = await outdoors;
          await animals.setCompact(lower);
          lighting.setCompact(lower);
        }
        if (indoors) (await indoors)[0].setCompact(lower);
        fastMode = lower;
        ceiling = lower ? 0.76 : 1;
        quality = ceiling;
        slow = fastFrames = 0;
        shadowTime = -1;
        fit();
      }
      const changed = profile !== next;
      profile = next;
      qualityLabel();
      const persisted = remember(next);
      if (changed) announce('화질 · ' + names[next] + (persisted ? '' : ' (이번 접속에만 적용)'));
      notify();
    } finally {
      applying = false;
      (el('settings') as HTMLButtonElement).disabled = false;
    }
  }
  let capturing = false;
  function capture() {
    if (traveling || panel.visible || capturing || gl.isContextLost()) return;
    capturing = true;
    const name =
      'Fossil-Valley-' +
      (outside ? 'timeslip' : target ? 'night' : 'day') +
      '-' +
      new Date().toISOString().replace(/[:.]/g, '-') +
      '.png';
    // Render once right before readback so a stationary daytime view is
    // captured too, without keeping a second drawing buffer every frame.
    try {
      renderer.render(scene, camera);
      // Alpha-to-coverage leaves retain fractional alpha in WebGL. Flatten
      // it against the gallery backdrop so exported edges match the screen.
      const shot = document.createElement('canvas');
      shot.width = canvas.width;
      shot.height = canvas.height;
      const paint = shot.getContext('2d', { alpha: false });
      if (!paint) throw new Error('2D canvas unavailable');
      paint.fillStyle = getComputedStyle(document.documentElement).backgroundColor;
      paint.fillRect(0, 0, shot.width, shot.height);
      paint.drawImage(canvas, 0, 0);
      shot.toBlob((blob) => {
        capturing = false;
        if (!blob) return announce('화면 캡처에 실패했습니다');
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = name;
        document.body.append(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(link.href), 30000);
        announce('화면 캡처 · PNG');
      }, 'image/png');
    } catch {
      capturing = false;
      announce('화면 캡처에 실패했습니다');
    }
  }
  const saved = new Map<
    boolean,
    { x: number; z: number; yaw: number; pitch: number; time: number; level: number; destination: number }
  >();
  const compare = el('compareRex');
  const toneStudy = preset === 'hide';
  const choices = toneStudy ? ['원래 명암', '부드러운 명암'] : ['기존 모델', 'Tripo 모델'];
  compare.title = toneStudy ? '티라노사우루스 명암 전환 (T)' : '티라노사우루스 모델 전환 (T)';
  compare.setAttribute('aria-label', '티라노사우루스 ' + choices[1]);
  function compareLabel(active: boolean) {
    compare.setAttribute('aria-pressed', String(active));
    compare.querySelector('span')!.textContent = choices[Number(active)];
  }
  compareLabel(!params.has(toneStudy ? 'original' : 'classic'));
  function toggleRex() {
    if (!outside || panel.visible) return;
    if (!museum.toggleRex) return announce('기존 티라노사우루스 모델만 열렸습니다');
    const detailed = museum.toggleRex();
    compareLabel(detailed);
    announce('티라노사우루스 · ' + choices[Number(detailed)]);
    hover.hidden = true;
    shadowTime = -1;
    notify();
  }
  compare.onclick = (e) => {
    toggleRex();
    if (e.detail) canvas.focus({ preventScroll: true });
  };
  function modeUI() {
    compare.hidden = !outside || !museum.toggleRex || (!toneStudy && preset !== 'tyrant');
    document.body.dataset.mode = outside ? 'plains' : target ? 'night' : 'day';
    const title = outside ? '타임슬립' : target ? '깨어난 밤' : '공룡 발굴관';
    audio.musicMode(document.body.dataset.mode);
    document.title = title + ' · Fossil Valley';
    document.querySelector('h1')!.textContent = title;
    el('scene').setAttribute('aria-label', '1인칭 ' + title);
    const read = canRead();
    canvas.setAttribute('aria-label', title + ' 3D 화면' + (read ? ' · G 키로 전시 도감 열기' : ''));
    const catalog = el('catalog') as HTMLButtonElement;
    catalog.hidden = catalog.disabled = !read;
    if (!read) {
      hover.hidden = true;
      canvas.style.cursor = 'grab';
    }
    for (const name of ['day', 'night', 'plains'])
      el(name).setAttribute('aria-pressed', String(document.body.dataset.mode === name));
    camera.far = outside ? 460 : 200;
    camera.updateProjectionMatrix();
  }
  async function finishTravel() {
    await arrive();
    traveling = false;
    modeUI();
    audio.mute(document.hidden);
    last = 0;
    notify();
  }
  async function switchWorld(open: boolean, hour?: number) {
    if (traveling || panel.visible || applying) return;
    if (open === outside) {
      if (hour !== undefined) setTime(hour);
      return;
    }
    const first = open ? !outdoors : !indoors;
    traveling = true;
    reset();
    depart(open, !!hour, !open);
    modeUI();
    const canceled = new Promise<undefined>((resolve) => {
      cancelTravel = () => resolve(undefined);
    });
    const loading = space(open).catch((error: unknown) => {
      if (open) outdoors = undefined;
      else indoors = undefined;
      throw error;
    });
    let next: Space | undefined;
    try {
      next = await Promise.race([loading, canceled]);
    } catch (error) {
      await finishTravel();
      loadError(error);
      return;
    } finally {
      cancelTravel = undefined;
    }
    if (!next) return finishTravel();
    const { x, z, yaw, pitch } = visitor;
    saved.set(outside, { x, z, yaw, pitch, time: elapsed, level: mix, destination: target });
    outside = open;
    scene = outside ? field : gallery;
    [light, museum] = next;
    light.setCompact(fastMode);
    visitor.obstacles = museum.obstacles;
    visitor.outdoor = outside;
    const memory = saved.get(open);
    if (memory) {
      [visitor.x, visitor.z, visitor.yaw, visitor.pitch] = [memory.x, memory.z, memory.yaw, memory.pitch];
    } else if (outside) startPosition();
    else [visitor.x, visitor.z, visitor.yaw, visitor.pitch] = viewpoints.brachio;
    target = memory?.destination ?? Number(open);
    mix = memory?.level ?? target;
    elapsed = memory?.time ?? 0;
    shadowTime = -1;
    canvas.style.cursor = 'grab';
    if (hour !== undefined) setTime(hour);
    else modeUI();
    try {
      compose();
      if (first) await warm(renderer, scene, camera, null);
      else renderer.render(scene, camera);
      await finishTravel();
    } catch (error) {
      console.error(error);
      failure();
    }
  }
  function changeTime(value: number) {
    void switchWorld(false, value);
  }
  function setTime(value: number) {
    target = value;
    if (reduce.matches) {
      mix = target;
      if (!target) elapsed = 0;
    }
    modeUI();
    shadowTime = -1;
    notify();
  }
  // Pointer actions return control to the gallery. Keyboard users retain
  // normal tab focus and Space activation on the toolbar.
  document.querySelector('nav')!.addEventListener('click', (e) => {
    if (e.detail && !panel.visible) canvas.focus({ preventScroll: true });
  });
  el('plains').onclick = () => switchWorld(true);
  el('day').onclick = () => changeTime(0);
  el('night').onclick = () => changeTime(1);
  el('capture').onclick = capture;
  window.addEventListener('keydown', (e) => {
    if (e.altKey || e.metaKey || e.ctrlKey || e.repeat) return;
    if (traveling) {
      if (e.code === 'Escape' || e.code === 'KeyP') cancelTravel?.();
      return;
    }
    if (panel.visible) {
      if (e.code === 'KeyV' && document.querySelector('dialog[open] #vibration')) toggleShake();
      return;
    }
    if (e.code === 'KeyV') announce(toggleShake() ? '발걸음 진동 켜짐' : '발걸음 진동 꺼짐');
    if (e.code === 'KeyG' && canRead()) panel.list();
    if (!applying && (e.key === '?' || e.code === 'KeyH')) panel.settings();
    if (e.code === 'KeyC') capture();
    if (e.code === 'KeyT') toggleRex();
    if (e.code === 'KeyP') switchWorld(!outside);
    if (e.code === 'KeyN') changeTime(outside ? 1 : 1 - target);
    if (e.code === 'KeyR') {
      impact.clear();
      startPosition();
      shadowTime = -1;
      notify();
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) reset();
    else {
      audio.mute(traveling);
      notify();
    }
  });
  window.addEventListener('blur', () => {
    input.clear();
    visitor.stop();
  });
  reduce.addEventListener('change', () => {
    shake = !reduce.matches;
    panel.refreshShake();
    impact.clear();
    notify();
  });
  function fit() {
    const aspect = innerWidth / innerHeight;
    camera.aspect = aspect;
    camera.fov = T.MathUtils.clamp((2 * Math.atan(1.58 / aspect / 2) * 180) / Math.PI, 54, 81);
    camera.updateProjectionMatrix();
    const budget = innerWidth <= 650 ? 790_000 : 1_620_000;
    const ratio = quality * Math.min(devicePixelRatio, Math.sqrt(budget / (innerHeight * innerWidth)));
    renderer.setDrawingBufferSize(innerWidth, innerHeight, ratio);
  }
  function compose() {
    const key = light.key;
    camera.position.set(visitor.x, 1.63, visitor.z);
    camera.rotation.set(visitor.pitch, visitor.yaw, 0, 'YXZ');
    const n = T.MathUtils.smoothstep(mix, 0, 1);
    light.update(elapsed, n, camera);
    const life = T.MathUtils.smoothstep(n, 0.19, 1);
    if (!mix) elapsed = 0;
    if (mix > 0 && mix < 1) renderer.shadowMap.needsUpdate = true;
    audio.listen(visitor.x, visitor.z, visitor.yaw, life);
    // At dawn, fade through the dark while the mounts reset. Never interpolate
    // a walking animal backwards across the floor to its daytime position.
    const docking = elapsed > 0 && mix < 1;
    const blackout = docking && mix <= 0.54;
    const dim = docking ? T.MathUtils.smoothstep(Math.abs(mix - 0.54), 0.02, 0.31) : 1;
    canvas.style.opacity = dim === 1 ? '' : String(dim);
    museum.update(blackout ? 0 : elapsed, docking ? (blackout ? 0 : 1) : life, camera, n, ceiling);
    if (life > 0 && !blackout) {
      visitor.keepClear();
      camera.position.set(visitor.x, 1.63, visitor.z);
    }
    if (shake) stride.apply(camera);
    if (shake && mix === 1 && target) impact.apply(elapsed);
    else impact.clear();
    const center = Math.round(visitor.z / 3) * 3;
    const east = Math.round(visitor.x / 3) * 3;
    const shadowInterval = quality < 0.8 ? 0.12 : 0.075;
    if (
      key.target.position.x !== east ||
      key.target.position.z !== center ||
      shadowTime < 0 ||
      (mix > 0 && elapsed - shadowTime > shadowInterval) ||
      (!mix && shadowTime > 0)
    ) {
      key.target.position.x = east;
      key.position.x = east - (outside ? 28 : 16);
      key.target.position.z = center;
      key.position.z = center + 9;
      renderer.shadowMap.needsUpdate = true;
      shadowTime = mix ? elapsed : 0;
    }
    (outside ? outdoorWings : indoorWings).draw(renderer, key, camera);
  }
  function movingView() {
    return !!(mix || target);
  }
  function draw(now: number) {
    frame = 0;
    if (traveling || document.hidden) return;
    const gap = last ? (now - last) / 1000 : 0.016;
    const dt = Math.min(0.14, gap);
    // Judge sustained movement, not the first frame after a pause.
    // Recover resolution gradually and never resize on every frame.
    const animate = movingView();
    if (animate && last && gap > 0.032) slow += gap > 0.065 ? 2 : 1;
    else slow = Math.max(0, slow - 1);
    fastFrames = animate && gap < 0.021 ? fastFrames + 1 : 0;
    const previous = quality;
    if (!animate) quality = ceiling;
    else if (slow >= 12 && quality > (fastMode ? 0.56 : 0.73)) {
      quality = Math.max(fastMode ? 0.56 : 0.73, quality - 0.065);
      slow = 0;
    } else if (fastFrames >= 150 && quality < ceiling) {
      quality = Math.min(ceiling, quality + 0.075);
      fastFrames = 0;
    }
    if (previous !== quality) {
      fit();
      shadowTime = -1;
    }
    last = now;
    const [yaw, pitch] = keys.look(dt);
    const side = keys.side + input.side,
      ahead = keys.ahead + input.ahead;
    const moving = !!(yaw || pitch || side || ahead || Math.hypot(visitor.vx, visitor.vz) > 0.012);
    const startX = visitor.x,
      startZ = visitor.z;
    if (moving) {
      visitor.turn(yaw, pitch);
      visitor.step(dt, side, ahead, keys.fast);
      hover.hidden = true;
    }
    const settling = stride.tick(side || ahead ? Math.hypot(visitor.x - startX, visitor.z - startZ) : 0, dt);
    if (movingView()) {
      if (target && mix === 1) elapsed += dt;
      const fade = Math.min(1, gap) / 2.3;
      mix += T.MathUtils.clamp(target - mix, -fade, fade);
      if (!mix && el('catalog').hidden) modeUI();
    }
    compose();
    renderer.render(scene, camera);
    if (movingView() || moving || settling || (quality < ceiling && mix === 0)) {
      // The daylight mount is completely still between inputs.
      // Avoid a queue of obsolete frames while a software renderer catches up.
      if (gap > 0.1 && slow > 1) {
        const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        if (fence) {
          gl.flush();
          waiting = true;
          function check() {
            if (!gl.isContextLost() && gl.getSyncParameter(fence!, gl.SYNC_STATUS) !== gl.SIGNALED) {
              setTimeout(check, 18);
              return;
            }
            gl.deleteSync(fence);
            waiting = false;
            if (!gl.isContextLost()) notify();
          }
          setTimeout(check, 18);
          return;
        }
      }
      frame = requestAnimationFrame(draw);
    } else last = 0;
  }
  modeUI();
  fit();
  if (outside && preset === 'wade') elapsed = 2.7;
  if (outside && preset === 'drink') elapsed = 31.5;
  if (outside && preset === 'sip') elapsed = 34.85;
  if (outside && preset === 'bend') elapsed = 126.6;
  // The close-up links start partway through the night. Replay the actual
  // contacts without rendering or playing sound so footprints match the feet.
  if (target && ['rest', 'tracks', 'prints', 'imprint'].includes(preset)) {
    elapsed = preset === 'rest' ? 10.5 : preset === 'tracks' ? 8.5 : 10;
    for (let i = 0; i < elapsed * 12; i++) museum.update(i / 12, 1, camera);
    impact.clear();
  }
  compose();
  await warm(renderer, scene, camera);
  window.addEventListener('resize', () => {
    fit();
    notify();
  });
  canvas.addEventListener('webglcontextlost', () => {
    reset();
    audio.stop();
    failure();
  });
  canvas.addEventListener('webglcontextrestored', () => location.reload());
  await finishTravel();
  document.body.dataset.ready = 'yes';
  if (el('sound').getAttribute('aria-pressed') !== 'true') announce('화면을 누르면 음악과 효과음이 켜집니다');
}
function failure(recordingOnly = false) {
  el('load').hidden = false;
  el('load').replaceChildren();
  el('load').classList.add('fallback');
  const video = document.createElement('video'),
    message = document.createElement('p'),
    retry = document.createElement('button');
  message.innerText = recordingOnly
    ? '공룡 발굴관 · 관람 영상'
    : '실시간 3D 전시를 열 수 없어 녹화 영상을 표시합니다.\n직접 둘러보려면 WebGL 2 지원과 파일 로딩 상태를 확인해 주세요.';
  video.controls = true;
  video.playsInline = true;
  video.muted = false;
  video.poster = file('entrance.jpg');
  video.src = file('walkthrough.mp4');
  retry.textContent = '3D 전시 다시 열기';
  retry.onclick = () => {
    const url = new URL(location.href);
    url.searchParams.delete('renderer');
    location.assign(url.href);
  };
  el('load').append(message, video, retry);
}
main().catch((e) => {
  console.error(e);
  failure();
});
