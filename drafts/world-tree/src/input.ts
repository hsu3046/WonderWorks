// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {stops,type View} from './flight';
import {sights} from './lookout';
import {distanceAt,landings,routeLength} from './trail';
import {clamp} from './land';

export const get=<T extends HTMLElement>(id:string)=>document.getElementById(id) as T;
type Button=HTMLButtonElement;
type Point={x:number;y:number};
interface Actions {
  pause():void;
  stopped():boolean;
  select(n:number):void;
  call(x:number,y:number):void;
  resume():void;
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
  const step=get<Button>('step'),mode=get<Button>('mode'),trail=get('trail');
  const distance=get<HTMLInputElement>('distance');
  const {walk}=view;
  const tracks=get<Button>('tracks');
  const watch=get<Button>('watch'),sight=get('sight');
  function observe(index:number){
    view.observe(index);actions.changed();show();
  }
  function nearest(){
    let result=0;
    const gap=(i:number)=>Math.abs(walk.distance-distanceAt(sights[i].z));
    for(let i=1;i<sights.length;i++)if(gap(i)<gap(result))result=i;
    return result;
  }
  function seek(metres:number){view.enter(metres);actions.changed()}
  const marks=landings.map(({label,z},i)=>{
    const b=document.createElement('button');
    b.type='button';b.textContent=label;
    b.title=label+' · '+Math.round(distanceAt(z))+' m';
    b.id='landing-'+i;
    b.addEventListener('click',()=>seek(distanceAt(z)),{signal});
    get('landings').append(b);
    return b;
  });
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
  let status='',progress=-1;
  function update(){
    const m=Math.round(10000*walk.fraction);
    if(view.walking&&progress!==m){
      progress=m;
      distance.value=String(m);distance.style.setProperty('--at',m/100+'%');
      distance.setAttribute('aria-valuetext',Math.round(walk.distance)+' m / '+Math.round(routeLength)+' m');
      for(const [i,b] of marks.entries()){
        if(Math.abs(walk.distance-distanceAt(landings[i].z))<2)b.setAttribute('aria-current','location');
        else b.removeAttribute('aria-current');
      }
    }
    const key=[view.sight,view.checkingTracks,view.walking,walk.auto,walk.end,view.place,view.touring,actions.stopped(),!!document.fullscreenElement].join('-');
    if(key===status)return;
    status=key;
    play.setAttribute('aria-label',actions.stopped()?'재생':'일시 정지');
    play.title=play.getAttribute('aria-label')+' (Space)';
    pressed(play,actions.stopped());
    pressed(expand,!!document.fullscreenElement);
    dock.dataset.walk=String(view.walking);
    tour.hidden=nav.hidden=view.walking;
    const looking=view.sight>=0;
    step.hidden=!view.walking;trail.hidden=!view.walking||looking;
    sight.hidden=!looking;
    pressed(watch,looking);
    tracks.hidden=!view.walking||looking;
    pressed(tracks,view.checkingTracks);
    tracks.title=view.checkingTracks?'앞을 보기 (V)':'발자국 돌아보기 (V)';
    tracks.setAttribute('aria-label',view.checkingTracks?'앞을 보기':'발자국 돌아보기');
    if(looking){
      get('which').textContent=String(view.sight+1).padStart(2,'0')+' / '+String(sights.length).padStart(2,'0');
      get('species').textContent=sights[view.sight].label;
    }
    mode.title=view.walking&&!looking?'다른 시점':'숲길로 돌아가기';
    mode.setAttribute('aria-label',mode.title);
    mode.querySelector('span')!.textContent=view.walking&&!looking?'다른 시점':'숲길';
    dock.dataset.looking=String(looking);
    const walking=walk.auto&&!actions.stopped();
    pressed(step,walking);
    step.setAttribute('aria-label',walking?'걸음 멈추기':walk.end?'처음부터 걷기':'자동 걷기');
    step.title=step.getAttribute('aria-label')+' (G)';
    pressed(tour,view.touring);
    tour.title=view.touring?'자동 비행 끝내기 (T)':'자동 비행 (T)';
    for(const [i,b] of buttons.entries())pressed(b,view.place===i);
  }

