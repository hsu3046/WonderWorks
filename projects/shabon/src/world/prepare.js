// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {N} from './gen.js';

// Compute disjoint height bands while the main thread prepares the sky and noise.
// Low-core and restricted browsers use the original synchronous builder.
export async function prepareValley() {
  const count = Math.min(4, (navigator.hardwareConcurrency || 2) - 1);
  if (count < 2 || typeof Worker === 'undefined') return;
  const workers = [];
  let timer;
  try {
    const result = {hB:new Float32Array(N*N), tA:new Float32Array(N*N), yatoIn:new Float32Array(N*N)};
    const jobs = Array.from({length:count}, (_,index) => new Promise((resolve,reject) => {
      const start = Math.floor(N*index/count), end = Math.floor(N*(index+1)/count);
      const worker = new Worker(new URL('./rows.worker.js', import.meta.url), {type:'module'});
      workers.push(worker);
      worker.onerror = event => {event.preventDefault();reject(new Error(event.message));};
      worker.onmessageerror = () => reject(new Error('Invalid terrain data'));
      worker.onmessage = ({data}) => {
        for (const key of Object.keys(result)) {
          if (!(data?.[key] instanceof Float32Array) || data[key].length !== (end-start)*N) {
            reject(new Error('Incomplete terrain band'));return;
          }
          result[key].set(data[key], start*N);
        }
        resolve();
      };
      worker.postMessage({start,end});
    }));
    await Promise.race([Promise.all(jobs),new Promise((_,reject)=>{
      timer=setTimeout(()=>reject(new Error('Terrain worker timeout')),8000);
    })]);
    return result;
  } catch (error) {
    console.warn('Building the valley on the main thread',error);
    return undefined;
  } finally {
    clearTimeout(timer);
    workers.forEach(worker=>worker.terminate());
  }
}
