import './style.css';
import { heating } from './heat';
import { liveAir } from './live';
import * as T from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { create } from './space';
import { finish } from './finish';
import { layout, defaults, fields, keys, check, type Dim, type Key } from './plan';
import { v, half } from './model';
import { drawPlan } from './map';
import { walkingSpace } from './walk';
const el = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E;
const icons: Record<string, string> = {
  heat: 'M12 22c-5 0-8-3-8-8 0-3 2-6 4-7 0 3 1 4 2 4 3-2 3-7 2-9 4 2 8 7 8 12 0 5-3 8-8 8ZM9 19c0-2 3-3 3-6 2 2 3 4 3 6a3 3 0 1 1-6 0Z',
  view: 'M3 8V4h5m8 0h5v4m0 8v4h-5M8 20H3v-4 M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  cube: 'M12 2 3 7v10l9 5 9-5V7z M3 7l9 5 9-5m-9 5v10',
  plan: 'M3 3h18v18H3z M3 14h5m4 0h9m-8-6V3m0 11v-2',
  ruler: 'M2 16 16 2l6 6-14 14z M6 12l2 2m1-5 3 3m0-6 2 2',
  full: 'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
  sofa: 'M5 12V7a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v5 M6 18v2m12-2v2M6 14h12v-2a2 2 0 0 1 4 0v4q0 2-2 2H4q-2 0-2-2v-4a2 2 0 0 1 4 0z',
  help: 'M22 12a10 10 0 1 0-20 0 10 10 0 1 0 20 0 M9.5 9a2.5 2.5 0 1 1 4 2q-1.5 1-1.5 2.6m0 3.2v.1',
  left: 'M15 6l-6 6 6 6',
  right: 'M9 6l6 6-6 6',
  minus: 'M5 12h14',
  plus: 'M5 12h14m-7-7v14',
  close: 'M5 5l14 14M5 19 19 5',
};
document
  .querySelectorAll<HTMLElement>('[data-icon]')
  .forEach((b) =>
    b.insertAdjacentHTML(
      'afterbegin',
      `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${icons[b.dataset.icon!]}"/></svg>`,
    ),
  );
const canvas = el<HTMLCanvasElement>('scene'),
  params = new URLSearchParams(location.search);
const manual = el<HTMLDialogElement>('manual'),
  dimensions = el<HTMLDialogElement>('dimensions');
let timer = 0;
function say(message: string) {
  el('notice').textContent = message;
  el('notice').hidden = false;
  clearTimeout(timer);
  timer = window.setTimeout(() => (el('notice').hidden = true), 3500);
}
const storage = 'vote.aib.studio-8277.dimensions.v1';
function validate(input: unknown) {
  if (!input || typeof input !== 'object') throw Error('파일 형식을 확인해 주세요.');
  const d = Object.fromEntries(keys.map((k) => [k, (input as Dim)[k]])) as Dim;
  if (!('officeWidth' in input)) {
    d.officeWidth = (defaults.officeWidth * d.width) / defaults.width;
    // Preserve custom legacy depths, but upgrade the unmeasured original estimate.
    if (Math.abs(d.extra - (2.187 * d.width) / defaults.width) < 0.001)
      d.extra = (defaults.extra * d.width) / defaults.width;
  }
  const issue = check(d);
  if (issue) throw Error(issue);
  return d;
}
function load() {
  try {
    const str = localStorage.getItem(storage);
    if (str) return validate(JSON.parse(str));
  } catch {
    say('저장된 값을 읽지 못해 기본 치수를 사용합니다.');
  }
  return { ...defaults };
}
let dims = load(),
  p = layout(dims);
function webGL() {
  try {
    return new T.WebGLRenderer({ canvas, antialias: false, alpha: false, preserveDrawingBuffer: true });
  } catch (error) {
    el('loading').textContent = '3D 화면을 시작할 수 없습니다. WebGL 2를 지원하는 브라우저에서 열어 주세요.';
    throw error;
  }
}
const renderer = webGL();
canvas.addEventListener('webglcontextlost', (event) => {
  event.preventDefault();
  say('화면을 복원하고 있습니다.');
});
canvas.addEventListener('webglcontextrestored', () => {
  dirty = true;
});
const scene = new T.Scene();
const eye = new T.PerspectiveCamera(68, 1, 0.018, 100),
  axo = new T.OrthographicCamera(-8, 8, 8, -8, 0.1, 190);
