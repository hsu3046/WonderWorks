// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import skyURL from '../../../projects/skyglider/public/assets/sky.hdr?url';
import {textureField, surfaceField} from '../../../projects/watershed/src/textures.ts';
import {cloudVolume} from '../../../projects/watershed/src/clouds.ts';
import {ripples, chop} from '../../../projects/moonlit-river/src/tiles';
import bedURL from '../../../projects/moonlit-river/public/assets/river_small_rocks-colour.webp?url';
import cragURL from '../../../projects/fog-mountain/public/assets/crag-colour.webp?url';
import rockNURL from '../../../projects/fog-mountain/public/assets/crag-normal.webp?url';
import grassURL from '../../../projects/fog-mountain/public/assets/turf-colour.webp?url';
import turfNURL from '../../../projects/fog-mountain/public/assets/turf-normal.webp?url';
import leavesURL from '../../../projects/fog-mountain/public/assets/leaves.webp?url';
import foliageURL from '../../../projects/fog-mountain/public/assets/leaves-detail.webp?url';
import cliffURL from '../../../projects/fog-mountain/public/assets/rocks.glb?url';
import logoURL from '../assets/logo.svg?url';
import bernURL from '../assets/bern.webp?url';
import lakeURL from '../assets/lake.webp?url';
import sitesURL from '../assets/sites.webp?url';
import sunURL from '../assets/sunlight.webp?url';
import ceilingURL from '../assets/ceiling.webp?url';
import terrainURL from '../assets/terrain.bin?url';
import detailURL from '../assets/sites.bin?url';
import bathURL from '../assets/basins.bin?url';
import townsURL from '../assets/towns.bin?url';
import {Districts} from './districts';
import {unpack, lakebed, LOCAL, REGIONAL} from './relief.ts';

export type Assets = Awaited<ReturnType<typeof load>>;

function field(values: Uint16Array | Uint8Array, size: number, height=size) {
  // RG8 can be filtered even on WebGL 2 devices without float filtering.
  const texture = new T.DataTexture(new Uint8Array(values.buffer,values.byteOffset,values.byteLength),
    size, height, T.RGFormat);
  texture.magFilter = texture.minFilter = T.LinearFilter;
  texture.wrapS = texture.wrapT = size===height ? T.MirroredRepeatWrapping : T.ClampToEdgeWrapping;
  texture.needsUpdate = true;
  return texture;
}

function waves({data,size}: ReturnType<typeof textureField>) {
  const texture = new T.DataTexture(data,size,size);
  texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.generateMipmaps=true;
  texture.minFilter=T.LinearMipmapLinearFilter;
  texture.magFilter=T.LinearFilter;
  texture.needsUpdate=true;
  return texture;
}

function clouds() {
  const {data,size,depth} = cloudVolume();
  const volume = new T.Data3DTexture(data, size, size, depth);
  volume.minFilter = volume.magFilter = T.LinearFilter;
  volume.wrapS = volume.wrapT = T.RepeatWrapping;
  volume.needsUpdate = true;
  return volume;
}

async function inflate(url: string) {
  const response = await fetch(url);
  if (!response.ok || !response.body) throw Error('Survey unavailable');
  const stream = response.body.pipeThrough(new DecompressionStream('deflate'));
  return new Response(stream).arrayBuffer();
}

const frame = () => new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()));

export async function load(progress: (fraction: number) => void,handset=false) {
  const loader = new T.TextureLoader();
  let done = 0;
  const track = async <V>(source: Promise<V>) => {
    const data = await source;
    progress(++done/22);
    return data;
  };
  async function map(url: string, repeat = true, flipY = false, colour = true, mobileSize=0) {
    const t = await loader.loadAsync(url);
    // A full set of three 4096² colour atlases with mips occupies
    // 256 MiB. Scale just these for a small screen, retaining the exact
    // height, shoreline and sunlight samples on every device.
    if(handset && mobileSize && t.image.width>mobileSize){
      const page=document.createElement('canvas');
      page.width=page.height=mobileSize;
      const paint=page.getContext('2d',{alpha:false,willReadFrequently:true});
      if(paint){
        paint.imageSmoothingQuality='high';
        paint.drawImage(t.image,0,0,mobileSize,mobileSize);
        (t as T.Texture).image=page;
      }
    }
    t.colorSpace = colour ? T.SRGBColorSpace : T.NoColorSpace;
    t.flipY = flipY;
    t.wrapS = t.wrapT = repeat ? T.RepeatWrapping : T.MirroredRepeatWrapping;
    return t;
  }
  const [dtm, patches, chart, buildings, bern, lake, sites, sunlight, ceiling, grass, crag, rockN, leaves, turfN, foliage, bed, panorama, file, logo] = await Promise.all([
    track(inflate(terrainURL)),track(inflate(detailURL)),track(inflate(bathURL)),track(inflate(townsURL)),
    track(map(bernURL,false,false,true,2048)),track(map(lakeURL,false,false,true,2560)),track(map(sitesURL,false,false,true,2560)),
    track(map(sunURL,false,false,false)),track(map(ceilingURL,false,false,false)),
    track(map(grassURL,true,true)),track(map(cragURL)),track(map(rockNURL,true,false,false)),
    track(map(leavesURL,false,true)),track(map(turfNURL,true,true,false)),track(map(foliageURL,false,true,false)),
    track(map(bedURL,true,true)),track(new HDRLoader().loadAsync(skyURL)),
    track(new GLTFLoader().loadAsync(cliffURL)),track(map(logoURL,false)),
  ]);
  logo.wrapS=logo.wrapT=T.ClampToEdgeWrapping;
  logo.anisotropy=8;
  const ground=unpack(dtm,patches);
  const rocks=new Map<string,T.BufferGeometry>();
  file.scene.traverse(node=>{
    if(node instanceof T.Mesh)rocks.set(node.name,node.geometry);
  });
  panorama.wrapS = T.RepeatWrapping;
  const ripple=ripples(), froth=chop();
  ripple.anisotropy=froth.anisotropy=1;
  await track(frame());
  const pattern=waves(textureField()), texture=waves(surfaceField());
  await track(frame());
  const cloud=clouds();
  await track(frame());
  return {towns:new Districts(ground,new Int16Array(buildings)),panorama, pattern, texture, ground, bern, lake, sites, sunlight, ceiling, grass, crag, rockN, leaves,
    cloud, rocks, ripple, froth, bed, turfN, foliage, logo, basins:field(lakebed(chart),3400,1200),
    local:field(ground.local,LOCAL),regional:field(ground.regional,REGIONAL),patches:field(ground.patches,2000)};
}
