// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as THREE from 'three';
import {sunDir} from './env.js';
import {rng} from './rng.js';
import {buildTrees} from '../world/vegetation.js';
import {createField} from '../world/terrain-field.js';
import {L} from '../layout.js';
import {buildAtlases} from './vegetation-atlases.js';
import {simplifyIndex} from './geometry-lod.js';

self.onmessage=async({data:{id,type,input}})=>{
  try {
    if(type==='terrain'){
      const {sample,...grid}=createField(L).grid;
      const buffers=Object.values(grid).filter(ArrayBuffer.isView).map(a=>a.buffer);
      self.postMessage({id,result:grid},buffers);
    }else if(type==='trees'){
      const {heightAt}=createField(L,input);
      const result=buildTrees({THREE,L,rng,sunDir,modules:{terrain:{heightAt}}});
      const buffers=[];
      for (const batch of [...Object.values(result.acc),result.cores,...Object.values(result.fol)]) {
        for (const [key,values] of Object.entries(batch)) {
          if (!Array.isArray(values) || !values.length) continue;
          batch[key]=key==='idx' ? new Uint32Array(values) : new Float32Array(values);
          buffers.push(batch[key].buffer);
        }
      }
      self.postMessage({id,result},buffers);
    }else if(type==='atlases'){
      const result=await buildAtlases(true);
      const buffers=new Set(result.flatMap(t=>[t.data.buffer,...t.mipmaps.map(m=>m.data.buffer)]));
      self.postMessage({id,result},[...buffers]);
    }else{
      const result=await simplifyIndex(input);
      self.postMessage({id,result},[result.indices.buffer]);
    }
  }catch(error){self.postMessage({id,error:error.message,result:null});}
};
