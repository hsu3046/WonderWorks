// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { stations, clamp } from './dimensions.ts';
import type { Navigation } from './navigation.ts';

export const get = <E extends HTMLElement>(id:string)=>document.getElementById(id) as E;

export const defaultSpeed=.75;
const positions=[1,0,3,2] as const;
export interface Playback {
  paused:boolean;
  speed:number;
  crowd:boolean;
  reduced:boolean;
}

interface Actions {
  refresh:()=>void;
  reset:()=>void;
  photo:()=>void;
}
let noticeTimer=0;
export function notify(message:string) {
  const box=get('notice');
  box.textContent=message;
  clearTimeout(noticeTimer);
  noticeTimer=window.setTimeout(()=>{box.textContent=''},2800);
}


export function controls(canvas:HTMLCanvasElement,nav:Navigation,play:Playback,actions:Actions,signal:AbortSignal) {
  const hud=get('hud'), guide=get<HTMLDialogElement>('ww-guide');
  const sound=get<HTMLButtonElement>('sound');
  const wide=get<HTMLButtonElement>('wide');
  const speed=get<HTMLInputElement>('speed'), crowd=get<HTMLInputElement>('crowd');
  const output=get('tank-options').querySelector('output')!;
  const points=new Map<number,{x:number;y:number}>();
  const opts={signal};
  let hide=0;
  function wake() {
    hud.classList.remove('idle');
    clearTimeout(hide);
    if(!guide.open&&!play.paused)hide=window.setTimeout(()=>hud.classList.add('idle'),document.fullscreenElement?2400:3700);
  }
  function sync() {
    speed.value=String(play.speed);
    output.value=play.speed+'×';
    crowd.checked=play.crowd;
    wake();
  }
  function moved() {
    actions.refresh();
  }
  function select(i:number) {
    nav.choose(stations[i]);
    moved();
  }
  function toggle() {
    play.paused=!play.paused;
    if(!play.paused)get('notice').textContent='';
    sync();actions.refresh();
  }
  function reset() {
    play.speed=defaultSpeed;play.crowd=true;
    nav.snap(stations[0]);
    actions.reset();
    sync();moved();
    guide.close();
  }
  function settings() {
    nav.stop();
    points.clear();
    guide.showModal();
    actions.refresh();
  }
  function fullscreen() {
    const full=!!document.fullscreenElement;
    wide.title=full?'전체 화면 종료':'전체 화면';
    wide.setAttribute('aria-label',wide.title);
    wide.setAttribute('aria-pressed',String(full));
    wake();
  }
  if(document.fullscreenEnabled){
    wide.hidden=false;
    wide.addEventListener('click',async()=>{
      try{
        if(document.fullscreenElement)await document.exitFullscreen();
        else await document.documentElement.requestFullscreen();
        fullscreen();
      } catch(e) {
        console.warn(e);
        wide.title='전체 화면을 사용할 수 없습니다';
        notify(wide.title);
      }
    },opts);
    document.addEventListener('fullscreenchange',fullscreen,opts);
  }
  document.addEventListener('pointermove',wake,{...opts,passive:true});
  document.addEventListener('pointerdown',wake,{...opts,passive:true});
  hud.addEventListener('focusin',wake,opts);
  hud.addEventListener('click',e=>{
    if(e.detail>0 && e.target instanceof Element) e.target.closest('button')?.blur();
  },opts);
  sound.addEventListener('click',()=>{
    if(play.paused&&sound.getAttribute('aria-pressed')==='true')notify('재생하면 음악과 물거품 소리가 들립니다.');
    actions.refresh();
  },opts);
  get('photo').addEventListener('click',actions.photo,opts);
  get('settings-toggle').addEventListener('click',settings,opts);
  get('close').addEventListener('click',()=>guide.close(),opts);
  if(document.body.dataset.wwWork){
    guide.addEventListener('beforetoggle',e=>{
      if(e.newState==='open'){nav.stop();points.clear();actions.refresh()}
    },opts);
  }else guide.addEventListener('click',e=>{if(e.target===guide)guide.close()},opts);
  guide.addEventListener('close',()=>{wake();actions.refresh()},opts);
  speed.addEventListener('input',()=>{play.speed=speed.valueAsNumber;output.value=play.speed+'×'},opts);
  crowd.addEventListener('change',()=>{play.crowd=crowd.checked;actions.refresh()},opts);
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  reduced.addEventListener('change',()=>{
    play.reduced=reduced.matches;
    if(reduced.matches)play.paused=true;
    sync();actions.refresh();
  },opts);

  let resumeTap:{id:number;x:number;y:number}|undefined;
  canvas.addEventListener('pointerdown',e=>{
    if(e.button!==0||points.size>=2)return;
    resumeTap=play.paused&&!points.size?{id:e.pointerId,x:e.clientX,y:e.clientY}:undefined;
    canvas.setPointerCapture(e.pointerId);
    points.set(e.pointerId,{x:e.clientX,y:e.clientY});
  },opts);
  canvas.addEventListener('pointermove',e=>{
    const prev=points.get(e.pointerId);
    if(!prev)return;
    const x=e.clientX,y=e.clientY;
    if(resumeTap&&Math.hypot(resumeTap.x-x,resumeTap.y-y)>6)resumeTap=undefined;
    if(points.size===2){
      const other=Array.from(points.values()).find(p=>p!==prev)!;
      const from=Math.hypot(prev.x-other.x,prev.y-other.y);
      const to=Math.hypot(x-other.x,y-other.y);
      if(Math.min(from,to)>5)nav.move(0,0,Math.log(to/from)*.76);
    } else {
      nav.move((prev.x-x)*1.7/innerWidth,(y-prev.y)*2.55/innerHeight,0);
    }
    prev.x=x;prev.y=y;
    moved();
  },opts);
  canvas.addEventListener('pointerup',e=>{
    if(resumeTap?.id===e.pointerId&&points.has(e.pointerId)&&play.paused&&
      Math.hypot(resumeTap.x-e.clientX,resumeTap.y-e.clientY)<=6)toggle();
    resumeTap=undefined;
  },opts);
  for(const kind of ['pointerup','pointercancel','lostpointercapture'] as const){
    canvas.addEventListener(kind,e=>points.delete(e.pointerId),opts);
  }
  canvas.addEventListener('wheel',e=>{
    e.preventDefault();wake();
    const unit=e.deltaMode===1?18:e.deltaMode===2?innerHeight:1;
    nav.move(0,0,-clamp(e.deltaY*unit*(e.ctrlKey?.008:.00115),-.18,.18));
    moved();
  },{...opts,passive:false});
  window.addEventListener('blur',nav.stop,opts);
  document.addEventListener('visibilitychange',nav.stop,opts);
  window.addEventListener('keyup',e=>{
    if(nav.key(e.code,false))moved();
  },opts);
  window.addEventListener('keydown',e=>{
    wake();
    if(guide.open || e.defaultPrevented || e.metaKey || e.altKey || e.ctrlKey)return;
    if((e.code==='Space'||e.key==='Enter')&&e.target instanceof HTMLButtonElement)return;
    const key=e.key.toLowerCase();
    if(e.repeat&&!['arrowleft','arrowright','arrowup','arrowdown','=','+','-','_'].includes(key))return;
    // Physical key codes also work with a Korean input source.
    if(nav.key(e.code,true)){e.preventDefault();moved();return}
    switch(key){
      case ' ': toggle();break;
      case 'p': actions.photo();break;
      case '?': case '/': settings();break;
      case 'r': reset();break;
      case '1': case '2': case '3': case '4':
        select(positions[Number(key)-1]);break;
      case 'arrowleft': nav.move(-.075,0,0);moved();break;
      case 'arrowright': nav.move(.075,0,0);moved();break;
      case 'arrowdown': nav.move(0,-.09,0);moved();break;
      case 'arrowup': nav.move(0,.09,0);moved();break;
      case '+': case '=': nav.move(0,0,.08);moved();break;
      case '-': case '_': nav.move(0,0,-.08);moved();break;
      default:return;
    }
    e.preventDefault();
  },opts);
  signal.addEventListener('abort',()=>{clearTimeout(hide);guide.close();hud.hidden=true},{once:true});
  if(play.reduced)notify('화면을 탭하면 물고기가 움직입니다.');
  hud.hidden=false;
  sync();moved();
}