const hdr = !!renderer.extensions.has('EXT_color_buffer_float');
const renderScene = finish(renderer, eye, hdr);
const sun = new T.DirectionalLight(0xfff7eb, 0.93);
sun.position.set(2, 6, -5);
const sky = new T.HemisphereLight(0xfffcf8, 0xf9f3ee, 2.57);
scene.add(sun, sky);
let model = create(p);
scene.add(model.root);
let mode = 'walk',
  index = 0,
  yaw = 0,
  pitch = 0,
  zoom = 1,
  baseFov = 68,
  show = true,
  dirty = true;
let space = walkingSpace(p, model.obstacles);
let destination: T.Vector3 | null = null;
const held = new Set<string>(),
  touches = new Map<number, T.Vector2>();
function cancel() {
  destination = null;
  held.clear();
  touches.clear();
}
const tilts = [-0.038, -0.03, -0.038, -0.05, -0.135, -0.12, -0.082, -0.076, -0.225];
function choose(i = index) {
  cancel();
  index = (i + p.stops.length) % p.stops.length;
  const [label, x, z, tx, tz, h, fov] = p.stops[index];
  eye.position.set(x * p.s, h * p.s, z * p.s);
  // A recalibrated column or table may have moved under a saved viewpoint.
  if (!space.clear(x, z)) {
    search: for (let radius = 0.07; radius < p.W; radius += 0.07)
      for (let j = 0; j < 24; j++) {
        const u = x + radius * Math.cos((j * Math.PI) / 12),
          q = z + radius * Math.sin((j * Math.PI) / 12);
        if (space.clear(u, q)) {
          eye.position.set(u * p.s, h * p.s, q * p.s);
          break search;
        }
      }
  }
  yaw = Math.atan2(x - tx, z - tz);
  pitch = tilts[index];
  baseFov = fov;
  zoom = 1;
  el('number').textContent = String(index + 1).padStart(2, '0') + ' / ' + String(p.stops.length).padStart(2, '0');
  el('caption').querySelector('strong')!.textContent = label;
  Array.from(el('shots').children).forEach((b, j) => {
    b.classList.toggle('active', j === index);
    b.setAttribute('aria-pressed', String(j === index));
  });
  setMode('walk');
}
const thumbs = import.meta.glob<string>('./views/*.jpg', { import: 'default', query: '?inline', eager: true });
p.stops.forEach(([name], i) => {
  const b = document.createElement('button');
  b.title = name;
  b.setAttribute('aria-label', name);
  const thumb = thumbs['./views/' + i + '.jpg'];
  if (thumb) b.style.backgroundImage = 'url("' + thumb + '")';
  else b.textContent = String(i + 1);
  b.onclick = () => choose(i);
  el('shots').append(b);
});
let officePreview = false;
const air = liveAir(scene, el('air'));
const airAngle = (office: boolean) => (office ? [2.25, 1.02, 0.86] : [0.98, 0.8, 1.02]);
const heater = heating(
  el('thermal'),
  (focus) => {
    officePreview = focus !== 'studio';
    setMode('orbit');
    // Look from the doorway for low fans so the rear wall cannot hide them.
    const angles = {
      window: [Math.PI, 1.15, 1],
      seat: [0, 1.49, 1],
      studio: [1.48, 1.21, 1.27],
    };
    [yaw, pitch, zoom] = angles[focus];
    heater.preview.visible = true;
  },
  (id, name, office) => {
    officePreview = office;
    setMode('orbit');
    [yaw, pitch, zoom] = airAngle(office);
    heater.preview.visible = true;
    air.start(id, name, office);
    darken(true);
  },
);
// The studio is white, so the live view turns its lights down until the air glows.
const lampLevel = new WeakMap<T.Material, number>();
function darken(on: boolean) {
  document.body.classList.toggle('airflow', on);
  sun.intensity = on ? 0.1 : 0.93;
  sky.intensity = on ? 0.2 : 2.57;
  model.root.traverse((o) => {
    if (!(o instanceof T.Mesh) || !o.material.emissive) return;
    const level = lampLevel.get(o.material) ?? o.material.emissiveIntensity;
    lampLevel.set(o.material, level);
    o.material.emissiveIntensity = on ? level * 0.07 : level;
  });
  if (on) scene.background = new T.Color(0x0d1216);
}
function setMode(next: string) {
  cancel();
  air.stop();
  darken(false);
  if (next === 'orbit') {
    yaw = 2.58;
    pitch = 0.997;
    zoom = 1;
  }
  mode = next;
  const inside = mode === 'walk';
  document.body.classList.toggle('heating', mode === 'heat');
  el('thermal').hidden = mode !== 'heat';
  if (mode === 'heat') heater.open(keys.some((k) => dims[k] !== defaults[k]));
  heater.preview.visible = false;
  if (!heater.preview.parent) scene.add(heater.preview);
  document.body.classList.toggle('inside', inside);
  document.body.classList.toggle('flat', mode === 'plan');
  model.roof.visible = inside;
  model.city.visible = inside;
  model.props.visible = show;
  model.shadow(show);
  scene.background = new T.Color(inside ? 0xe9f4ff : 0xeceae5);
  el('legend').textContent =
    `${dims.width.toFixed(2)} × ${(dims.front + dims.rear + dims.extra).toFixed(2)} m　·　천장 ${dims.height.toFixed(2)} m　·　추정 포함`;
  el('blueprint').hidden = mode !== 'plan';
  if (mode === 'plan') drawPlan(el('blueprint'), p, model.obstacles, show, choose);
  el('props').classList.toggle('off', !show);
  el('props').setAttribute('aria-pressed', String(show));
  for (const key of ['walk', 'orbit', 'plan', 'heat']) {
    el(key).classList.toggle('active', mode === key);
    el(key).setAttribute('aria-pressed', String(mode === key));
  }
  dirty = true;
}
function size() {
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65, Math.sqrt(3500000 / (innerWidth * innerHeight))));
  renderer.setSize(innerWidth, innerHeight, false);
  eye.aspect = innerWidth / innerHeight;
  dirty = true;
  touches.clear();
}
function render() {
  dirty = false;
  if (mode === 'plan' || mode === 'heat') return;
  el('reset').textContent = Math.round(zoom * 100) + '%';
  if (mode === 'walk') {
    eye.rotation.set(pitch, yaw, 0, 'YXZ');
    eye.fov = Math.min(99, baseFov * (eye.aspect < 1 ? 1.24 : 1));
    eye.zoom = zoom;
    eye.updateProjectionMatrix();
    renderScene(scene, eye);
  } else {
    const focus = officePreview && heater.preview.visible;
    const center = (focus ? v(p.office.cx, 1.25, p.office.cz) : v(p.W / 2, 0.97, p.T / 2)).multiplyScalar(p.s);
    const r = (focus ? 2.32 : p.s * (Math.hypot(p.W, p.T) + 1.1) * 0.5) / zoom;
    axo.position.setFromSphericalCoords(45, half - pitch, yaw).add(center);
    axo.lookAt(center);
    const f = r * Math.max(1.16 / eye.aspect, 1.12);
    // The live panel covers the foot of the screen, so the model sits above it.
    const lift = air.active ? f * 0.13 : 0;
    axo.top = f - lift;
    axo.bottom = -f - lift;
    axo.right = f * eye.aspect;
    axo.left = -axo.right;
    axo.updateProjectionMatrix();
    renderScene(scene, axo);
  }
}
function magnify(factor: number) {
  zoom = T.MathUtils.clamp(zoom * factor, mode === 'walk' ? 0.7 : 0.62, 3);
  dirty = true;
}
function move(dx: number, dz: number) {
  const at = eye.position,
    s = p.s;
  const [x, z] = space.walk(at.x / s, at.z / s, dx, dz);
  at.x = x * s;
  at.z = z * s;
  dirty = true;
}
function rotate(horizontal: number, vertical: number) {
  yaw += horizontal;
  pitch =
    mode === 'walk'
      ? T.MathUtils.clamp(pitch + vertical, -1.48, 1.48)
      : T.MathUtils.clamp(pitch + vertical, 0.27, 1.565);
  dirty = true;
}
let previous = 0;
function tick(now: number) {
  const dt = Math.min(0.065, (now - previous) / 1000);
  previous = now;
  const down = (code: string) => Number(held.has(code));
  const fast = held.has('Space') || held.has('ShiftLeft') || held.has('ShiftRight');
  const pan = down('KeyA') - down('KeyD'),
    tilt = down('KeyW') - down('KeyS');
  if (mode !== 'plan' && (pan || tilt)) {
    // Looking around must stop a previous floor-click walk, including a click made while turning.
    destination = null;
    const turn = ((fast ? 2.65 : 1.37) * dt) / zoom / Math.hypot(pan, tilt);
    rotate(pan * turn, tilt * turn);
  }
  const f = down('ArrowUp') - down('ArrowDown'),
    side = down('ArrowRight') - down('ArrowLeft');
  if (mode === 'walk' && (f || side)) {
    const speed = ((fast ? 3.2 : 1.75) * dt) / Math.hypot(f, side);
    move((side * Math.cos(yaw) - f * Math.sin(yaw)) * speed, (-f * Math.cos(yaw) - side * Math.sin(yaw)) * speed);
  } else if (destination) {
    const delta = destination.clone().sub(eye.position),
      dist = delta.length(),
      old = eye.position.clone();
    delta.normalize().multiplyScalar(Math.min(dt * (fast ? 5 : 2.75), dist / p.s));
    move(delta.x, delta.z);
    if (dist < 0.02 || old.distanceTo(eye.position) < 0.0001) destination = null;
  }
  if (air.move(dt)) dirty = true;
  if (dirty) render();
  requestAnimationFrame(tick);
}
const dist = () => {
  const [a, b] = touches.values();
  return a.distanceTo(b);
};
let moved = 0,
  lastTap = 0;
