// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import AirWorker from './air.worker.ts?worker&inline';
import type { Command, Report } from './air.worker';
import type { Frame, Room } from './air-run';
import { dust, paintCut, shadeTemperature, warmUp, type Air, type Box, type Point } from './air';
import { heatColour, ramp } from './heat-scale';
import { defaults, layout } from './plan';
import { streaks } from './streaks';

const p = layout(defaults),
  { s, office: o } = p;
const W = p.W * s,
  L = p.T * s,
  H = p.H * s;
// Solved seconds shown per second, for the temperature and for the drifting dust.
const speed = 8,
  drift = 2;
// Phones solve a coarser grid, the 0.36 m one used for the sensitivity checks in docs/HEATING.md.
const small = matchMedia('(pointer: coarse)').matches;
const spacing = small ? 0.36 : 0.3,
  specks = small ? 3600 : 9000;

const bytes = new Uint8Array(256 * 3),
  light = new Float32Array(256 * 3); // the same colours in the renderer's linear space
for (let i = 0; i < 256; i++) {
  const rgb = heatColour(shadeTemperature(i));
  bytes.set(rgb, i * 3);
  new T.Color().setRGB(rgb[0] / 255, rgb[1] / 255, rgb[2] / 255, T.SRGBColorSpace).toArray(light, i * 3);
}
interface Cut {
  mesh: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>;
  paint(air: Air): void;
}
/** A coloured section through the solved air, `cells` texels per half metre. */
function cut(origin: Point, across: Point, up: Point, opacity: number): Cut {
  const width = Math.round(Math.hypot(...across) * 13),
    height = Math.round(Math.hypot(...up) * 13);
  const pixels = new Uint8Array(width * height * 4),
    texture = new T.DataTexture(pixels, width, height);
  texture.colorSpace = T.SRGBColorSpace;
  texture.minFilter = texture.magFilter = T.LinearFilter;
  const geometry = new T.BufferGeometry();
  const corner = (a: number, b: number) => origin.map((v, i) => v + across[i] * a + up[i] * b);
  geometry.setAttribute(
    'position',
    new T.Float32BufferAttribute([corner(0, 0), corner(1, 0), corner(1, 1), corner(0, 1)].flat(), 3),
  );
  geometry.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  const material = new T.MeshBasicMaterial({
    map: texture,
    transparent: true,
    opacity,
    side: T.DoubleSide,
    depthWrite: false,
  });
  const mesh = new T.Mesh(geometry, material);
  mesh.renderOrder = 2;
  return {
    mesh,
    paint(air) {
      paintCut(air, bytes, origin, across, up, width, height, pixels);
      texture.needsUpdate = true;
    },
  };
}
function currents(box: Box) {
  const flow = dust(specks, box);
  const tint = new Float32Array(specks * 4);
  const ribbons = streaks(flow.trail, tint);
  return {
    mesh: ribbons.mesh,
    move(air: Air, seconds: number) {
      flow.move(air, seconds);
      for (let n = 0; n < specks; n++) {
        const c = 3 * flow.shade[n],
          q = 4 * n;
        // Lifted towards white so a current still shows over a section of the same temperature.
        for (let j = 0; j < 3; j++) tint[q + j] = light[c + j] * 0.85 + 0.15;
        tint[q + 3] = flow.strength[n];
      }
      ribbons.update();
    },
  };
}
/** The model's ceiling is off, so the two cassettes are drawn here. The office unit is part of the room. */
function heaters({ units }: Room) {
  const group = new T.Group();
  const shell = new T.MeshBasicMaterial({ color: 0x55524c }),
    vent = new T.MeshBasicMaterial({ color: 0xff8a4a });
  const box = (w: number, h: number, d: number, m: T.Material, x: number, y: number, z: number) => {
    const mesh = new T.Mesh(new T.BoxGeometry(w, h, d), m);
    mesh.position.set(x, y, z);
    group.add(mesh);
  };
  for (const { x, y, z, wall } of units) {
    if (wall) continue;
    box(0.84, 0.05, 0.84, shell, x, y, z);
    for (const a of [-0.34, 0.34]) {
      box(0.52, 0.06, 0.05, vent, x, y, z + a);
      box(0.05, 0.06, 0.52, vent, x + a, y, z);
    }
  }
  return group;
}
function discard(root: T.Object3D) {
  root.traverse((item) => {
    if (!(item instanceof T.Mesh)) return;
    item.geometry.dispose();
    if ('map' in item.material) item.material.map?.dispose();
    item.material.dispose();
  });
  root.removeFromParent();
}
const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

