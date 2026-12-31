// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {element} from './instruments';
import {clamp} from './relief';
import type {View} from './view';

type Actions={
  dialog:()=>HTMLDialogElement|undefined; ready:()=>boolean; disabled:()=>boolean;
  toggle:()=>void; reset:()=>void; redraw:()=>void; minimal:(hide?:boolean)=>void;
  camera:(first?:boolean)=>void; photograph:()=>void; light:()=>void; speed:()=>void;
};

export function controls(view:View,a:Actions){
  const held=new Set<string>();
  // A tap can begin and end between rendered frames. Consume it in
  // simulation time so a small correction is independent of frame rate.
  const taps=new Map<string,number>();
  const scene=element('scene'), stick=element('stick'), thumb=stick.querySelector('b')!;
  const pointers=new Map<number,{x:number;y:number}>();
  let finger=-1,turn=0,bar=0,moved=0,tap=0;
  const pressed=(code:string)=>held.has(code)||taps.has(code);
  const value=(arrow:string,key:string)=>Number(pressed('Arrow'+arrow)||pressed('Key'+key));
  function read(dt:number){
    const command={turn:clamp(turn+value('Right','D')-value('Left','A'),-1,1),
      bar:clamp(bar+value('Up','W')-value('Down','S'),-1,1)};
    for(const [code,left] of taps){
      if(left<=dt)taps.delete(code);
      else taps.set(code,left-dt);
    }
    return command;
  }

  function steer(e:PointerEvent){
    if(finger!==e.pointerId)return;
    const box=stick.getBoundingClientRect(),r=box.width*.5;
    const x=e.clientX-box.left-r,y=e.clientY-box.top-r;
    // Preserve the full turn range for both left and right diagonals.
    const distance=Math.max(Math.hypot(x,y),r*.74);
    const axis=(u:number)=>Math.sign(u)*clamp((Math.abs(u)-.07)*1.18);
    turn=axis(x/distance);bar=axis(-y/distance);
    thumb.style.transform='translate('+r*.69*x/distance+'px,'+r*.69*y/distance+'px)';
  }
  function centerStick(){
    finger=-1;turn=bar=0;thumb.style.transform='';
  }
  stick.onpointerdown=e=>{
    if(finger>=0||a.disabled())return;
    stick.setPointerCapture(e.pointerId);finger=e.pointerId;steer(e);
  };
  stick.onpointermove=steer;
  stick.onlostpointercapture=stick.onpointercancel=stick.onpointerup=e=>{
    if(finger===e.pointerId)centerStick();
  };
  function release(){
    held.clear();taps.clear();pointers.clear();centerStick();
    scene.classList.remove('dragging');
  }
  function centered(){
    view.reset();
    a.redraw();
  }
  function zoom(factor:number){
    view.zoom=clamp(view.zoom*factor,view.first?.8:.64,view.first?2.35:1.75);
    a.redraw();
  }
  element('recenter').onclick=centered;
  scene.onpointerdown=e=>{
    if(e.button!==0||a.disabled())return;
    scene.setPointerCapture(e.pointerId);
    if(pointers.size===0)moved=0;else moved=100;
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    scene.classList.add('dragging');
  };
  scene.onpointermove=e=>{
    const p=pointers.get(e.pointerId);
    if(!p)return;
    const dx=e.clientX-p.x,dy=e.clientY-p.y;
    moved+=Math.hypot(dx,dy);
    if(pointers.size>1){
      const q=[...pointers.values()].find(v=>v!==p)!;
      const size=Math.max(8,Math.hypot(q.x-p.x,q.y-p.y));
      zoom(Math.max(8,Math.hypot(q.x-e.clientX,q.y-e.clientY))/size);
    }else{
      const ratio=1.85/Math.max(365,Math.min(innerWidth,innerHeight));
      const scale=view.first?ratio/view.zoom:ratio;
      view.look(-dx*scale,dy*scale);
      a.redraw();
    }
    p.x=e.clientX;p.y=e.clientY;
  };
  scene.onlostpointercapture=scene.onpointercancel=scene.onpointerup=e=>{
    if(!pointers.delete(e.pointerId)||pointers.size)return;
    scene.classList.remove('dragging');
    if(e.type!=='pointerup'||moved>6)return;
    if(element('hud').hidden){a.minimal(false);return}
    const now=performance.now();
    if(tap&&now-tap<340){centered();tap=0}
    else tap=now;
  };
  scene.addEventListener('wheel',e=>{
    if(a.disabled())return;
    e.preventDefault();
    zoom(Math.exp(-clamp(e.deltaY*(e.deltaMode?18:1),-160,160)*.00165));
  },{passive:false});

  const steering=['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyA','KeyS','KeyD'];
  window.addEventListener('keydown',e=>{
    if(e.metaKey||e.ctrlKey||e.altKey||e.isComposing)return;
    const dialog=a.dialog();
    if(dialog){
      if((dialog.id==='atlas'&&e.code==='KeyG')||(dialog.id==='helpPanel'&&e.code==='Slash')){
        e.preventDefault();dialog.close();
      }
      return;
    }
    if(a.disabled())return;
    const code=e.code;
    if(e.target instanceof HTMLButtonElement && (code==='Enter'||code==='Space'))return;
    if(steering.includes(code)){
      e.preventDefault();
      if(a.ready())a.toggle();
      if(!e.repeat)taps.set(code,.055);
      held.add(code);
      return;
    }
    if(e.repeat)return;
    switch(code){
      case 'KeyC':a.camera();break;
      case 'KeyX':a.speed();break;
      case 'Digit1':a.camera(true);break;
      case 'Digit3':a.camera(false);break;
      case 'Space':case 'Enter':a.toggle();break;
      case 'KeyL':a.light();break;
      case 'KeyM':element('sound').click();break;
      case 'KeyR':a.reset();break;
      case 'KeyF':element('fullscreen').click();break;
      case 'KeyG':element('map').click();break;
      case 'KeyP':a.photograph();break;
      case 'KeyH':a.minimal();break;
      case 'Slash':element('guide').click();break;
      case 'Escape':if(element('hud').hidden)a.minimal(false);else centered();break;
      default:return;
    }
    e.preventDefault();
  });
  window.addEventListener('keyup',e=>held.delete(e.code));
  window.addEventListener('blur',release);
  // Preserve Space to activate tab-focused controls. Pointer commands hand
  // subsequent keyboard focus back to the flight deck.
  document.addEventListener('click',e=>{
    if(e.detail>0&&e.target instanceof Element)e.target.closest('button')?.blur();
  });
  return {release,read};
}
