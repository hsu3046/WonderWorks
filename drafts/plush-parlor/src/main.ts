// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import R from '@dimforge/rapier3d-compat';
import { createSound } from '../runtime/sound.ts';
import { createLoop } from './loop.ts';
import { makeWardrobe } from './fabric.ts';
import { Machine, DT, type Phase } from './machine.ts';
import { editions, initialSeed, prizes, type Edition } from './prizes.ts';
import { collection, specs } from './collection.ts';
import { controls } from './controls.ts';
import { showcase } from './view.ts';
import { walkEnd } from './walk.ts';
import { compose, sample } from './sound.ts';
import { defaults } from './aisle-sound.ts';
import './style.css';

const el=<E extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as E;
const btn=(id:string)=>el<HTMLButtonElement>(id);
const canvas=el<HTMLCanvasElement>('scene');
const settings=el<HTMLDialogElement>('guide'),bag=el<HTMLDialogElement>('collection');
const options=new URLSearchParams(location.search);
const manual=options.has('manual'),reduced=matchMedia('(prefers-reduced-motion: reduce)');
const phaseText:Record<Phase,string>={
  right:'1번 버튼을 눌러 오른쪽으로 이동하세요.',back:'2번 버튼을 눌러 안쪽으로 이동하세요.',
  open:'집게를 벌려요.',lower:'내려가는 중',close:'집는 중',lift:'들어 올리는 중',
  return:'출구로 이동 중',release:'놓는 중',reset:'제자리로 돌아왔어요.',empty:'모두 뽑았어요. 설정에서 새로 채울 수 있어요.',
};
const label=(id:string,value:string)=>{
  const out=el(id);
  if(out.textContent!==value)out.textContent=value;
};
let timer=0;
function notify(message:string) {
  clearTimeout(timer);label('notice',message);el('notice').hidden=false;
  timer=window.setTimeout(()=>{el('notice').hidden=true;},3200);
}
function reload(){location.reload();}
btn('reload').onclick=btn('retry').onclick=reload;
function recording() {
  document.body.dataset.wwMode='recording';
  el('game').inert=true;
  el('game').hidden=el('loading').hidden=true;
  el('recording').hidden=false;
  const movie=el<HTMLVideoElement>('movie');
  movie.addEventListener('error',()=>{
    document.querySelector('#recording p')!.textContent='영상을 불러올 수 없어요. WebGL 2를 지원하는 브라우저에서 다시 시도해 주세요.';
  },{once:true});
  if(!reduced.matches)void movie.play().catch(()=>{movie.controls=true;});
}
async function start(){
  if(options.get('renderer')==='recording'||!window.WebAssembly)return recording();
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:true});
  if(!gl)return recording();
  const [,wardrobe]=await Promise.all([R.init(),makeWardrobe()]);
  let machine=new Machine();
  const view=await showcase(canvas,gl,wardrobe,machine);
  label('progress','집게를 준비하고 있어요');
  await view.ready();
  const prizesWon=collection(wardrobe,notify);
  let paused=false,processed=0,previous='',movingUntil=0,lastDraw=-1;
  const deals:Record<Edition,number>={mix:initialSeed,mini:initialSeed-1,big:initialSeed-1};
  const loop=createLoop({step:DT,input:dt=>view.walker.advance(dt,reduced.matches),simulate:()=>machine.step(),draw:(_a,frame)=>{
    awards();
    // The idle cabinet only needs to refresh the chasing lights. Never thin input or simulation steps.
    if(!frame||manual||view.walker.moving||(!machine.ready&&machine.phase!=='empty')||machine.held||machine.time-machine.lastMotion<1.25||
      machine.time<movingUntil||machine.time-lastDraw>=.065){
      view.draw(frame,reduced.matches,!frame&&loop.held);
      lastDraw=machine.time;
    }
    status();
    sound.update(!loop.held,readSound);
  }});
  const readSound=()=>sample(machine,view.camera);
  const mix={...defaults};
  // Unlock Web Audio in the gesture itself. Begin the file requests on the
  // first running frame, after both the pointer event and context wake-up.
  const speaker=btn('sound');
  // The mixer treats its first frame as idle. Keep just the initial button
  // counter so the press that wakes it can click, even on touch release.
  let opening:Pick<ReturnType<typeof sample>,'presses'|'phase'>|undefined={presses:machine.clicks,phase:machine.phase};
  const sound=createSound<ReturnType<typeof sample>>(speaker,m=>{
    let playing:ReturnType<typeof compose>|undefined;
    return (now,before,dt)=>{
      if(!playing){
        playing=compose(m,mix);
        if(opening)before={...before,...opening};
        opening=undefined;
      }
      playing(now,before,dt);
    };
  },{room:.23,volume:.82,quiet:()=>document.hidden||loop.held});
  speaker.addEventListener('click',()=>{if(speaker.ariaPressed!=='true')opening=undefined;});
  for(const channel of ['music','arcade','cabinet'] as const){
    const range=el<HTMLInputElement>(channel+'-volume');
    range.value=String(mix[channel]*100);
    const change=()=>{
      mix[channel]=range.valueAsNumber/100;
      label(channel+'-label',range.value+'%');
      range.setAttribute('aria-valuetext',range.value+'%');
    };
    range.oninput=change;change();
  }
  function awards(){
    while(processed<machine.wins.length){
      const w=machine.wins[processed++];
      prizesWon.take(w);
      label('winner',prizes[w.kind].label);
      label('size',specs(w.kind,w.scale,w.mass));
    }
    const visible=machine.time-machine.lastWin<2.5;
    if(el('receipt').hidden===visible)el('receipt').hidden=!visible;
  }
  function status(){
    const position=Math.abs(view.walker.distance);
    const front=position<.06,side=position>walkEnd-.06;
    const state=[machine.phase,machine.held,machine.plays,machine.wins.length,loop.held,front,side].join('-');
    if(previous===state)return;
    previous=state;
    btn('front').ariaPressed=String(front);
    btn('side').ariaPressed=String(side);
    el('console').dataset.phase=machine.phase;
    for(const axis of ['right','back'] as const){
      const active=!loop.held&&machine.phase===axis;
      btn(axis).setAttribute('aria-disabled',String(!active));
      btn(axis).toggleAttribute('data-held',active&&machine.held);
    }
    label('plays',String(machine.plays).padStart(2,'0'));
    label('wins',String(machine.wins.length).padStart(2,'0'));
    label('phase',paused?'일시정지':phaseText[machine.phase]);
    if(machine.phase==='empty')notify(phaseText.empty);
  }
  function refresh(){
    movingUntil=machine.time+.75;
    status();
    if(loop.held||manual)loop.redraw();
  }
  function hold(reason:string,stop:boolean) {
    if(stop){
      opening=undefined;
      loop.hold(reason);input.interrupt();sound.update(false,readSound);
    }else loop.let(reason);
    status();
  }
  function pause(){
    paused=!paused;
    const control=btn('pause');
    control.ariaPressed=String(paused);
    control.ariaLabel=paused?'계속하기':'일시정지';
    control.title=control.ariaLabel+' (Space)';
    control.querySelector('use')!.setAttribute('href',paused?'#i-play':'#i-pause');
    el('resume').hidden=!paused;
    hold('manual',paused);
  }
  const input=controls({walker:view.walker,canvas,read:()=>machine,held:()=>loop.held,refresh,pause,free:view.free});
  btn('pause').onclick=btn('resume').onclick=pause;
  const power=el<HTMLInputElement>('power');
  const choices=Array.from(document.querySelectorAll<HTMLButtonElement>('[data-tray]'));
  let tray:Edition=machine.edition;
  function select(edition:Edition) {
    tray=edition;
    for(const choice of choices)choice.ariaPressed=String(choice.dataset.tray===tray);
    label('tray-hint',editions[tray].hint);
    const hints={mini:'가장자리에 누운 작은 인형은 몸통 아래를 노려 보세요.',mix:'맨 앞 고양이나 펭귄부터 노려 보세요. 집게가 발밑까지 들어가야 잘 들립니다.',big:'큰 인형은 머리 아래를 받치거나 한쪽 팔로 밀어 출구 가까이 옮겨 보세요.'};
    el('advice').textContent=hints[machine.edition]+' 뒤 선반은 전시용이에요.';
    btn('stock').querySelector('span')!.textContent=tray===machine.edition?'새로 채우기':editions[tray].name+' 채우기';
  }
  choices.forEach(choice=>choice.onclick=()=>select(choice.dataset.tray as Edition));
  power.oninput=()=>{
    machine.grip=power.valueAsNumber/100;
    label('power-label',power.value+'%');
  };
  for(const key of ['laser','follow'] as const)btn(key).onclick=()=>{
    view.aim[key]=!view.aim[key];btn(key).ariaChecked=String(view.aim[key]);refresh();
  };
  btn('stock').onclick=async()=>{
    const button=btn('stock');button.disabled=true;
    button.querySelector('span')!.textContent='채우고 있어요…';
    try{
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      if(!settings.open)return;
      const next=new Machine(tray,++deals[tray]);
      next.grip=power.valueAsNumber/100;
      const old=machine;
      view.change(next);machine=next;old.dispose();
      processed=0;previous='';lastDraw=-1;
      view.reset();settings.close();refresh();loop.redraw();
      notify(editions[tray].name+' '+machine.remaining+'개를 채웠어요.');
    }catch(error){
      console.error('Refill failed',error);settings.close();notify('인형을 채울 수 없어요. 다시 시도해 주세요.');
    }finally{
      button.disabled=false;select(tray);
    }
  };
  function open(dialog:HTMLDialogElement) {
    if(settings.open||bag.open)return;
    hold('dialog',true);
    try{
      if(dialog===settings)select(machine.edition);
      else prizesWon.open();
      dialog.showModal();dialog.scrollTop=0;
    }catch(error){
      hold('dialog',false);console.error('Unable to open panel',error);
      notify('창을 열 수 없어요. 잠시 후 다시 시도해 주세요.');
    }
  }
  btn('settings').onclick=()=>open(settings);
  btn('bag').onclick=()=>open(bag);
  for(const dialog of [bag,settings]){
    dialog.querySelector<HTMLButtonElement>('.close')!.onclick=()=>dialog.close();
    dialog.addEventListener('close',()=>{if(!settings.open&&!bag.open)hold('dialog',false);});
    dialog.onclick=event=>{
      if(event.target!==dialog)return;
      const b=dialog.getBoundingClientRect();
      if(event.clientX<b.left||event.clientX>b.right||event.clientY<b.top||event.clientY>b.bottom)dialog.close();
    };
  }
  const full=btn('fullscreen');
  full.hidden=!document.fullscreenEnabled;
  full.onclick=async()=>{
    try {
      if(document.fullscreenElement)await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      settings.close();notify('이 브라우저에서는 전체 화면을 열 수 없어요.');
    }
  };
  btn('photo').onclick=()=>{
    view.draw(0,reduced.matches);
    try{
      canvas.toBlob(blob=>{
        if(!blob){notify('사진을 만들지 못했어요.');return;}
        const file=document.createElement('a');
        file.href=URL.createObjectURL(blob);file.download='Plush-Parlor-'+Date.now()+'.png';
        document.body.append(file);file.click();file.remove();
        setTimeout(()=>URL.revokeObjectURL(file.href),30000);
        notify('사진을 PNG로 만들었어요.');
      },'image/png');
    }catch{notify('이 브라우저에서는 사진을 저장할 수 없어요.');}
  };
  const resize=new ResizeObserver(()=>{view.resize();loop.redraw();});
  resize.observe(canvas);
  function visibility(){
    hold('away',document.hidden||!!document.querySelector('#ww-guide[open]'));
  }
  document.addEventListener('visibilitychange',visibility);
  document.addEventListener('study-visibility',visibility);
  function stop(){
    input.dispose();loop.stop();sound.update(false,readSound);resize.disconnect();
    document.removeEventListener('visibilitychange',visibility);document.removeEventListener('study-visibility',visibility);
  }
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault();stop();if(settings.open)settings.close();if(bag.open)bag.close();recording();
  },{once:true});
  if(import.meta.hot)import.meta.hot.dispose(()=>{
    stop();prizesWon.dispose();view.dispose();machine.dispose();
  });
  if(manual||options.has('test')){
    Object.assign(window,{game:{loop,get machine(){return machine;},view}});
  }
  loop.redraw();
  visibility();
  if(!manual)loop.start();
  document.body.dataset.wwMode='live';
  el('game').inert=false;el('loading').hidden=true;
  document.body.dataset.ready='true';
}
start().catch(error=>{
  console.error('Could not start Plush Parlor',error);
  label('progress','인형이나 기계를 불러오지 못했어요. 다시 시도해 주세요.');
  document.querySelector<HTMLElement>('.track')!.hidden=true;
  btn('retry').hidden=false;
});
