// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {SRGBColorSpace,TextureLoader, type WebGLRenderer} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {KTX2Loader} from 'three/addons/loaders/KTX2Loader.js';

// One cache per scene. Failed requests can be retried and never poison the cache.
function cache<T>(load:(url:string)=>Promise<T>) {
  const requests=new Map<string,Promise<T>>();
  return (url:string)=>{
    if(!requests.has(url))requests.set(url,load(url).catch(error=>{requests.delete(url);throw error}));
    return requests.get(url)!;
  };
}
export function assets(renderer:WebGLRenderer,signal:AbortSignal,basisPath?:string) {
  const gltf=new GLTFLoader(),images=new TextureLoader();
  const compressed=basisPath?new KTX2Loader().setTranscoderPath(basisPath).detectSupport(renderer):null;
  if(compressed){
    gltf.setKTX2Loader(compressed);
    signal.addEventListener('abort',()=>compressed.dispose(),{once:true});
  }
  const model=cache((url)=>gltf.loadAsync(url));
  const colorMap=cache(async url=>{
    const ktx=/\.ktx2(?:\?|$)/i.test(url);
    if(ktx&&!compressed)throw Error('Supply a Basis transcoder path for KTX2');
    const texture=await (ktx?compressed!:images).loadAsync(url);
    texture.colorSpace=SRGBColorSpace;
    return texture;
  });
  return {model,colorMap};
}
