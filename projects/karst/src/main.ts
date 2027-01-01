// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {WebGLRenderer} from 'three';
import {createSound} from '../runtime/sound';
import {asset,load} from './assets';
import {controls} from './controls';
import {button,byId,Hud,reduced,touch} from './hud';
import {clamp,last,type Observation} from './route';
import {Simulation} from './simulation';
import {compose} from './sound';

const hud=new Hud();
const canvas=byId<HTMLCanvasElement>('world');
const recording=import.meta.env.MODE==='record' || (import.meta.env.DEV && new URLSearchParams(location.search).has('capture'));
const galleryGuide=document.querySelector<HTMLDialogElement>('#ww-guide');
const suspended=()=>document.hidden || document.body.hasAttribute('data-study-paused') || galleryGuide?.open || hud.panel.open || hud.film.open;
let failed=false;
// A software renderer can stall between two contacts. Keep the last
// listening position across a slow frame, while pause still suspends audio.
const sound=createSound(button('sound'),compose,{
  volume:.89,room:4.45,onDemand:true,quiet:()=>suspended()||failed,toggleFade:.23,
});
// Arm audio on the first gesture only. Never undo a visitor's mute.
if(!recording){
  const once=new AbortController();
  const enable=(event:Event)=>{
    if(!event.isTrusted || failed || hud.film.open)return;
    const key=event instanceof KeyboardEvent ? event : null;
    if(key && (key.ctrlKey||key.metaKey||key.altKey||key.isComposing))return;
    const speaker=button('sound');
    const onSpeaker=speaker.contains(event.target as Node) || document.getElementById('ww-sound')?.contains(event.target as Node);
    if(event instanceof PointerEvent && event.type==='pointerdown' && event.pointerType==='touch')return;
    if(key && onSpeaker && (key.code==='Enter'||key.code==='Space'))return;
    once.abort();
    if(!key && onSpeaker)return;
    if(key?.code==='KeyM' && document.body.dataset.wwMode==='live' && !suspended())return;
    if(speaker.getAttribute('aria-pressed')!=='true')speaker.click();
  };
  for(const type of ['pointerdown','pointerup','click','keydown'])window.addEventListener(type,enable,{capture:true,signal:once.signal});
}
let queuedTour=false;
hud.onTour=()=>{
  queuedTour=!queuedTour;
  hud.playback(false,queuedTour);
};

// A slow device can watch the short film while loading continues. It shares
// the unsupported-device recording and never takes over an active walk.
const movie=byId<HTMLVideoElement>('movie');
const filmed=import.meta.env.VITE_KARST_REEL==='yes';
const failure=byId('failure');
const exitFilm=button('back-live');
let resumeFilm=false;
function filmVisibility(){
  if(!hud.film.open)return;
  if(document.hidden || document.body.hasAttribute('data-study-paused')){
    if(!movie.paused){resumeFilm=true;movie.pause();}
  } else if(resumeFilm){
    resumeFilm=false;
    void movie.play().catch(()=>{});
  }
}
document.addEventListener('visibilitychange',filmVisibility);
document.addEventListener('study-visibility',filmVisibility);
function showFilm(){
  exitFilm.hidden=failed;
  failure.parentElement!.hidden=!failed && !movie.error;
  if(movie.error)failure.textContent=hud.t.noVideo;
  if(filmed && !movie.src){
    movie.poster=byId<HTMLImageElement>('cover').src;
    movie.src=asset('tour.mp4');
  }
  if(!filmed){
    document.body.dataset.wwMode='poster';
    movie.poster=byId<HTMLImageElement>('cover').src;
    movie.controls=false;
    movie.setAttribute('aria-label',hud.t.title);
    byId('movie-title').textContent=hud.t.title;
  }
  if(!hud.film.open){
    // Keep the gallery's back link reachable when live rendering is unavailable.
    if(failed && document.body.dataset.wwWork)hud.film.show();
    else hud.film.showModal();
  }
  hud.onDialog();
  if(filmed && (!failed || !reduced.matches))void movie.play().catch(()=>{});
}
for(const el of document.querySelectorAll<HTMLElement>('[data-watch]')){
  el.hidden=!filmed;
  if(filmed)el.addEventListener('click',showFilm);
}
movie.addEventListener('error',()=>{
  failure.textContent=hud.t.noVideo;
  failure.parentElement!.hidden=false;
});
exitFilm.onclick=()=>hud.film.close();
hud.film.addEventListener('cancel',e=>{if(failed)e.preventDefault();});
hud.film.addEventListener('close',()=>{
  resumeFilm=false;
  movie.pause();
  hud.onDialog();
});
function fallback(error:unknown){
  if(failed)return;
  console.warn('Live scene unavailable',error);
  failed=true;
  hud.fallback();
  if(button('sound').getAttribute('aria-pressed')==='true')button('sound').click();
  showFilm();
  document.body.dataset.ready='';
}

