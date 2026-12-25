// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Everything that exists in the scene, and the order in which it moves and is drawn.
import {Vector3, type IUniform, type Mesh, type PerspectiveCamera, type WebGLRenderer} from 'three';
import {Passes} from '../../shared/runtime/flow';
import {Wind} from '../../shared/runtime/wind';
import type {Assets} from './assets';
import {Fog} from './fog';
import {Ground} from './ground';
import {HILL, Land, clamp, mix, smooth} from './land';
import {Light} from './light';
import {Picture, STILL} from './picture';
import {Plants} from './plants';
import {puffs} from './puffs';
import {sky} from './sky';
import {Stones} from './stones';

export class World {
  readonly wind = new Wind(2.4, 2.45);
  readonly land: Land;
  readonly fog: Fog;
  readonly light: Light;
  readonly picture: Picture;
  readonly plants: Plants;
  private readonly stones: Stones;
  time = 0;
  private readonly casters: Mesh[];
  private dark = true;
  private sinceLook = 1;

  constructor(private readonly renderer: WebGLRenderer, assets: Assets) {
    const passes = new Passes(renderer), land = this.land = new Land(assets.heights);
    const uniforms: Record<string, IUniform> = {...this.wind.uniforms}, stones = this.stones = new Stones(assets, land, uniforms);
    const plants = this.plants = new Plants(land, stones.rocks);
    this.light = new Light(passes, plants.tops());
    this.fog = new Fog(passes, land, plants.drag(), this.wind);
    // Every material shares these, so one change reaches them all.
    Object.assign(uniforms, this.light.uniforms, this.fog.uniforms);
    for (const mesh of stones.meshes) Object.assign(mesh.material.uniforms, uniforms);
    const ground = new Ground(assets, land, uniforms);
    plants.build(assets, uniforms);
    this.picture = new Picture(renderer, passes, uniforms, puffs(passes));
    this.picture.solid.add(...ground.meshes, ...stones.meshes, ...plants.meshes, sky(uniforms));
    this.casters = [...ground.meshes, ...stones.meshes, ...plants.meshes];
    this.relight();
  }
  /** The hour changed: the sun, its colours and every shadow follow. */
  relight(): void {
    this.light.aim();
    // Eyes open wider in the dark.
    const {height} = this.light;
    this.picture.exposure = height > 9 ? mix(1.05, .62, smooth(9, 42, height)) : mix(1.05, 1.9, smooth(9, -4, height));
    this.dark = true;
  }
  /** Compile everything without freezing the page. */
  async prepare(camera: PerspectiveCamera): Promise<void> { await this.picture.prepare(camera); }
  update(seconds: number): void {
    this.time += seconds;
    this.light.uniforms.uTime!.value = this.time;
    this.wind.update(seconds);
    if (seconds) this.fog.update(seconds);
    this.sinceLook += seconds;
    if (this.sinceLook > .4) {
      this.sinceLook = 0;
      void this.fog.look(this.renderer).catch(() => {});
    }
  }
  /** `fresh` tells whether anything but the grain has changed. Returns whether another frame would still help. */
  draw(camera: PerspectiveCamera, fresh: boolean): boolean {
    if (this.dark) {
      const near = new Vector3(HILL.x - 6, this.land.map(HILL.x, HILL.z), HILL.z - 2);
      this.stones.see(null);
      for (const mesh of this.casters) mesh.visible = true;
      this.light.shade(this.renderer, this.picture.solid, this.casters, near, 58);
      this.dark = false;
      fresh = true;
    }
    camera.updateMatrixWorld();
    this.stones.see(camera);
    this.plants.see(camera.position);
    this.picture.draw(camera, fresh);
    return this.picture.still < STILL;
  }
  /** Metres of fog above a point: 0 in clear air. */
  inside(place: Vector3): number { return clamp(this.fog.top(place.x, place.z) - place.y, 0, 60); }
}
