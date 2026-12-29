// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. https://www.aib.vote
import './style.css';
import {advice, controls as driverControls, filmLabel, manual} from './controls';
import {departure} from './live/lake';
import {vehicle, roadMix} from './live/motor';
import {duration, fps, frameAt, frameTime, lastFrame, timecode} from './time';
import type {loadDrive} from './live/drive';
import {soundtrack} from './sound';

const player=document.querySelector('main')!;
const canvas=document.querySelector('canvas')!;
const controls=document.querySelector('footer')!;
const button=(id:string)=>document.querySelector<HTMLButtonElement>('#'+id)!;
const start=button('start'),toggle=button('toggle');
const screenButton=button('screen'),rate=button('rate');
const sound=button('sound'),repeat=button('repeat');
const timeline=document.querySelector<HTMLInputElement>('#timeline')!;
const elapsed=document.querySelector<HTMLElement>('#elapsed')!;
const status=document.querySelector<HTMLElement>('#status')!;
const hint=document.querySelector<HTMLElement>('#hint')!;
const query=new URLSearchParams(location.search);
const film=query.has('film')||query.has('t');
const distance=Number(query.get('at')??departure);
const car=film?undefined:vehicle(Number.isFinite(distance)?distance:departure);
player.classList.toggle('driving',!!car);
const switcher=document.querySelector<HTMLAnchorElement>('#film')!;
switcher.textContent=film?manual:filmLabel;
const destination=new URL(location.href);
for(const param of ['at','film','t','paused'])destination.searchParams.delete(param);
if(!film)destination.searchParams.set('film','1');
switcher.href=destination.href;
let panel:ReturnType<typeof driverControls>|undefined;
const controller=new AbortController();
let drive:Awaited<ReturnType<typeof loadDrive>>|undefined;
let position=Math.min(duration,Math.max(0,Number(query.get('t'))||0));
let playing=false,loop=true,resumeAfterDrag=false;
let multiplier=1,idleTimer=0,noticeTimer=0,hintTimer=0;
let starting=false,playRequest=0;
const startLabel=car?manual:'START';
const startText=start.querySelector('span')!;
startText.textContent=startLabel;
const audio=soundtrack(error=>{
  if(controller.signal.aborted)return;
  console.warn('Afterglow soundtrack unavailable',error);
  showSound();
  message('Sound unavailable. Tap the speaker to retry.',3200);
});
function showSound(){
  const on=audio.enabled;
  sound.setAttribute('aria-pressed',String(on));
  sound.setAttribute('aria-label',on?'Mute sound':'Enable sound');
  sound.title=sound.getAttribute('aria-label')+' (M)';
  sound.querySelector('span')!.textContent=on?'Sound on':'Sound off';
  reveal();
}
function toggleSound(){
  audio.set(!audio.enabled);
  showSound();
}
sound.addEventListener('click',toggleSound);
repeat.addEventListener('click',()=>{
  loop=!loop;
  repeat.setAttribute('aria-pressed',String(loop));
  drive?.loop(loop);
  reveal();
});