export function liveAir(scene: T.Scene, panel: HTMLElement) {
  panel.innerHTML = `<div class="air-head"><strong></strong><span class="air-time"></span></div>
 <progress max="${warmUp}" value="0" aria-label="예열 시간"></progress>
 <div class="air-rooms"><span>촬영장 <b></b></span><span>사무실 <b></b></span>
 <button data-air="pause">멈춤</button><button data-air="again">처음부터</button></div>
 <div class="air-key"><span>10°</span><i style="background:linear-gradient(90deg,${ramp})"></i><span>30°C+</span></div>
 <p></p>`;
  const q = <E extends HTMLElement>(query: string) => panel.querySelector<E>(query)!;
  const [studio, office] = panel.querySelectorAll('b');
  const pause = q<HTMLButtonElement>('[data-air=pause]');
  let worker: Worker | null = null,
    group: T.Group | null = null,
    cuts: Cut[] = [],
    flow: ReturnType<typeof currents> | null = null,
    air: Air | null = null,
    paused = false,
    finished = false,
    current: [string, string, boolean] = ['', '', false];
  const note = (text: string) => (q('p').textContent = text);
  const send = (command: Command) => worker?.postMessage(command);
  function build(room: Room, inOffice: boolean) {
    group = new T.Group();
    // One long section runs through both ceiling heaters; the office has its own through the wall unit.
    const x = inOffice ? o.ox(0.15) * s : room.units[1].x;
    const [left, right, z] = inOffice ? [o.left * s, p.Y * s, p.Z * s] : [0, W, 0];
    cuts = [cut([x, 0, z], [0, 0, L - z], [0, H, 0], 0.55), cut([left, 0.1, z], [right - left, 0, 0], [0, 0, L - z], 0.26)];
    flow = currents(
      inOffice
        ? { min: [o.left * s, 0.04, (p.Z - 1.2) * s], max: [p.Y * s, H - 0.04, L - 0.04] }
        : { min: [0.04, 0.04, 0.04], max: [W - 0.04, H - 0.04, L - 0.04] },
    );
    group.add(...cuts.map(({ mesh }) => mesh), flow.mesh, heaters(room));
    scene.add(group);
    air = {
      ...room,
      temperature: new Float32Array(room.solid.length),
      velocity: new Float32Array(room.solid.length * 3),
    };
  }
  function show(frame: Frame) {
    if (!air) return;
    air.temperature = frame.temperature;
    air.velocity = frame.velocity;
    for (const item of cuts) item.paint(air);
    q('.air-time').textContent = `${clock(frame.time)} / ${clock(warmUp)}`;
    q<HTMLProgressElement>('progress').value = frame.time;
    studio.textContent = frame.studio.toFixed(1) + '°';
    office.textContent = frame.office.toFixed(1) + '°';
  }
  function describe() {
    note(
      finished
        ? '10분 예열이 끝났습니다. 마지막 순간의 바람을 계속 보여 줍니다.'
        : `나비에–스토크스 방정식을 지금 이 기기에서 풉니다. 세운 색 면은 온도, 줄기는 바람입니다. 온도는 최대 ${speed}배, 바람은 ${drift}배 빠르게 보여 줍니다.`,
    );
  }
  function stop() {
    worker?.terminate();
    if (group) discard(group);
    worker = group = flow = air = null;
    cuts = [];
    panel.hidden = true;
  }
  function start(id: string, name: string, inOffice: boolean) {
    stop();
    current = [id, name, inOffice];
    paused = finished = false;
    panel.hidden = false;
    pause.textContent = '멈춤';
    pause.hidden = false;
    q('strong').textContent = name;
    q('.air-time').textContent = '';
    q<HTMLProgressElement>('progress').value = 0;
    studio.textContent = office.textContent = '–';
    note('계산을 준비하고 있습니다.');
    const mine = new AirWorker();
    worker = mine;
    mine.onmessage = ({ data }: MessageEvent<Report>) => {
      if (worker !== mine) return;
      if (data.type === 'room') {
        build(data.room, inOffice);
        describe();
        return;
      }
      show(data.frame);
      if (!data.finished) return;
      finished = true;
      pause.hidden = true;
      describe();
      mine.terminate();
    };
    mine.onerror = (error) => {
      console.error(error.message);
      if (worker !== mine) return;
      mine.terminate();
      pause.hidden = true;
      note('이 기기에서 계산을 이어 가지 못했습니다. 처음부터 다시 시작해 보세요.');
    };
    send({ type: 'start', id, spacing, speed });
  }
  function toggle() {
    if (!worker || finished) return;
    paused = !paused;
    pause.textContent = paused ? '계속' : '멈춤';
    send({ type: 'run', on: !paused });
  }
  panel.onclick = (event) => {
    const button = (event.target as Element).closest<HTMLElement>('[data-air]');
    if (button?.dataset.air === 'again') start(...current);
    if (button?.dataset.air === 'pause') toggle();
  };
  // A hidden tab has nothing to show, so the solver rests until it returns.
  document.addEventListener('visibilitychange', () => {
    if (!finished) send({ type: 'run', on: !document.hidden && !paused });
  });
  return {
    start,
    stop,
    toggle,
    get active() {
      return worker !== null;
    },
    /** Carry the dust along. Returns whether the picture changed. */
    move(seconds: number) {
      if (!air || !flow || paused) return false;
      flow.move(air, seconds * drift);
      return true;
    },
  };
}
