// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {RepeatWrapping, SRGBColorSpace, TextureLoader, type Texture} from 'three';
import type {BiomeId} from './biomes.ts';

export interface TextureBundle {
  readonly barkColor: Texture;
  readonly barkNormal: Texture;
  readonly rockColor: Texture;
  readonly rockNormal: Texture;
  readonly groundColor: Texture;
  readonly groundNormal: Texture;
  readonly skies: Record<BiomeId, Texture>;
  readonly dispose: () => void;
}

/** Local CC0 maps. The sky is also used for diffuse and specular lighting. */
export async function createNaturalTextures(): Promise<TextureBundle> {
  const loader = new TextureLoader();
  const load = async (name: string, panorama = false) => {
    const map = await loader.loadAsync('./habitat/' + name + '.webp');
    if (!name.includes('nor_gl')) map.colorSpace = SRGBColorSpace;
    map.wrapS = RepeatWrapping;
    if (!panorama) {
      map.wrapT = RepeatWrapping;
      map.anisotropy = 4;
    }
    return map;
  };
  const maps = await Promise.all([
    load('bark_brown_02_diff_1k-v2'),
    load('bark_brown_02_nor_gl_1k-v2'),
    load('rock_boulder_dry_diff_1k-v2'),
    load('rock_boulder_dry_nor_gl_1k-v2'),
    load('forest_ground_04_diff_1k-v2'),
    load('forest_ground_04_nor_gl_1k-v2'),
    load('rainforest_trail', true),
    load('autumn_forest_03', true),
    load('klippad_sunrise_2', true),
  ]);
  const [barkColor, barkNormal, rockColor, rockNormal, groundColor, groundNormal, rainforest, autumn, desert] = maps;
  return {
    barkColor,
    barkNormal,
    rockColor,
    rockNormal,
    groundColor,
    groundNormal,
    skies: {rainforest, autumn, desert, conservatory: rainforest},
    dispose() {
      for (const map of maps) map.dispose();
    },
  };
}
