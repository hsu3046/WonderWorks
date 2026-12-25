// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {LinearFilter, LinearMipmapLinearFilter, Mesh, NoColorSpace, RepeatWrapping, SRGBColorSpace, TextureLoader, type BufferGeometry, type Texture} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {unpack} from './land';

const at = (name: string): string => `${import.meta.env.BASE_URL}assets/${name}`;

async function image(name: string, colour: boolean, repeat = true, flip = true): Promise<Texture> {
  const texture = await new TextureLoader().loadAsync(at(name));
  texture.colorSpace = colour ? SRGBColorSpace : NoColorSpace;
  if (repeat) texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.flipY = flip;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.anisotropy = 8;
  return texture;
}
export interface Skin { colour: Texture; normal: Texture }
export interface Assets {
  heights: Float32Array;
  /** Open sky, dampness and steepness over the whole map. */
  info: Texture;
  rocks: Map<string, BufferGeometry>;
  crag: Skin; slab: Skin; boulder: Skin; turf: Skin; crust: Skin;
  leaves: Texture; leavesDetail: Texture;
}
async function land(): Promise<Float32Array> {
  const reply = await fetch(at('land.bin'));
  if (!reply.ok) throw new Error(`land.bin: ${reply.status}`);
  return unpack(await reply.arrayBuffer());
}
export async function load(): Promise<Assets> {
  // A glTF file measures its textures from the top; these files are flipped to match on upload.
  const skin = async (name: string, flip: boolean): Promise<Skin> => {
    const [colour, normal] = await Promise.all([image(`${name}-colour.webp`, true, true, flip), image(`${name}-normal.webp`, false, true, flip)]);
    return {colour, normal};
  };
  const [heights, info, file, crag, slab, boulder, turf, crust, leaves, leavesDetail] = await Promise.all([
    land(), image('info.webp', false, false, false), new GLTFLoader().loadAsync(at('rocks.glb')),
    skin('crag', false), skin('slab', false), skin('boulder', false), skin('turf', true), skin('crust', true),
    image('leaves.webp', true, false), image('leaves-detail.webp', false, false),
  ]);
  const rocks = new Map<string, BufferGeometry>();
  file.scene.traverse(object => { if (object instanceof Mesh) rocks.set(object.name, object.geometry as BufferGeometry); });
  return {heights, info, rocks, crag, slab, boulder, turf, crust, leaves, leavesDetail};
}
