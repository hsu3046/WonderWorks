// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {LinearFilter, LinearMipmapLinearFilter, Mesh, NoColorSpace, RepeatWrapping, SRGBColorSpace, TextureLoader, type BufferGeometry, type Texture} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

const at = (name: string): string => `${import.meta.env.BASE_URL}assets/${name}`;

async function image(name: string, colour: boolean, repeat = true): Promise<Texture> {
  const texture = await new TextureLoader().loadAsync(at(name));
  texture.colorSpace = colour ? SRGBColorSpace : NoColorSpace;
  if (repeat) texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.anisotropy = 8;
  return texture;
}
export interface Skin { colour: Texture; normal: Texture }
export interface Assets {
  rocks: Map<string, BufferGeometry>;
  boulder: Skin; dome: Skin; stone: Skin; sand: Skin; shingle: Skin;
  leaves: Texture; leavesDetail: Texture; moon: Texture;
}
export async function load(): Promise<Assets> {
  // A glTF file measures its textures from the top; these files are flipped to match on upload.
  const skin = async (name: string, flip: boolean): Promise<Skin> => {
    const [colour, normal] = await Promise.all([image(`${name}-colour.webp`, true), image(`${name}-normal.webp`, false)]);
    colour.flipY = normal.flipY = flip;
    return {colour, normal};
  };
  const [file, boulder, dome, stone, sand, shingle, leaves, leavesDetail, moon] = await Promise.all([
    new GLTFLoader().loadAsync(at('rocks.glb')), skin('boulder', false), skin('dome', false), skin('stone', false),
    skin('damp_sand', true), skin('river_small_rocks', true),
    image('leaves.webp', true, false), image('leaves-detail.webp', false, false), image('moon.webp', true),
  ]);
  const rocks = new Map<string, BufferGeometry>();
  file.scene.traverse(object => { if (object instanceof Mesh) rocks.set(object.name, object.geometry as BufferGeometry); });
  return {rocks, boulder, dome, stone, sand, shingle, leaves, leavesDetail, moon};
}
