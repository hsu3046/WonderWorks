// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {
  BufferAttribute, DataTexture, FloatType, LinearFilter, LinearMipmapLinearFilter, Mesh, NearestFilter,
  RedFormat, RepeatWrapping, SRGBColorSpace, TextureLoader, type Texture,
} from 'three';
import {GLTFLoader, type GLTF} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {unzlibSync} from 'three/addons/libs/fflate.module.js';
import {Passage, random, type Survey} from './route';
import {file} from './paths';

export const asset = (name: string) => file('karst/' + name);
export interface Maps { colour: Texture; normal: Texture }
export interface Library {
  passage: Passage;
  chambers: GLTF[];
  rock: Maps;
  stratum: Maps;
  calcite: Maps;
  shingle: Maps;
  sun: DataTexture;
  penumbra: DataTexture;
  noise: DataTexture;
  caustic: Texture;
  leaf: Texture;
  bat: GLTF;
  flight: GLTF;
  chub: GLTF;
  loach: GLTF;
  vallis: GLTF;
}

function noiseMap() {
  const rng = random(66);
  const bytes = Uint8Array.from({length: 256*256*4}, () => rng()*256);
  const image = new DataTexture(bytes, 256, 256);
  image.wrapS = image.wrapT = RepeatWrapping;
  image.generateMipmaps = true;
  image.minFilter = LinearMipmapLinearFilter;
  image.magFilter = LinearFilter;
  image.needsUpdate = true;
  return image;
}

function depthMap(buffer: ArrayBuffer) {
  const depths = new Uint16Array(unzlibSync(new Uint8Array(buffer)).buffer);
  if (depths.length !== 512*1536) throw Error('Incomplete sun atlas');
  for(let i=1;i<depths.length;i++)depths[i]+=depths[i-1];
  const sun = new DataTexture(Float32Array.from(depths, y => y*.001-30), 512, 1536, RedFormat, FloatType);
  sun.minFilter = sun.magFilter = NearestFilter;
  sun.needsUpdate = true;
  // Diffuse sunlight beneath the lake. Filter visibility, never the depth.
  const mask = Uint8Array.from(depths,(y,i)=>y<(i<512*1024?31000:15200)?255:0);
  const penumbra = new DataTexture(mask,512,1536,RedFormat);
  penumbra.minFilter = LinearMipmapLinearFilter;
  penumbra.magFilter = LinearFilter;
  penumbra.generateMipmaps = penumbra.needsUpdate = true;
  return {sun,penumbra};
}

async function levels(file:GLTF){
  const pending:Promise<void>[] = [];
  file.scene.traverse(mesh=>{
    if(!(mesh instanceof Mesh) || !mesh.userData.lod) return;
    const [view,count] = mesh.userData.lod as [number,number];
    pending.push(file.parser.getDependency('bufferView',view).then((buffer:ArrayBuffer)=>{
      const index=mesh.geometry.index as BufferAttribute;
      const data = index.array instanceof Uint32Array ? new Uint32Array(count) : new Uint16Array(count);
      MeshoptDecoder.decodeIndexBuffer(new Uint8Array(data.buffer),count,data.BYTES_PER_ELEMENT,new Uint8Array(buffer));
      mesh.userData.coarse = new BufferAttribute(data,1);
    }));
  });
  await Promise.all(pending);
}

export async function load(progress: (fraction: number) => void): Promise<Library> {
  const images = new TextureLoader();
  const models = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const total = 23;
  let count = 0;
  const report = <T>(data: T) => { progress(++count/total); return data; };
  const model = (name: string) => models.loadAsync(asset(name + '.glb')).then(report);
  async function bytes(file: string) {
    const response = await fetch(asset(file));
    if (!response.ok) throw Error('Missing ' + file);
    return report(await response.arrayBuffer());
  }
  async function map(name: string, colour = false, tile = true) {
    const image = await images.loadAsync(asset(name+'.webp'));
    if (colour) image.colorSpace = SRGBColorSpace;
    if (tile) image.wrapS = image.wrapT = RepeatWrapping;
    image.anisotropy = 2;
    return report(image);
  }
  async function material(name: string, detail: string = name+'-n') {
    const [colour, normal] = await Promise.all([map(name, true), map(detail)]);
    return {colour,normal};
  }

  const [data, grid, light, rock, stratum, calcite, shingle, leaf, chambers, bat, flight, chub, caustic, loach, vallis] = await Promise.all([
    bytes('cave.json'), bytes('clearance.bin'), bytes('sun.bin'),
    material('rock_face_03'), material('marble_cliff_06'), material('rock_08'), material('bed-colour','bed-normal'),
    map('leaves', true, false), Promise.all([0,1,2,3,4].map(i => model('chamber-'+i))),
    model('bat'), model('flight'), model('chub'), map('caustic'), model('loach'), model('vallis'),
  ]);
  const passage = new Passage(JSON.parse(new TextDecoder().decode(data)) as Survey, new Int16Array(unzlibSync(new Uint8Array(grid)).buffer));
  await Promise.all(chambers.map(levels));
  return {passage, ...depthMap(light), noise: noiseMap(), rock, stratum, calcite, shingle, leaf, chambers, bat, flight, chub, caustic, loach, vallis};
}
