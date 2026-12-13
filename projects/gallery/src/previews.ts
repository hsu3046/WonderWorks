// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import type {Variant} from './catalog';

type Entry = {
 host:HTMLElement;
 button:HTMLButtonElement;
 variant:Variant;
 visible:boolean;
 paused:boolean;
 video?:HTMLVideoElement;
 timer?:number;
};

export function createPreviews(){
 const entries=new Map<Element,Entry>();
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 let suspended=false;
 function label(e:Entry,state:'idle'|'loading'|'playing'|'paused'|'failed'){
  const text={idle:'Preview',loading:'Loading…',playing:reduced.matches?'Stop':'Pause',paused:'Resume',failed:'Retry preview'}[state];
  e.button.querySelector('.preview-label')!.textContent=text;
  e.button.setAttribute('aria-label',text+' · '+e.variant.name);
  e.button.dataset.state=state;
 }
 function release(e:Entry){
  clearTimeout(e.timer);
  const video=e.video;
  if(!video)return;
  e.video=undefined;
  video.pause();
  video.removeAttribute('src');
  video.load();
  video.remove();
  e.host.classList.remove('video-ready');
  label(e,'idle');
 }
 function play(e:Entry){
  if(suspended||document.hidden||!e.variant.movie)return;
  clearTimeout(e.timer);
  const video=e.video??document.createElement('video');
  function fail(){
   // A previous variant or a detached decoder may finish after a fast scroll.
   if(e.video!==video||e.paused)return;
   release(e);
   e.paused=true;
   label(e,'failed');
  }
  if(!e.video){
   e.video=video;
   video.muted=true;
   video.defaultMuted=true;
   video.playsInline=true;
   video.loop=!reduced.matches;
   video.setAttribute('aria-hidden','true');
   video.tabIndex=-1;
   video.addEventListener('error',fail);
   video.addEventListener('ended',()=>{if(e.video===video)release(e)});
   video.addEventListener('playing',()=>{
    if(e.video!==video||e.paused)return;
    clearTimeout(e.timer);
    e.host.classList.add('video-ready');
    label(e,'playing');
   });
   video.src=e.variant.movie;
   e.host.append(video);
  }
  label(e,'loading');
  e.timer=window.setTimeout(fail,10000);
  void video.play().catch(error=>{
   if(e.video!==video||error.name==='AbortError')return;
   if(error.name==='NotAllowedError'){
    // Autoplay can be blocked by the device. Keep the manual control available.
    release(e);
    e.paused=true;
   }else fail();
  });
 }
 function sync(e:Entry){
  if(!e.visible||suspended||document.hidden){release(e);return;}
  if(e.video||e.paused||reduced.matches||!e.variant.movie)return;
  // Skip cards that pass through the viewport during a flick.
  clearTimeout(e.timer);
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
   const button=host.querySelector<HTMLButtonElement>('.preview-hint')!;
   const e:Entry={host,variant,button,visible:false,paused:false};
   entries.set(host,e);
   button.hidden=!variant.movie;
   label(e,'idle');
   observer.observe(host);
   button.addEventListener('click',()=>{
    if(e.video&&!e.paused){
     e.paused=true;
     clearTimeout(e.timer);
     if(reduced.matches||!e.host.classList.contains('video-ready'))release(e);
     else {e.video.pause();label(e,'paused');}
    }else{
     e.paused=false;
     play(e);
    }
   });
  },
  select(host:HTMLElement,variant:Variant){
   const e=entries.get(host);
   if(!e||variant===e.variant)return;
   release(e);
   e.variant=variant;
   e.paused=false;
   e.button.hidden=!variant.movie;
   const image=host.querySelector('img')!;
   image.src=variant.image;
   image.alt=variant.name;
   label(e,'idle');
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
