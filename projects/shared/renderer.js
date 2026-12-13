// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The gallery installs this entry only on works with a separate WebGL scene.
const config=document.querySelector('script[data-advanced]');
const url=new URL(location.href);
const lite=url.searchParams.get('renderer')==='webgl2'||!navigator.gpu;
const guide=document.querySelector('#ww-guide');
const link=document.createElement('a');
const alternate=new URL(url);
if(lite)alternate.searchParams.delete('renderer');
else alternate.searchParams.set('renderer','webgl2');
link.href=alternate.href;
link.textContent=lite?'Try the full WebGPU scene':'Open the simplified WebGL 2 scene';
if(navigator.gpu)guide.append(link);

function retry(){
  if(!lite)location.replace(alternate.href);
}
async function fallback(){
  for(const node of document.querySelectorAll('body > :not(#ww-guide,#ww-open,script),head > style,link[rel=stylesheet]:not([href*="/experiments/shared/"])'))node.remove();
  const host=document.createElement('main');
  document.body.dataset.wwMode='lite';
  document.body.prepend(host);
  const title=guide.querySelector('h2').textContent;
  guide.querySelector('dl').textContent='Simplified WebGL 2 scene. Drag or use arrow keys to look around. Scroll to zoom. Press Space to pause. The full scene uses WebGPU.';
  const preview=document.createElement('a');
  preview.href=config.dataset.movie;preview.textContent='Watch the full-quality preview · 0:30';
  guide.append(preview);
  function recording(){
    const player=document.createElement('video');
    player.controls=true;player.playsInline=true;player.src=config.dataset.movie;
    player.style.cssText='width:100%;max-height:75vh';
    host.style.cssText='display:grid;place-content:center;height:100dvh;background:#14151b;color:#fff;text-align:center;font:14px system-ui';
    host.replaceChildren('Live rendering unavailable. Watch the 30-second preview.',player);
  }
  host.textContent='Preparing WebGL 2…';
  host.addEventListener('webglcontextlost',recording,{once:true,capture:true});
  try{
    const css=document.createElement('link');
    css.rel='stylesheet';css.href='/experiments/shared/compat.css';document.head.append(css);
    const {start}=await import('./compat.js');
    await start(host,document.body.dataset.wwWork,title);
  }catch(error){console.warn('WebGL scene unavailable',error);recording()}
}

if(lite)void fallback();
else {
  // Re-open on the lightweight path to fully release a partially initialized device.
  window.addEventListener('ww-renderer-failed',retry,{once:true});
  const frame=document.querySelector('iframe[data-scene]');
  if(frame) {
    window.addEventListener('message',e=>{
      if(e.origin===location.origin&&e.source===frame.contentWindow&&e.data==='ww-renderer-failed')retry();
    });
    frame.src=frame.dataset.scene;
  }else import(new URL(config.dataset.advanced,document.baseURI).href).catch(error=>{
    console.warn('Scene module unavailable',error);retry();
  });
}
