// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { DefaultLoadingManager } from 'three';
import { media } from './media.ts';
import { createSound } from '../runtime/sound';
import { controls, defaultSpeed, get, notify, type Playback } from './controls';
import { compose, firstGesture } from './sound';
import { navigation } from './navigation.ts';
import { exhibit } from './exhibit';
import { openingTime, type View } from './dimensions.ts';

if(document.getElementById('embedded'))DefaultLoadingManager.setURLModifier(media);
const query=new URLSearchParams(location.search);
const host=get('scene'), guide=get<HTMLDialogElement>('ww-guide');
const controller=new AbortController();
const {signal}=controller;
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const still=query.has('t')||query.has('film');
const interactive=!still||query.has('ui');
const speaker=get<HTMLButtonElement>('sound');
// Arm before loading the models so a gesture on the arrival screen also counts.
const sound=createSound(speaker,compose,{volume:.8,toggleFade:.18});
const audioLife=new AbortController();
if(interactive)firstGesture(speaker,audioLife.signal);
// M must be available from arrival through live viewing and fallback playback.
window.addEventListener('keydown',e=>{
  if(e.key.toLowerCase()!=='m'||e.repeat||e.ctrlKey||e.altKey||e.metaKey||e.defaultPrevented)return;
  if(guide.open||(!interactive&&get('recording').hidden))return;
  e.preventDefault();
  speaker.click();
},{signal:audioLife.signal});
window.addEventListener('pagehide',e=>{if(!e.persisted)audioLife.abort()});

