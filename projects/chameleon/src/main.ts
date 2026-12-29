// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Main simulation orchestrator: Three.js WebGL 2 + EffectComposer MSAA + UnrealBloom,
// four shifting habitats, Seek (hidden-object) and Observe (macro study) modes,
// touch/pointer/keyboard controls, and Wonderworks sound & visibility lifecycle.
import {
  ACESFilmicToneMapping,
  Color,
  DirectionalLight,
  FogExp2,
  HemisphereLight,
  MathUtils,
  PCFShadowMap,
  PerspectiveCamera,
  EquirectangularReflectionMapping,
  Raycaster,
  Scene,
  SRGBColorSpace,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import {ViewPan} from './navigation.ts';
import {Observation} from './observation.ts';
import {HidePlanner, walkDestination} from './perches.ts';
import {createLens} from './lens.ts';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {smoothEdges, warm} from '../runtime/quality.ts';
import {createSound} from '../runtime/sound.ts';
import {BIOME_ORDER, BIOMES, type BiomeId} from './biomes.ts';
import {ChameleonRig} from './chameleon.ts';
import {buildHabitat, loadFloraKit, type HabitatInstance} from './habitat.ts';
import {InsectSystem} from './insects.ts';
import {compose, type SoundState} from './sound.ts';
import {createNaturalTextures} from './textures.ts';

type Mode = 'seek' | 'observe';

interface OrbitState {
  yaw: number;
  pitch: number;
  distance: number;
  targetYaw: number;
  targetPitch: number;
  targetDistance: number;
  focus: Vector3;
  targetFocus: Vector3;
}

function byId<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw Error(`Missing required element #${id}`);
  return el as T;
}