async function run(){
  const renderer=new WebGLRenderer({canvas,powerPreference:'high-performance',preserveDrawingBuffer:true,alpha:false});
  const gl=renderer.getContext() as WebGL2RenderingContext;
  if(!gl || !renderer.capabilities.isWebGL2) throw Error('WebGL 2');
  renderer.debug.onShaderError=(_gl,_program,vert,frag)=>{
    throw Error('Shader compilation failed. '+(gl.getShaderInfoLog(vert)||'')+(gl.getShaderInfoLog(frag)||''));
  };
  canvas.addEventListener('webglcontextlost',e=>{ e.preventDefault(); fallback('WebGL context lost'); });
  hud.load(.035);
  const library=await load(t=>hud.load(.035+.78*t));
  if(failed)return;
  hud.load(.84,true);
  const sim=new Simulation(renderer,library);
  const v=sim.view;
  v.circuit=!recording;
  sim.world.swayEnabled=!reduced.matches;
  let paused=reduced.matches, invalid=true, active=false, transition=false, adapted=1;
  let tick=0, low=0, high=0, first=true, idle=true, fade=0, snap=false, exposing=false;
  let fence:WebGLSync|null=null;
  const stopped=()=>failed || paused || suspended() || transition;
  const invalidate=()=>{invalid=true;};
  function size(photo=false){
    const w=Math.max(1,canvas.clientWidth), h=Math.max(1,canvas.clientHeight);
    const quality=hud.quality;
    const fine=quality==='fine', light=quality==='smooth';
    const maxPixels=fine?3400000:light?650000:touch.matches?1080000:1810000;
    const base=Math.min(Math.sqrt(maxPixels/(w*h)),devicePixelRatio || 1,fine?2:1.65);
    const still=paused && quality==='auto';
    const display=base*(fine || still?1:light?.86:adapted);
    // Give snapshots a useful print size even when movement called for a
    // smaller drawing buffer. A device already drawing more pixels keeps them.
    const print=Math.min((touch.matches?1664:1920)/Math.max(w,h),Math.sqrt(2600000/(w*h)));
    const ratio=recording?1:photo?Math.max(display,print):display;
    const width=Math.max(2,Math.round(w*ratio)),height=Math.max(2,Math.round(h*ratio));
    const detail=recording || photo?1.6:fine?1.54:light?.24:still?1:adapted;
    if(canvas.width===width && canvas.height===height && sim.world.quality===detail && sim.picture.colour.width===width)return;
    sim.size(width,height,detail);
    invalidate();
  }
  function sync(){
    tick=0;
    if(failed)return;
    if(active && !exposing)size();
    if(stopped())sound.update(false,()=>sim.listen(false));
    hud.playback(paused,v.tour);
    invalidate();
  }
  const toPath=()=>Math.hypot(v.x-v.lane(v.s),v.y-v.passage.height(v.s));
  function jump(s:number,options:{tour?:boolean;seek?:boolean;place?:Observation;side?:boolean;restore?:boolean}={}){
    const {tour=false,seek,place,side,restore}=options;
    clearTimeout(fade);
    const curtain=byId('iris');
    const go=()=>{
      transition=false;
      if(restore)v.recenter(tour);
      else if(place)v.observe(place);
      else {v.visit(s,side);v.guide(tour);}
      input.release();
      hud.experienced();
      snap=true;
      sync();
      curtain.style.opacity='0';
    };
    if(reduced.matches || seek || (!place && Math.abs(s-v.s)<.8 && toPath()<.5)){go();return;}
    transition=true;
    curtain.style.opacity='1';
    sync();
    fade=window.setTimeout(go,206);
  }
  function toggleTour(){
    hud.experienced();
    paused=false;
    if(v.tour)v.guide(false);
    else if(!v.turning && toPath()>.42)jump(v.s,{tour:true,restore:true});
    else v.guide(true);
    sync();
  }
  function picture(){
    if(!active || transition || exposing)return;
    exposing=true;
    size(true);
    sim.draw();
    const point=clamp(Math.round(v.s),0,last);
    canvas.toBlob(blob=>{
      exposing=false;
      if(!blob){hud.say(hud.t.broken);return;}
      const a=document.createElement('a');
      const link=URL.createObjectURL(blob);
      a.href=link;
      a.download='karst-'+String(point).padStart(3,'0')+'m-'+Date.now()+'.png';
      a.click();
      window.setTimeout(()=>URL.revokeObjectURL(link),15000);
      const flash=byId('flash');
      flash.classList.add('on');
      window.setTimeout(()=>flash.classList.remove('on'),355);
      hud.say(hud.t.shot);
    },'image/png');
    size();
    invalidate();
  }
  const input=controls(hud,canvas,{
    ready:()=>active && !transition && !suspended() && !failed,
    look:(x,y)=>{v.look(x,y);invalidate();},
    wheel:steps=>{v.wheel(steps);if(paused) { paused=false; sync(); }},
    aim:(x,y)=>{
      sim.world.aim.set(x,y);
      if(sim.lamp)invalidate();
    },
    tap:(x,y)=>{
      if(sim.tap(x,y)){hud.experienced(); if(paused)sim.time+=.185; invalidate();}
    },
    restart:centre=>centre?hud.onReturn():jump(0),invalidate,
  });
  hud.onReturn=()=>jump(v.s,{restore:true});
  hud.onBank=s=>{paused=false;jump(s,{tour:true,side:true});};
  hud.onBranch=side=>{
    if(!active || transition || suspended())return;
    const i=v.next;
    if(i>=0){
      if(side!==v.via(i))v.chooseNext();
      hud.say((v.via(i)?hud.t.caves:hud.t.zones)[i]);
    }
    if(!v.tour)toggleTour();
    else {paused=false;sync();}
  };
  hud.onJump=(s,place)=>jump(s,{place});
  hud.onSeek=(s,side)=>jump(s,{seek:true,side});
  hud.onPause=()=>{paused=!paused; input.release();sync();};
  hud.onLamp=()=>{sim.lamp=!sim.lamp;hud.setLamp(sim.lamp);invalidate();};
  hud.onShot=picture;
  hud.onDialog=()=>{
    // The browser dispatches "close" asynchronously. A visitor may already
    // be walking again by then. Only forget the controls on the way in.
    if(suspended())input.release();
    sync();
  };
  hud.onResize=()=>{adapted=1;size();};
  hud.onSpeed=speed=>v.pace=speed;
  hud.onSpeed(Number(byId<HTMLSelectElement>('speed').value));

  // Avoid queuing a series of expensive frames in front of the user's next
  // input. The quality change has hysteresis and never changes the route.
  function adaptive(dt:number){
    if(hud.quality!=='auto'||dt<=0 || paused || first)return;
    low=dt>.038?low+1:Math.max(0,low-2);
    high=dt<.020?high+1:0;
    if((low>=10 || (dt>.24 && low>=3)) && adapted>.5) {
      adapted=Math.max(.5,adapted*(dt>.13?.66:.84));
    } else if(high>=165 && adapted<1) {
      adapted=Math.min(1,adapted+.08);
    } else return;
    low=high=0;
    size();
  }
  function frame(now:number){
    if(failed)return;
    requestAnimationFrame(frame);
    if(suspended() || transition){tick=0;return;}
    if(fence) {
      if(gl.getSyncParameter(fence,gl.SYNC_STATUS)===gl.UNSIGNALED){
        sound.update(!stopped(),()=>sim.listen(false));
        return;
      }
      gl.deleteSync(fence);fence=null;
    }
    const elapsed=tick?(now-tick)*.001:0;
    const dt=clamp(elapsed,.001,.15);
    tick=now;
    const state=input.update(dt);
    const walking=Boolean(state.side||state.ahead||state.rise);
    if(walking){
      if(paused){paused=false;sync();}
      invalid=true;
    }
    const moving=walking||v.moving||input.looking;
    if(paused && !invalid)return;
    const turning=v.turning;
    if(!paused){
      v.update(dt,state);
      sim.time+=dt;
      if(!turning && v.turning)hud.say(v.returning?hud.t.forward:hud.t.returnTrip);
    }
    adaptive(elapsed);
    sim.draw(paused || first || snap ? 0 : dt);
    snap=false;
    if(!paused && elapsed>.038) {
      fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
      gl.flush();
    }
    hud.frame(v,invalid || (idle!==!moving));
    sound.update(!stopped(),()=>sim.listen(walking||v.tour));
    invalid=false;
    first=false;
    idle=!moving;
  }
  size();
  sim.pose();
  hud.load(.91,true);
  const wait=window.setInterval(()=>hud.load(.978-(.068*Math.exp(-performance.now()/8000)),true),770);
  try { await sim.picture.warm(); } finally {clearInterval(wait);}
  if(failed)return;
  hud.ready(v.passage);
  hud.frame(v,true);
  document.body.dataset.ready='';
  document.body.dataset.wwMode='live';
  if(recording){
    const {inspect}=await import('./inspection');
    inspect(sim,sound);
    byId('hud').hidden=true;
    byId('shade').hidden=true;
    byId('loading').hidden=true;
    return;
  }
  active=true;
  hud.onTour=toggleTour;
  const resize=new ResizeObserver(()=>{if(!failed && canvas.clientWidth && canvas.clientHeight)size();});
  resize.observe(canvas);
  window.addEventListener('pageshow',sync);
  document.addEventListener('visibilitychange',sync);
  document.addEventListener('study-visibility',hud.onDialog);
  reduced.addEventListener('change',()=>{
    sim.world.swayEnabled=!reduced.matches;
    if(reduced.matches)paused=true;
    sync();
  });
  if(queuedTour)toggleTour();
  sync();
  requestAnimationFrame(frame);
  window.addEventListener('pagehide',e=>{
    if(e.persisted)return;
    active=false;
    resize.disconnect();
    sim.picture.dispose();
    renderer.dispose();
  });
}

if(new URLSearchParams(location.search).get('renderer')==='recording')fallback('Requested recording');
else run().catch(fallback);