canvas.onpointerdown = (e) => {
  if (e.button !== 0) return;
  canvas.setPointerCapture(e.pointerId);
  touches.set(e.pointerId, new T.Vector2(e.clientX, e.clientY));
  moved = touches.size > 1 ? 50 : 0;
  destination = null;
};
canvas.onpointermove = (e) => {
  const old = touches.get(e.pointerId);
  if (!old) return;
  const dx = e.clientX - old.x,
    dy = e.clientY - old.y,
    before = touches.size === 2 ? dist() : 0;
  moved += Math.hypot(dx, dy);
  old.set(e.clientX, e.clientY);
  if (before > 0) magnify(dist() / before);
  else if (touches.size === 1) {
    const speed = mode === 'walk' ? 1.5 / innerHeight / zoom : 0.006;
    rotate((mode === 'walk' ? 1 : -1) * dx * speed, dy * speed);
  }
};
canvas.onpointerup = (e) => {
  if (!touches.delete(e.pointerId) || moved > 5) return;
  const now = performance.now();
  if (lastTap && now - lastTap < 300) {
    el('studio-toolbar').hidden = !el('studio-toolbar').hidden;
    destination = null;
    lastTap = 0;
    return;
  }
  lastTap = now;
  if (mode !== 'walk') return;
  const ray = new T.Raycaster();
  ray.setFromCamera(new T.Vector2((e.clientX / innerWidth) * 2 - 1, 1 - (2 * e.clientY) / innerHeight), eye);
  const h = ray.intersectObjects(
    model.root.children.filter((o) => o.visible && o !== model.city),
    true,
  )[0];
  if (h && h.point.y < 0.08 * p.s) destination = h.point.clone().setY(eye.position.y);
};
canvas.onlostpointercapture = (e) => touches.delete(e.pointerId);
canvas.onpointercancel = cancel;
canvas.onwheel = (e) => {
  e.preventDefault();
  magnify(Math.exp(-e.deltaY * 0.0013));
};
window.onblur = cancel;
document.onvisibilitychange = cancel;
window.onresize = size;
function controlCode(e: KeyboardEvent) {
  if (e.code && e.code !== 'Unidentified') return e.code;
  if (e.key === ' ' || e.key === 'Spacebar') return 'Space';
  if (e.key === 'Shift') return 'ShiftLeft';
  return /^[wasd]$/i.test(e.key) ? 'Key' + e.key.toUpperCase() : e.key;
}
window.onkeydown = (e) => {
  if (manual.open || dimensions.open || e.metaKey || e.ctrlKey || e.altKey) return;
  if (mode === 'heat') return;
  const k = e.key.toLowerCase();
  if (/^([1-9])$/.test(k)) choose(+k - 1);
  if (k === 'r') el('reset').click();
  if (k === 'h' || k === 'escape') el('studio-toolbar').hidden = k === 'h' && !el('studio-toolbar').hidden;
  if (mode === 'plan') return;
  const code = controlCode(e);
  // Use physical keys so WASD works with the Korean keyboard layout as well.
  if (
    [
      'KeyW',
      'KeyA',
      'KeyS',
      'KeyD',
      'ArrowUp',
      'ArrowDown',
      'ArrowLeft',
      'ArrowRight',
      'Space',
      'ShiftLeft',
      'ShiftRight',
    ].includes(code)
  ) {
    e.preventDefault();
    if (code.startsWith('Arrow') || code.startsWith('Key')) destination = null;
    held.add(code);
  }
};
window.onkeyup = (e) => held.delete(controlCode(e));
el('walk').onclick = () => choose();
el('orbit').onclick = () => setMode('orbit');
el('heat').onclick = () => setMode('heat');
el('plan').onclick = () => setMode('plan');
el('props').onclick = () => {
  show = !show;
  space = walkingSpace(p, show ? model.obstacles : []);
  model.props.visible = show;
  model.shadow(show);
  if (mode === 'plan') setMode('plan');
  else if (mode === 'walk' && show && !space.clear(eye.position.x / p.s, eye.position.z / p.s)) choose();
  el('props').classList.toggle('off', !show);
  el('props').setAttribute('aria-pressed', String(show));
  dirty = true;
};
el('full').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    if (mode === 'heat') return say('이 브라우저는 전체 화면을 지원하지 않습니다.');
    el('studio-toolbar').hidden = true;
    say('두 번 탭하면 메뉴가 다시 표시됩니다.');
  }
};
el('prev').onclick = () => choose(index - 1);
el('next').onclick = () => choose(index + 1);
el('reset').onclick = () => {
  if (air.active) {
    [yaw, pitch, zoom] = airAngle(officePreview);
    dirty = true;
  } else if (mode === 'walk') choose();
  else setMode(mode);
};
el('minus').onclick = () => magnify(1 / 1.15);
el('plus').onclick = () => magnify(1.15);
el('help').onclick = () => {
  cancel();
  manual.showModal();
};
document
  .querySelectorAll<HTMLButtonElement>('.close')
  .forEach((b) => (b.onclick = () => b.closest('dialog')!.close()));
