// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import type {Variant} from './catalog';
interface Entry {host:HTMLElement;variant:Variant;button:HTMLButtonElement}

// No artwork runtimes or media requests until intent. A single decoder serves
// mouse, keyboard and touch. Reduced motion disables only automatic playback.
export function createPreviews(onBusy:(busy:boolean)=>void){
 const entries:Entry[]=[];
 const reduced=matchMedia('(prefers-reduced-motion: reduce)'),hover=matchMedia('(hover:hover)');
 const video=document.createElement('video');
 video.muted=true;video.defaultMuted=true;video.playsInline=true;video.preload='none';
 video.setAttribute('aria-hidden','true');video.tabIndex=-1;
 let current:Entry|null=null,wanted:Entry|null=null,blocked=false,disposed=false,manual=false;
 let ticket=0,enterTimer=0,loadTimer=0;
 function label(e:Entry,state:'idle'|'loading'|'playing'|'failed'){
  const text={idle:'Preview · 0:30',loading:'Loading…',playing:'Stop preview',failed:'Retry preview'}[state];
  e.button.querySelector('.preview-label')!.textContent=text;
  e.button.setAttribute('aria-label',text+' · '+e.variant.name);
  e.button.dataset.state=state;
 }
 function stop(){
  ticket++;clearTimeout(enterTimer);clearTimeout(loadTimer);
  wanted=null;manual=false;
  if(!current)return;
  current.host.classList.remove('video-ready','playing');
  label(current,'idle');current=null;
  video.pause();video.removeAttribute('src');video.load();video.remove();
  onBusy(false);
 }
 function fail(e:Entry){
  if(current!==e)return;
  stop();label(e,'failed');
 }
 async function play(e:Entry){
  if(disposed||blocked||document.hidden||wanted!==e||!e.variant.movie)return;
  if(!manual&&(reduced.matches||!hover.matches))return;
  const request=++ticket;
  current=e;video.poster=e.variant.image;video.src=e.variant.movie;e.host.append(video);
  label(e,'loading');onBusy(true);
  loadTimer=window.setTimeout(()=>{if(ticket===request)fail(e);},10000);
  try{await video.play()}catch(error){
   if(ticket!==request||wanted!==e)return;
   console.warn('Preview playback unavailable',error);fail(e);
  }
 }
 video.addEventListener('playing',()=>{
  if(!current||wanted!==current||blocked||document.hidden){video.pause();return}
  clearTimeout(loadTimer);current.host.classList.add('video-ready','playing');label(current,'playing');
 });
 video.addEventListener('error',()=>{if(current&&video.error)fail(current)});
 video.addEventListener('ended',()=>{if(video.ended)stop()});
 const observer=new IntersectionObserver(changes=>{
  for(const change of changes)if(!change.isIntersecting&&wanted?.host===change.target)stop();
 },{threshold:.01});
 const visibility=()=>{if(document.hidden)stop()};
 const motion=()=>{if(!manual)stop()};
 document.addEventListener('visibilitychange',visibility);
 reduced.addEventListener('change',motion);
 return {
  stop,
  add(host:HTMLElement,variant:Variant){
   const button=host.querySelector<HTMLButtonElement>('.preview-hint')!;
   const e:Entry={host,variant,button};entries.push(e);
   button.hidden=!variant.movie;label(e,'idle');observer.observe(host);
   host.addEventListener('pointerenter',event=>{
    if(event.pointerType!=='mouse'||manual||blocked||reduced.matches||!hover.matches||!e.variant.movie)return;
    stop();wanted=e;enterTimer=window.setTimeout(()=>void play(e),180);
   });
   host.addEventListener('pointerleave',()=>{if(!manual&&wanted===e)stop()});
   button.addEventListener('click',()=>{
    if(current===e){stop();return}
    stop();manual=true;wanted=e;void play(e);
   });
  },
  select(host:HTMLElement,variant:Variant){
   const e=entries.find(entry=>entry.host===host);if(!e)return;
   if(wanted===e)stop();
   e.variant=variant;e.button.hidden=!variant.movie;
   const image=host.querySelector('img')!;image.src=variant.image;image.alt=variant.name;label(e,'idle');
  },
  suspend(value:boolean){blocked=value;if(value)stop()},
  dispose(){disposed=true;stop();observer.disconnect();document.removeEventListener('visibilitychange',visibility);reduced.removeEventListener('change',motion)},
 };
}
