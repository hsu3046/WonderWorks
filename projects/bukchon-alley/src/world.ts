// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {
  CubeCamera,
  HalfFloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  NoColorSpace,
  PMREMGenerator,
  RepeatWrapping,
  Scene,
  SRGBColorSpace,
  Texture,
  Vector2,
  Vector3,
  WebGLCubeRenderTarget,
  type PerspectiveCamera,
  type WebGLRenderer,
  type WebGLRenderTarget,
} from 'three';
import { glazing, room } from './glass';
import { inflate, unpack, type Lane } from './lane';
import { foliage } from './leaves';
import { lettering } from './signs';
import { backdrop } from './sky';
import { finishCopies, LAYERS, OLD, picture, probe, stack, surface, TILED } from './surface';
import { cables } from './wires';
import cityUrl from './assets/far.webp';
import cityGlowUrl from './assets/far-glow.webp';
import laneUrl from './assets/lane.bin?url';
import groundA from './assets/ground-a.webp';
import groundB from './assets/ground-b.avif';
import leavesUrl from './assets/leaves.avif';
import signsUrl from './assets/signs.webp';
import weatherUrl from './assets/weather.avif';

const files = import.meta.glob<string>('./assets/*-[anp].avif', { eager: true, query: '?url', import: 'default' });
const urls = (names: string[], kind: 'a' | 'n' | 'p') => names.map((name) => files[`./assets/${name}-${kind}.avif`]);

async function flat(renderer: WebGLRenderer, url: string, colour: boolean): Promise<Texture> {
  const map = new Texture(await picture(url));
  map.flipY = false;
  map.colorSpace = colour ? SRGBColorSpace : NoColorSpace;
  map.minFilter = LinearMipmapLinearFilter;
  map.magFilter = LinearFilter;
  map.wrapS = map.wrapT = RepeatWrapping;
  map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  map.needsUpdate = true;
  renderer.initTexture(map);
  await finishCopies(renderer, map);
  return map;
}

/** Keeps a picture of the lane in every direction, for polished and glazed surfaces. */
class Mirror {
  private readonly renderer: WebGLRenderer;
  private readonly scene: Scene;
  private readonly targets: WebGLCubeRenderTarget[];
  private readonly rig: CubeCamera;
  private readonly filter: PMREMGenerator;
  private smooth: WebGLRenderTarget | null = null;
  private front = 0;
  private face = 6;
  private stale = false;

  constructor(renderer: WebGLRenderer, scene: Scene, eye: Vector3, size: number) {
    this.renderer = renderer;
    this.scene = scene;
    this.targets = [0, 1].map(
      () => new WebGLCubeRenderTarget(size, { type: HalfFloatType, generateMipmaps: true, minFilter: LinearMipmapLinearFilter }),
    );
    this.rig = new CubeCamera(0.2, 300, this.targets[0]);
    this.rig.coordinateSystem = renderer.coordinateSystem;
    this.rig.updateCoordinateSystem();
    this.rig.position.copy(eye);
    this.rig.updateMatrixWorld(true);
    this.filter = new PMREMGenerator(renderer);
    room.eye.value.copy(eye);
    room.lane.value = this.targets[0].texture;
  }

  /** Ask for a new picture; it is taken one side per frame. */
  renew(): void {
    if (this.face > 5) this.face = 0;
    else this.stale = true;
  }

  private side(): void {
    const target = this.targets[1 - this.front];
    target.texture.generateMipmaps = this.face === 5;
    const before = this.renderer.getRenderTarget();
    this.renderer.setRenderTarget(target, this.face);
    this.renderer.render(this.scene, this.rig.children[this.face] as PerspectiveCamera);
    this.renderer.setRenderTarget(before);
    if (++this.face < 6) return;
    this.front = 1 - this.front;
    room.lane.value = target.texture;
    this.smooth = this.filter.fromCubemap(target.texture, this.smooth);
    probe.mirror.value = this.smooth.texture;
    const high = this.smooth.height,
      top = Math.log2(high) - 2;
    probe.mirrorSize.value.set(1 / (3 * Math.max(2 ** top, 112)), 1 / high, top);
    if (this.stale) {
      this.stale = false;
      this.face = 0;
    }
  }

  /** True while a new picture is being taken. */
  tick(): boolean {
    if (this.face > 5) return false;
    this.side();
    return true;
  }

  now(): void {
    this.face = 0;
    this.stale = false;
    while (this.tick());
  }
}

export async function buildWorld(renderer: WebGLRenderer, samples: number, small: boolean, progress: (share: number) => void) {
  const scene = new Scene();
  scene.matrixWorldAutoUpdate = false;
  const size = small ? 512 : 1024;
  let done = 0;
  const count = LAYERS.length + TILED.length + OLD.length + 8;
  const one = () => progress(++done / count);
  const mark = <V>(value: V) => {
    one();
    return value;
  };
  const [lane, albedo, relief, aged, marksA, marksB, weather, leaves, signs, city, cityGlow] = await Promise.all([
    fetch(laneUrl).then(inflate).then(unpack).then(mark),
    stack(renderer, urls(LAYERS, 'a'), size, true, one),
    stack(renderer, urls(TILED, 'n'), size, false, one),
    stack(renderer, urls(OLD, 'p'), size, true, one),
    flat(renderer, groundA, false).then(mark),
    flat(renderer, groundB, false).then(mark),
    flat(renderer, weatherUrl, false).then(mark),
    flat(renderer, leavesUrl, false).then(mark),
    flat(renderer, signsUrl, true).then(mark),
    flat(renderer, cityUrl, true).then(mark),
    flat(renderer, cityGlowUrl, true).then(mark),
  ]);
  const maps = { albedo, relief, aged, marksA, marksB, weather };
  for (const { name, geometry, origin, size: span, uv } of lane.chunks) {
    const mesh = new Mesh(geometry, name === 'leaves' ? foliage(leaves, uv, samples > 0) : surface(maps, uv));
    mesh.name = name;
    mesh.position.set(...origin);
    mesh.scale.setScalar(span);
    if (name === 'leaves') mesh.renderOrder = 2;
    scene.add(mesh);
  }
  const pixels = { value: new Vector2(1, 1) };
  scene.add(...glazing(lane.panes), lettering(lane.signs, signs), cables(lane.wires, pixels), backdrop(city, cityGlow));
  scene.updateMatrixWorld(true);
  const mirror = new Mirror(renderer, scene, new Vector3(-9.2, 2.15, -3.7), small ? 128 : 256);
  return { scene, mirror, pixels, walk: lane.walk satisfies Lane['walk'] };
}