function message(text='',timeout=0) {
  clearTimeout(noticeTimer);
  status.toggleAttribute('data-ww-loading',text==='Preparing the forest…');
  status.textContent=text;status.hidden=!text;
  if(timeout)noticeTimer=window.setTimeout(()=>{message();reveal();},timeout);
}
function reveal() {
  clearTimeout(idleTimer);
  player.classList.remove('idle');
  if(!playing||!status.hidden||(document.body.dataset.wwWork&&document.fullscreenElement))return;
  idleTimer=window.setTimeout(()=>{
    if(playing&&!player.querySelector(':focus-visible, input:active'))player.classList.add('idle');
  },2800);
}
function update(seconds:number,seek=false) {
  position=seconds;
  audio.sync(position,playing,multiplier,seek,car?roadMix(car):undefined);
  if(car){panel?.draw();return;}
  const frame=frameAt(seconds);
  if(!timeline.matches(':active'))timeline.valueAsNumber=frame;
  elapsed.textContent=timecode(seconds);
  timeline.setAttribute('aria-valuetext',elapsed.textContent+', frame '+(frame%fps+1));
}
function sync() {
  audio.sync(position,playing,multiplier,false,car?roadMix(car):undefined);
  const label=playing?'Pause':!car&&position>=duration?'Replay':'Play';
  toggle.title=label+' (Space)';toggle.setAttribute('aria-label',label);
  player.classList.toggle('playing',playing);
  reveal();
}
function pause() {
  playRequest++;
  starting=playing=false;
  startText.textContent=startLabel;
  panel?.clear();
  drive?.pause();
  sync();
}
function enter(){
  player.classList.remove('intro');
  start.hidden=true;
  panel?.enter();
  controls.hidden=false;
}
async function play() {
  if(!drive||playing||starting||document.hidden||guide?.open)return;
  // Resume from the click itself. Keep the scene still until the two tracks
  // are ready, and ignore a late resume after a pause or a hidden tab.
  const request=++playRequest;
  starting=true;
  startText.textContent='Starting…';
  await audio.unlock();
  if(request!==playRequest||!drive)return;
  starting=false;
  startText.textContent=startLabel;
  if(document.hidden)return;
  if(!start.hidden){
    enter();
    if(car)hint.textContent=advice;
    hint.hidden=false;
    hintTimer=window.setTimeout(()=>{hint.hidden=true;},2800);
  }
  if(!car&&position>=duration)seek(0);
  playing=true;
  drive.play();
  sync();
}
function seek(seconds:number) {
  if(!drive)return;
  enter();
  update(Math.min(duration,Math.max(0,seconds)),true);
  drive.seek(position);
  sync();
}
function unavailable(error:unknown) {
  if(controller.signal.aborted)return;
  pause();
  controller.abort();
  drive=undefined;
  player.classList.remove('intro');
  controls.hidden=start.hidden=sound.hidden=hint.hidden=switcher.hidden=true;
  for(const node of player.querySelectorAll<HTMLElement>('#invitation,#dash'))node.hidden=true;
  if(document.querySelector('script[data-advanced]')){window.dispatchEvent(new Event('ww-renderer-failed'));return}
  message('Live driving requires WebGPU. Check hardware acceleration and reload the page.');
  console.warn('Afterglow live rendering unavailable',error);
}
async function prepare(){
  message('Preparing the forest…');
  try{
    const {loadDrive}=await import('./live/drive');
    const scene=await loadDrive(canvas,controller.signal,unavailable,()=>{
      if(drive)update(drive.time);
    },()=>{playing=false;sync();},car);
    if(controller.signal.aborted)return;
    drive=scene;
    switcher.hidden=false;
    if(car)panel=driverControls(car,scene.input,()=>void play(),()=>playing,message);
    const sun=query.get('sun');
    if(sun?.trim()&&Number.isFinite(Number(sun))){
      drive.light(Number(sun));
    }
    drive.show(position,false,multiplier);
    player.dataset.mode='live';
    screenButton.hidden=!document.fullscreenEnabled;
    if(query.has('paused'))enter();
    else{
      player.classList.add('intro');
      start.hidden=false;
    }
    message();update(position);sync();
    audio.preload();
  }catch(error){unavailable(error);}
}

function step(count:number){
  pause();
  seek(frameTime(frameAt(position)+count));
}
function togglePlayback(){
  if(playing||starting){pause();return;}
  void play();
}
timeline.max=String(lastFrame);
timeline.addEventListener('pointerdown',()=>{resumeAfterDrag=playing;pause();});
function endDrag(){
  if(resumeAfterDrag)void play();
  resumeAfterDrag=false;
}
window.addEventListener('pointerup',endDrag);
window.addEventListener('pointercancel',endDrag);
timeline.addEventListener('input',()=>seek(frameTime(timeline.valueAsNumber)));
start.addEventListener('click',()=>void play());
toggle.addEventListener('click',togglePlayback);
button('previous').addEventListener('click',()=>step(-1));
button('next').addEventListener('click',()=>step(1));
rate.addEventListener('click',()=>{
  const rates=[1,1.5,2,.5,.25];
  multiplier=rates[(rates.indexOf(multiplier)+1)%rates.length]!;
  drive?.speed(multiplier);
  sync();
  rate.textContent=multiplier+'×';
  rate.setAttribute('aria-label','Playback speed '+rate.textContent);
  reveal();
});
function recenter(){drive?.reset();}