const linked = el<HTMLInputElement>('linked'),
  input = (k: Key) => el<HTMLInputElement>('dim-' + k);
const read = () => Object.fromEntries(keys.map((k) => [k, input(k).valueAsNumber])) as Dim;
function fill(d: Dim, exclude?: Key) {
  keys.forEach((k) => {
    if (k !== exclude) input(k).value = String(+d[k].toFixed(3));
  });
  el('error').textContent = '';
}
let base = dims;
keys.forEach((k, i) => {
  const title = ({ 0: '전체 크기', 5: '기둥과 보', 9: '창과 호리존', 14: 'AIB 사무실' } as Record<number, string>)[
    i
  ];
  el('values').insertAdjacentHTML(
    'beforeend',
    (title ? '<h3>' + title + '</h3>' : '') +
      `<label>${fields[k]}<input id="dim-${k}" type="number" step=".001" min=".001" required></label>`,
  );
  input(k).onfocus = () => {
    if (!check(read())) base = read();
  };
  input(k).oninput = () => {
    if (linked.checked && input(k).valueAsNumber > 0) {
      const ratio = input(k).valueAsNumber / base[k];
      fill(Object.fromEntries(keys.map((key) => [key, ratio * base[key]])) as Dim, k);
    }
  };
});
el('measure').onclick = () => {
  cancel();
  fill(dims);
  base = dims;
  linked.checked = false;
  dimensions.showModal();
  dimensions.scrollTop = 0;
};
el('original').onclick = () => {
  base = defaults;
  fill(defaults);
};
function apply(d: Dim) {
  const next = layout(d),
    newModel = create(next);
  scene.remove(model.root);
  model.root.traverse((o) => {
    if (o instanceof T.Mesh) {
      o.geometry.dispose();
      o.material.emissiveMap?.dispose();
      o.material.dispose();
    }
  });
  dims = d;
  p = next;
  model = newModel;
  space = walkingSpace(p, show ? model.obstacles : []);
  scene.add(model.root);
  if (mode === 'walk') choose();
  else setMode(mode);
  try {
    localStorage.setItem(storage, JSON.stringify(dims));
    say('치수를 적용하고 이 브라우저에 저장했습니다.');
  } catch {
    say('치수를 적용했습니다. 저장은 도움말의 치수 저장을 이용하세요.');
  }
}
dimensions.querySelector('form')!.onsubmit = (e) => {
  e.preventDefault();
  const d = read(),
    msg = check(d);
  el('error').textContent = msg;
  if (msg) {
    el('error').scrollIntoView({ block: 'center' });
    return;
  }
  try {
    apply(d);
    dimensions.close();
  } catch (error) {
    console.error(error);
    el('error').textContent = '모형을 다시 만들지 못했습니다. 치수를 확인해 주세요.';
  }
};
function save(blob: Blob, name: string) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = 'Studio-8277.' + name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 15000);
}
el('json').onclick = () => save(new Blob([JSON.stringify(dims, null, 2)], { type: 'application/json' }), 'json');
const file = manual.querySelector('input')!;
el('import').onclick = () => file.click();
file.onchange = async () => {
  const f = file.files?.[0];
  if (!f) return;
  manual.close();
  try {
    const d = validate(JSON.parse(await f.text()));
    el('measure').click();
    fill(d);
    base = d;
  } catch {
    say('치수 파일이 올바르지 않습니다. 저장한 JSON 파일을 확인하세요.');
  } finally {
    file.value = '';
  }
};
el('glb').onclick = async () => {
  const button = el<HTMLButtonElement>('glb');
  button.disabled = true;
  button.textContent = '변환 중…';
  try {
    const modelCopy = model.root.clone();
    modelCopy.getObjectByName('Street')!.removeFromParent();
    modelCopy.getObjectByName('Ceiling')!.visible = true;
    for (const [i, [label, x, z, tx, tz, h, fov]] of p.stops.entries()) {
      const camera = new T.PerspectiveCamera(fov, 1.6, 0.018, 100);
      camera.name = String(i + 1).padStart(2, '0') + ' ' + label;
      camera.position.set(x, h, z);
      camera.rotation.set(tilts[i], Math.atan2(x - tx, z - tz), 0, 'YXZ');
      modelCopy.add(camera);
    }
    modelCopy.userData = { dimensionsMetres: dims, credit: '© 2026 AIB Inc. https://www.aib.vote' };
    const result = await new GLTFExporter().parseAsync(modelCopy, {
      binary: true,
      onlyVisible: true,
      maxTextureSize: 1024,
    });
    save(new Blob([result as ArrayBuffer], { type: 'model/gltf-binary' }), 'glb');
  } catch (e) {
    console.error(e);
    manual.close();
    say('모델 저장 중 오류가 발생했습니다.');
  } finally {
    button.disabled = false;
    button.textContent = '3D 모델 · GLB';
  }
};
size();
const requested = Number(params.get('view'));
choose(Number.isInteger(requested) && requested >= 1 && requested <= p.stops.length ? requested - 1 : 0);
if (document.body.dataset.start === 'heat' || params.has('heat')) setMode('heat');
if (params.has('clean') && mode !== 'heat') el('studio-toolbar').hidden = true;
render();
el('loading').hidden = true;
requestAnimationFrame(tick);