  const down=new Map<number,Point>();
  let start:Point|undefined,span=0;
  function cancel(){view.releaseKeys();releasePointers()}
  function releasePointers(){
    start=undefined;span=0;
    for(const id of down.keys())if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);
    down.clear();
  }
  function pinchSpan() {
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
    else {start=undefined;span=down.size===2?pinchSpan():0;}
  },{signal});
  canvas.addEventListener('pointermove',e=>{
    const old=down.get(e.pointerId);
    if(!old)return;
    const p=point(e);
    if(start&&Math.hypot(p.x-start.x,p.y-start.y)<6)return;
    start=undefined;down.set(e.pointerId,p);
    if(down.size===2){
      const next=pinchSpan();
      if(span>2&&next>2)view.scale(next/span);
      span=next;
    }else if(down.size===1){
      const k=(view.sight>=0?view.camera.fov/54:view.walking?1.71:1.23)/Math.max(320,Math.min(canvas.clientWidth,canvas.clientHeight));
      view.turn((p.x-old.x)*k,(p.y-old.y)*k);
    }
    actions.changed();
  },{signal});
  canvas.addEventListener('pointerup',e=>{
    if(!down.has(e.pointerId))return;
    const click=start&&Math.hypot(e.clientX-start.x,e.clientY-start.y)<6;
    // A remaining finger after a pinch cannot send a second action.
    releasePointers();
    if(!click)return;
    const rect=canvas.getBoundingClientRect();
    if(rect.width&&rect.height)actions.call(
      (e.clientX-rect.left)*2/rect.width-1,1-(e.clientY-rect.top)*2/rect.height);
  },{signal});
  canvas.addEventListener('lostpointercapture',e=>{if(down.has(e.pointerId))releasePointers()},{signal});
  canvas.addEventListener('pointercancel',releasePointers,{signal});
  canvas.addEventListener('wheel',e=>{
    if(!actions.visible()||e.ctrlKey)return;
    e.preventDefault();
    if(view.walking&&view.sight<0){
      walk.wheel(clamp(e.deltaY*(e.deltaMode===0?.014:.47),-5.5,5.5),actions.stopped());
      actions.changed();show();return;
    }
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
  distance.addEventListener('pointerdown',()=>{walk.halt();actions.changed()},{signal});
  distance.addEventListener('input',()=>{seek(distance.valueAsNumber*routeLength/10000);show()},{signal});
  step.addEventListener('click',()=>{
    if(view.walking&&walk.auto&&!actions.stopped()){walk.halt();actions.changed()}
    else actions.resume();
    show();
  },{signal});
  tracks.addEventListener('click',()=>{
    view.glanceBack();actions.changed();show();
    if(view.checkingTracks&&!walk.footfalls)message('눈길을 걸으면 발자국이 남습니다.');
  },{signal});
  watch.addEventListener('click',()=>{if(view.sight<0)observe(nearest());else seek(walk.distance)},{signal});
  get('previous').addEventListener('click',()=>observe(view.sight-1),{signal});
  get('next').addEventListener('click',()=>observe(view.sight+1),{signal});
  mode.addEventListener('click',()=>{
    if(view.walking&&view.sight<0)actions.select(0);else seek(walk.distance);
    show();
  },{signal});
  play.addEventListener('click',()=>{cancel();actions.pause()},{signal});
  tour.addEventListener('click',actions.tour,{signal});
  guide.addEventListener('click',()=>{cancel();notes.showModal();actions.sync()},{signal});
  notes.addEventListener('close',()=>{actions.sync();show()},{signal});
  get('close').addEventListener('click',()=>notes.close(),{signal});
  get('reset').addEventListener('click',()=>{notes.close();walk.tracks.clear();seek(0);actions.resume()},{signal});
  if(!document.fullscreenEnabled)expand.hidden=true;
  expand.addEventListener('click',async()=>{
    try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}
    catch{message('이 창에서는 전체 화면을 사용할 수 없습니다.')}
  },{signal});
  document.addEventListener('fullscreenchange',update,{signal});
  const movement=(e:KeyboardEvent)=>e.code.startsWith('Shift')?'Shift':e.code;
  window.addEventListener('keyup',e=>{
    if(e.key.startsWith('Arrow'))view.arrow(e.key,false);
    else if(!e.code.startsWith('Shift')||!e.shiftKey)walk.key(movement(e),false);
  },{signal});
  window.addEventListener('keydown',e=>{
    if(e.metaKey||e.altKey||e.ctrlKey||!actions.visible())return;
    if(e.target===distance&&['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','PageUp','PageDown','Home','End'].includes(e.key))return;
    if(['KeyW','KeyA','KeyS','KeyD','Shift'].includes(movement(e))){
      if(e.repeat&&!actions.stopped()){e.preventDefault();return}
      const k=movement(e);
      if(k==='Shift'){if(view.walking)walk.key(k,true);return}
      if(!view.walking||view.sight>=0)view.enter();
      if(e.target===distance)canvas.focus({preventScroll:true});
      if(actions.stopped()){
        if(k==='KeyW'||k==='KeyS')walk.wheel((k==='KeyW'?1:-1)*(e.shiftKey?2.3:.55),true);
        else walk.side=clamp(walk.side+(k==='KeyA'?-.14:.14),-.84,.84);
        walk.halt();
      }else{
        walk.key(k,true);if(e.shiftKey)walk.key('Shift',true);
      }
      actions.changed();e.preventDefault();show();return;
    }
    if(view.checkingTracks&&e.key==='Escape'){tracks.click();e.preventDefault();return}
    if(view.sight>=0&&['ArrowLeft','ArrowRight','Escape'].includes(e.key)){
      if(e.key==='Escape')seek(walk.distance);else observe(view.sight+(e.key==='ArrowLeft'?-1:1));
      e.preventDefault();show();return;
    }
    const button=e.target instanceof HTMLButtonElement;
    if(e.key.startsWith('Arrow')){
      if(!e.repeat||actions.stopped()){view.arrow(e.key,true,actions.stopped());actions.changed()}
    }
    else if(e.key==='='||e.key==='+'){view.scale(1.14);actions.changed()}
    else if(e.key==='-'){view.scale(1/1.14);actions.changed()}
    else if(/^[1-5]$/.test(e.key))actions.select(Number(e.key)-1);
    else if(button&&(e.key==='Enter'||e.key===' '))return;
    else if(e.repeat)return;
    // Korean input sources report Hangul here. Preserve the labelled keys.
    else switch((/^Key[A-Z]$/.test(e.code)?e.code.slice(3):e.key).toLowerCase()){
      case ' ':play.click();break;
      case 'enter':actions.call(0,0);break;
      case 'v':if(!tracks.hidden)tracks.click();break;
      case 't':tour.click();break;
      case 'm':sound.click();break;
      case 'n':get('music').click();break;
      case 'f':if(!expand.hidden)expand.click();break;
      case 'r':case 'home':seek(0);break;
      case 'end':seek(routeLength);break;
      case 'g':step.click();break;
      case 'b':if(view.sight<0)watch.click();else observe(view.sight+1);break;
      case '?':guide.click();break;
      default:return;
    }
    e.preventDefault();show();
  },{signal});
  signal.addEventListener('abort',()=>{clearTimeout(timer);clearTimeout(notice);cancel()},{once:true});
  show();update();
  return {cancel,update,show,message};
}
