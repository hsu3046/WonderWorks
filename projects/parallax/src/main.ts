// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { createSound, effectButton } from '../runtime/sound';
import {Vector3 as V,Matrix4,Quaternion,Euler} from 'three';
import {Sky,earth,bodies,north,C,limit,begin,end,type Body} from './solar';
import {advance,arrival,clamp,progress,smooth,transfer,type Transfer} from './flight';
import {siteStart,type Site} from './sites';
import {Terrain} from './terrain';
import {thrustSpeed,velocityReading} from './throttle';
import {Traffic,AU,tilt} from './objects';
import {environment} from './encounters';
import {Pilot} from './pilot';
import {bridge} from './bridge';
import {viewport} from './view';
import {binary,asset} from './assets';

const el=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;
const btn=(id:string)=>el<HTMLButtonElement>(id);
const glyphs={
  labels:'M3 5H10L21 16L15 22L3 10ZM7 8H7.1M14 3L21 10',
  play:'M6 4L19 12L6 20Z',pause:'M8 5V19M16 5V19',
  full:'M9 4H4V9M15 4H20V9M20 15V20H15M4 15V20H9',
  help:'M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12M9 9a3 3 0 1 1 4.5 2.6Q12 12.3 12 14M12 17v.3',
  hide:'M1 12Q12 -3 23 12Q12 27 1 12ZM15 12A3 3 0 1 0 9 12A3 3 0 1 0 15 12',
  close:'M6 6L18 18M6 18L18 6',near:'M5 12H19M12 5V19',far:'M5 12H19',
  center:'M20 12A8 8 0 1 1 4 12A8 8 0 1 1 20 12M2 12H7M17 12H22M12 2V7M12 17V22',
  fly:'M12 2L21 21L12 16L3 21Z',orbit:'M19 12A7 7 0 1 1 5 12A7 7 0 1 1 19 12M5 12C-5 22 10 20 18 12S20 3 14 5'
};
function icon(key:keyof typeof glyphs){
  return '<svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-width="'+(key==='pause'?3:1.6)+'" stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="'+glyphs[key]+'"/></svg>';
}
for(const key of ['help','full','labels','close','near','far','center'] as const)btn(key).innerHTML=icon(key);
btn('show').innerHTML=icon('hide');
for(const button of document.querySelectorAll<HTMLButtonElement>('button[title]:not([aria-label])'))button.setAttribute('aria-label',button.title);
const canvas=el<HTMLCanvasElement>('space'),panel=el<HTMLDialogElement>('panel'),nav=document.querySelector('nav')!;
let timeout=0;
function notice(message:string,duration=3500){
  el('notice').textContent=message;el('notice').hidden=false;
  clearTimeout(timeout);timeout=window.setTimeout(()=>el('notice').hidden=true,duration);
}
const km=(n:number)=>Math.round(n).toLocaleString('en-US');
const pad=(v:number)=>String(v).padStart(2,'0');
function clock(s:number){
  const h=Math.floor(s/3600);
  return (h>=24?Math.floor(h/24)+'d ':'')+pad(h%24)+':'+pad(Math.floor(s/60)%60)+':'+pad(Math.floor(s)%60)+'.'+Math.floor(s*1000%1000).toString().padStart(3,'0');
}
async function start(){
  window.addEventListener('terrain-map-fallback',()=>notice('위성 컬러 지도를 읽지 못해 기본 지표 색상을 사용합니다.'));
  const [ephemeris,satellites,catalogue,terrain]=await Promise.all([
    binary('de440.bin'),binary('satellites.bin'),binary('objects.json'),binary('terrain.bin').then(Terrain.decode)
  ]);
  const sky=new Sky(ephemeris,satellites);

  const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
  let ms=clamp(Date.now(),begin,end),body=earth,offset=arrival(sky,body,ms);
  let orbitAxis=north(body,ms).projectOnPlane(offset.clone().normalize()).normalize();
  const traffic=new Traffic(sky,catalogue,ms,terrain);
  const pilot=new Pilot(traffic);
  const view=await viewport(canvas,sky,traffic);
  let free=true,paused=reduced,gentle=false,travel:Transfer|undefined;
  let preset=0,transitRate=0;
  const playback=[0,1,60,3600];
  let yaw=0,pitch=0,wheel=0,rateIndex=0,phase=0,originRadius=body.r;
  let speed=0,elapsed=0,proper=0,pathFraction=0;
  const rates=[1,30,120,600,3600,21600],camera=view.camera;
  const heading=new V(),startRotation=new Quaternion(),base=new Quaternion();
  const pressed=new Set<string>(),pointers=new Map<number,V>();
  let labels=false;
  const markers=bodies.map(b=>{
    const tag=document.createElement('button');
    tag.className='marker';tag.hidden=true;
    tag.onclick=()=>depart(b);
    el('markers').append(tag);return tag;
  });
  function annotate(){
    const here=eye();
    const points=bodies.map(b=>sky.pos(b,ms).sub(here));
    points.forEach((p,i)=>{
      const tag=markers[i],b=bodies[i],projected=p.clone().project(camera);
      const distance=p.length();
      const blocked=points.some((q,j)=>j!==i && q.length()<distance && q.dot(p)>0 &&
         q.clone().cross(p).length()/distance<bodies[j].r);
      // Angular visibility, independent of render depth compression.
      tag.hidden=!!travel || b===body || blocked || p.clone().applyQuaternion(camera.quaternion.clone().invert()).z>=0 ||
        Math.abs(projected.x)>.86 || Math.abs(projected.y)>.65;
      if(tag.hidden)return;
      tag.style.left=(projected.x+1)*50+'%';tag.style.top=(1-projected.y)*50+'%';
      tag.textContent=b.name+' · '+(distance<1e6?km(distance)+' km':(distance/149597870.7).toFixed(2)+' AU');
    });
  }
  btn('labels').onclick=()=>{
    labels=!labels;el('markers').hidden=!labels;
    btn('labels').setAttribute('aria-pressed',String(labels));
    notice(labels?'시야 안의 천체 이름 표시':'천체 이름 숨김');
  };
  const eye=()=>free?pilot.at.clone():sky.pos(body,ms).add(offset);
  function launch(site:Site,entry=false){
    const c=traffic.planets.find(body=>body.id===site.body)!;
    const start=siteStart(site,c,ms,sky,terrain,entry);
    travel=undefined;paused=false;free=true;rateIndex=0;
    ms=start.ms;traffic.reset(ms);pilot.take(start.at,start.rot,c);
    pilot.skim(entry ? .22 : site.height);
    syncPilot();reorient();hud();
    notice(site.name+(entry?' 방면 · 드래그로 진입각 조절':' · 현지 낮 비행'),entry?2600:1500);
  }
  const deck=bridge(pilot,camera,enable,home,clearInput,()=>free,notice,launch);
  const directory=deck.directory;
  const passage=traffic.passage,damage=el<HTMLDialogElement>('damage');
  const avoidance=()=>{
    const enabled=pilot.guard.enabled;
    for(const id of ['avoid','switchAvoid']){
      btn(id).setAttribute('aria-pressed',String(enabled));
      btn(id).textContent='자동 회피 '+(enabled?'켜짐':'꺼짐')+' · O';
    }
  };
  const switchAid=()=>{
    pilot.guard.enabled=!pilot.guard.enabled;avoidance();
    if(!deck.clear&&!panel.open&&!pilot.guard.alert)notice(btn('avoid').textContent!);
  };
  avoidance();btn('avoid').onclick=btn('switchAvoid').onclick=switchAid;
  function practice(){
    damage.close();directory.close();home();el('notice').hidden=true;
    pilot.practice(ms);deck.setSpeed(.018);
    deck.map.training(pilot.at);syncPilot();hud();
  }
  btn('drill').onclick=btn('retry').onclick=practice;
  btn('recover').onclick=()=>{damage.close();home()};
  damage.oncancel=e=>{e.preventDefault();btn('recover').click()};
  btn('isolate').onclick=()=>{
    if(!pilot.isolate())return;
    damage.close();clearInput();avoidance();deck.setSpeed(pilot.setting);
    deck.classic(false);syncPilot();hud();
    notice('격리 완료 · 자동 회피 켜짐 · W로 이동 · Home으로 복구',3400);
  };
  function showImpact(){
    const impact=pilot.guard.impact,hull=pilot.hull;
    if(damage.open||!impact&&!hull.lost)return;
    clearInput();el('notice').hidden=true;
    el('impactTitle').textContent=hull.lost?'선체 파괴 · 비행 종료':hull.integrity<100?'선체 손상 · 비상 정지':'외부 장갑 충격 · 안전 정지';
    if(impact){
      const [value,unit]=velocityReading(impact.speed);
      el('collisionReport').textContent=impact.c.name+'  ·  '+(impact.local?'모의 상대속도 ':'상대속도 ')+value+' '+unit;
    }else el('collisionReport').textContent='열 차폐 한계 초과 · '+Math.round(hull.temperature)+' °C';
    el('condition').querySelectorAll('b').forEach((label,i)=>{
      const value=[hull.bumper,hull.shield,hull.integrity][i];
      label.textContent=Math.ceil(value)+'%';
      label.classList.toggle('worn',value<99.99);
    });
    el('postmortem').textContent=hull.lost?(impact?'충격이 선체의 한계를 넘었습니다. 자동 회피를 켜거나 A·D로 미리 항로를 바꾸세요.':'과열로 선체가 파손됐습니다. 다음 진입에서는 과열 경고가 뜨면 1로 감속하세요.'):
      '손상 구획을 격리하면 자동 회피가 켜집니다. 출발지로 복귀할 때까지 추진 속도는 최대 '+Math.round(hull.emergencyLimit*1000)+' m/s입니다.';
    btn('isolate').hidden=hull.lost;
    btn('retry').hidden=!impact;
    btn('retry').textContent=passage.drill?'다시 훈련':'회피 훈련';
    damage.showModal();
  }
  function effects(on:boolean){
    passage.enabled=on;
    if(!on&&!passage.drill){pilot.releasePassage();passage.reset()}
    btn('effects').setAttribute('aria-pressed',String(on));
    btn('effects').textContent='비행 연출 '+(on?'켜짐':'꺼짐')+' · V';
  }
  effects(!reduced);
  btn('effects').onclick=()=>effects(!passage.enabled);
  function syncPilot(){
    const closest=traffic.planets.reduce((a,c)=>a.p.distanceToSquared(pilot.at)<c.p.distanceToSquared(pilot.at)?a:c);
    const changed=body!==closest.body;
    body=closest.body!;offset=pilot.at.clone().sub(closest.p);
    if(changed){detail();hud()}
  }
  function enable(){
    if(!free)fly();
    if(paused){paused=false;hud()}
  }
  function home(){
    travel=undefined;free=true;rateIndex=0;paused=false;
    ms=clamp(Date.now(),begin,end);
    pilot.reset(ms);deck.reset();deck.gear(0);deck.classic(false);syncPilot();reorient();hud();clearInput();
  }
  function instruments(){
    deck.classic(!deck.expanded);
  }
  const minRadius=()=>body.r*(body.key==='saturn'?2.36:1.02);
  const detail=()=>view.detail(body).catch(()=>notice('고해상도 지도를 읽지 못해 기본 지도를 사용합니다.'));
  function hud(){
    const selected=travel?.b??body;
    el('title').textContent=selected.name;
    el('mode').textContent=travel?'자동 항행 중 · 목적지':free?'자유 비행 중 · 기준 천체':'궤도 관측 중';
    el('routeHint').textContent=travel?selected.name+' 궤도로 이동 중':'자동 항행 · 목적지를 누르면 바로 출발합니다';
    el('rangeLabel').textContent=travel?'남은 거리':body.name+' 기준 고도';
    el('speedLabel').textContent=travel?'항행 속도':free?'상대 속도':'궤도 속도';
    el('trip').hidden=!travel;
    btn('low').hidden=!!travel||body!==earth;
    btn('low').textContent=offset.length()<1.4*body.r?'전경':'저궤도';
    el('manual').hidden=!free||!!travel||!matchMedia('(pointer:coarse)').matches;
    el('target').hidden=!free||!!travel;
    btn('fly').hidden=!travel&&!free;
    btn('fly').innerHTML=travel?icon('close')+'항행 중단':icon('orbit')+'궤도 관측';
    el('orbitHint').hidden=!!travel||!free;
    btn('pause').innerHTML=icon(paused?'play':'pause');
    btn('pause').title=paused?'재생 (Space)':'일시 정지 (Space)';
    btn('pause').setAttribute('aria-label',btn('pause').title);
    btn('rate').textContent=travel?(transitRate?playback[transitRate]+'×':'AUTO'):rates[rateIndex]+'×';
    btn('date').disabled=!!travel;
    document.querySelector('aside')!.hidden=!!travel;
    for(const [i,button] of Array.from(nav.querySelectorAll('button')).entries()){
      button.setAttribute('aria-current',String(bodies[i]===selected));
      if(bodies[i]===selected)button.scrollIntoView({block:'nearest',inline:'nearest'});
    }
    btn('fast').setAttribute('aria-pressed',String(!gentle));
    btn('gentle').setAttribute('aria-pressed',String(gentle));
    btn('fast').disabled=btn('gentle').disabled=!!travel;
    el('explain').textContent=gentle?'다음 항행에서 1g로 가속하고 중간부터 같은 세기로 감속합니다. 태양계 안에서는 광속에 한참 못 미칩니다.':'가상 추진으로 광속에 근접한 뒤 감속합니다. 299,792.158 km/s가 설정 상한이며, 실제 우주선이 견딜 수 있는 가속도를 크게 넘습니다.';
  }
  function aim(dir:V,up:V,framing:number){
    const rot=new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(new V(),dir,up));
    const wide=innerWidth>700 && camera.aspect>1.15;
    rot.multiply(new Quaternion().setFromEuler(new Euler(wide?-.064*framing:.065*framing,wide?.12*framing:0,.24*framing,'YXZ')));
    return rot;
  }
  function reorient(){yaw=pitch=0}
  function orient(){
    if(free){
      camera.quaternion.copy(pilot.rot);
      if(pilot.guard.bank&&!reduced)camera.rotateZ(pilot.guard.bank);
      if(pilot.entry.shake&&passage.enabled&&!reduced){
        const movement=pilot.entry.motion();
        camera.rotateX(movement.pitch);camera.rotateY(movement.yaw);camera.rotateZ(movement.roll);
      }
      camera.updateMatrixWorld();return;
    }
    camera.quaternion.copy(base).multiply(new Quaternion().setFromEuler(new Euler(pitch,yaw,0,'YXZ')));
    camera.updateMatrixWorld();
  }
  function adopt(next:Body,rel:V){
    body=next;offset=rel;orbitAxis=north(body,ms).projectOnPlane(offset.clone().normalize()).normalize();
    if(orbitAxis.length()<.5)orbitAxis=new V(1,0,0).projectOnPlane(offset.clone().normalize()).normalize();
    preset=wheel=0;reorient();
  }
  function fly(){
    preset=0;
    if(travel){
      const p=eye();
      const closest=bodies.reduce((a,b)=>sky.pos(a,ms).distanceTo(p)<sky.pos(b,ms).distanceTo(p)?a:b);
      travel=undefined;adopt(closest,p.sub(sky.pos(closest,ms)));free=true;detail();
      base.copy(camera.quaternion);notice('항행 중단 · 목적지를 선택해 다시 출발하세요.');
    }else{
      if(!free){base.copy(camera.quaternion);reorient()}
      else adopt(body,offset);
      free=!free;
    }
    if(free){
      pilot.take(sky.pos(body,ms).add(offset),camera.quaternion,traffic.planets[bodies.indexOf(body)],true);
      rateIndex=0;deck.gear(1);
    }else pilot.brake();
    hud();
  }
  function depart(next:Body){
    if(travel){notice('먼저 항행을 중단해 주세요.');return}
    if(next===body && offset.length()<body.r*10){
      if(free)fly();
      reorient();return;
    }
    try{
      travel=transfer(sky,eye(),next,ms,gentle);pilot.brake();preset=0;
      startRotation.copy(camera.quaternion);
      originRadius=body.r;
      transitRate=phase=elapsed=proper=pathFraction=0;free=false;paused=false;wheel=0;
      reorient();hud();
    }catch(error){notice(error instanceof Error?error.message:'경로를 계산하지 못했습니다.')}
  }
  for(const [i,b] of bodies.entries()){
    const button=document.createElement('button');
    button.innerHTML='<span class="thumb '+b.key+'"></span>'+b.name;
    button.style.setProperty('--map','url("'+asset(b.key+'-small.webp')+'")');
    button.style.setProperty('--diam',[32,15,22,26,16,20,35,29,24,23][i]+'px');
    button.title=b.name+' 궤도로 이동';button.onclick=()=>depart(b);nav.append(button);
  }
  const axis=(a:string,b:string)=>Number(pressed.has(a))-Number(pressed.has(b));
  function updateTrip(trip:Transfer,dt:number){
    phase=advance(trip,phase,dt,playback[transitRate],reduced?5:10,originRadius);
    const u=clamp((phase-.14)/.86);
    const s=progress(u,trip.length,originRadius,trip.b.r);
    const state=trip.state(s);
    pathFraction=s/trip.length;elapsed=state.t;proper=state.tau;speed=state.v;
    ms=trip.ms+elapsed*1000;
    const p=trip.point(s);
    offset=p.clone().sub(sky.pos(body,ms));
    heading.copy(trip.point(s+1)).sub(trip.point(s-1)).normalize();
    const to=sky.pos(trip.b,ms).sub(p).normalize();
    const blend=smooth((u-.66)/.34);
    const target=aim(to,north(trip.b,ms),blend);
    base.copy(startRotation).slerp(target,smooth(phase/.14));
    if(phase>=1){
      const summary='도착 · 태양계 '+clock(elapsed)+' / 선내 '+clock(proper);
      travel=undefined;adopt(trip.b,trip.offset);detail();hud();if(!el('hud').hidden)notice(summary);
      speed=Math.sqrt(body.gm/offset.length());
    }
  }
  function updateLocal(dt:number,real:number){
    const r=offset.length();
    const motion=axis('w','s');
    const impulse=dt?wheel*(1-Math.exp(-real*10)):0;wheel-=impulse;
    const step=clamp((motion*real*.64+impulse)*r,-dt*limit*.95,dt*limit*.95);
    {
      if(motion || impulse)preset=0;
      let radius=clamp(r-step,minRadius(),Math.max(r,body.r*80));
      if(preset && dt){
        const change=Math.min(1-Math.exp(-real*1.85),dt*limit*.9/Math.abs(preset-r));
        radius=r+(preset-r)*change;
        if(Math.abs(radius-preset)<.1){radius=preset;preset=0}
      }
      if(body===earth && (r<1.4*body.r)!==(radius<1.4*body.r))btn('low').textContent=radius<1.4*body.r?'전경':'저궤도';
      speed=Math.sqrt(body.gm/radius);
      offset.setLength(radius).applyAxisAngle(orbitAxis,dt*speed/radius);
      base.copy(aim(offset.clone().negate(),orbitAxis,1));
      // Pitch toward the prograde horizon below the full-disc viewing distance.
      if(radius<2*body.r && body.key!=='saturn'){
        const normal=offset.clone().normalize(), tangent=orbitAxis.clone().cross(normal);
        const dip=Math.acos(body.r/radius)+.105;
        const forward=tangent.multiplyScalar(Math.cos(dip)).addScaledVector(normal,-Math.sin(dip));
        const horizon=aim(forward,normal,0);
        horizon.multiply(new Quaternion().setFromAxisAngle(new V(0,0,1),-.13));
        base.slerp(horizon,smooth((2-radius/body.r)/.83));
      }
      if(dt && Math.abs(r-radius)>.001)speed=Math.hypot(speed,(r-radius)/dt);
    }

  }
  function display(){
    el('utc').textContent=new Date(ms).toISOString().slice(0,19).replace('T','  ');
    if(free&&!travel){
      const height=km(Math.max(offset.length(),minRadius())-body.r);
      const hint=body.name+' 상공 '+height+' km에서 자동으로 공전합니다.';
      if(el('orbitHint').textContent!==hint)el('orbitHint').textContent=hint;
    }
    const s=free?pilot.low.here:undefined;
    const near=s&&(pilot.low.hold||pilot.entry.incoming||s.clearance<80);
    el('rangeLabel').textContent=travel?'남은 거리':near?body.name+(body.id>=5&&body.id<=8?' 구름 위':' 지상고'):body.name+' 기준 고도';
    el('range').textContent=near?s.clearance.toFixed(3):km(travel?travel.length*(1-pathFraction):offset.length()-body.r);
    el('speed').textContent=speed.toLocaleString('en-US',{minimumFractionDigits:travel?3:2,maximumFractionDigits:travel?3:2});
    el('ticks').firstElementChild!.setAttribute('style','top:'+clamp(Math.log(offset.length()/minRadius())/Math.log(80))*100+'%');
    if(travel){
      el('ratio').textContent=(100*speed/C).toFixed(4)+'% c · '+(travel.gentle?'1g':'MAX');
      el('elapsed').textContent=clock(elapsed);el('proper').textContent=clock(proper);
      el('trip').querySelector<HTMLElement>('.line div')!.style.width=pathFraction*100+'%';
    }
  }
  let thrustTime=0,thrustDir=0;
  function thrust(dir:number,dt:number){
    if(!free||paused||pressed.has('s')||pilot.guard.impact||pilot.hull.lost)dir=0;
    const first=dir!==thrustDir;
    if(first){
      thrustDir=dir;thrustTime=0;
      const label=el('thrustLabel');
      label.textContent=dir>0?'↑ 가속 중':dir<0?'↓ 감속 중':'설정 속도';
      label.classList.toggle('active',!!dir);
    }
    if(!dir)return;
    // Only a fresh key press starts the drive. Holding through a safety
    // stop or arrival cannot restart it on the next frame.
    if(!first&&!pilot.cruise)return;
    if(first&&dir<0&&!pilot.speed){if(pilot.cruise)deck.stop();return}
    if(first&&!pilot.cruise){
      if(dir<0&&!pressed.has('w')){deck.stop();return}
      if(pilot.canDescend)pilot.track(false);
      pilot.cruise=true;
    }
    // Start at measured speed, even when a terrain governor or preset puts
    // the dial far above it. A tap shorter than one frame still registers.
    const base=first?pilot.speed:pilot.setting;
    const span=first?.075:dt;
    const next=thrustSpeed(base,dir,thrustTime,span);
    thrustTime+=span;
    if(next===0){deck.setSpeed(0);deck.stop();return}
    deck.setSpeed(next);
  }
  function driveInput(){
    return axis('arrowup','arrowdown');
  }
  const sound = createSound<{throttle:number; transit:boolean; speed:number}>(effectButton('#help'), mix => {
    const engine = mix.drone({wave:'triangle', hz:104, cutoff:420});
    const exhaust = mix.noise({filter:'bandpass', hz:480});
    return (now, before) => {
      const power = Math.min(1, now.throttle + (now.transit ? .55 : 0));
      engine.tone(104 + 65 * power + 36 * now.speed);
      engine.level(.017 + .032 * power);
      exhaust.level(.025 + .16 * power);
      exhaust.tone(420 + 650 * power);
      if (now.transit !== before.transit) mix.burst({hz:now.transit ? 150 : 1400, to:now.transit ? 1400 : 150, length:.85, attack:.09, level:.29});
    };
  });
  function frame(dt:number){
    const dh=axis('arrowleft','arrowright')*dt;
    const dv=(free?axis('pageup','pagedown'):driveInput())*dt;
    if(dt)thrust(driveInput(),dt);
    if(free){
      pilot.turn(dh,dv,axis('z','c')*dt);
      const input=new V(axis('d','a'),axis('e','q'),axis('s','w'));
      ms=pilot.step(ms,paused?0:dt,input,pressed.has('shift')&&!driveInput(),rates[rateIndex]);
      speed=pilot.speed;syncPilot();
      if(ms>=end&&!paused){paused=true;hud();notice('관측 시각의 범위를 벗어났습니다. 날짜를 변경하세요.')}
    }else{
    yaw+=dh;pitch=clamp(pitch+dv,-1.55,1.55);
    if(travel)updateTrip(travel,paused?0:dt);
    else{
      const seconds=paused?0:Math.min((end-ms)/1000,dt*rates[rateIndex]);
      ms+=seconds*1000;
      if(ms>=end&&!paused){paused=true;hud();notice('2050년 마지막 시각입니다. 날짜를 변경해 주세요.')}
      updateLocal(seconds,dt);
    }
    traffic.update(ms);
    }
    const here=eye();
    sound.update(!paused, () => ({
      throttle: Math.abs(driveInput()), transit: !!travel, speed: Math.min(1, Math.abs(speed) / C)
    }));
    const direction=free?pilot.velocity.clone().normalize():heading;
    const rel=here.clone().sub(traffic.planets[0].p);
    const altitude=here.distanceTo(traffic.planets[3].p)-earth.r;
    const region=environment(rel.length()/AU,(rel.z*Math.cos(tilt)-rel.y*Math.sin(tilt))/AU,altitude);
    const focus=free?pilot.focus:undefined,drill=passage.drill;
    const close=focus&&pilot.tracking&&!focus.flyby&&focus.p.distanceTo(here)<Math.max(.25,focus.r*8);
    // Fade the local encounter field only during final descent. A manoeuvre
    // that starts in orbit must not make objects on the flight path disappear.
    const groundRange=free?pilot.low.here?.clearance??Infinity:Infinity;
    const available=free?!close&&groundRange>260&&traffic.cluster.p.distanceToSquared(here)>36:!!travel&&pathFraction<.999;
    const inspecting=!!focus?.flyby&&pilot.tracking;
    if(groundRange<115&&!drill&&!pilot.guard.impact)passage.reset();
    else passage.advance(paused||free&&pilot.guard.impact?0:dt,here,direction,travel||free?speed:0,free?pilot.scale:1,region,available,focus,inspecting);
    if(focus?.flyby&&!passage.visible.some(c=>c===focus))pilot.releasePassage();
    if(drill&&!passage.drill&&free&&!pilot.low.hold){
      pilot.brake();
      if(!deck.clear)notice(pilot.guard.passed?'회피 훈련 완료 · 최소 간격 '+(pilot.guard.drillGap*1000).toFixed(1)+' m':'회피 훈련 종료');
    }
    if(free&&(pilot.guard.impact||pilot.hull.lost))showImpact();
    view.lens();orient();if(deck.expanded)display();if(labels&&deck.expanded)annotate();
    deck.display(here,free,paused,ms,traffic.planets[bodies.indexOf(travel?.b??body)],speed,!!travel);
    view.entry(free&&passage.enabled?pilot.entry:undefined,direction);
    view.update(ms,here,direction,travel||free?Math.min(speed/C,.999999):0);
  }
  function open(guide:boolean){
    el('guide').hidden=!guide;el('calendar').hidden=guide;
    el('heading').textContent=guide?'비행 안내':'관측 시각';
    el<HTMLInputElement>('when').value=new Date(ms).toISOString().slice(0,19);
    clearInput();panel.showModal();
  }
  function setDate(value:number){
    if(!(value>=begin&&value<=end))return;
    ms=value;if(free){pilot.reset(ms);deck.reset();deck.gear(0);syncPilot()}else traffic.update(ms);panel.close();reorient();
  }
  function pause(){paused=!paused;hud()}
  btn('hide').onclick=instruments;btn('show').onclick=deck.toggle;
  btn('help').onclick=()=>open(true);btn('date').onclick=()=>open(false);
  btn('close').onclick=()=>panel.close();
  btn('apply').onclick=()=>{
    const input=el<HTMLInputElement>('when');
    if(input.reportValidity())setDate(Date.parse(input.value+'Z'));
  };
  btn('now').onclick=()=>setDate(Date.now());
  btn('gentle').onclick=()=>{gentle=true;hud()};btn('fast').onclick=()=>{gentle=false;hud()};
  btn('rate').onclick=()=>{
    if(travel)transitRate=(transitRate+1)%playback.length;
    else rateIndex=(rateIndex+1)%rates.length;
    hud();
  };
  btn('pause').onclick=pause;btn('fly').onclick=fly;
  function center(){
    if(free){
      pilot.rot.copy(aim(offset.clone().negate(),north(body,ms),0));
      pilot.track(false);pilot.brake();
    }
    reorient();
  }
  btn('center').onclick=center;
  btn('low').onclick=()=>{
    if(free)fly();
    preset=offset.length()<1.4*earth.r?earth.r*2.96:earth.r+400;
    reorient();paused=false;wheel=0;rateIndex=1;hud();
  };
  btn('full').hidden=!document.fullscreenEnabled;
  btn('full').onclick=async()=>{
    try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
    catch{notice('전체 화면을 사용할 수 없습니다.')}
  };
  function press(key:string){
    pressed.add(key);
    if(free&&(key==='arrowup'||key==='arrowdown')){
      if(paused&&key==='arrowup')enable();
      thrust(driveInput(),0);
    }
  }
  function release(key:string){
    pressed.delete(key);
    if(key==='arrowup'||key==='arrowdown')thrust(0,0);
  }
  for(const button of document.querySelectorAll<HTMLButtonElement>('#manual button, #stick button, #heightControl button, #near, #far')){
    const key=button.dataset.key??(button.id==='near'?'w':'s');
    button.onpointerdown=e=>{if((free&&paused)||!deck.expanded)enable();button.setPointerCapture(e.pointerId);press(key)};
    button.onlostpointercapture=()=>release(key);
    button.onclick=()=>{if(!free&&(key==='w'||key==='s'))wheel+=key==='w'?.13:-.13};
  }
  function clearInput(){pressed.clear();pointers.clear();wheel=0;thrust(0,0)}
  window.addEventListener('blur',clearInput);
  // Physical controls keep working with a Korean IME or a non-Latin layout.
  const shortcut=(e:KeyboardEvent)=>/^Key[A-Z]$/.test(e.code)?e.code.slice(3).toLowerCase():e.key.toLowerCase();
  window.addEventListener('keydown',e=>{
    if(document.querySelector("#ww-guide[open]")||damage.open||panel.open||directory.open||e.altKey||e.ctrlKey||e.metaKey)return;
    const k=shortcut(e);
    if(e.target===el('dial')&&(k.startsWith('arrow')||['pageup','pagedown','end','home'].includes(k)))return;
    if(k===' ' && e.target instanceof HTMLButtonElement && e.target.matches(':focus-visible')&&deck.expanded)return;
    if(k===' '||k.startsWith('arrow')||free&&(k==='pageup'||k==='pagedown'))e.preventDefault();
    if(e.repeat)return;
    press(k);
    if(k===' ')pause();
    if(k==='h')instruments();
    if(k==='p')btn('approachAid').click();
    if(k==='o')switchAid();
    if(k==='v'){
      effects(!passage.enabled);
      if(!deck.clear)notice(passage.enabled?'비행 연출 켜짐 · 모의 물체와 진입 효과':'비행 연출 꺼짐');
    }
    if(k==='i')deck.toggle();
    if(k==='m')btn('chart').click();
    if(k==='tab'&&!deck.expanded&&!deck.clear){e.preventDefault();deck.map.next()}
    if(k==='n'){clearInput();btn('contacts').click()}
    if(!free&&!deck.expanded&&k==='g'){enable();return}
    if(!free&&!deck.expanded&&['w','s','a','d','q','e'].includes(k))enable();
    if(k==='home'){e.preventDefault();home()}
    if(free){
      if(/^[1-4]$/.test(k))deck.gear(Number(k)-1);
      if(k==='j')deck.approach();
      if(k==='k')btn('skim').click();
      if(k==='t')btn('acquire').click();
      if(k==='g')btn('go').click();
      if(k==='x')deck.stop()
      if(['w','s','a','d','q','e'].includes(k)&&paused)enable();
    }
    if(k==='l')btn(deck.expanded?'labels':'scan').click();
    if(k==='f')btn('full').click();
    if(k==='r')center();
    if(k==='?')open(true);
    if(k==='escape'){if(deck.clear)deck.toggle();else if(deck.expanded)instruments();else if(free)deck.stop()}
  });
  window.addEventListener('keyup',e=>release(shortcut(e)));
  let tap:V|undefined;
  canvas.onpointerup=e=>{
    if(tap&&free&&!deck.expanded&&!deck.clear)deck.scan(eye(),e.clientX,e.clientY);
    tap=undefined;
  };
  canvas.onpointerdown=e=>{tap=pointers.size?undefined:new V(e.clientX,e.clientY);canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,new V(e.clientX,e.clientY))};
  canvas.onlostpointercapture=e=>pointers.delete(e.pointerId);
  canvas.onpointermove=e=>{
    const old=pointers.get(e.pointerId);if(!old)return;
    const point=new V(e.clientX,e.clientY);
    if(tap&&tap.distanceTo(point)>5)tap=undefined;
    if(pointers.size===1){
      if(free)pilot.turn((point.x-old.x)*.004,(point.y-old.y)*.004);
      yaw+=(point.x-old.x)*.004;
      pitch=clamp(pitch+(point.y-old.y)*.004,-1.55,1.55);
    }
    pointers.set(e.pointerId,point);
  };
  const scroll=(e:WheelEvent)=>{
    e.preventDefault();
    if(free)return;
    if(!travel)wheel=clamp(wheel-e.deltaY*.0015,-3,3)};
  canvas.onwheel=scroll;el('pilotData').onwheel=scroll;
  window.addEventListener('resize',()=>{view.resize();frame(0);view.draw()});
  let last=performance.now();
  document.addEventListener('visibilitychange',()=>{clearInput();last=performance.now()});
  panel.onclose=directory.onclose=()=>{clearInput();last=performance.now()};
  syncPilot();hud();frame(0);await view.ready();view.draw();
  el('loading').hidden=true;deck.gear(0);deck.show();hud();detail();
  function draw(now:number){
    const dt=clamp((now-last)/1000,0,.1);last=now;
    if(!document.hidden&&!damage.open&&!panel.open&&!directory.open){frame(dt);view.draw()}
    requestAnimationFrame(draw);
  }
  requestAnimationFrame(draw);
}
function fail(error:unknown){
  console.error(error);
  el('loading').hidden=false;
  el('loading').innerHTML='<span>태양계를 열지 못했습니다. WebGL 2 지원과 파일 연결을 확인하세요.</span><button>다시 시도</button>';
  el('loading').querySelector('button')!.onclick=()=>location.reload();
}
canvas.addEventListener('webglcontextlost',()=>fail('WebGL context lost'));
// The gallery hosts the film. Standalone and offline builds have no media server.
function showRecording(){
  document.body.dataset.wwMode='recording';
  const player=document.createElement('video');
  player.controls=player.muted=player.playsInline=true;
  player.poster='/media/previews/parallax.jpg';
  const label=document.createElement('p');
  const language=document.getElementById('ww-signature')?.lang;
  label.textContent=language==='ja'?'録画プレビュー · 飛行には WebGL 2 が必要です':
    language==='ko'?'녹화 미리보기 · 직접 비행하려면 WebGL 2가 필요합니다':'Recorded preview · Live flight requires WebGL 2';
  player.onerror=()=>fail(new Error('Parallax recording unavailable'));
  player.src='/media/previews/parallax.mp4';
  const cinema=document.createElement('section');
  cinema.id='flightRecording';
  cinema.append(player,label);
  canvas.replaceWith(cinema);
  el('loading').hidden=true;
}
if(document.body.dataset.wwWork==='parallax'&&(
  new URLSearchParams(location.search).get('renderer')==='recording'||
  !canvas.getContext('webgl2',{antialias:true,alpha:false,powerPreference:'high-performance'})
))showRecording();
else start().catch(fail);
