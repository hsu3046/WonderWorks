// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as THREE from 'three';

// Fixed interior lighting only. The sky and pond still update in the live world.
export async function indoorLight(name) {
  if(typeof DecompressionStream==='undefined')return null;
  try {
    const response=await fetch('./generated/probes/'+name+'.bin.gz',{signal:AbortSignal.timeout(8000)});
    if(!response.ok)throw Error('HTTP '+response.status);
    const raw=await response.arrayBuffer();
    // Some hosts decompress .gz assets while serving them.
    const header=new Uint8Array(raw);
    const data=header[0]===31 && header[1]===139 && raw.byteLength!==384*512*8
      ? await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
      : raw;
    if(data.byteLength!==384*512*8)throw Error('Unexpected light map size');
    const map=new THREE.DataTexture(new Uint16Array(data),384,512,THREE.RGBAFormat,THREE.HalfFloatType);
    map.mapping=THREE.CubeUVReflectionMapping;
    map.colorSpace=THREE.LinearSRGBColorSpace;
    map.minFilter=map.magFilter=THREE.LinearFilter;
    map.needsUpdate=true;
    return map;
  }catch(error){
    console.warn('[lighting] Rebuilding '+name+' light locally:',error.message);
    return null;
  }
}
