// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. (https://www.aib.vote)
import {WebGLRenderer} from 'three';
import {listening} from './listening';
import {grow,type World} from './grove';
import {controls,get} from './input';
import {footprints,frame,journey} from './flight';
import {film,filmWalk,fullDuration,traverse} from './cinema';
import {lookout} from './lookout';
import {detailWalk,solstice} from './solstice';
import {onFoot,distanceAt,stride,zAt} from './trail';
import {Budget} from './budget';

const canvas=get<HTMLCanvasElement>('world'),ui=get('ui'),notes=get<HTMLDialogElement>('notes');
const abort=new AbortController(),{signal}=abort;
const calm=matchMedia('(prefers-reduced-motion: reduce)');
const modes=new URLSearchParams(location.search);
let world:World|undefined;
let pending=0,hidden=false,failed=false;
function fail(reason:string,cause?:unknown){
  if(failed)return;
  failed=true;
  if(cause)console.error(cause);
  cancelAnimationFrame(pending);
  abort.abort();
  if(notes.open)notes.close();
  document.querySelector<HTMLDialogElement>('#ww-guide[open]')?.close();
  ui.hidden=get('load').hidden=canvas.hidden=true;
  get('fallback').hidden=false;
  document.body.dataset.mode='recording';
  document.body.dataset.wwMode='recording';
  const movie=get<HTMLVideoElement>('recording');
  get('reason').textContent=reason+' 이 숲에서 촬영한 30초 무음 영상입니다.';
  movie.onerror=()=>{movie.hidden=true;get('reason').textContent=reason+' 녹화 영상도 열 수 없습니다. 다시 시도해 주세요.'};
  movie.preload='metadata';
  movie.load();
  get('reload').onclick=()=>location.reload();
}

