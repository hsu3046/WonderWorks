// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {WebGLRenderer} from 'three';
import {daylight,setSun} from './air';
import {load} from './assets';
import {Flight,STEP,courses,ferryIndex,type Control} from './flight';
import {graphics} from './graphics';
import {controls} from './input';
import {element,instruments,label,logFlight,notify} from './instruments';
import {clamp,radians} from './relief';
import {windSound} from './sound';

const query=new URLSearchParams(location.search);
const manual=query.has('manual');
const button=(id:string)=>element<HTMLButtonElement>(id);
const atlas=element<HTMLDialogElement>('atlas'),help=element<HTMLDialogElement>('helpPanel');
const gallery=document.body.dataset.wwWork==='paragliding';
const settings=document.querySelector<HTMLDialogElement>('#ww-guide');
const dialog=()=>[atlas,help,settings].find(d=>d?.open)??undefined;
const slot=(key:string,count:number)=>clamp(Math.floor(Number(query.get(key))||0),0,count-1);
const hud=element('hud');
let failed=false;
let halt=()=>{};

function fallback(message:string){
  if(failed)return;
  failed=true;
  halt();
  dialog()?.close();
  document.body.dataset.state='unsupported';
  if(gallery)document.body.dataset.wwMode='recording';
  for(const name of ['loading','hud','end','scene'])element(name).hidden=true;
  element('fallback').hidden=false;
  label('errorText',message+' 아래는 실제 시뮬레이터에서 녹화한 비행 영상입니다.');
  const video=document.querySelector('video')!;
  video.onerror=()=>{
    video.hidden=true;
    label('errorText',message+' WebGL 2와 하드웨어 가속을 지원하는 브라우저에서 다시 열어 주세요.');
  };
  if(gallery){
    const lang=document.getElementById('ww-signature')?.lang;
    if(lang!=='ko'){
      const ja=lang==='ja';
      label('errorText',ja?'録画映像 · 操作にはWebGL 2が必要です。':'Recorded flight · Live controls require WebGL 2.');
      label('reload',ja?'もう一度試す':'Retry');
      video.ariaLabel=ja?'飛行の録画':'Recorded flight';
    }
    video.poster='/media/previews/paragliding.jpg';
  }
  video.src=video.dataset.url||(gallery?'/media/previews/paragliding.mp4':import.meta.env.BASE_URL+'preview.mp4');
  let resume=!matchMedia('(prefers-reduced-motion: reduce)').matches;
  const play=()=>{if(resume&&!document.hidden)video.play().catch(()=>{})};
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden)return play();
    resume=!video.paused;
    video.pause();
  });
  play();
  button('reload').onclick=()=>location.reload();
}
const progress=(fraction:number,text:string)=>{
  element('progress').style.transform='scaleX('+fraction+')';
  label('loadText',text);
};