function formatClock(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(whole / 60);
  const secs = whole % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

async function boot(): Promise<void> {
  const canvas = byId<HTMLCanvasElement>('canvas');
  const loadingEl = byId<HTMLElement>('loading');
  const loadText = byId<HTMLElement>('load-text');
  const hudEl = byId<HTMLElement>('hud');
  const rippleLayer = byId<HTMLElement>('ripple-layer');
  const compassHint = byId<HTMLElement>('compass-hint');
  const toastEl = byId<HTMLElement>('toast');

  const biomeLocationEl = byId<HTMLElement>('biome-location');
  const biomeNameEl = byId<HTMLElement>('biome-name');
  const modeSeekBtn = byId<HTMLButtonElement>('mode-seek');
  const modeObserveBtn = byId<HTMLButtonElement>('mode-observe');
  const pauseBtn = byId<HTMLButtonElement>('pause');
  const soundBtn = byId<HTMLButtonElement>('sound');
  const photoBtn = byId<HTMLButtonElement>('photo');
  const guideBtn = byId<HTMLButtonElement>('guide-btn');
  const galleryGuide = document.querySelector<HTMLDialogElement>('#ww-guide');
  const guideDialog = byId<HTMLDialogElement>('chameleon-guide');
  const guideCloseBtn = byId<HTMLButtonElement>('guide-close');
  const fullscreenBtn = byId<HTMLButtonElement>('fullscreen');

  const seekPanel = byId<HTMLElement>('seek-panel');
  const observationData = byId<HTMLElement>('observation-data');
  const hudFoundEl = byId<HTMLElement>('hud-found');
  const hudClockEl = byId<HTMLElement>('hud-clock');
  const hudCamoEl = byId<HTMLElement>('hud-camo');

  const obsCamoEl = byId<HTMLElement>('obs-camo');
  const obsSurfaceEl = byId<HTMLElement>('obs-surface');
  const obsEyesEl = byId<HTMLElement>('obs-eyes');
  const foundCard = byId<HTMLElement>('found-card');
  const foundTitle = byId<HTMLElement>('found-title');
  const statTime = byId<HTMLElement>('stat-time');
  const statCamo = byId<HTMLElement>('stat-camo');
  const statStreak = byId<HTMLElement>('stat-streak');
  const nextPerchBtn = byId<HTMLButtonElement>('next-perch');
  const nextBiomeBtn = byId<HTMLButtonElement>('next-biome');
  const inspectFoundBtn = byId<HTMLButtonElement>('inspect-found');

  const diffNaturalBtn = byId<HTMLButtonElement>('diff-natural');
  const diffMasterBtn = byId<HTMLButtonElement>('diff-master');
  const musicSlider = byId<HTMLInputElement>('music-slider');
  const musicRead = byId<HTMLElement>('music-read');
  musicSlider.addEventListener('input', () => {
    musicRead.textContent = musicSlider.value + '%';
  });
  const speedSlider = byId<HTMLInputElement>('speed-slider');
  const speedRead = byId<HTMLElement>('speed-read');
  const driftToggle = byId<HTMLButtonElement>('drift-toggle');
  const biomeButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-biome]'));

  // 1. WebGL 2 context & Renderer
  const gallery = document.body.dataset.wwWork === 'chameleon';
  const recording = gallery && new URLSearchParams(location.search).get('renderer') === 'recording';
  const gl = recording
    ? null
    : canvas.getContext('webgl2', {
        alpha: false,
        antialias: false,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: false,
      });
  if (gallery && !gl) {
    document.body.dataset.wwMode = 'recording';
    const video = document.createElement('video');
    video.controls = video.playsInline = video.muted = true;
    video.poster = '/media/previews/chameleon.jpg';
    video.src = '/media/previews/chameleon.mp4';
    const label = document.createElement('p');
    const language = document.getElementById('ww-signature')?.lang;
    label.textContent =
      language === 'ko'
        ? '녹화 미리보기 · 직접 조작하려면 WebGL 2가 필요합니다.'
        : language === 'ja'
          ? '録画プレビュー · 操作には WebGL 2 が必要です。'
          : 'Recorded preview · Live controls require WebGL 2.';
    video.onerror = () => {
      label.textContent = 'Could not load the recording. Reload to retry.';
    };
    byId('scene').replaceChildren(video, label);
    loadingEl.hidden = true;
    return;
  }
  if (!gl) {
    loadingEl.classList.add('error');
    loadText.textContent = 'WebGL 2 is unavailable in this browser. Real-time chameleon camouflage requires WebGL 2.';
    return;
  }

  const renderer = new WebGLRenderer({canvas, context: gl, antialias: false});
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;

  const scene = new Scene();
  const camera = new PerspectiveCamera(34, Math.max(1, window.innerWidth) / Math.max(1, window.innerHeight), 0.035, 90);

  // Lighting rig (dynamically re-tuned per biome)
  const sunLight = new DirectionalLight(0xfff0c8, 3.1);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 2;
  sunLight.shadow.camera.far = 26;
  const shadowSpan = 5.4;
  sunLight.shadow.camera.left = -shadowSpan;
  sunLight.shadow.camera.right = shadowSpan;
  sunLight.shadow.camera.top = shadowSpan;
  sunLight.shadow.camera.bottom = -shadowSpan;
  sunLight.shadow.bias = -0.00008;
  sunLight.shadow.normalBias = 0.0016;
  sunLight.shadow.radius = 2.1;
  scene.add(sunLight, sunLight.target);

  const fillLight = new DirectionalLight(0x62a882, 0.9);
  fillLight.position.set(-6, 3, 7);
  scene.add(fillLight);

  const rimLight = new DirectionalLight(0xb6e896, 1.35);
  rimLight.position.set(4, 5, -8);
  scene.add(rimLight);

  const hemiLight = new HemisphereLight(0x89c49e, 0x26341f, 1.05);
  scene.add(hemiLight);

  // Post-processing with Wonderworks smoothEdges (MSAA on composer scene buffer)
  const composer = new EffectComposer(renderer);
  const renderPass = new RenderPass(scene, camera);
  const bloomPass = new UnrealBloomPass(new Vector2(window.innerWidth, window.innerHeight), 0.24, 0.45, 0.82);
  const outputPass = new OutputPass();
  composer.addPass(renderPass);
  const lens = createLens(composer, camera);
  composer.addPass(lens);
  composer.addPass(bloomPass);
  composer.addPass(outputPass);
  smoothEdges(composer);

  // 2. Load Blender-sculpted Flora Kit & 38-bone Rigged Veiled Chameleon GLB in parallel
  loadText.textContent = 'Loading sculpted Veiled Chameleon and botanical diorama…';
  const [textures, flora] = await Promise.all([createNaturalTextures(), loadFloraKit('./flora.glb')]);
  let currentBiomeId: BiomeId = 'rainforest';
  let habitat: HabitatInstance = buildHabitat(BIOMES[currentBiomeId], textures, flora);
  scene.add(habitat.root);

  const hides = new HidePlanner();
  const chameleon = await ChameleonRig.load(habitat.perches[0]!, './chameleon.glb');
  scene.add(chameleon.root);

  const insects = new InsectSystem(BIOMES[currentBiomeId], 8);
  scene.add(insects.root);

  function applyBiomeLighting(biomeId: BiomeId): void {
    const b = BIOMES[biomeId];
    scene.background = new Color(b.fogColor);
    scene.fog = new FogExp2(b.fogColor, b.fogDensity);
    const sky = textures.skies[biomeId];
    sky.mapping = EquirectangularReflectionMapping;
    scene.environment = sky;
    scene.environmentIntensity = biomeId === 'conservatory' ? 0.19 : 0.52;
    sunLight.color.setHex(b.sunColor);
    sunLight.intensity = b.sunIntensity;
    sunLight.position.set(b.sunPosition[0], b.sunPosition[1], b.sunPosition[2]);
    fillLight.color.setHex(b.fillColor);
    fillLight.intensity = b.fillIntensity * 0.84;
    rimLight.color.setHex(b.rimColor);
    rimLight.intensity = b.rimIntensity * 1.08;
    hemiLight.color.setHex(b.hemiSky);
    hemiLight.groundColor.setHex(b.hemiGround);
    hemiLight.intensity = b.hemiIntensity;
    renderer.toneMappingExposure = b.exposure;
    bloomPass.strength = b.bloomStrength * 0.46;
    bloomPass.threshold = b.bloomThreshold;

    biomeLocationEl.textContent = b.location;
    biomeNameEl.textContent = b.name;
    for (const btn of biomeButtons) {
      btn.setAttribute('aria-pressed', String(btn.dataset.biome === biomeId));
    }
  }
  applyBiomeLighting(currentBiomeId);

  // 3. Simulation State & Camera Orbit
  const motionQuery = matchMedia('(prefers-reduced-motion: reduce)');
  let reducedMotion = motionQuery.matches;
  let manualPaused = false;
  let invalidate = true;
  let wideYaw = 0.14;
  let widePitch = 0.08;
  let mode: Mode = 'observe';
  let foundThisRound = false;
  let foundTotal = 0;
  let streak = 0;
  let roundSeconds = 0;
  let simTime = 0;
  let speedScale = 1;
  let autoDrift = !reducedMotion;
  let hintLevel = 0;
  let compassTimer = 0;
  let nextAutoLure = 11;
  let mealTimer = 0;
  const mealPosition = new Vector3();
  let toastTimer = 0;

  // Counters for Web Audio foley transitions
  let rustleCounter = 0;
  let lureCounter = 0;
  let camoWaveCounter = 0;

  const observation = new Observation(chameleon, {
    feed: offerPrey,
    walk(t) {
      const state = chameleon.getTelemetry();
      if (state.walking || state.tonguePhase !== 'idle') return;
      const next = walkDestination(habitat.perches, chameleon.getPerch(), t);
      if (!next) return;
      mealTimer = 0;
      chameleon.walkToPerch(next);
      camoWaveCounter++;
    },
    display() {
      const state = chameleon.getTelemetry();
      if (state.tonguePhase !== 'idle' || state.excitementPct > 70) return;
      chameleon.triggerStartle(0.96);
      camoWaveCounter++;
    },
    brush(point) {
      chameleon.brush(point);
      camoWaveCounter++;
    },
  });

  function cancelObservation() {
    observation.reset();
    canvas.removeAttribute('data-interactive');
  }

  const pan = new ViewPan();
  const orbit: OrbitState = {
    yaw: 0.55,
    pitch: 0.24,
    distance: 6.4,
    targetYaw: 0.55,
    targetPitch: 0.24,
    targetDistance: 6.4,
    focus: new Vector3(0, 0.15, 0),
    targetFocus: new Vector3(0, 0.15, 0),
  };

  function showToast(msg: string, seconds = 2.6): void {
    toastEl.textContent = msg;
    toastEl.hidden = false;
    toastTimer = seconds;
  }

  function spawnRipple(x: number, y: number, hit: boolean): void {
    const ring = document.createElement('span');
    ring.className = hit ? 'tap-ripple hit' : 'tap-ripple';
    ring.style.left = `${x}px`;
    ring.style.top = `${y}px`;
    rippleLayer.appendChild(ring);
    window.setTimeout(() => ring.remove(), 660);
  }

  function frameWideView(): void {
    pan.reset();
    orbit.targetFocus.set(0, 0.15, 0);
    orbit.targetDistance = wideDistance();
    orbit.targetPitch = widePitch;
    orbit.targetYaw = wideYaw;
  }

  function wideDistance() {
    return Math.max(6.8, 9.8 / Math.max(1, camera.aspect));
  }

  function portraitDistance() {
    return Math.max(1.43, 1.79 / Math.max(1, camera.aspect));
  }

  const faceFocus = new Vector3();
  function portraitFocus(out: Vector3, distance: number) {
    const zoom = 1 - MathUtils.smoothstep(distance / portraitDistance(), 0.31, 0.86);
    chameleon.getWorldCenter(out).lerp(chameleon.getFace(faceFocus), zoom);
    out.y -= 0.017;
    if (mealTimer > 0) {
      const blend = MathUtils.smoothstep(mealTimer, 0, 0.8);
      out.lerp(mealPosition, 0.31 * blend);
    }
    return out;
  }

  function frameChameleonClose(): void {
    pan.reset();
    orbit.targetDistance = portraitDistance();
    portraitFocus(orbit.targetFocus, orbit.targetDistance);
    const forward = new Vector3(0, 0, 1).applyQuaternion(chameleon.root.quaternion);
    const yaw = Math.atan2(forward.x, forward.z) + 1.355;
    orbit.targetYaw = orbit.yaw + Math.atan2(Math.sin(yaw - orbit.yaw), Math.cos(yaw - orbit.yaw));
    orbit.targetPitch = 0.115;
  }

  function setMode(next: Mode): void {
    mealTimer = 0;
    mode = next;
    document.body.dataset.mode = next;
    modeSeekBtn.setAttribute('aria-pressed', String(next === 'seek'));
    modeObserveBtn.setAttribute('aria-pressed', String(next === 'observe'));
    seekPanel.hidden = next !== 'seek';
    observationData.hidden = next !== 'observe';
    cancelObservation();
    invalidate = true;
    foundCard.hidden = true;
    compassHint.hidden = true;

    if (next === 'observe') {
      foundThisRound = false;
      chameleon.setHidden(false);
      frameChameleonClose();
    } else {
      startNewHide();
    }
  }

  function startNewHide(): void {
    foundThisRound = false;
    foundCard.hidden = true;
    compassHint.hidden = toastEl.hidden = true;
    roundSeconds = hintLevel = mealTimer = 0;
    nextAutoLure = 22 + Math.random() * 14;
    insects.clearLures();
    chameleon.setHidden(true);
    wideYaw = Math.random() * 0.84 - 0.42;
    widePitch = 0.035 + Math.random() * 0.125;
    frameWideView();
    // Jump to the search framing before choosing a spot. A slow pullback
    // from the animal would reveal exactly which part of the tree to inspect.
    orbit.focus.copy(orbit.targetFocus);
    orbit.yaw = orbit.targetYaw;
    orbit.pitch = orbit.targetPitch;
    orbit.distance = orbit.targetDistance;
    applyCameraTransform();
    habitat.update(simTime, 0, reducedMotion ? 0.35 : 1);
    const perch = hides.next(habitat, BIOMES[currentBiomeId], camera, chameleon.scale);
    chameleon.placeOnPerch(perch, true);
    invalidate = true;
  }

  function switchBiome(nextId: BiomeId, instantCamo: boolean): void {
    if (nextId === currentBiomeId) return;
    cancelObservation();
    mealTimer = 0;
    currentBiomeId = nextId;
    scene.remove(habitat.root);
    habitat.dispose();

    habitat = buildHabitat(BIOMES[nextId], textures, flora);
    scene.add(habitat.root);
    applyBiomeLighting(nextId);
    insects.applyBiome(BIOMES[nextId]);

    invalidate = true;
    if (mode === 'observe') {
      chameleon.placeOnPerch(habitat.perches[0]!, instantCamo);
      camoWaveCounter++;
      frameChameleonClose();
    } else {
      startNewHide();
    }
  }

  // 4. Web Audio via Wonderworks shared sound runtime
  const sound = createSound<SoundState>(soundBtn, compose, {room: 0.75, volume: 0.85, quiet: isSuspended});

  // 5. Sizing & First-Frame Warmup
  function resize(): void {
    invalidate = true;
    cancelObservation();
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(2_200_000 / (w * h)));
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    composer.setPixelRatio(dpr);
    composer.setSize(w, h);
    bloomPass.resolution.set(w, h);
    const previous = mode === 'observe' || foundThisRound ? portraitDistance() : wideDistance();
    camera.aspect = w / h;
    // Keep portrait cameras inside the distant canopy. Expand the vertical
    // field of view instead of backing through the plants.
    camera.fov = MathUtils.radToDeg(2 * Math.atan(Math.tan(MathUtils.degToRad(17)) / Math.min(1, camera.aspect)));
    const next = mode === 'observe' || foundThisRound ? portraitDistance() : wideDistance();
    orbit.targetDistance *= next / previous;
    camera.updateProjectionMatrix();
  }
  resize();
  setMode('observe');
  orbit.focus.copy(orbit.targetFocus);
  orbit.yaw = orbit.targetYaw;
  orbit.pitch = orbit.targetPitch;
  orbit.distance = orbit.targetDistance;

  const subjectCenter = new Vector3();
  // Position camera cleanly for the very first frame before shader warmup
  function applyCameraTransform(): void {
    const cp = Math.cos(orbit.pitch);
    camera.position.set(
      orbit.focus.x + Math.sin(orbit.yaw) * cp * orbit.distance,
      orbit.focus.y + Math.sin(orbit.pitch) * orbit.distance,
      orbit.focus.z + Math.cos(orbit.yaw) * cp * orbit.distance,
    );
    camera.lookAt(orbit.focus);
    chameleon.getContacts(habitat.contacts);
    const observing = mode === 'observe' || foundThisRound;
    habitat.frameSubject(camera.position, chameleon.getWorldCenter(subjectCenter), observing);
    // In a portrait the camera can be inside the neighbouring boughs.
    // Keep enough clearance for the snout and the full extension of a moth.
    const clearance = MathUtils.smoothstep(2.65 - orbit.distance, 0, 0.68);
    const focusDepth = subjectCenter.sub(camera.position).dot(camera.getWorldDirection(faceFocus));
    const near = observing ? Math.max(0.035, (Math.min(focusDepth, orbit.distance) - 0.81) * clearance) : 0.035;
    if (camera.near !== near) {
      camera.near = near;
      camera.updateProjectionMatrix();
      lens.uniforms.clip.value.x = near;
    }
    lens.uniforms.focus.value = Math.max(0.1, focusDepth);
    lens.uniforms.aperture.value = observing ? 0.008 : 0;
    // Tight shadow frustum in macro view for fine foot and throat occlusion.
    const span = observing ? MathUtils.clamp(orbit.distance * 0.81, 1.05, shadowSpan) : shadowSpan;
    const shadow = sunLight.shadow.camera;
    if (span !== shadow.right) {
      shadow.left = shadow.bottom = -span;
      shadow.top = shadow.right = span;
      shadow.updateProjectionMatrix();
    }
    sunLight.target.position.copy(orbit.focus);
    sunLight.position.set(...BIOMES[currentBiomeId].sunPosition).add(orbit.focus);
  }
  applyCameraTransform();
  chameleon.update(0, 0, null, camera.position, reducedMotion);

  // Compile all shaders (including custom chromatophore skin + shadows) without janking first frame
  await warm(renderer, scene, camera, composer.renderTarget2);
  loadingEl.classList.add('done');
  hudEl.hidden = false;
  window.setTimeout(() => {
    loadingEl.hidden = true;
  }, 460);

  // 6. Pointer, Touch Pinch, Raycast Spotting, and Keyboard Input
  const raycaster = new Raycaster();
  const activePointers = new Map<number, {x: number; y: number; pan: boolean}>();
  let dragStart = {x: 0, y: 0};
  let dragged = false;
  let lastPinchDist = 0;

  function triggerHint(): void {
    if (mode !== 'seek' || foundThisRound) return;
    hintLevel++;
    lureCounter++;
    const head = chameleon.getHeadWorldPosition(new Vector3());
    const forward = new Vector3(0, 0, 1).applyQuaternion(chameleon.root.quaternion);
    const lurePos = head
      .clone()
      .addScaledVector(forward, 0.72)
      .add(new Vector3(0, 0.16, 0));
    insects.lureTo(lurePos, 7.5);

    if (hintLevel === 1) {
      showToast('A moth is drifting near the chameleon — watch for movement');
    } else {
      toastEl.hidden = true;
      // Nudge the angle toward the section without resetting the search.
      const center = chameleon.getWorldCenter(new Vector3());
      const elev =
        center.y > 0.75
          ? 'high in the upper canopy'
          : center.y < -0.1
            ? 'low along the foreground bough'
            : 'near the mid-level branches';
      compassHint.textContent = `Clue: Blended into ${chameleon.getPerch().signature.surfaceLabel} · ${elev}`;
      compassHint.hidden = false;
      compassTimer = 6.5;
      const yaw = Math.atan2(center.x, center.z) + 0.35;
      orbit.targetYaw = orbit.yaw + Math.atan2(Math.sin(yaw - orbit.yaw), Math.cos(yaw - orbit.yaw));
    }
  }

  function handleCanvasTap(clientX: number, clientY: number, touch: boolean): void {
    const rect = canvas.getBoundingClientRect();
    const ndc = new Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    raycaster.setFromCamera(ndc, camera);

    if (mode === 'observe') {
      if (!manualPaused) observation.tap(raycaster, touch);
      return;
    }

    if (foundThisRound) return;

    // Seek mode: check direct hit on chameleon meshes + generous screen-space proximity for mobile fingers
    const hits = raycaster.intersectObject(chameleon.root, true);
    let spotted = hits.some((h) => h.object.userData.isChameleon === true);

    if (!spotted) {
      const center = chameleon.getWorldCenter(new Vector3()).project(camera);
      if (center.z > -1 && center.z < 1) {
        const sx = (center.x * 0.5 + 0.5) * rect.width + rect.left;
        const sy = (-center.y * 0.5 + 0.5) * rect.height + rect.top;
        const pxDist = Math.hypot(clientX - sx, clientY - sy);
        if (pxDist < (touch ? 22 : 8)) spotted = true;
      }
    }

    if (spotted) {
      foundThisRound = true;
      chameleon.setHidden(false);
      invalidate = true;
      foundTotal++;
      streak++;
      const tel = chameleon.getTelemetry();
      chameleon.triggerStartle(1);
      spawnRipple(clientX, clientY, true);
      frameChameleonClose();

      foundTitle.textContent = `Assimilated into ${tel.surfaceLabel}`;
      statTime.textContent = `${roundSeconds.toFixed(1)}s`;
      statCamo.textContent = `${tel.camouflagePct}%`;
      statStreak.textContent = String(streak);
      hudFoundEl.textContent = String(foundTotal);
      compassHint.hidden = true;
      foundCard.hidden = false;
    } else {
      rustleCounter++;
      spawnRipple(clientX, clientY, false);
      if (hintLevel === 0) showToast('Watch for a turning eye or a slow breath', 1.7);
    }
  }

  canvas.addEventListener('pointerleave', cancelObservation);
  function endNavigation() {
    cancelObservation();
    pan.release();
    activePointers.clear();
    lastPinchDist = 0;
    canvas.removeAttribute('data-pan');
  }
  window.addEventListener('blur', endNavigation);
  document.addEventListener('study-visibility', endNavigation);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) endNavigation();
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.button !== 2) return;
    const panning = e.button === 2 || (e.pointerType === 'mouse' && e.ctrlKey);
    if (panning) e.preventDefault();
    cancelObservation();
    pan.hold();
    canvas.toggleAttribute('data-pan', panning);
    canvas.setPointerCapture(e.pointerId);
    activePointers.set(e.pointerId, {x: e.clientX, y: e.clientY, pan: panning});
    if (activePointers.size === 1) {
      dragStart = {x: e.clientX, y: e.clientY};
      dragged = panning;
    } else if (activePointers.size === 2) {
      dragged = true;
      const pts = Array.from(activePointers.values());
      lastPinchDist = Math.hypot(pts[0]!.x - pts[1]!.x, pts[0]!.y - pts[1]!.y);
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    const prev = activePointers.get(e.pointerId);
    if (!prev) {
      if (e.pointerType === 'touch' || e.buttons || mode !== 'observe' || manualPaused || activePointers.size) return;
      const rect = canvas.getBoundingClientRect();
      const pointer = new Vector2(
        ((e.clientX - rect.left) * 2) / rect.width - 1,
        1 - ((e.clientY - rect.top) * 2) / rect.height,
      );
      raycaster.setFromCamera(pointer, camera);
      const hot = observation.move(raycaster, e, Math.min(rect.width, rect.height));
      canvas.toggleAttribute('data-interactive', hot);
      return;
    }
    const dx = e.clientX - prev.x;
    const dy = e.clientY - prev.y;
    prev.x = e.clientX;
    prev.y = e.clientY;

    if (activePointers.size === 2) {
      const pts = Array.from(activePointers.values());
      const dist = Math.hypot(pts[0]!.x - pts[1]!.x, pts[0]!.y - pts[1]!.y);
      // The midpoint of two fingers pans, their separation zooms.
      if (lastPinchDist > 0) {
        pan.drag(dx * 0.5, dy * 0.5, canvas.clientHeight, camera, orbit.distance);
        const ratio = lastPinchDist / Math.max(12, dist);
        const minD = mode === 'observe' ? 0.37 : 1.05;
        orbit.targetDistance = MathUtils.clamp(orbit.targetDistance * ratio, minD, 10.2);
      }
      lastPinchDist = dist;
      return;
    }

    pan.hold();
    if (prev.pan) {
      pan.drag(dx, dy, canvas.clientHeight, camera, orbit.distance);
      return;
    }
    if (Math.hypot(e.clientX - dragStart.x, e.clientY - dragStart.y) > 7) {
      dragged = true;
    }
    if (!dragged) return;
    orbit.targetYaw -= dx * 0.0062;
    orbit.targetPitch = MathUtils.clamp(orbit.targetPitch + dy * 0.0052, -0.52, 1.12);
  });

  const endPointer = (e: PointerEvent, allowTap: boolean) => {
    const pointer = activePointers.get(e.pointerId);
    if (!pointer) return;
    activePointers.delete(e.pointerId);
    if (!activePointers.size) canvas.removeAttribute('data-pan');
    if (allowTap && e.button === 0 && !pointer.pan && !dragged && activePointers.size === 0) {
      handleCanvasTap(e.clientX, e.clientY, e.pointerType === 'touch');
    }
    if (activePointers.size < 2) lastPinchDist = 0;
  };
  canvas.addEventListener('pointerup', (e) => endPointer(e, true));
  canvas.addEventListener('lostpointercapture', (e) => endPointer(e, false));
  canvas.addEventListener('pointercancel', (e) => endPointer(e, false));

  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      cancelObservation();
      pan.hold();
      const factor = Math.exp(e.deltaY * 0.0012);
      const minD = mode === 'observe' ? 0.37 : 1.05;
      orbit.targetDistance = MathUtils.clamp(orbit.targetDistance * factor, minD, 10.2);
    },
    {passive: false},
  );

  // 7. UI Button Bindings
  function syncPauseUi(): void {
    cancelObservation();
    pauseBtn.setAttribute('aria-pressed', String(manualPaused));
    pauseBtn.setAttribute('aria-label', manualPaused ? 'Resume simulation' : 'Pause simulation');
    pauseBtn.title = manualPaused ? 'Play (Space)' : 'Pause (Space)';
  }

  pauseBtn.addEventListener('click', () => {
    manualPaused = !manualPaused;
    syncPauseUi();
    pauseBtn.blur();
  });

  // Unfocus sound button after pointer click so Space controls pause rather than toggling audio
  soundBtn.addEventListener('pointerup', () => soundBtn.blur());

  modeSeekBtn.addEventListener('click', () => setMode('seek'));
  modeObserveBtn.addEventListener('click', () => setMode('observe'));

  for (const btn of biomeButtons) {
    btn.addEventListener('click', () => {
      const id = btn.dataset.biome as BiomeId | undefined;
      if (id) switchBiome(id, mode === 'seek');
    });
  }

  nextPerchBtn.addEventListener('click', () => startNewHide());
  nextBiomeBtn.addEventListener('click', () => {
    const nextIdx = (BIOME_ORDER.indexOf(currentBiomeId) + 1) % BIOME_ORDER.length;
    switchBiome(BIOME_ORDER[nextIdx]!, true);
  });
  inspectFoundBtn.addEventListener('click', () => setMode('observe'));

  function offerPrey(aim: Vector3) {
    const tel = chameleon.getTelemetry();
    if (tel.walking || tel.tonguePhase !== 'idle') {
      return;
    }
    // Bring a moth into the forward cone even if the tap was behind the animal.
    aim.clamp(new Vector3(-0.14, 0.226, 0.62), new Vector3(0.14, 0.371, 0.8));
    chameleon.root.localToWorld(aim);
    if (!insects.lureTo(aim, 7)) return;
    mealPosition.copy(aim);
    mealTimer = 4.4;
    if (orbit.targetDistance < portraitDistance() * 0.92) orbit.targetDistance = portraitDistance() * 0.92;
    lureCounter++;
  }
  // Photo export (renders fresh frame into canvas and saves PNG)
  photoBtn.addEventListener('click', () => {
    composer.render();
    try {
      const dataUrl = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.download = `chameleon-${currentBiomeId}.png`;
      link.href = dataUrl;
      link.click();
      showToast('Snapshot saved');
    } catch {
      showToast('Could not export snapshot');
    }
  });

  // Guide modal (manual pause MUST survive opening & closing the guide!)
  function openGuide(): void {
    if (!guideDialog.open) {
      endNavigation();
      guideDialog.showModal();
      document.dispatchEvent(new Event('study-visibility'));
    }
  }

  function closeGuide(): void {
    if (guideDialog.open) {
      guideDialog.close();
      document.dispatchEvent(new Event('study-visibility'));
      (document.getElementById('ww-open') ?? guideBtn).focus();
    }
  }

  guideBtn.addEventListener('click', openGuide);
  guideCloseBtn.addEventListener('click', closeGuide);
  guideDialog.addEventListener('close', () => {
    document.getElementById('ww-open')?.focus();
    document.dispatchEvent(new Event('study-visibility'));
  });
  guideDialog.addEventListener('click', (e) => {
    if (e.target === guideDialog) closeGuide();
  });

  if (!document.fullscreenEnabled) {
    fullscreenBtn.hidden = true;
  } else {
    fullscreenBtn.addEventListener('click', () => {
      if (document.fullscreenElement) {
        void document.exitFullscreen();
      } else {
        void document.documentElement.requestFullscreen();
      }
    });
  }

  diffNaturalBtn.addEventListener('click', () => {
    chameleon.setDifficulty(false);
    invalidate = true;
    diffNaturalBtn.setAttribute('aria-pressed', 'true');
    diffMasterBtn.setAttribute('aria-pressed', 'false');
    showToast('Difficulty: Natural');
  });
  diffMasterBtn.addEventListener('click', () => {
    chameleon.setDifficulty(true);
    invalidate = true;
    diffNaturalBtn.setAttribute('aria-pressed', 'false');
    diffMasterBtn.setAttribute('aria-pressed', 'true');
    showToast('Difficulty: Master Camouflage');
  });

  speedSlider.addEventListener('input', () => {
    speedScale = speedSlider.valueAsNumber;
    speedRead.textContent = `${speedScale.toFixed(2)}×`;
  });

  driftToggle.setAttribute('aria-pressed', String(autoDrift));
  driftToggle.textContent = autoDrift ? 'On' : 'Off';
  driftToggle.addEventListener('click', () => {
    autoDrift = !autoDrift;
    driftToggle.setAttribute('aria-pressed', String(autoDrift));
    driftToggle.textContent = autoDrift ? 'On' : 'Off';
  });

  // Keyboard shortcuts
  window.addEventListener('keyup', (e) => pan.release(e.code));
  window.addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === '?' || (e.key === '/' && e.shiftKey)) {
      e.preventDefault();
      if (guideDialog.open) closeGuide();
      else openGuide();
      return;
    }
    if (guideDialog.open) return;
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

    if (/^Key[WASD]$/.test(e.code)) {
      e.preventDefault();
      cancelObservation();
      if (!e.repeat) pan.press(e.code, camera, orbit.distance);
      return;
    }
    if (e.code.startsWith('Arrow')) {
      e.preventDefault();
      cancelObservation();
      pan.hold();
    }
    if (e.code === 'Space' && e.target instanceof HTMLButtonElement) return;
    if (e.code === 'Space' && !e.repeat) {
      e.preventDefault();
      manualPaused = !manualPaused;
      syncPauseUi();
    } else if (e.code === 'KeyM') {
      soundBtn.click();
    } else if (e.code === 'KeyH') {
      if (mode === 'observe' && !manualPaused) offerPrey(new Vector3(0.045, 0.309, 0.705));
      else triggerHint();
    } else if (e.code === 'KeyR') {
      cancelObservation();
      mealTimer = 0;
      if (mode === 'observe' || foundThisRound) frameChameleonClose();
      else frameWideView();
    } else if (e.code === 'KeyF' && document.fullscreenEnabled) {
      fullscreenBtn.click();
    } else if (e.code === 'KeyP') {
      photoBtn.click();
    } else if (e.code === 'Tab' && !e.shiftKey && (e.target === canvas || e.target === document.body)) {
      e.preventDefault();
      setMode(mode === 'seek' ? 'observe' : 'seek');
      // Leave the next Tab free to reach the other controls.
      (mode === 'seek' ? modeSeekBtn : modeObserveBtn).focus({preventScroll: true});
    } else if (e.code === 'ArrowLeft') {
      orbit.targetYaw -= 0.14;
    } else if (e.code === 'ArrowRight') {
      orbit.targetYaw += 0.14;
    } else if (e.code === 'ArrowUp') {
      orbit.targetPitch = MathUtils.clamp(orbit.targetPitch + 0.1, -0.52, 1.12);
    } else if (e.code === 'ArrowDown') {
      orbit.targetPitch = MathUtils.clamp(orbit.targetPitch - 0.1, -0.52, 1.12);
    } else if (e.key === '+' || e.key === '=') {
      orbit.targetDistance = MathUtils.clamp(orbit.targetDistance * 0.86, 0.37, 10.2);
    } else if (e.key === '-' || e.key === '_') {
      orbit.targetDistance = MathUtils.clamp(orbit.targetDistance * 1.16, 0.37, 10.2);
    }
  });

  motionQuery.addEventListener('change', () => {
    reducedMotion = motionQuery.matches;
    if (reducedMotion) {
      autoDrift = false;
      driftToggle.setAttribute('aria-pressed', 'false');
      driftToggle.textContent = 'Off';
    }
  });

  window.addEventListener('resize', resize);

  // 8. Main Animation Loop (respects manual pause, document hidden, and open guide dialog)
  let lastFrameMs = 0;
  let rafId = 0;
  let hudTick = 0;
  const forward = new Vector3();
  const chamHeadPos = new Vector3();
  const chamCenterPos = new Vector3();

  function isSuspended(): boolean {
    return document.hidden || guideDialog.open || !!galleryGuide?.open;
  }

  function frame(nowMs: number): void {
    rafId = requestAnimationFrame(frame);
    if (isSuspended()) {
      lastFrameMs = 0;
      sound.update(false, readSoundState);
      return;
    }

    const rawDt = lastFrameMs ? Math.min(0.05, (nowMs - lastFrameMs) / 1000) : 0.016;
    lastFrameMs = nowMs;
    pan.update(rawDt, camera, orbit.distance);
    const running = !manualPaused;
    const dt = running ? rawDt * speedScale : 0;

    if (running) {
      simTime += dt;
      if (mode === 'seek' && !foundThisRound) {
        roundSeconds += rawDt;
        // Periodically coax an insect close enough to create organic Seek clues
        nextAutoLure -= dt;
        if (nextAutoLure <= 0) {
          nextAutoLure = 13 + Math.random() * 8;
          chameleon.getHeadWorldPosition(chamHeadPos);
          const fwd = new Vector3(0, 0, 1).applyQuaternion(chameleon.root.quaternion);
          insects.lureTo(
            chamHeadPos
              .clone()
              .addScaledVector(fwd, 0.78)
              .add(new Vector3(0, 0.14, 0)),
            5.5,
          );
        }
      }

      const attention = mode === 'observe' ? observation.update(rawDt) : null;
      if (autoDrift && activePointers.size === 0 && !reducedMotion && !attention && !pan.manual) {
        orbit.targetYaw += dt * (mode === 'observe' ? 0.027 * Math.cos(simTime * 0.19) : 0.032);
      }

      habitat.update(simTime, dt, reducedMotion ? 0.35 : 1);

      chameleon.getHeadWorldPosition(chamHeadPos);
      mealTimer = Math.max(0, mealTimer - dt);
      forward.set(0, 0, 1).applyQuaternion(chameleon.root.quaternion);
      const insectScan = insects.update(simTime, dt, chamHeadPos, reducedMotion, forward);

      // Focus eyes on nearby insect and launch ballistic tongue when within strike range!
      const focusTarget = insectScan.distance < 0.81 && (insectScan.lured || simTime > 5) ? insectScan.nearest : null;
      if (
        insectScan.nearest &&
        insectScan.catchNearest &&
        insectScan.distance < 0.65 &&
        (insectScan.lured || simTime > 5) &&
        insectScan.distance > 0.28
      ) {
        if (chameleon.strikeAt(insectScan.nearest, insectScan.catchNearest)) mealTimer = Math.min(mealTimer, 1.65);
      }

      chameleon.update(simTime, dt, focusTarget ?? attention, camera.position, reducedMotion);
    } else if (invalidate) {
      chameleon.update(simTime, 0, null, camera.position, reducedMotion);
    }
    if (mode === 'observe' || foundThisRound) {
      orbit.targetFocus.copy(portraitFocus(chamCenterPos, orbit.targetDistance));
    } else {
      orbit.targetFocus.set(0, 0.15, 0);
    }
    orbit.targetFocus.add(pan.offset);

    // Smooth camera interpolation works even while paused so the user can inspect frozen poses!
    const moving =
      Math.abs(orbit.yaw - orbit.targetYaw) +
        Math.abs(orbit.pitch - orbit.targetPitch) +
        Math.abs(orbit.distance - orbit.targetDistance) +
        orbit.focus.distanceTo(orbit.targetFocus) >
      0.00001;
    const camEase = 1 - Math.exp(-rawDt * 8.5);
    orbit.yaw = MathUtils.lerp(orbit.yaw, orbit.targetYaw, camEase);
    orbit.pitch = MathUtils.lerp(orbit.pitch, orbit.targetPitch, camEase);
    orbit.distance = MathUtils.lerp(orbit.distance, orbit.targetDistance, camEase);
    orbit.focus.lerp(orbit.targetFocus, camEase);
    if (running || moving || invalidate) applyCameraTransform();

    // Update subtle timers & HUD text at ~6 Hz to avoid unnecessary DOM thrash
    if (toastTimer > 0) {
      toastTimer -= rawDt;
      if (toastTimer <= 0) toastEl.hidden = true;
    }
    if (compassTimer > 0) {
      compassTimer -= rawDt;
      if (compassTimer <= 0) compassHint.hidden = true;
    }

    hudTick += rawDt;
    if (hudTick >= 0.16) {
      hudTick = 0;
      const tel = chameleon.getTelemetry();
      hudClockEl.textContent = formatClock(roundSeconds);
      hudCamoEl.textContent = `${tel.camouflagePct}%`;
      obsCamoEl.textContent = `${tel.camouflagePct}%`;
      obsSurfaceEl.textContent = tel.surfaceLabel;
      obsEyesEl.textContent = tel.eyeMode === 'binocular' ? 'Binocular Lock' : 'Independent';
    }

    sound.update(running, readSoundState);
    if (running || moving || invalidate) composer.render();
    invalidate = false;
  }

  function readSoundState(): SoundState {
    const tel = chameleon.getTelemetry();
    const zoomNorm = MathUtils.clamp(1 - (orbit.distance - 0.8) / 6.5, 0, 1);
    return {
      time: simTime,
      biome: currentBiomeId,
      musicLevel: musicSlider.valueAsNumber / 100,
      zoomLevel: zoomNorm,
      yaw: orbit.yaw,
      strikes: tel.strikesCount,
      foundCount: foundTotal,
      rustles: rustleCounter,
      lures: lureCounter,
      camoWaves: camoWaveCounter,
      steps: tel.stepCount,
    };
  }

  rafId = requestAnimationFrame(frame);

  window.addEventListener('pagehide', (event) => {
    if (event.persisted) return;
    cancelAnimationFrame(rafId);
    habitat.dispose();
    flora.dispose();
    chameleon.dispose();
    insects.dispose();
    textures.dispose();
    lens.dispose();
    bloomPass.dispose();
    outputPass.dispose();
    composer.dispose();
    renderer.dispose();
  });
}

boot().catch((err: unknown) => {
  const loadingEl = document.getElementById('loading');
  const loadText = document.getElementById('load-text');
  loadingEl?.classList.add('error');
  if (loadText) {
    loadText.textContent = err instanceof Error ? `Could not start scene: ${err.message}` : 'Could not start scene.';
  }
  console.error(err);
});
