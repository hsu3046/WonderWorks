// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Fish kit and models by Nachat Aquarium, CC0 1.0.
import * as T from 'three';
import {createFish,loadFish,fishStats} from '../vendor/fish/fish-kit.js';
import {fishSpecies} from './fish-species';
import {causticGLSL,waterUniforms} from './water-field';

export async function loadKoi(){
 const ids=fishSpecies.map(s=>s.name);
 await loadFish(import.meta.env.BASE_URL+'fish/',ids);
 for(const id of ids)if(!fishStats(id))throw Error('Missing pond fish: '+id);
 return ids;
}
export async function createKoi(scene:T.Scene,sizes:readonly number[],models:ReturnType<typeof loadKoi>){
 const ids=await models;
 return ids.map((id,i)=>{
  const actor=createFish(id,sizes[i]!*220);
  actor.setDetail('high');
  actor.object.name=id;
  const seen=new Set<T.Material>();
  actor.object.traverse(o=>{
   if(!(o instanceof T.Mesh))return;
   o.receiveShadow=true;
   const m=o.material;
   if(!(m instanceof T.MeshStandardMaterial)||seen.has(m))return;
   seen.add(m);
   // Add pond lighting after the kit's articulated fin and body deformation.
   const compile=m.onBeforeCompile.bind(m),key=m.customProgramCacheKey();
   m.customProgramCacheKey=()=>key+'-pond';
   m.onBeforeCompile=(shader,renderer)=>{
    compile(shader,renderer);
    Object.assign(shader.uniforms,waterUniforms);
    shader.vertexShader='varying vec3 vPond;\n'+shader.vertexShader.replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nvPond=(modelMatrix*vec4(transformed,1.)).xyz;');
    shader.fragmentShader='varying vec3 vPond;\n'+causticGLSL+shader.fragmentShader.replace('#include <opaque_fragment>','outgoingLight+=diffuseColor.rgb*vec3(.18,.21,.15)*causticLight(vPond);\n#include <opaque_fragment>');
   };
  });
  scene.add(actor.object);
  return actor;
 });
}