async function start(){
  if(modes.get('renderer')==='recording'){fail('녹화 영상 모드입니다.');return}
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault();fail('그래픽 연결이 끊겼습니다.');
  },{signal});
  const gl=canvas.getContext('webgl2',{antialias:false,alpha:false,powerPreference:'high-performance'});
  if(!gl||(!gl.getExtension('EXT_color_buffer_float')&&!gl.getExtension('EXT_color_buffer_half_float'))){
    fail('실시간 감상에는 WebGL 2와 HDR 렌더링이 필요합니다.');return;
  }
  const renderer=new WebGLRenderer({canvas,context:gl,alpha:false,antialias:false});
  renderer.debug.onShaderError=(g,program,vs,fs)=>{
    throw Error([g.getProgramInfoLog(program),g.getShaderInfoLog(vs),g.getShaderInfoLog(fs)].join('\n'));
  };
  const forest=world=await grow(renderer,text=>get('progress').textContent=text);
  if(signal.aborted){forest.dispose();return}
  const {view}=forest;
  const capture=modes.has('still');
  const budget=new Budget();
  let paused=calm.matches,elapsed=0,last=0,dirty=true;
  const visible=()=>!signal.aborted&&!hidden&&!notes.open&&!document.hidden&&!document.querySelector('#ww-guide[open]');
  function resize(){
    const w=Math.max(1,canvas.clientWidth),h=Math.max(1,canvas.clientHeight);
    const ratio=capture?1:Math.min(devicePixelRatio,2.25,Math.sqrt((w<660?1.32e6:2.42e6)/(w*h)))*budget.scale;
    forest.resize(w,h,ratio,budget.scale);
    dirty=true;
  }
  resize();await forest.prepare();
  if(signal.aborted)return;
  // The private recorder requests exactly one deterministic frame per sample. Normal visitors
  // have one RAF clock, and never inherit a URL-based still or a recording transport.
  if(capture){
    // Seekable recording. Reconstruct the trail when scrubbing backwards,
    // and keep isolated stills free of footprints from the preceding shot.
    const walk=view.walk;
    function stamp(m:number){
      const from=walk.distance;
      if(m<from)walk.tracks.clear();
      walk.tracks.move(m<from?0:from,m,0,0,zAt);
      walk.distance=m;
    }
    const shotAt=(t:number,place:number)=>place>=3000?lookout(place-3000,view.camera.aspect,t):
      place>=10?onFoot(distanceAt(place/10),view.camera.aspect):
      place===-3?footprints(onFoot(walk.distance,view.camera.aspect,0),walk,view.camera.aspect):
      place===-2?onFoot(walk.distance,view.camera.aspect):place===-1?film(t,view.camera.aspect):
      place===0?journey(t,view.feature,view.camera.aspect).pose:
      frame(place-1,view.feature,t,view.camera.aspect);
    const draw=(t:number,place:number,ring=-20)=>{
      const walking=place===-2||place===-3;
      const detail=place===-4?solstice(t,view.feature,view.camera.aspect):undefined;
      if(!detail&&ring>=0&&ring<=t){
        if(walking)stamp(traverse(ring));
        view.update(ring,0,false,shotAt(ring,place));
        forest.call(0,0,ring);
      }
      stamp(detail?detailWalk(t):walking?traverse(t):0);
      const shot=detail?.pose??shotAt(t,place);
      renderer.info.autoReset=false;renderer.info.reset();
      forest.draw(detail?.time??t,0,false,shot);
      return renderer.info.render;
    };
    const listen=(t:number,short=false)=>({...forest.hear(),footfalls:Math.floor((short?filmWalk(t):traverse(t))/stride)});
    Object.assign(window,{draw,listen,fullDuration,stats:{...forest.stats,feature:view.feature.toArray()}});
    if(import.meta.env.DEV)console.info(JSON.stringify(forest.stats));
    draw(0,1);
    get('load').hidden=true;document.body.dataset.ready='true';return;
  }
  const h=controls(view,{
    pause(){paused=!paused;sync()},
    stopped:()=>paused,
    select(i){view.go(i,elapsed,paused||calm.matches);changed()},
    call(x,y){
      if(paused){h.message('재생하면 숲의 빛을 깨울 수 있어요.');return}
      forest.call(x,y,elapsed);changed();
    },
    resume(){view.resume();paused=false;sync()},
    tour(){
      view.run(elapsed);
      if(view.touring&&paused)paused=false;
      sync();
    },
    changed,visible,sync,
  },signal);
  const sound=listening(get('sound'),get('music'),forest.hear,h.message,signal);
  function schedule(){
    if(!pending&&visible()&&(!paused||dirty))pending=requestAnimationFrame(loop);
  }
  canvas.addEventListener('ww-redraw',changed,{signal});
  function changed(){dirty=true;h.update();schedule()}
  function sync(){
    last=0;budget.reset();h.cancel();
    cancelAnimationFrame(pending);pending=0;
    sound(!paused&&visible());
    changed();
  }
  function loop(now:number){
    pending=0;
    if(!visible())return;
    const ms=last?now-last:0;
    last=paused?0:now;
    const dt=paused?0:Math.min(.084,ms/1000);
    elapsed+=dt;
    try{
      if(budget.frame(ms))resize();
      forest.draw(elapsed,dt,calm.matches&&!view.touring);
      sound(!paused);
      h.update();
    }catch(error){fail('숲의 장면을 그리지 못했습니다.',error);return}
    dirty=false;schedule();
  }
  window.addEventListener('pagehide',()=>sound(false),{signal});
  calm.addEventListener('change',()=>{if(calm.matches){paused=true;if(!view.walking)view.go(view.place,elapsed,true);sync()}},{signal});
  window.addEventListener('resize',()=>{resize();sync()},{signal});
  document.addEventListener('visibilitychange',sync,{signal});
  document.addEventListener('study-visibility',sync,{signal});
  window.addEventListener('pageshow',()=>{hidden=false;sync()},{signal});
  get('load').hidden=true;ui.hidden=false;
  document.body.dataset.mode='live';
  document.body.dataset.ready='true';
  sync();
}
function stop(){abort.abort();cancelAnimationFrame(pending);world?.dispose()}
window.addEventListener('pagehide',e=>{
  hidden=true;cancelAnimationFrame(pending);pending=0;
  if(!e.persisted)stop();
},{signal});
if(import.meta.hot)import.meta.hot.dispose(stop);
start().catch((error:unknown)=>fail('실시간 장면을 열지 못했습니다.',error));