let drag:{id:number;x:number;y:number;travel:number;revealOnly:boolean}|undefined;
canvas.addEventListener('pointerdown',event=>{
  if(!drive||!event.isPrimary||event.button!==0)return;
  drag={id:event.pointerId,x:event.clientX,y:event.clientY,travel:0,
    revealOnly:(player.classList.contains('idle')||document.documentElement.classList.contains('ww-full-idle'))&&event.pointerType!=='mouse'};
  canvas.setPointerCapture(event.pointerId);
  reveal();
});
canvas.addEventListener('pointermove',event=>{
  if(!drag||event.pointerId!==drag.id)return;
  const dx=event.clientX-drag.x,dy=event.clientY-drag.y;
  drag.x=event.clientX;drag.y=event.clientY;drag.travel+=Math.hypot(dx,dy);
  if(drag.travel<4)return;
  clearTimeout(hintTimer);hint.hidden=true;
  drive?.look(-dx*1.55/canvas.clientWidth,dy*.65/canvas.clientHeight);
});
canvas.addEventListener('pointerup',event=>{
  if(drag?.id===event.pointerId&&drag.travel<4&&!drag.revealOnly)togglePlayback();
  drag=undefined;
});
canvas.addEventListener('lostpointercapture',()=>{drag=undefined;});

async function fullscreen(){
  try {
    if(document.fullscreenElement)await document.exitFullscreen();
    else if(document.fullscreenEnabled)await (document.body.dataset.wwWork?document.documentElement:player).requestFullscreen();
  } catch { message('Full screen is unavailable in this browser.',3000); }
}
screenButton.addEventListener('click',()=>void fullscreen());
document.addEventListener('fullscreenchange',()=>{
  const label=document.fullscreenElement?'Exit full screen':'Full screen';
  screenButton.setAttribute('aria-label',label);screenButton.title=label+' (F)';
  reveal();
});
document.addEventListener('keydown',event=>{
  if(event.altKey||event.metaKey||event.ctrlKey||!drive||guide?.open)return;
  if(panel?.keydown(event)){event.preventDefault();return;}
  reveal();
  const key=event.code.startsWith('Key')?event.code.slice(3).toLowerCase():event.key.toLowerCase();
  if(event.code==='Space'&&!(event.target instanceof HTMLButtonElement)){
    if(!event.repeat)togglePlayback();
  }
  else if(!car&&key===',')step(-1);
  else if(!car&&key==='.')step(1);
  else if(key==='f')void fullscreen();
  else if(key==='m')toggleSound();
  else if(key==='r')recenter();
  else if(['w','a','s','d'].includes(key)){
    drive?.look(key==='a'?-.04:key==='d'?.04:0,key==='w'?.025:key==='s'?-.025:0);
  }else if(!(event.target instanceof HTMLInputElement)&&['arrowleft','arrowright'].includes(key)){
    seek(position+(key==='arrowright'?5:-5));
  }else return;
  event.preventDefault();
});
const guide=document.querySelector<HTMLDialogElement>('#ww-guide');
if(guide){
  let resumeAfterGuide=false;
  new MutationObserver(()=>{
    if(guide.open){resumeAfterGuide=playing;pause();}
    else if(resumeAfterGuide){resumeAfterGuide=false;void play();}
  }).observe(guide,{attributes:true,attributeFilter:['open']});
}
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){resumeAfterDrag=false;pause();}
});
matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change',event=>{
  if(event.matches)pause();
});
// A pointer click on a mode button should not capture the next Space.
player.addEventListener('click',e=>{
  if(e.detail&&e.target instanceof Element)e.target.closest('button')?.blur();
});
player.addEventListener('pointermove',reveal);
player.addEventListener('focusin',reveal);
window.addEventListener('pagehide',event=>{
  if(!event.persisted){controller.abort();audio.dispose();}
});
void prepare();
