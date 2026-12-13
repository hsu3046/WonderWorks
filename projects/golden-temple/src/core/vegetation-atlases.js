// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {cachedAtlas,atlasBytes} from './atlas-cache.js';
import {rng} from './rng.js';
import {makeMapleAtlas,makeMapleHeroAtlas,makeSamaraTexture,makePineAtlas,makeBlossomAtlas,makeShrubAtlas,makeFernTexture} from '../world/vegetation-tex.js';

const recipes=[
  ['veg-maple-tex',makeMapleAtlas,2048],
  ['veg-samara-tex',makeSamaraTexture,512],
  ['veg-pine-tex',makePineAtlas,1024],
  ['veg-blossom-tex',makeBlossomAtlas,1024],
  ['veg-shrub-tex',makeShrubAtlas,1024],
  ['veg-fern-tex',makeFernTexture],
  ['veg-maple-hero-tex',makeMapleHeroAtlas,1536],
];
export async function buildAtlases(cache){
  return Promise.all(recipes.map(async([key,make,size])=>
    atlasBytes(await cachedAtlas(key,()=>make(rng(key),size),cache))));
}
