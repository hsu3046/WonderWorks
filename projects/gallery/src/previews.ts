// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import type {Variant} from './catalog';

type Entry = {
 host:HTMLElement;
 button:HTMLButtonElement;
 variant:Variant;
 visible:boolean;
 paused:boolean;
 failures:number;
 video?:HTMLVideoElement;
 timer?:number;
};

// The grid plays 720 x 480 copies made by scripts/encode-cards.mjs.
const cardClip=(movie:string)=>movie.replace('/media/previews/','/media/cards/');

export function createPreviews(){
 const entries=new Map<Element,Entry>();
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const network=(navigator as Navigator & {connection?:{saveData?:boolean}}).connection;
 // Posters only, unless a visitor starts a clip by hand.
 const quiet=()=>reduced.matches||network?.saveData===true;
 let suspended=false;
 function playback(e:Entry,playing:boolean) {
  const title=playing?e.button.dataset.pause!:e.button.dataset.play!;
  e.button.dataset.playing=String(playing);
  e.button.title=e.button.ariaLabel=title;
 }
 function release(e:Entry){
  playback(e,false);
  clearTimeout(e.timer);
  const video=e.video;
  if(!video)return;
  e.video=undefined;
  video.pause();
  video.removeAttribute('src');
  video.load();
  video.remove();
  e.host.classList.remove('video-ready');
 }
 function play(e:Entry){
  if(suspended||document.hidden||e.paused||!e.variant.movie)return;
  clearTimeout(e.timer);
  const video=e.video??document.createElement('video');
  function fail(){
   // A decoder failure isn't a manual pause. Retry only while in view.
   if(e.video!==video||e.paused)return;
   release(e);
   if(e.visible&&e.failures<3)e.timer=window.setTimeout(()=>play(e),1000*2**e.failures++);
  }
  if(!e.video){
   e.video=video;
   video.muted=true;
   video.defaultMuted=true;
   video.playsInline=true;
   video.loop=true;
   video.setAttribute('aria-hidden','true');
   video.tabIndex=-1;
   video.addEventListener('error',fail);
   video.addEventListener('playing',()=>{
    if(e.video!==video||e.paused)return;
    clearTimeout(e.timer);
    e.failures=0;
    e.host.classList.add('video-ready');
    playback(e,true);
   });
   video.addEventListener('pause',()=>{if(e.video===video)playback(e,false)});
   video.src=cardClip(e.variant.movie);
   e.host.append(video);
  }
  e.timer=window.setTimeout(fail,15000);
  void video.play().catch(error=>{
   if(e.video!==video||error.name==='AbortError')return;
   if(error.name==='NotAllowedError')release(e);
   else fail();
  });
 }
 function sync(e:Entry){
  if(!e.visible||suspended||document.hidden){release(e);return;}
  if(e.video||e.paused||quiet()||!e.variant.movie)return;
  // Skip cards that pass through the viewport during a flick.
  clearTimeout(e.timer);
  e.failures=0;
  e.timer=window.setTimeout(()=>play(e),100);
 }
 const observer=new IntersectionObserver(changes=>{
  for(const change of changes){
   const e=entries.get(change.target);
   if(!e)continue;
   e.visible=change.isIntersecting&&change.intersectionRatio>=.01;
   sync(e);
  }
 },{threshold:.01});
 const visibility=()=>entries.forEach(sync);
 const motion=()=>{
  if(reduced.matches)entries.forEach(release);
  else visibility();
 };
 document.addEventListener('visibilitychange',visibility);
 reduced.addEventListener('change',motion);
 return {
  add(host:HTMLElement,variant:Variant){
   const link=host.querySelector<HTMLAnchorElement>('.artwork-open')!;
   const button=host.querySelector<HTMLButtonElement>('.preview-toggle')!;
   const e:Entry={host,button,variant,visible:false,paused:false,failures:0};
   button.hidden=!variant.movie;
   playback(e,false);
   entries.set(host,e);
   observer.observe(host);
   function toggle(){
    if(e.video&&!e.video.paused&&!e.paused){
     e.paused=true;
     playback(e,false);
     clearTimeout(e.timer);
     if(reduced.matches||!e.host.classList.contains('video-ready'))release(e);
     else e.video.pause();
    }else{
     e.paused=false;
     e.failures=0;
     play(e);
    }
   }
   button.addEventListener('click',toggle);
   // A normal tap or Enter still opens the work.
   link.addEventListener('keydown',event=>{
    if(event.code!=='Space')return;
    event.preventDefault();
    if(!event.repeat)toggle();
   });
   let hold:number|undefined,held=false,x=0,y=0;
   const cancel=()=>{clearTimeout(hold);hold=undefined};
   link.addEventListener('pointerdown',event=>{
    cancel();
    held=false;
    if(!event.isPrimary||event.button!==0)return;
    x=event.clientX;y=event.clientY;
    hold=window.setTimeout(()=>{held=true;toggle()},450);
   });
   link.addEventListener('pointermove',event=>{
    if(Math.hypot(event.clientX-x,event.clientY-y)>8)cancel();
   });
   for(const type of ['pointerup','pointercancel','pointerleave','dragstart'])link.addEventListener(type,cancel);
   link.addEventListener('contextmenu',event=>{if(held||hold!==undefined)event.preventDefault()});
   link.addEventListener('click',event=>{
    if(held&&event.detail){event.preventDefault();event.stopImmediatePropagation()}
    held=false;
   });
  },
  select(host:HTMLElement,variant:Variant){
   const e=entries.get(host);
   if(!e||variant===e.variant)return;
   release(e);
   e.variant=variant;
   e.paused=false;
   const image=host.querySelector('img')!;
   image.src=variant.image;
   image.alt=variant.name;
   sync(e);
  },
  filtersChanged(){if(reduced.matches)entries.forEach(release)},
  suspend(value:boolean){suspended=value;visibility()},
  dispose(){
   suspended=true;
   observer.disconnect();
   entries.forEach(release);
   entries.clear();
   document.removeEventListener('visibilitychange',visibility);
   reduced.removeEventListener('change',motion);
  },
 };
}
