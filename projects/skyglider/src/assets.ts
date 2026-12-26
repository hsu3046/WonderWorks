// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. https://www.aib.vote
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {LOCAL_MODELS,type LocalModel} from './local-scenery-layout';
export interface LocalAssets {models:Record<LocalModel,T.Group>;flowers:T.Texture;}
export type Assets = Awaited<ReturnType<typeof loadAssets>>;
const url=(name:string)=>`${import.meta.env.BASE_URL}assets/${name}`;
const textures=(manager?:T.LoadingManager)=>{const loader=new T.TextureLoader(manager);return async(name:string,color=true)=>{const map=await loader.loadAsync(url(`storybook/${name}.webp`));if(color)map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;return map;};};
/** The dusk painting is fetched the first time someone asks for night. */
export const loadNightView=()=>textures()('panorama-night');

export async function loadAssets(progress:(text:string)=>void) {
  const manager=new T.LoadingManager();
  manager.onProgress=(_url,done,total)=>progress(`Gathering the forest · ${Math.round(done/total*100)}%`);
  const picture=textures(manager), gltf=new GLTFLoader(manager);
  const [models,squirrel,bark,barkNormal,panorama,flowers]=await Promise.all([
    Promise.all(LOCAL_MODELS.map(async name=>[name,(await gltf.loadAsync(url(`local/${name}.glb`))).scene] as const)),
    gltf.loadAsync(`${import.meta.env.BASE_URL}assets/squirrel-v4.glb`),
    picture('bark'),picture('bark-normal',false),picture('panorama-day'),picture('wildflowers'),
  ]);
  for(const map of [bark,barkNormal]){map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=8;}
  const entries=Object.fromEntries(models) as Record<LocalModel,T.Group>;
  for(const model of Object.values(entries))model.traverse(o=>{if(o instanceof T.Mesh)for(const m of Array.isArray(o.material)?o.material:[o.material])for(const value of Object.values(m))if(value instanceof T.Texture)value.anisotropy=4;});
  const local:LocalAssets={models:entries,flowers};
  return {bark,barkNormal,panorama,local,squirrel:squirrel.scene};
}
