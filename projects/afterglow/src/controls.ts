// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {bridge, centreAt, circuit, departure, gallery, highPass, locationName, marina, pastures, roadAt} from './live/lake';
import type {Input, Vehicle} from './live/motor';

const button=(id:string)=>document.querySelector<HTMLButtonElement>('#'+id)!;
const coarse=matchMedia('(pointer:coarse)').matches;
const lang=document.querySelector('#ww-signature')?.getAttribute('lang')||navigator.language;
const label=(en:string,ko:string,ja:string)=>lang.startsWith('ko')?ko:lang.startsWith('ja')?ja:en;
export const manual=label('Drive','직접 운전','運転する');
export const advice=coarse?label('Steer on the left · Pedals on the right','왼쪽은 핸들 · 오른쪽은 브레이크와 가속','左でハンドル · 右でブレーキとアクセル'):
  label('↑ Accelerate   ↓ Brake   ← → Steer   ·   C Cruise','↑ 가속   ↓ 브레이크   ← → 핸들   ·   C 자동 주행','↑ 加速   ↓ ブレーキ   ← → ハンドル   ·   C 自動走行');
export const filmLabel=label('Original film · 40 s','원작 감상 · 40초','オリジナル映像 · 40秒');
const auto=label('Cruise','자동 주행','自動走行');
const aliases:Record<string,string>={arrowup:'w',arrowdown:'s',arrowleft:'a',arrowright:'d'};
const commands=['a','d','s','w'];

export function controls(car:Vehicle,input:Input,play:()=>void,playing:()=>boolean,notify:(s:string,ms:number)=>void){
  const dash=document.querySelector<HTMLElement>('#dash')!;
  const invitation=document.querySelector<HTMLElement>('#invitation')!;
  const cruise=button('cruise'),assist=button('assist'),map=button('map');
  const route=document.querySelector<HTMLElement>('#route')!;
  const pin=document.querySelector('#pin')!;
  const speed=document.querySelector('#speed strong')!;
  const place=document.querySelector('#place')!;
  const pressed=new Map<string,string>();
  const touches=new Map<number,string>();
  const keys=document.querySelectorAll<HTMLButtonElement>('#touch button');
  const trace=[];
  for(let s=0;s<circuit;s+=7){
    const [x,,z]=centreAt(s);
    trace.push(Math.round(x)+','+Math.round(-z));
  }
  document.querySelector('#trace')!.setAttribute('d','M'+trace.join('L')+'Z');
  const stops=document.querySelector('#stops')!;
  for(const s of [departure,bridge,530,highPass,gallery,pastures,marina,2740]){
    const [x,,z]=centreAt(s);
    const marker=document.createElementNS('http://www.w3.org/2000/svg','circle');
    marker.setAttribute('cx',String(x));
    marker.setAttribute('cy',String(-z));
    marker.setAttribute('r','17');
    stops.append(marker);
  }
  invitation.hidden=false;
  document.querySelector('#directions')!.textContent=advice;
  document.querySelector('canvas')!.ariaLabel=advice;
  button('ride').textContent=cruise.textContent=auto;
  button('ride').addEventListener('click',()=>{car.assist=car.cruise=true;play();});
  const help=label('Steering assist','조향 보조','操舵アシスト');
  assist.title=assist.ariaLabel=help+' (H)';
  cruise.title=auto+' (C)';
  map.title=label('Route map','경로 지도','ルートマップ')+' (G)';
  map.setAttribute('aria-keyshortcuts','G');
  assist.setAttribute('aria-keyshortcuts','H');
  cruise.setAttribute('aria-keyshortcuts','C');
  function draw(){
    const kmh=String(Math.round(car.speed*3.6));
    if(speed.textContent!==kmh)speed.textContent=kmh;
    const name=locationName(car.s);
    if(place.textContent!==name){
      place.textContent=name;
      map.ariaLabel=map.title+' · '+name;
    }
    if(!route.hidden){
      const p=roadAt(car.s);
      pin.setAttribute('transform','translate('+p.x+' '+(-p.z)+') rotate('+(p.yaw+car.heading)*180/Math.PI+')');
    }
    if(cruise.ariaPressed!==String(car.cruise))cruise.ariaPressed=String(car.cruise);
    if(assist.ariaPressed!==String(car.assist))assist.ariaPressed=String(car.assist);
  }
  function apply(){
    const held=new Set([...pressed.values(),...touches.values()]);
    input.throttle=Number(held.has('w'));
    input.brake=Number(held.has('s'));
    input.steer=Number(held.has('d'))-Number(held.has('a'));
    keys.forEach(b=>b.classList.toggle('held',held.has(b.dataset.key!)));
    if(input.throttle||input.brake)car.cruise=false;
  }
  function clear(){
    pressed.clear();touches.clear();
    apply();
  }
  function toggleCruise(){
    car.cruise=!car.cruise;
    if(car.cruise){car.assist=true;play();}
    draw();
  }
  function toggleAssist(){
    car.assist=!car.assist;
    if(!car.assist)car.cruise=false;
    notify(help+' · '+(car.assist?'ON':'OFF'),1350);
    draw();
  }
  function toggleMap(){
    route.hidden=!route.hidden;
    map.setAttribute('aria-expanded',String(!route.hidden));
    draw();
  }
  cruise.addEventListener('click',toggleCruise);
  assist.addEventListener('click',toggleAssist);
  map.addEventListener('click',toggleMap);
  keys.forEach((b,i)=>{
    b.ariaLabel=[label('Left','왼쪽','左'),label('Right','오른쪽','右'),label('Brake','브레이크','ブレーキ'),label('Accelerate','가속','加速')][i];
    b.addEventListener('pointerdown',e=>{
      if(e.button!==0)return;
      e.preventDefault();
      b.setPointerCapture(e.pointerId);
      touches.set(e.pointerId,b.dataset.key!);apply();
      if(!playing())play();
    });
    const release=(e:PointerEvent)=>{if(touches.delete(e.pointerId))apply();};
    for(const event of ['pointerup','pointercancel','lostpointercapture'] as const)b.addEventListener(event,release);
    b.addEventListener('contextmenu',e=>e.preventDefault());
  });
  window.addEventListener('keyup',e=>{
    if(pressed.delete(e.code||e.key))apply();
  });
  window.addEventListener('blur',clear);
  return {
    draw,clear,
    enter(){invitation.hidden=true;dash.hidden=false;draw();},
    keydown(e:KeyboardEvent){
      // Physical keys keep working while an IME is active.
      const key=e.code.startsWith('Key')?e.code.slice(3).toLowerCase():e.key.toLowerCase();
      const command=aliases[key]??key;
      if(commands.includes(command)){
        if(!e.repeat){pressed.set(e.code||e.key,command);apply();if(!playing())play();}
      }else if(key==='c'){
        if(!e.repeat)toggleCruise();
      }else if(key==='h'){
        if(!e.repeat)toggleAssist();
      }else if(key==='g'&&!dash.hidden){
        if(!e.repeat)toggleMap();
      }else return false;
      return true;
    },
  };
}
