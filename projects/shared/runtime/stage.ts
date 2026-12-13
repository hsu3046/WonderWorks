// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {PerspectiveCamera, Scene, WebGLRenderer, Mesh, MathUtils, type Material, type Texture} from 'three';
import './stage.css';

export type Input = {yaw:number; pitch:number; zoom:number};
export type Frame = (time:number, delta:number, input:Readonly<Input>) => void;
export type Stage = {scene:Scene; camera:PerspectiveCamera; renderer:WebGLRenderer; signal:AbortSignal};
export type Artwork = (stage:Stage) => Frame | Promise<Frame>;

// Artwork code owns the scene. This host owns one clock, all inputs and teardown.
export async function mount(host:HTMLElement, artwork:Artwork, name:string, note='') {
  const controller=new AbortController();
  const {signal}=controller;
  const options={signal};
  host.className='ww-stage';
  host.innerHTML='<canvas tabindex="0" aria-label="Drag to look around, arrow keys to move the view"></canvas>'+
    '<div class="ww-caption"><strong></strong><span></span></div><output role="status">Preparing scene…</output>'+
    '<div class="ww-dock" hidden><button type="button" data-action="play"></button>'+
    '<label>Speed <input type="range" min="0.25" max="2" step="0.05" value="1"><output>1.00×</output></label>'+
    '<button type="button" data-action="reset" data-ww-icon="arrow-counter-clockwise">Reset</button></div>';
  host.querySelector('strong')!.textContent=name;
  host.querySelector('span')!.textContent=note;
  const canvas=host.querySelector('canvas')!;
  const dock=host.querySelector<HTMLElement>('.ww-dock')!;
  const play=dock.querySelector('button')!,speed=dock.querySelector('input')!;
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:true});
  if(!gl)throw Error('WebGL 2 unavailable');
  const renderer=new WebGLRenderer({canvas,context:gl,antialias:true});
  const scene=new Scene(),camera=new PerspectiveCamera(57,1,.08,1500);
  const input:Input={yaw:0,pitch:0,zoom:1};
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  let paused=motion.matches, pending=0, last=0, time=0, dirty=true, disposed=false, away=false;
  let scale=1, cost=16, samples=0;
  let draw:Frame|undefined;
  function visible(){return !away&&!document.hidden&&!document.querySelector('#ww-guide[open]')}
  function schedule(){
    if(!visible()||disposed||!draw||pending||(paused&&!dirty))return;
    pending=requestAnimationFrame(frame);
  }
  function resize(){
    const w=Math.max(1,host.clientWidth),h=Math.max(1,host.clientHeight);
    const ratio=Math.min(devicePixelRatio,2,Math.sqrt(2200000/(w*h)))*scale;
    renderer.setDrawingBufferSize(w,h,ratio);
    camera.aspect=w/h; camera.updateProjectionMatrix();
    dirty=true;schedule();
  }
  function frame(now:number){
    pending=0;
    if(disposed||!draw||!visible())return;
    const elapsed=last?now-last:0;
    last=paused?0:now;
    const dt=paused?0:Math.min(.05,elapsed/1000)*speed.valueAsNumber;
    time+=dt;
    if(elapsed>0&&elapsed<200){
      cost=cost*.93+elapsed*.07;
      if(++samples>=100){
        const next=MathUtils.clamp(scale+(cost>24?-.1:cost<18?.05:0),.6,1);
        samples=0;
        if(Math.abs(next-scale)>.01){scale=next;resize()}
      }
    }
    camera.zoom=input.zoom;camera.updateProjectionMatrix();
    draw(time,dt,input);
    renderer.render(scene,camera);
    dirty=false;schedule();
  }
  function sync(){
    last=0;
    cancelAnimationFrame(pending);pending=0;
    play.textContent=paused?'Play':'Pause';
    play.dataset.wwIcon=paused?'play':'pause';
    dirty=true;schedule();
  }
  function look(dx:number,dy:number){
    input.yaw=MathUtils.clamp(input.yaw+dx,-1.25,1.25);
    input.pitch=MathUtils.clamp(input.pitch+dy,-.75,.75);
    dirty=true;schedule();
  }
  canvas.onpointerdown=e=>canvas.setPointerCapture(e.pointerId);
  canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId))look(e.movementX*.004,-e.movementY*.004)};
  canvas.onwheel=e=>{e.preventDefault();input.zoom=MathUtils.clamp(input.zoom*Math.exp(-e.deltaY*.001),.65,2);dirty=true;schedule()};
  play.onclick=()=>{paused=!paused;sync()};
  speed.oninput=()=>{dock.querySelector('output')!.textContent=speed.valueAsNumber.toFixed(2)+'×'};
  dock.querySelector<HTMLButtonElement>('[data-action=reset]')!.onclick=()=>{
    time=input.pitch=input.yaw=0;input.zoom=1;speed.value='1';speed.dispatchEvent(new Event('input'));sync();
  };
  window.addEventListener('keydown',e=>{
    if(!visible()||e.altKey||e.ctrlKey||e.metaKey||e.target instanceof HTMLInputElement||e.target instanceof HTMLButtonElement)return;
    if(e.code==='Space'&&!e.repeat)play.click();
    else if(e.key==='ArrowRight')look(.06,0);
    else if(e.key==='ArrowLeft')look(-.06,0);
    else if(e.key==='ArrowUp')look(0,.06);
    else if(e.key==='ArrowDown')look(0,-.06);
    else return;
    e.preventDefault();
  },options);
  const observer=new ResizeObserver(resize);
  observer.observe(host);
  document.addEventListener('visibilitychange',sync,options);
  document.addEventListener('study-visibility',sync,options);
  motion.addEventListener('change',()=>{if(motion.matches){paused=true;sync()}},options);
  function dispose(){
    if(disposed)return;
    disposed=true;controller.abort();observer.disconnect();cancelAnimationFrame(pending);
    const materials=new Set<Material>();
    scene.traverse(o=>{
      if(o instanceof Mesh){
        o.geometry.dispose();
        if('isInstancedMesh' in o && 'dispose' in o && typeof o.dispose==='function')o.dispose();
        for(const m of Array.isArray(o.material)?o.material:[o.material])materials.add(m);
      }
    });
    for(const m of materials){
      for(const t of Object.values(m))if((t as Texture|null)?.isTexture)(t as Texture).dispose();
      m.dispose();
    }
    renderer.dispose();host.replaceChildren();
  }
  window.addEventListener('pagehide',e=>{away=true;if(e.persisted)sync();else dispose()},options);
  window.addEventListener('pageshow',()=>{away=false;sync()},options);
  try{
    resize();
    draw=await artwork({scene,camera,renderer,signal});
    if(disposed)return dispose;
    host.querySelector('output')!.hidden=true;dock.hidden=false;
    sync();return dispose;
  }catch(error){dispose();throw error}
}
