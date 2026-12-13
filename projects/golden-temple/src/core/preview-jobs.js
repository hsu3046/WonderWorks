// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Each lane processes independent, deterministic inputs. A failed job falls
// back to the same builder on the main thread (including blocked Workers).
function lane() {
  let worker, id=0;
  const pending=new Map();
  function close() {
    worker?.terminate();
    worker=null;
    for(const resolve of pending.values())resolve(null);
    pending.clear();
  }
  try {
    worker=new Worker(new URL('./preview.worker.js', import.meta.url),{type:'module'});
    worker.onmessage=({data})=>{
      if(data.error)console.warn('[preview] Using local builder:',data.error);
      pending.get(data.id)?.(data.result);
      pending.delete(data.id);
    };
    worker.onerror=event=>{
      event.preventDefault();
      console.warn('[preview] Worker unavailable:',event.message);
      close();
    };
  } catch(error) { console.warn('[preview] Using local builders:',error.message); }
  return {close,run(type,input){
    if(!worker)return Promise.resolve(null);
    return new Promise(resolve=>{
      pending.set(++id,resolve);
      try { worker.postMessage({id,type,input}); }
      catch(error){ pending.delete(id);console.warn('[preview]',error.message);resolve(null); }
    });
  }};
}

export function previewJobs() {
  if(typeof Worker==='undefined' || navigator.hardwareConcurrency<4)return null;
  const a=lane(),b=lane();
  const terrain=a.run('terrain');
  // Preserve debug vegetation overrides and limit peak memory on small devices.
  const canopy=navigator.hardwareConcurrency>=6 && !/[?&]veg/.test(location.search) ? lane() : null;
  let index=0;
  return {
    terrain,
    trees:canopy && terrain.then(grid=>grid && canopy.run('trees',grid)).finally(canopy.close),
    atlases:typeof OffscreenCanvas==='undefined'?null:b.run('atlases'),
    simplify:input=>(index++%2?a:b).run('index',input),
    dispose(){a.close();b.close();}
  };
}