function recording(cause?:unknown) {
  if(signal.aborted)return;
  if(cause)console.warn('Live view unavailable.',cause instanceof Error?cause.message:cause);
  controller.abort();
  if(document.body.dataset.wwWork){
    document.body.dataset.wwMode='recording';
    speaker.style.removeProperty('display');
    get('arrival')?.remove();
  }
  host.hidden=true;
  const wrapper=get('recording');
  const film=wrapper.querySelector('video')!;
  const label=wrapper.querySelector('span')!;
  wrapper.hidden=false;
  // A continuous score can span several passes of the silent fallback film.
  wrapper.append(speaker);
  const score=()=>sound.update(!film.paused&&!document.hidden,()=>({approach:0}));
  for(const key of ['playing','timeupdate','pause','ended'])film.addEventListener(key,score);
  speaker.addEventListener('click',score);
  if(cause instanceof Error&&!cause.message.includes('WebGL 2'))label.textContent='녹화 영상 · 실시간 장면을 불러올 수 없습니다.';
  film.addEventListener('error',()=>{label.textContent='녹화 영상을 불러올 수 없습니다. 연결을 확인해 주세요.'});
  wrapper.querySelector('a')!.href=location.href.split(/[?#]/)[0];
  film.src=media('./kuroshio.mp4');
  if(!reduced)film.play().catch(()=>{label.textContent='녹화 영상 · 재생 버튼을 눌러 감상하세요.'});
}

async function start(){
  const canvas=document.createElement('canvas');
  canvas.setAttribute('aria-label','고래상어, 가오리와 물고기 떼가 헤엄치는 구로시오의 바다. 물음표 키를 누르면 관람 설정이 열립니다.');
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault();
    recording(Error('WebGL context lost'));
  },{signal});
  const nav=navigation(Number(query.get('view')));
  const debug=still||query.has('test');
  const play:Playback={paused:reduced||still,speed:defaultSpeed,crowd:query.get('crowd')!=='0',reduced};
  const opening=()=>openingTime(innerWidth/Math.max(1,innerHeight));
  const at=Number(query.get('t')??NaN);
  let time=Number.isFinite(at)?Math.max(0,Math.min(3600,at)):opening();
  const inHall=()=>Number(play.crowd&&nav.eye.approach<.473);
  let opacity=inHall(),fade=opacity;
  const tank=await exhibit(canvas,nav.eye,time,opacity,signal);
  let previous=0,handle=0,frames=0;
  let lastScaleChange=0,elapsed=0,samples=0,scale=1;
  function draw(){
    tank.draw(time,opacity);
    if(debug) {
      canvas.dataset.stats=JSON.stringify(tank.stats);
      canvas.dataset.pose=JSON.stringify({time,frame:++frames,eye:nav.eye,paused:play.paused,speed:play.speed,crowd:play.crowd,opacity,scale});
    }
  }
  const readRoom=()=>({approach:nav.eye.approach});
  function adapt(now:number,dt:number){
    if(still||play.paused||now-lastScaleChange<1800||dt<=0||dt>.25)return;
    elapsed+=dt;samples++;
    if(elapsed<1.6)return;
    const hz=samples/elapsed;
    let next=scale;
    if(hz<32)next=Math.max(.68,scale-.13);
    if(hz>53)next=Math.min(1,scale+.065);
    if(next!==scale){
      scale=next;tank.resize(scale);
      lastScaleChange=now;
    }
    samples=elapsed=0;
  }
  function frame(now:number) {
    handle=0;
    if(signal.aborted||document.hidden)return;
    const dt=previous?(now-previous)/1000:0;
    previous=now;
    const playing=!play.paused&&!guide.open;
    if(playing) {
      time+=Math.min(dt,.12)*play.speed;
      adapt(now,dt);
    }
    const moving=!guide.open&&nav.ease(Math.min(dt,.085),play.reduced);
    // Transition on a clock, so a stop halfway to the glass never leaves
    // translucent people in the next still photograph.
    const lastOpacity=opacity,target=inHall();
    const step=Math.min(dt,.085)/(nav.eye.approach>=.473?.26:.95);
    if(play.reduced||Math.abs(target-fade)<=step)fade=target;
    else fade+=Math.sign(target-fade)*step;
    opacity=fade*fade*(3-2*fade);
    // Keep the music playing under the guide. Only redraw it during a fade or resize.
    if(!guide.open||dt===0||fade!==target||lastOpacity!==opacity){
      try {draw()} catch(e) {recording(e);return}
    }
    sound.update(!play.paused,readRoom);
    const inGuide=guide.open&&!play.paused&&speaker.getAttribute('aria-pressed')==='true';
    if(playing||moving||fade!==target||inGuide)handle=requestAnimationFrame(frame);
    else previous=0;
  }
  function refresh(){
    const asleep=document.hidden||play.paused;
    if(asleep)sound.update(false,readRoom);
    if(document.hidden||guide.open)previous=0;
    if(document.hidden||signal.aborted) {cancelAnimationFrame(handle);handle=0;return}
    if(!handle)handle=requestAnimationFrame(frame);
  }
  async function photo(){
    try {
      // Read in this task, before the browser releases the drawing buffer.
      if(scale<1)tank.resize();
      draw();
      const image=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(blob=>{
        if(blob)resolve(blob);else reject(Error('Empty frame'));
      },'image/png'));
      const link=document.createElement('a');
      link.href=URL.createObjectURL(image);
      link.download='Kuroshio-'+new Date().toISOString().replace(/[:.]/g,'-')+'.png';
      document.body.append(link);link.click();link.remove();
      window.setTimeout(()=>URL.revokeObjectURL(link.href),30000);
      notify('현재 장면을 PNG로 저장합니다.');
    }catch(e){
      console.warn('Unable to save the current frame.',e);
      notify('사진을 저장할 수 없습니다. 다운로드 설정을 확인해 주세요.');
    } finally {
      if(!signal.aborted&&scale<1){tank.resize(scale);refresh()}
    }
  }
  const resize=()=>{tank.resize(scale);refresh()};
  window.addEventListener('resize',resize,{signal});
  document.addEventListener('visibilitychange',refresh,{signal});
  window.addEventListener('pageshow',refresh,{signal});
  window.addEventListener('pagehide',e=>{if(!e.persisted)controller.abort()},{signal});
  signal.addEventListener('abort',()=>{
    cancelAnimationFrame(handle);
    sound.update(false,readRoom);
  },{once:true});
  if(query.has('film')){
    // The offline recorder requests an exact instant, independently of GPU speed.
    window.addEventListener('kuroshio:frame',e=>{
      const {seconds,eye}=(e as CustomEvent<{seconds:number;eye:View}>).detail;
      time=seconds;
      nav.snap(eye);fade=opacity=inHall();draw();
    },{signal});
  }
  if(interactive)controls(canvas,nav,play,{refresh,reset:()=>{time=opening();fade=opacity=inHall()},photo},signal);
  tank.resize();
  draw();
  host.replaceChildren(canvas);
  if(!still)refresh();
}
if(query.get('renderer')==='recording')recording();
else start().catch(recording);
