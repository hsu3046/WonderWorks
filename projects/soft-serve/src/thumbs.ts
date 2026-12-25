// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {Box3, Color, DirectionalLight, OrthographicCamera, Scene, Vector2, Vector3, type Texture, type WebGLRenderer} from 'three';
import type {Item} from './shelf.ts';
import {SUN, SUN_COLOR, SUN_POWER} from './studio.ts';

const SIZE = 160;

/** Small pictures for the tray, taken of the real objects. */
export function thumbnails(renderer: WebGLRenderer, light: Texture, items: Item[]): Map<Item, HTMLCanvasElement> {
  const scene = new Scene(), camera = new OrthographicCamera(-1, 1, 1, -1, 1, 200), sun = new DirectionalLight(SUN_COLOR, SUN_POWER * .8), made = new Map<Item, HTMLCanvasElement>();
  const size = renderer.getSize(new Vector2()), ratio = renderer.getPixelRatio(), box = new Box3(), middle = new Vector3(), extent = new Vector3();
  scene.environment = light;
  scene.environmentIntensity = .8;
  scene.background = new Color('#ffffff');
  sun.position.copy(SUN);
  scene.add(sun);
  renderer.setPixelRatio(1);
  renderer.setSize(SIZE, SIZE, false);
  const {toneMapping} = renderer;
  for (const item of items) {
    const {group} = item, {parent} = group, at = group.position.clone();
    group.position.set(0, 0, 0);
    scene.add(group);
    scene.updateMatrixWorld(true);
    box.setFromObject(group);
    box.getCenter(middle); box.getSize(extent);
    const half = Math.max(extent.x, extent.y) * .56;
    camera.left = camera.bottom = -half; camera.right = camera.top = half;
    camera.position.copy(middle).add(new Vector3(0, half * 1.1, 40));
    camera.lookAt(middle);
    camera.updateProjectionMatrix();
    renderer.shadowMap.needsUpdate = false;
    renderer.render(scene, camera);
    const picture = document.createElement('canvas');
    picture.width = picture.height = SIZE;
    picture.getContext('2d')!.drawImage(renderer.domElement, 0, 0, SIZE, SIZE);
    made.set(item, picture);
    parent?.add(group);
    group.position.copy(at);
  }
  renderer.toneMapping = toneMapping;
  renderer.setPixelRatio(ratio);
  renderer.setSize(size.x, size.y, false);
  return made;
}
