// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {stops,type View} from './flight';
import {clamp} from './land';

export const get=<T extends HTMLElement>(id:string)=>document.getElementById(id) as T;
type Button=HTMLButtonElement;
type Point={x:number;y:number};
interface Actions {
  pause():void;
  stopped():boolean;
  select(n:number):void;
  call(x:number,y:number):void;
  tour():void;
  changed():void;
  visible():boolean;
  sync():void;
}
export function controls(view:View, actions:Actions, signal:AbortSignal) {
  const canvas=get<HTMLCanvasElement>('world'),ui=get('ui'),tools=get('tools'),dock=get('dock');
  const play=get<Button>('pause'),sound=get<Button>('sound'),guide=get<Button>('guide');
  const expand=get<Button>('expand'),tour=get<Button>('tour'),notes=get<HTMLDialogElement>('notes');
  const nav=get('places'), toast=get('toast');
  const buttons=stops.map((name,i)=>{
    const button=document.createElement('button');
    button.type='button';
    button.textContent=name;
    button.dataset.view=String(i+1);
    button.title=name+' ('+(i+1)+')';
    button.addEventListener('click',()=>actions.select(i),{signal});
    nav.append(button);
    return button;
  });
  let timer=0,notice=0;
  function show(){
    ui.classList.remove('away');clearTimeout(timer);
    timer=window.setTimeout(()=>{
      if(notes.open||tools.matches(':hover')||dock.matches(':hover'))return;
      ui.classList.add('away');
    },4200);
  }
  function message(text:string){
    show();toast.textContent=text;toast.hidden=false;
    clearTimeout(notice);
    notice=window.setTimeout(()=>toast.hidden=true,2300);
  }
  function pressed(b:Button,state:boolean){
    b.setAttribute('aria-pressed',String(state));
  }
  let status='';
  function update(){
    const key=[view.place,view.touring,actions.stopped(),!!document.fullscreenElement].join('-');
    if(key===status)return;
    status=key;
    play.setAttribute('aria-label',actions.stopped()?'재생':'일시 정지');
    play.title=play.getAttribute('aria-label')+' (Space)';
    pressed(play,actions.stopped());
    pressed(expand,!!document.fullscreenElement);
    pressed(tour,view.touring);
    tour.title=view.touring?'자동 비행 끝내기 (T)':'자동 비행 (T)';
    for(const [i,b] of buttons.entries())pressed(b,view.place===i);
  }

  const down=new Map<number,Point>();
  let start:Point|undefined,span=0;
  function cancel(){
    start=undefined;span=0;
    for(const id of down.keys())if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);
    down.clear();
  }
  function distance() {
    const [a,b]=[...down.values()];
    return Math.hypot(a.x-b.x,a.y-b.y);
  }
  function point(e:PointerEvent){return {x:e.clientX,y:e.clientY}}
  canvas.addEventListener('pointerdown',e=>{
    if(e.button!==0||!actions.visible())return;
    show();
    const p=point(e);
    canvas.setPointerCapture(e.pointerId);
    down.set(e.pointerId,p);
    if(down.size===1)start=p;
    else {start=undefined;span=down.size===2?distance():0;}
  },{signal});
  canvas.addEventListener('pointermove',e=>{
    const old=down.get(e.pointerId);
    if(!old)return;
    const p=point(e);
    if(start&&Math.hypot(p.x-start.x,p.y-start.y)<6)return;
    start=undefined;down.set(e.pointerId,p);
    if(down.size===2){
      const next=distance();
      if(span>2&&next>2)view.scale(next/span);
      span=next;
    }else if(down.size===1){
      const k=1.23/Math.max(320,Math.min(canvas.clientWidth,canvas.clientHeight));
      view.turn((p.x-old.x)*k,(p.y-old.y)*k);
    }
    actions.changed();
  },{signal});
  canvas.addEventListener('pointerup',e=>{
    if(!down.has(e.pointerId))return;
    const click=start&&Math.hypot(e.clientX-start.x,e.clientY-start.y)<6;
    // A remaining finger after a pinch cannot send a second action.
    cancel();
    if(!click)return;
    const rect=canvas.getBoundingClientRect();
    if(rect.width&&rect.height)actions.call(
      (e.clientX-rect.left)*2/rect.width-1,1-(e.clientY-rect.top)*2/rect.height);
  },{signal});
  canvas.addEventListener('lostpointercapture',e=>{if(down.has(e.pointerId))cancel()},{signal});
  canvas.addEventListener('pointercancel',cancel,{signal});
  canvas.addEventListener('wheel',e=>{
    if(!actions.visible()||e.ctrlKey)return;
    e.preventDefault();
    const factor=e.deltaMode===0?.0013:.042;
    view.scale(Math.exp(-clamp(e.deltaY*factor,-.36,.36)));actions.changed();
  },{passive:false,signal});
  for(const ev of ['blur','resize'])window.addEventListener(ev,cancel,{signal});
  window.addEventListener('pointermove',show,{signal,passive:true});
  for(const el of [tools,dock])el.addEventListener('pointerleave',show,{signal});
  ui.addEventListener('focusin',show,{signal});
  // Restore scene shortcuts after a pointer action. Keyboard focus stays on the chosen
  // control when navigating the toolbar with Tab or a screen reader.
  ui.addEventListener('click',e=>{
    if(e.detail>0&&!notes.open)canvas.focus({preventScroll:true});
  },{signal});
  play.addEventListener('click',()=>{cancel();actions.pause()},{signal});
  tour.addEventListener('click',actions.tour,{signal});
  guide.addEventListener('click',()=>{cancel();notes.showModal();actions.sync()},{signal});
  notes.addEventListener('close',()=>{actions.sync();show()},{signal});
  get('close').addEventListener('click',()=>notes.close(),{signal});
  get('reset').addEventListener('click',()=>{notes.close();actions.select(0)},{signal});
  if(!document.fullscreenEnabled)expand.hidden=true;
  expand.addEventListener('click',async()=>{
    try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}
    catch{message('이 창에서는 전체 화면을 사용할 수 없습니다.')}
  },{signal});
  document.addEventListener('fullscreenchange',update,{signal});
  window.addEventListener('keydown',e=>{
    if(e.metaKey||e.altKey||e.ctrlKey||!actions.visible())return;
    const button=e.target instanceof HTMLButtonElement;
    const turn:Record<string,[number,number]>={ArrowDown:[0,-.062],ArrowUp:[0,.062],ArrowLeft:[.089,0],ArrowRight:[-.089,0]};
    if(e.key in turn){view.turn(...turn[e.key]);actions.changed()}
    else if(e.key==='='||e.key==='+'){view.scale(1.14);actions.changed()}
    else if(e.key==='-'){view.scale(1/1.14);actions.changed()}
    else if(/^[1-5]$/.test(e.key))actions.select(Number(e.key)-1);
    else if(button&&(e.key==='Enter'||e.key===' '))return;
    else if(e.repeat)return;
    else switch(e.key.toLowerCase()){
      case ' ':play.click();break;
      case 'enter':actions.call(0,0);break;
      case 't':tour.click();break;
      case 'm':sound.click();break;
      case 'f':if(!expand.hidden)expand.click();break;
      case 'r':actions.select(0);break;
      case '?':guide.click();break;
      default:return;
    }
    e.preventDefault();show();
  },{signal});
  signal.addEventListener('abort',()=>{clearTimeout(timer);clearTimeout(notice);cancel()},{once:true});
  show();update();
  return {cancel,update,show,message};
}
