// Only restyle startup. Later notices and recovery actions use the native UI.
// Count the bytes that have arrived. The totals are recorded in gallery/src/loads.json
// and checked by scripts/check-loading.mjs, so the bar never advances on a timer.
function measure(node,total){
  let done=0,shown=-1;
  const arriving=new Map(),finished=new Set();
  function path(address){
    const {origin,pathname}=new URL(address,location.href);
    return origin===location.origin && pathname.startsWith('/experiments/') && !pathname.startsWith('/experiments/shared/') ? pathname : null;
  }
  function paint(){
    const loaded=[...arriving.values()].reduce((sum,bytes)=>sum+bytes,done);
    const percent=Math.min(99,Math.floor(100*loaded/total));
    if(percent<=shown)return;
    shown=percent;
    node.style.setProperty('--ww-loaded',percent+'%');
    // Shaders and geometry are still being built after the last file arrives.
    node.style.setProperty('--ww-loading-text',percent>95?'"Preparing the scene"':`"Loading ${percent}%"`);
  }
  // Several models download side by side, so completed files alone would leave the
  // bar still and then jump. Count their chunks on the way through, as Three.js does.
  const request=window.fetch;
  async function counted(...args){
    const response=await request.apply(window,args);
    const file=response.ok&&response.body?path(response.url):null;
    if(!file||finished.has(file))return response;
    const chunks=new TransformStream({transform(chunk,controller){
      if(!finished.has(file)){arriving.set(file,(arriving.get(file)||0)+chunk.byteLength);paint();}
      controller.enqueue(chunk);
    }});
    const copy=new Response(response.body.pipeThrough(chunks),response);
    Object.defineProperty(copy,'url',{value:response.url});
    return copy;
  }
  window.fetch=counted;
  const observer=new PerformanceObserver(list=>{
    for(const entry of list.getEntries()){
      const file=path(entry.name);
      if(!file)continue;
      done+=entry.decodedBodySize;
      finished.add(file);
      arriving.delete(file);
    }
    paint();
  });
  observer.observe({type:'resource',buffered:true});
  return ()=>{
    observer.disconnect();
    if(window.fetch===counted)window.fetch=request;
  };
}
for(const node of document.querySelectorAll('[data-ww-loading]')){
  if(node.id==='scene-loader')continue; // Reused for each page lookup.
  const total=Number(node.dataset.wwBytes);
  const stop=total?measure(node,total):null;
  function sync(){
    if(node.hidden || node.classList.contains('error') || !node.textContent.trim() ||
       node.querySelector('#recovery:not([hidden])') || [...node.querySelectorAll('button')].some(button=>!button.closest('[hidden]')) ||
       /unable|cannot|could not|unavailable|failed|error|please open|taking longer|실패|오류/i.test(node.textContent)){
      node.removeAttribute('data-ww-loading');
      observer.disconnect();
      stop?.();
    }
  }
  const observer=new MutationObserver(sync);
  observer.observe(node,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['hidden','class']});
  sync();
}