async function start(){
  if(gallery&&query.get('renderer')==='recording')return fallback('녹화 영상 모드입니다.');
  const canvas=document.createElement('canvas');
  const context=canvas.getContext('webgl2',{alpha:false,antialias:false,powerPreference:'high-performance'});
  if(!context)return fallback('실시간 비행에는 WebGL 2가 필요합니다.');
  if(context.getParameter(context.MAX_TEXTURE_SIZE)<3400){
    return fallback('이 기기의 그래픽 장치에서 호수 수심 지도를 읽을 수 없습니다.');
  }
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault();
    fallback('그래픽 장치와의 연결이 끊어졌습니다.');
  });
  const renderer=new WebGLRenderer({canvas,context,alpha:false,antialias:false});
  renderer.debug.onShaderError=(gl,program,vs,fs)=>{
    console.error(gl.getProgramInfoLog(program),gl.getShaderInfoLog(vs),gl.getShaderInfoLog(fs));
    fallback('이 기기에서 비행 장면을 그릴 수 없습니다.');
  };
  element('scene').append(canvas);
  const small=matchMedia('(pointer: coarse)').matches && Math.min(innerWidth,innerHeight)<990;
  const assets=await load(t=>progress(.05+t*.56,t<.77?'알프스 지형을 불러오는 중':'구름과 호수의 잔물결을 만드는 중'),small);
  progress(.62,'능선과 숲을 그리는 중');
  const world=graphics(renderer,assets,manual&&!query.has('profile'));
  const {view}=world;
  const sound=windSound(button('sound'),view);
  const calm=element<HTMLInputElement>('calm'),beeps=element<HTMLInputElement>('beeps');
  calm.checked=view.reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  view.first=query.has('first');
  const initial=query.has('sunset')?ferryIndex:slot('site',courses.length);
  let sunlight=initial===ferryIndex?2:slot('sun',daylight.length);
  function startAt(place:number,run:boolean){
    return place===ferryIndex?Flight.besideFerry(assets.ground,assets.towns):
      new Flight(assets.ground,place,assets.towns,run);
  }
  let f=startAt(initial,query.has('run'));
  let rate=1,preferredRate=0;
  const defaultRate=()=>f.site<3&&!f.fromGround&&!view.reduced?2:1;
  let state:'ready'|'playing'|'paused'|'ended'='ready';
  let request=0,previous=0,bank=0;
  const instrumentsUI=await instruments(assets.ground,(place,run)=>{
    if(place===ferryIndex)illumination(2);
    reset(place,run);
  });
  const playing=()=>state==='playing'&&!dialog()&&!document.hidden&&!failed;
  const audio=()=>sound(f,playing(),beeps.checked);

  function viewLabel(){
    const text=view.first?'1인칭':'3인칭';
    button('perspective').querySelector('span')!.textContent=text;
    button('perspective').setAttribute('aria-label',text+' · 시점 전환');
  }
  function illumination(value:number){
    sunlight=value;setSun(value);
    const b=button('light');
    b.querySelector('use')!.setAttribute('href',['#sun','#dawn','#dusk'][value]);
    b.title=daylight[value].name+' · 햇빛 전환 (L)';
    b.setAttribute('aria-label',b.title);
    b.dataset.sun=String(value);
    for(const option of document.querySelectorAll<HTMLElement>('#suns button')){
      option.setAttribute('aria-pressed',String(Number(option.dataset.sun)===value));
    }
  }
  function minimal(hide=!hud.hidden){
    hud.hidden=hide;
    if(!hide){
      element('toast').hidden=true;
      instrumentsUI.update(f,playing(),true);
    }
  }
  function stateUI(){
    document.body.dataset.state=state;
    document.body.classList.toggle('touchdown',!!f.contact);
    const paused=state==='paused';
    const active=state==='playing';
    const ended=state==='ended';
    if(ended){
      logFlight(f);
      hud.hidden=false;
    }
    element('end').hidden=!ended;
    element('launch').hidden=active||ended;
    element('reset').hidden=!paused;
    element('stick').hidden=!active;
    element('photo').hidden=!gallery&&!paused;
    const hold=button('hold');
    hold.hidden=gallery?ended:!active;
    hold.ariaLabel=active?'일시정지':'비행 시작';
    button('go').querySelector('span')!.textContent=paused?'계속 비행':f.onFoot?'달려서 이륙':'비행 시작';
    instrumentsUI.update(f,playing(),true);
    audio();
  }

  function render(dt=0){
    if(failed)return;
    world.adapt(dt,playing());
    world.draw(f,f.contact?dt:dt*rate);
    element('recenter').hidden=view.zoom===1&&!view.yaw&&!view.tilt;
    instrumentsUI.update(f,playing());
    audio();
  }
  function integrate(seconds:number,control?:Control,speed=1){
    bank+=seconds*speed;
    while(bank+1e-9>=STEP&&!f.end){f.step(control??keys.read(STEP));bank-=STEP}
    if(f.end){
      if(f.settling)f.settle(Math.max(0,bank)/speed);
      bank=0;
    }
  }
  function animate(now:number){
    request=0;
    if(failed||document.hidden)return;
    const dt=previous?clamp((now-previous)*.001,0,.25):0;
    previous=now;
    if(playing()){
      const wasSettling=f.settling;
      integrate(dt,undefined,rate);
      if(f.settling&&!wasSettling)stateUI();
      if(f.end&&!f.settling){
        state='ended';
        keys.release();
        stateUI();
        button('again').focus({preventScroll:true});
      }
    }
    render(dt);
    if(playing())redraw();
  }
  function redraw(){
    if(!request&&!document.hidden&&!failed)request=requestAnimationFrame(animate);
  }
  function stop(){
    cancelAnimationFrame(request);request=previous=0;
    keys.release();sound(f,false,beeps.checked);
  }
  function toggle(){
    if(state==='ended'){open(atlas);return}
    stop();
    state=state==='playing'?'paused':'playing';
    stateUI();redraw();
  }
  function reset(place=f.course,run=f.fromGround){
    stop();
    dialog()?.close();
    state='ready';bank=0;
    f=startAt(place,run);
    playback(f.byFerry?1:preferredRate||defaultRate());
    view.reset();
    minimal(false);
    element('toast').hidden=true;
    stateUI();redraw();
  }
  function camera(first=!view.first){
    view.first=first;view.reset();viewLabel();redraw();
  }
  function light(value=(sunlight+1)%daylight.length){
    illumination(value);redraw();
    if(!dialog())notify(daylight[value].name);
  }
  function photograph(){
    const name='Highline-'+courses[f.course].name+'-'+Math.round(f.time*1000)+'.png';
    world.adapt(0,false);
    world.draw(f,0);
    canvas.toBlob(blob=>{
      if(!blob){notify('사진을 저장할 수 없습니다');return}
      const a=document.createElement('a');
      a.href=URL.createObjectURL(blob);a.download=name;a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),10000);
    },'image/png');
  }
  function open(panel:HTMLDialogElement){
    if(dialog())return;
    stop();
    // showModal restores the opener on close. Only a keyboard visitor
    // wants Space to activate that button again after dismissing it.
    const target=document.activeElement;
    if(target instanceof HTMLButtonElement&&!target.matches(':focus-visible'))target.blur();
    if(panel===atlas)instrumentsUI.atlas(f);
    panel.showModal();
    panel.scrollTop=0;
    instrumentsUI.update(f,false,true);
  }
  for(const panel of [atlas,help]){
    panel.querySelector<HTMLButtonElement>('.close')!.onclick=()=>panel.close();
    panel.onclick=e=>{
      if(e.target!==panel)return;
      const r=panel.getBoundingClientRect();
      if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)panel.close();
    };
    panel.onclose=()=>{
      previous=0;
      if(playing())redraw();
    };
  }
  const keys=controls(view,{dialog,ready:()=>state==='ready',disabled:()=>failed||!document.body.dataset.ready,
    toggle,reset,redraw,minimal,camera,photograph,light,speed(){
      preferredRate=rate===4?1:rate*2;
      playback(preferredRate);
      notify('비행 시간 '+rate+'배속');
    }});
  halt=stop;
  // Reading gallery settings suspends the clock without changing a manual pause.
  if(settings){
    element('resetShortcut').hidden=true;
    element('recenter').title='시선 초기화';
    button('guide').title='조작법과 설정';
    document.addEventListener('study-visibility',()=>{
      if(settings.open)stop();
      else if(playing())redraw();
    });
  }
  button('go').onclick=button('hold').onclick=toggle;
  button('reset').onclick=button('restart').onclick=()=>reset();
  button('guide').onclick=()=>open(help);
  button('map').onclick=button('locations').onclick=button('again').onclick=()=>open(atlas);
  button('light').onclick=()=>light();
  button('perspective').onclick=()=>camera();
  const soundButton=button('sound');
  function firstFlightKey(e:KeyboardEvent){
    if(!playing()||e.repeat||e.isComposing)return;
    if(e.target===soundButton&&(e.code==='Enter'||e.code==='Space'))return;
    soundButton.click();
  }
  window.addEventListener('keydown',firstFlightKey);
  soundButton.addEventListener('click',()=>{
    window.removeEventListener('keydown',firstFlightKey);
    audio();
  });
  button('photo').onclick=photograph;
  button('capture').onclick=()=>{help.close();photograph()};
  button('minimal').onclick=()=>{
    help.close();minimal();
    if(hud.hidden)notify('화면을 누르면 계기가 다시 보입니다');
  };
  calm.onchange=()=>{
    view.reduced=calm.checked;
    if(!preferredRate)playback(defaultRate());
    redraw();
  };
  const rates=document.querySelectorAll<HTMLButtonElement>('#rates button');
  function playback(value:number){
    rate=value;
    element('rateTag').hidden=rate===1;
    label('rateTag',rate+'×');
    for(const b of rates)b.setAttribute('aria-pressed',String(Number(b.dataset.rate)===rate));
  }
  playback(defaultRate());
  for(const b of rates)b.onclick=()=>{
    preferredRate=Number(b.dataset.rate);
    playback(preferredRate);
  };
  for(const option of document.querySelectorAll<HTMLButtonElement>('#suns button')){
    option.onclick=()=>light(Number(option.dataset.sun));
  }
  const fullscreen=button('fullscreen');
  fullscreen.onclick=async()=>{
    const exiting=!!document.fullscreenElement;
    const timeout=window.setTimeout(()=>{
      if(!!document.fullscreenElement===exiting)notify('브라우저의 전체 화면 설정을 확인하세요');
    },2500);
    try{
      if(exiting)await document.exitFullscreen();
      else if(document.fullscreenEnabled)await document.documentElement.requestFullscreen({navigationUI:'hide'});
      else notify('이 브라우저에서는 전체 화면을 사용할 수 없습니다');
    }catch{notify('전체 화면을 사용할 수 없습니다')}
    finally{clearTimeout(timeout)}
  };
  document.addEventListener('fullscreenchange',()=>{
    const full=!!document.fullscreenElement;
    fullscreen.setAttribute('aria-pressed',String(full));
    fullscreen.querySelector('use')!.setAttribute('href',full?'#shrink':'#expand');
    fullscreen.setAttribute('aria-label',full?'전체 화면 종료':'전체 화면');
    fullscreen.title=fullscreen.getAttribute('aria-label')+' (F)';
  });
  window.addEventListener('resize',()=>{world.resize();redraw()});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();else redraw()});
  window.addEventListener('pagehide',e=>{stop();if(!e.persisted)world.dispose()});
  window.addEventListener('pageshow',e=>{if(e.persisted)redraw()});
  viewLabel();illumination(sunlight);
  if(manual)integrate(clamp(Number(query.get('t'))||0,0,2400),{turn:0,bar:0});
  await world.warm(f,t=>progress(.62+t*.38,t<.56?'능선과 숲을 그리는 중':t<.88?'햇빛과 호수에 비친 풍경을 그리는 중':'비행을 준비하는 중'));
  if(failed)return;
  element('loading').hidden=true;
  minimal(query.has('clean'));
  if(f.end&&!f.settling)state='ended';
  stateUI();
  document.body.dataset.ready='true';
  if(query.has('play')&&state!=='ended')toggle();

  // Explicit stepping for faithful frame-by-frame captures of the same
  // live renderer. No frame timing, camera, or physics overrides in play.
  if(manual){
    const debug={
      renderer,view,world,reset,
      flight:()=>f,
      look(h=0,p=0,v=1,first=view.first){
        view.reset();view.first=first;view.zoom=v;
        view.look(h*radians,p*radians);viewLabel();render();
      },
      go(seconds:number,turn=0,bar=0){
        integrate(seconds,{turn,bar});
        if(f.end){if(!f.settling)state='ended';stateUI()}
        render(seconds/rate);
      },
      lighting(i=0){illumination(i);render()},
      integrate,render,illumination,
    };
    Object.assign(window,{highline:debug,renderer,flight:f,look:debug.look,go:debug.go,lighting:debug.lighting});
  }
}
start().catch(cause=>{console.error(cause);fallback('비행 데이터를 불러올 수 없습니다.')});
