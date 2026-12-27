// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { clamp, type Axis, type Machine } from './machine.ts';
import { walkEnd, type Walker } from './walk.ts';

const get=(id:string)=>document.getElementById(id) as HTMLButtonElement;
interface Controls {
  walker:Walker;canvas:HTMLCanvasElement; read:()=>Machine; held:()=>boolean;
  refresh:()=>void; pause:()=>void;free:()=>void;
}
export function controls({walker,canvas,read,held,refresh,pause,free}:Controls){
  const {aim}=walker;
  const controller=new AbortController(),options={signal:controller.signal};
  // A manual toggle also consumes the first gesture. After that, only the
  // speaker or M may change the user's choice, even after a refill.
  const speaker=get('sound'),game=document.getElementById('game')!;
  let waiting=true;
  speaker.addEventListener('click',()=>{waiting=false;},{...options,once:true});
  function beginSound(){if(waiting)speaker.click();}
  for(const type of ['pointerdown','pointerup','click'] as const){
    game.addEventListener(type,e=>{
      if(!waiting||e.button!==0||!(e.target instanceof Element)||speaker.contains(e.target))return;
      // A touch or pen can grant playback permission only on release.
      if(e.type==='pointerdown'&&e.pointerType!=='mouse'&&!navigator.userActivation?.isActive)return;
      if(e.target.closest('button,canvas'))beginSound();
    },{...options,capture:true});
  }
  // Preserve keyboard focus for people tabbing between buttons. A mouse click
  // should hand Space back to the game, even when the button opened a modal.
  for(const button of document.querySelectorAll<HTMLButtonElement>('#game button:not(.move)')){
    button.addEventListener('click',e=>{if(e.detail>0)button.blur();},options);
  }
  let owner='';
  function down(axis:Axis,id:string){
    if(held()||!read().press(axis))return false;
    owner=id;refresh();return true;
  }
  function up(id:string,interrupted=false){
    if(!id||owner!==id)return;
    owner='';
    if(interrupted)read().interrupt();
    else read().release();
    refresh();
  }
  for(const axis of ['right','back'] as const) {
    const button=get(axis);
    button.addEventListener('pointerdown',e=>{
      if(e.button!==0)return;
      e.preventDefault();
      if(down(axis,'p'+e.pointerId))button.setPointerCapture(e.pointerId);
    },options);
    button.addEventListener('pointerup',e=>up('p'+e.pointerId),options);
    for(const event of ['pointercancel','lostpointercapture'] as const){
      button.addEventListener(event,e=>up('p'+e.pointerId,true),options);
    }
    button.addEventListener('contextmenu',e=>e.preventDefault(),options);
    // A screen-reader activation has no duration. A second activation releases the same button.
    button.addEventListener('click',e=>{
      if(e.detail!==0)return;
      if(owner==='a'+axis)up(owner);
      else down(axis,'a'+axis);
    },options);
  }
  const points=new Map<number,{x:number;y:number}>();
  let pinching=false;
  const keys=new Set<string>();
  const stride=()=>walker.key(Number(keys.has('KeyD'))-Number(keys.has('KeyA')));
  const zoom=(factor:number)=>{free();aim.zoom=clamp(aim.zoom*factor,.88,1.94);};
  function distance(){
    const [a,b]=points.values();
    return Math.max(14,Math.hypot(a.x-b.x,a.y-b.y));
  }
  canvas.addEventListener('pointerdown',e=>{
    if(e.button!==0||points.size>=2)return;
    if(!points.size){keys.clear();walker.interrupt();pinching=false;}
    else pinching=true;
    canvas.setPointerCapture(e.pointerId);
    points.set(e.pointerId,{x:e.clientX,y:e.clientY});
  },options);
  canvas.addEventListener('pointermove',e=>{
    const p=points.get(e.pointerId);
    if(!p||(pinching&&points.size===1))return;
    free();
    const dx=e.clientX-p.x,dy=e.clientY-p.y;
    const prev=points.size===2?distance():0;
    p.x=e.clientX;p.y=e.clientY;
    if(prev)zoom(distance()/prev);
    else{
      const width=clamp(canvas.clientWidth,350,1000);
      aim.walk=clamp(aim.walk-dx*walkEnd*1.34/width,-walkEnd,walkEnd);
      aim.elevation=clamp(aim.elevation+dy*.86/Math.max(320,canvas.clientHeight),.06,.53);
    }
    refresh();
  },options);
  for(const event of ['pointerup','pointercancel','lostpointercapture'] as const){
    canvas.addEventListener(event,e=>{
      if(!points.delete(e.pointerId))return;
      if(event!=='pointerup')walker.interrupt();
      if(!points.size)pinching=false;
    },options);
  }
  canvas.addEventListener('wheel',e=>{
    e.preventDefault();
    zoom(Math.exp(-e.deltaY*(e.deltaMode?.038:.00155)));
    refresh();
  },{...options,passive:false});
  function walkTo(goal:number){keys.clear();points.clear();free();walker.walkTo(goal);refresh();}
  const front=()=>walkTo(0);
  const side=()=>walkTo(aim.walk<-.05?-walkEnd:walkEnd);
  get('front').addEventListener('click',front,options);
  get('side').addEventListener('click',side,options);
  canvas.addEventListener('dblclick',front,options);
  const direction:Record<string,Axis|undefined>={ArrowUp:'back',Digit2:'back',ArrowRight:'right',Digit1:'right'};
  window.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey||document.querySelector('dialog[open]')||e.target instanceof HTMLInputElement)return;
    const button=e.target instanceof HTMLButtonElement?e.target:null;
    const activation=e.code==='Space'||e.code==='Enter';
    if(activation&&button&&!button.classList.contains('move'))return;
    if(!e.repeat&&e.code!=='KeyM'&&!e.isComposing&&
      (e.key.length===1||e.code.startsWith('Arrow')||activation))beginSound();
    const axis=activation&&button?button.id as Axis:direction[e.code];
    if(axis){
      e.preventDefault();
      if(!e.repeat)down(axis,'k'+e.code);
      return;
    }
    if(e.repeat)return;
    switch(e.code){
      case 'KeyP':case 'Space':pause();break;
      case 'KeyC':Math.abs(aim.walk)>walkEnd*.73?front():side();break;
      case 'KeyA':case 'KeyD':
        if(!held()&&!points.size){free();keys.add(e.code);stride();refresh();}
        break;
      case 'KeyR':front();break;
      case 'KeyM':speaker.click();break;
      case 'KeyB':get('bag').click();break;
      case 'Slash':get('settings').click();break;
      case 'Minus':zoom(.9);refresh();break;
      case 'Equal':zoom(1/.9);refresh();break;
      default:return;
    }
    e.preventDefault();
  },options);
  window.addEventListener('keyup',e=>{
    if(keys.delete(e.code)){stride();refresh();}
    up('k'+e.code);
  },options);
  const interrupt=()=>{points.clear();keys.clear();walker.interrupt();up(owner,true);};
  window.addEventListener('blur',interrupt,options);
  window.addEventListener('resize',interrupt,options);
  return {interrupt,dispose:()=>controller.abort()};
}
