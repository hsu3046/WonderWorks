// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Each scene retains its own audio clock, rendering and seek handlers.
const work=document.body.dataset.wwWork;
const find=selector=>document.querySelector(selector);
const film=find('video#film');
const studio=['abduction','last-train','koenji'].includes(work);
const adapters={
 canopy:['#canopy-time','canvas','#sound'],
 watershed:['#time','#toggle','#music'],
 christmas:['#progress','#play','#sound'],
 kyoto:['#seek','#play','#volume'],
};
const config=studio?['#controls input[type=range]','#controls button:first-child','#controls button:last-child']:adapters[work];
function mount(){
 if(document.body.dataset.wwMode==='recording')return;
 const [track,play,audio]=config?.map(find)??[];
 if(!film&&(!track||!play||!audio||!track.max||
   studio&&document.body.dataset.state!=='ready'||
   work==='kyoto'&&find('#transport').hidden||
   work==='watershed'&&find('nav').hidden||
   work==='canopy'&&!play.hasAttribute('aria-pressed')))return;
 observer.disconnect();
 const host=document.createElement('div');
 host.id='ww-player';
 if(film){
   film.controls=false;
   const box=document.createElement('div');
   box.style.position='relative';
   film.before(box);box.append(film,host);
 }else{
   track.style.display='none';
   if(work!=='canopy')play.style.display='none';
   audio.style.display='none';
   (find('#stage')?.tagName==='MAIN'?find('#stage'):document.body).append(host);
 }
 document.body.classList.add('ww-has-player');
 const root=host.attachShadow({mode:'open'});
 const icon=path=>'<svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="currentColor"><path d="'+path+'"/></svg>';
 const triangle=icon('M6 4v16l14-8z'),pause=icon('M5 4h5v16H5zM14 4h5v16h-5z');
 root.innerHTML=`<style>
 :host{position:${film?'absolute':'fixed'};inset:0;z-index:80;pointer-events:none;color:white;font:13px/1.2 system-ui;letter-spacing:normal;text-transform:none}
 button,input{pointer-events:auto;cursor:pointer}
 button{display:flex;align-items:center;justify-content:center;gap:7px;border:0;background:none;color:inherit;font:inherit;min-width:40px;height:40px;border-radius:30px}
 button:hover{background:#ffffff26}
 button:focus-visible,input:focus-visible{outline:2px solid #ffbc76}
 .start,.toggle{color:#211913;background:#fff6ea;box-shadow:0 3px 18px #0003}
 .start:hover,.toggle:hover{background:#ffcf9f}
 .start{position:absolute;top:60%;left:50%;transform:translate(-50%,-50%);font-size:15px;font-weight:600;padding:0 22px;height:50px;white-space:nowrap}
 .bar{position:absolute;inset:auto 0 0;padding:48px 4% max(16px,env(safe-area-inset-bottom));background:linear-gradient(transparent,#080709df);transition:opacity .25s}
 .row{display:grid;grid-template-columns:1fr auto 1fr;align-items:center}
 .group{display:flex;align-items:center;gap:10px}
 .toggle{width:52px;height:52px}
 .sound{position:absolute;top:max(12px,env(safe-area-inset-top));right:72px;text-shadow:0 1px 6px #000;filter:drop-shadow(0 1px 4px #0008)}
 .full{justify-self:end;margin-right:${film?0:48}px}
 input{width:100%;height:32px;margin:0 0 5px;appearance:none;background:transparent;accent-color:#fff5e9}
 input::-webkit-slider-runnable-track{height:3px;background:linear-gradient(to right,#fff5e9 var(--played),#ffffff55 var(--played))}
 input::-webkit-slider-thumb{appearance:none;width:12px;height:12px;background:#fff5e9;border-radius:50%;margin-top:-4.5px}
 input::-moz-range-track{height:3px;background:#ffffff66}
 input::-moz-range-progress{background:#fff5e9}
 output{font-variant-numeric:tabular-nums;white-space:nowrap}
 [hidden]{display:none}
 :host(.idle) :is(.bar,.sound){opacity:0;visibility:hidden}
 @media(max-width:620px),(max-height:500px){.group{gap:0}.toggle{width:42px;height:42px}.bar{padding-bottom:6px}.sound span{display:none}output{font-size:11px}}
 </style>
 <button class="start">${triangle}${matchMedia('(pointer:coarse)').matches?'Tap':'Click'} to start</button>
 <button class="sound"></button>
 <div class="bar" hidden><input type="range" min="0" step=".01" aria-label="Playback position">
 <div class="row"><output></output><div class="group">
 <button class="prev" aria-label="Previous frame">${icon('M5 5h2v14H5zM19 5v14L8 12z')}</button>
 <button class="toggle"></button>
 <button class="next" aria-label="Next frame">${icon('M17 5h2v14h-2zM5 5v14l11-7z')}</button>
 </div><button class="full" aria-label="Toggle fullscreen">${icon('M3 3h7v2H5v5H3zm11 0h7v7h-2V5h-5zM3 14h2v5h5v2H3zm16 0h2v7h-7v-2h5z')}</button></div></div>`;
 const el=s=>root.querySelector(s),range=el('input'),start=el('.start'),toggle=el('.toggle'),sound=el('.sound');
 const position=()=>film?film.currentTime:track.valueAsNumber;
 const playing=()=>film?!film.paused:work==='canopy'?play.ariaPressed==='false':work==='christmas'?play.ariaPressed==='true':(play.ariaLabel||play.textContent).trim()==='Pause';
 const audible=()=>film?!film.muted:studio?/^(Mute|Sound on)$/.test(audio.textContent.trim()):work==='kyoto'?audio.ariaPressed==='false':work==='watershed'?audio.title.startsWith('Mute'):audio.ariaPressed==='true';
 const clock=t=>[Math.floor(t/60),Math.floor(t%60)].map(n=>String(n).padStart(2,'0')).join(':');
 let pendingAudio=studio&&work!=='koenji';
 let started=false,lastMove=performance.now(),lastPlay,lastAudio,resume=false;
 function show(){lastMove=performance.now();host.classList.remove('idle')}
 function update(){
   const run=playing(),on=pendingAudio||audible(),duration=film?film.duration:Number(track.max),t=position();
   if(run&&!started){started=true;start.hidden=true;el('.bar').hidden=false;show()}
   if(run!==lastPlay){lastPlay=run;toggle.innerHTML=run?pause:triangle;toggle.ariaLabel=run?'Pause':'Play'}
   if(on!==lastAudio){
     lastAudio=on;sound.ariaLabel=on?'Mute sound':'Enable sound';sound.ariaPressed=String(on);
     sound.innerHTML=icon('M3 9h4l6-5v16l-6-5H3z'+(on?'M16 7Q22 12 16 17l-1-2q4-3 0-6zM19 4Q28 12 19 20l-1-2q7-6 0-12z':'M16 8l6 6-1 2-6-6zm5 0l-6 6 1 2 6-6z'))+'<span>Sound '+(on?'on':'off')+'</span>';
   }
   if(Number.isFinite(duration)&&duration>0){
     range.max=String(duration);range.value=String(t);range.style.setProperty('--played',100*t/duration+'%');
     const label=clock(t)+' / '+clock(duration);if(el('output').value!==label)el('output').value=label;
   }
   host.classList.toggle('idle',run&&performance.now()-lastMove>2400&&!root.querySelector(':focus-visible'));
 }
 function changePlay(){
   show();
   if(pendingAudio){pendingAudio=false;if(!audible())audio.click()}
   if(film){if(film.paused)film.play().catch(()=>find('#error').hidden=false);else film.pause()}
   else play.click();
   update();
 }
 function changeSound(){if(pendingAudio)pendingAudio=false;else if(film)film.muted=!film.muted;else audio.click();show();update()}
 function seek(t){
   if(film)film.currentTime=t;
   else{track.value=String(t);track.dispatchEvent(new Event('input',{bubbles:true}))}
   update();
 }
 start.onclick=toggle.onclick=changePlay;sound.onclick=changeSound;
 if(film)film.onclick=changePlay;
 range.onpointerdown=()=>{resume=playing();if(resume)changePlay()};
 range.oninput=()=>seek(range.valueAsNumber);
 range.onchange=range.onpointerup=range.onpointercancel=()=>{if(resume&&!playing())changePlay();resume=false};
 function step(direction){
   if(playing())changePlay();
   const delta=direction/24;
   seek(Math.min(Number(range.max),Math.max(0,position()+delta)));
 }
 if(work==='christmas'){
   for(const key of ['prev','next']){
     el('.'+key).ariaLabel=key==='prev'?'Previous scene':'Next scene';
     el('.'+key).onclick=()=>find('#'+key).click();
   }
 }else{
   el('.prev').onclick=()=>step(-1);el('.next').onclick=()=>step(1);
 }
 el('.full').hidden=!document.fullscreenEnabled;
 el('.full').onclick=async()=>{
   try{if(document.fullscreenElement)await document.exitFullscreen();else await (film?film.parentElement:document.documentElement).requestFullscreen()}
   catch(error){console.warn('Fullscreen unavailable',error)}
 };
 window.addEventListener('keydown',event=>{
   if(event.altKey||event.ctrlKey||event.metaKey||find('dialog[open]'))return;
   if(event.target===host && (event.code==='Enter'||event.code==='Space'||event.code.startsWith('Arrow'))){
     event.stopImmediatePropagation();return;
   }
   if(event.target.closest('button,input,textarea,a'))return;
   const action={Space:changePlay,KeyM:changeSound,Comma:()=>step(-1),Period:()=>step(1)}[event.code];
   if(action){event.preventDefault();event.stopImmediatePropagation();if(!event.repeat)action()}
 },true);
 for(const type of ['pointermove','pointerdown','focusin'])window.addEventListener(type,show,{passive:true});
 // Scene clocks own animation. Only repaint transport state while it is visible.
 update();
 setInterval(()=>{if(!document.hidden&&(!host.classList.contains('idle')||!playing()))update()},100);
}
const observer=new MutationObserver(mount);
if(config||film){
 observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden','data-state','aria-pressed','max']});
 mount();
}
