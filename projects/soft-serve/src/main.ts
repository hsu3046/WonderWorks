// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {Color, Group, PerspectiveCamera, Scene, Vector3} from 'three';
import {buildContainer, CONTAINERS, floorOf} from './container.ts';
import {Machine, metals, OUTLET, type Star} from './machine.ts';
import {Pile} from './pile.ts';
import {Strand} from './strand.ts';
import {buildRoom, createRenderer, localLight, roomLight, SUN, SUN_COLOR, SUN_POWER} from './studio.ts';

const canvas = document.querySelector<HTMLCanvasElement>('#view')!;
const renderer = createRenderer(canvas), scene = new Scene(), camera = new PerspectiveCamera(24, 1, 10, 600);
const star: Star = {lobes: 8, depth: .24, power: .62};
scene.environment = roomLight(renderer);
scene.environmentIntensity = .6;
const {sun} = buildRoom(scene);
void sun;
const machine = new Machine(star);
scene.add(machine.group);
const pile = new Pile(), sunColor = new Vector3(SUN_COLOR.r, SUN_COLOR.g, SUN_COLOR.b).multiplyScalar(SUN_POWER);
const strand = new Strand(pile, {direction: SUN, color: sunColor});
const holder = new Group(), kind = CONTAINERS[(new URLSearchParams(location.search).get('cone') ?? 'waffle') as 'waffle'];
holder.add(buildContainer(kind.id), strand.mesh);
scene.add(holder);
pile.field.base = floorOf(kind);
pile.colors = [[255, 158, 176, .12 * 255], [255, 251, 240, .1 * 255]];
machine.setTank(0, new Color('#ff96a8'));
machine.setTank(1, new Color('#fff3dc'));
let rim = OUTLET - 4.7, held = false, last = performance.now(), offset = 0;
machine.ring.scale.setScalar(kind.hold);
addEventListener('pointerdown', () => { held = true; pile.start(); });
addEventListener('pointerup', () => { held = false; pile.stop(); });
addEventListener('pointermove', e => { offset = (e.clientX / innerWidth - .5) * 6; });
const q = new URLSearchParams(location.search);
function resize(): void {
  renderer.setPixelRatio(Math.min(2, devicePixelRatio));
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();
const metalLight = localLight(renderer, scene, new Vector3(0, 20, 9), [holder]);
for (const m of metals) { m.envMap = metalLight; m.envMapIntensity = 1; }
function frame(now: number): void {
  const dt = Math.min(.033, (now - last) / 1000);
  last = now;
  const close = q.has('close');
  camera.position.set(close ? 6 : 0, close ? 27 : 30, close ? 62 : 128);
  camera.lookAt(0, close ? 19.5 : 25.5, 0);
  const x = held ? -offset : 0;
  holder.position.x += (x - holder.position.x) * (1 - Math.exp(-dt * 8));
  const aim = OUTLET - 4.2 - Math.max(0, pile.landing.y) - (pile.phase === 'pinch' ? 1.4 : 0);
  if (pile.busy || !pile.count) rim += (aim - rim) * (1 - Math.exp(-dt * 5));
  holder.position.y = rim;
  machine.carriage.position.set(holder.position.x, rim - kind.grip, 0);
  pile.nozzle.x = -holder.position.x;
  pile.nozzle.y = OUTLET - rim;
  pile.update(dt);
  machine.turnTip(pile.roll);
  strand.sync();
  machine.update(dt, {flow: pile.flow, pulled: held, height: pile.top, filled: [true, true]});
  renderer.shadowMap.needsUpdate = true;
  renderer.render(scene, camera);
  document.querySelector<HTMLElement>('#loading')!.hidden = true;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
