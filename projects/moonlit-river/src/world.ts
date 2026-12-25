// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Everything that exists in the scene, and the order in which it moves and is drawn.
import {CubeCamera, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, Vector3, WebGLCubeRenderTarget, type IUniform, type Mesh, type PerspectiveCamera, type WebGLRenderer} from 'three';
import {Passes} from '../../shared/runtime/flow';
import {Wind} from '../../shared/runtime/wind';
import type {Assets} from './assets';
import {Forest} from './forest';
import {Ground} from './ground';
import {Light} from './light';
import {Picture} from './picture';
import {River} from './river';
import {Skin} from './skin';
import {Sky} from './sky';
import {Spray} from './spray';
import {Stones} from './stones';
import {chop, ripples} from './tiles';
import {Water} from './water';

export class World {
  readonly wind = new Wind(2.6, 2.75);
  readonly light: Light;
  readonly river: River;
  readonly skin: Skin;
  readonly stones: Stones;
  readonly picture: Picture;
  readonly sky: Sky;
  time = 0;
  private readonly passes: Passes;
  private readonly water: Water;
  private readonly around: WebGLCubeRenderTarget;
  private readonly eye: CubeCamera;
  private readonly casters: Mesh[];
  private dark = true;
  private stale = true;

  constructor(private readonly renderer: WebGLRenderer, assets: Assets) {
    this.passes = new Passes(renderer);
    this.light = new Light(renderer.capabilities.maxTextureSize);
    this.river = new River(this.passes, this.wind);
    const ripple = ripples();
    this.skin = new Skin(this.passes, this.river, ripple);
    const uniforms: Record<string, IUniform> = {...this.wind.uniforms, ...this.light.uniforms, ...this.river.uniforms, ...this.skin.uniforms};
    this.stones = new Stones(assets, uniforms);
    this.sky = new Sky(assets.moon, uniforms);
    const ground = new Ground(assets, uniforms);
    this.water = new Water(ripple, chop(), uniforms);
    this.picture = new Picture(renderer, this.passes, this.water);
    const forest = new Forest(assets, uniforms);
    this.picture.solid.add(...this.stones.meshes, ...forest.meshes, ground.mesh, this.sky.mesh);
    this.picture.wet.add(this.water.mesh, new Spray(uniforms, this.water.own.uScreen).points);
    this.casters = [ground.mesh, ...this.stones.meshes, ...forest.meshes];
    this.around = new WebGLCubeRenderTarget(192, {type: HalfFloatType, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter});
    this.eye = new CubeCamera(.3, 300, this.around);
    this.eye.position.set(-3, 2.5, 1);
    this.water.own.tAround.value = this.around.texture;
    this.river.obstruct(this.stones.heights);
    this.river.fill();
  }
  /** The moon moved: its colours, shadows and reflections have to be drawn again. */
  relight(): void {
    this.light.aim();
    this.sky.phase.value = this.light.phase;
    this.dark = this.stale = true;
  }
  /** Rocks moved. Their reflection may wait until the hand lets go; their shadow may not. */
  settleRocks(done: boolean): void {
    this.stones.settle();
    this.river.obstruct(this.stones.heights);
    this.dark = true;
    this.stale ||= done;
  }
  /** Compile everything without freezing the page. */
  async prepare(camera: PerspectiveCamera): Promise<void> { await this.picture.prepare(camera); }
  update(seconds: number): void {
    this.time += seconds;
    this.light.uniforms.uTime.value = this.time;
    this.wind.update(seconds);
    this.river.update(seconds, this.time);
    this.skin.update(seconds, this.time);
  }
  draw(camera: PerspectiveCamera): void {
    if (this.dark) this.light.shade(this.renderer, this.picture.solid, this.casters, new Vector3(-5, 0, 3), 38);
    if (this.stale) this.eye.update(this.renderer, this.picture.solid);
    this.dark = this.stale = false;
    this.picture.draw(camera, this.time);
  }
}
