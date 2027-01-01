// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Each scene retains its own audio clock, rendering and seek handlers.
import {attachPlayer,action,label,startText,syncButton} from './session-tools.js';
import {soundControl} from './scene-panel.js';
const work=document.body.dataset.wwWork;
const find=selector=>document.querySelector(selector);
const film=work==='gyeongbokgung'
 ? await (await import('../gyeongbokgung/player.js')).palacePlayer()
 : null;
// The real-time palace has a visitor instead of a timeline: its camera either follows the tour or walks.
const view=film && find('#palace-view');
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
 if(['last-train','abduction','canopy'].includes(work))bindLook(find('canvas'));
 const host=document.createElement('div');
 host.id='ww-player';
 const soundtrack=film ? palaceLoop(film) : null;
 if(!film){
   track.style.display='none';
   if(work!=='canopy')play.style.display='none';
   audio.style.display='none';
 }
 (find('#stage')?.tagName==='MAIN'?find('#stage'):document.body).append(host);
 document.body.classList.add('ww-has-player');
 host.lang=document.getElementById('ww-signature').lang;
 const root=host.attachShadow({mode:'open'});
 const icon=path=>'<svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="currentColor"><path d="'+path+'"/></svg>';
 const triangle=icon('M6 4v16l14-8z'),pause=icon('M5 4h5v16H5zM14 4h5v16h-5z');
 root.innerHTML=`<style>
 :host{position:fixed;inset:0;z-index:80;pointer-events:none;color:white;font:13px/1.2 system-ui;letter-spacing:normal;text-transform:none}
 button,input{pointer-events:auto;cursor:pointer}
 button{display:flex;align-items:center;justify-content:center;gap:7px;border:0;background:none;color:inherit;font:inherit;min-width:40px;height:40px;border-radius:30px}
 button:hover{background:#ffffff26}
 button:focus-visible,input:focus-visible{outline:2px solid #ffbc76}
 .toggle{color:#211913;background:#fff6ea;box-shadow:0 3px 18px #0003}
 .toggle:hover{background:#ffcf9f}
 .start{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);font:var(--ww-start-font);letter-spacing:.08em;gap:10px;padding:0 24px;height:50px;white-space:nowrap;color:#211913;background:var(--ww-start-bg);backdrop-filter:blur(10px);box-shadow:0 3px 18px #0003}
 .start:hover{background:#fff6ea}
 :host(:not(.started)) .bar>:is(input,.row){display:none}
 .bar{position:absolute;inset:auto 0 0;padding:48px 4% max(16px,env(safe-area-inset-bottom));background:linear-gradient(transparent,#080709df);transition:opacity .25s}
 .row{display:grid;grid-template-columns:1fr auto 1fr;align-items:center}
 .group{display:flex;align-items:center;gap:10px}
 .toggle{width:52px;height:52px}
 .full{justify-self:end;margin-right:0}
 input{width:100%;height:32px;margin:0 0 5px;appearance:none;background:transparent;accent-color:#fff5e9}
 input::-webkit-slider-runnable-track{height:3px;background:linear-gradient(to right,#fff5e9 var(--played),#ffffff55 var(--played))}
 input::-webkit-slider-thumb{appearance:none;width:12px;height:12px;background:#fff5e9;border-radius:50%;margin-top:-4.5px}
 input::-moz-range-track{height:3px;background:#ffffff66}
 input::-moz-range-progress{background:#fff5e9}
 output{font-variant-numeric:tabular-nums;white-space:nowrap}
 [hidden]{display:none}
 :host(.idle) .bar{opacity:0;visibility:hidden}
 @media(max-width:620px),(max-height:500px){.group{gap:0}.toggle{width:42px;height:42px}.bar{padding-bottom:6px}output{font-size:11px}}
 </style>
 <button class="start"><svg aria-hidden="true" width="12" height="14" viewBox="0 0 12 14" fill="currentColor"><path d="M0 0v14l12-7z"/></svg>${startText}</button>
 <div class="bar" hidden><input type="range" min="0" step=".01" aria-label="${label('Playback position','재생 위치','再生位置')}">
 <div class="row"><output></output><div class="group">
 <button class="prev" aria-label="${label('Previous frame','이전 프레임','前のフレーム')}">${icon('M5 5h2v14H5zM19 5v14L8 12z')}</button>
 <button class="toggle"></button>
 <button class="next" aria-label="${label('Next frame','다음 프레임','次のフレーム')}">${icon('M17 5h2v14h-2zM5 5v14l11-7z')}</button>
 </div><button class="full" aria-label="${label('Toggle fullscreen','전체 화면 전환','全画面表示を切り替える')}">${icon('M3 3h7v2H5v5H3zm11 0h7v7h-2V5h-5zM3 14h2v5h5v2H3zm16 0h2v7h-7v-2h5z')}</button></div></div>`;
 const el=s=>root.querySelector(s),range=el('input'),start=el('.start'),toggle=el('.toggle');
 // Match the scene clock so a single arrow key survives native slider rounding.
 if(studio)range.step=track.step;
 const setSound=soundControl(changeSound);
 const position=()=>film?film.currentTime:track.valueAsNumber;
 const walking=()=>Boolean(view?.dataset.exploring);
 const playing=()=>film?!film.paused&&!walking():work==='canopy'?play.ariaPressed==='false':work==='christmas'?play.ariaPressed==='true':(play.ariaLabel||play.textContent).trim()==='Pause';
 const audible=()=>film?soundtrack.enabled:studio?/^(Mute|Sound on)$/.test(audio.textContent.trim()):work==='kyoto'?audio.ariaPressed==='false':work==='watershed'?audio.title.startsWith('Mute'):audio.ariaPressed==='true';
 const clock=t=>[Math.floor(t/60),Math.floor(t%60)].map(n=>String(n).padStart(2,'0')).join(':');
 // These two scenes need an explicit audio unlock during the start gesture.
 let pendingAudio=studio&&work!=='koenji';
 let started=false,lastMove=performance.now(),lastPlay,lastAudio,resume=false;
 function show(){lastMove=performance.now();host.classList.remove('idle')}
 function update(){
   const run=playing(),on=pendingAudio||audible(),duration=film?film.duration:Number(track.max),t=position();
   if(run&&!started){started=true;host.classList.add('started');start.hidden=true;el('.bar').hidden=Boolean(view);show()}
   if(run!==lastPlay){lastPlay=run;toggle.innerHTML=run?pause:triangle;toggle.ariaLabel=run?label('Pause','일시 정지','一時停止'):label('Play','재생','再生')}
   if(on!==lastAudio){lastAudio=on;setSound(on)}
   if(Number.isFinite(duration)&&duration>0){
     range.max=String(duration);range.value=String(t);range.style.setProperty('--played',100*t/duration+'%');
     const label=clock(t)+' / '+clock(duration);if(el('output').value!==label)el('output').value=label;
   }
   host.classList.toggle('idle',!document.fullscreenElement&&run&&performance.now()-lastMove>2400&&!root.querySelector(':focus-visible'));
 }
 // The music and the people go on during a walk. The tour resumes from the moment it was left.
 let leftAt=0;
 function begin(){
   soundtrack.unlock?.();
   film.play().catch(error=>{if(error.name!=='AbortError')find('#error').hidden=false});
 }
 function changePlay(){
   show();
   if(pendingAudio){pendingAudio=false;if(!audible())audio.click()}
   if(!film)play.click();
   else if(walking()){seek(leftAt);if(film.paused)begin()}
   else if(film.paused)begin();
   else if(view)film.dispatchEvent(new Event('ww-walk'));
   else film.pause();
   update();
 }
 function changeSound(){if(pendingAudio)pendingAudio=false;else if(film)soundtrack.toggle();else audio.click();show();update()}
 function seek(t){
   if(film){
     soundtrack.stop?.();
     film.currentTime=t;
     // Keep the walk in the picture until the clock has arrived, or an old shot flashes by.
     if(walking())film.addEventListener('seeked',()=>{film.dispatchEvent(new Event('ww-return'));update()},{once:true});
   }
   else{track.value=String(t);track.dispatchEvent(new Event('input',{bubbles:true}))}
   update();
 }
 if(film)start.style.width='min(194px,calc(100vw - 32px))';
 start.onclick=toggle.onclick=changePlay;
 attachPlayer(toggle);
 if(view){
   const sky=action('bird',()=>{film.dispatchEvent(new Event('ww-bird'));view.focus({preventScroll:true})});
   const sync=()=>{
     const mode=view.dataset.exploring;
     // It comes first, so that the others keep their places when it appears.
     if(sky.hidden&&mode)sky.parentElement.prepend(sky);
     sky.hidden=!mode;
     if(mode==='bird')syncButton(sky,'walker',label('Back to the ground (V)','내려가서 걷기 (V)','地上に戻る (V)'));
     else syncButton(sky,'map-trifold',label('View from above (V)','하늘에서 보기 (V)','上空から見る (V)'));
   };
   sky.hidden=true;
   for(const event of ['ww-explore','ww-return','ww-view'])film.addEventListener(event,sync);
   sync();
 }
 const guide=find('#ww-guide');
 let resumeAfterSettings=false;
 guide.addEventListener('beforetoggle',event=>{
   if(event.newState==='open'){
     resumeAfterSettings=view?!film.paused:playing();
     if(resumeAfterSettings){if(view)film.pause();else changePlay()}
   }
 });
 guide.addEventListener('close',()=>{
   if(resumeAfterSettings&&!document.hidden){if(view)begin();else if(!playing())changePlay()}
   resumeAfterSettings=false;
   // Space belongs to the walk. Do not leave it on the settings button.
   view?.focus({preventScroll:true});
 });
 document.addEventListener('fullscreenchange',show);
 if(film){
   film.addEventListener('pause',()=>{show();update()});
   film.addEventListener('ww-explore',()=>{
     leftAt=film.currentTime;
     if(film.paused&&!guide.open)begin();
     update();
   });
   film.addEventListener('error',()=>{find('#error').hidden=false});
   window.addEventListener('pagehide',()=>film.pause());
   // A first touch on a hidden transport should only reveal it.
   let revealOnly=false;
   film.onpointerdown=event=>{
     revealOnly=event.pointerType!=='mouse'&&(host.classList.contains('idle')||document.documentElement.classList.contains('ww-full-idle'));
   };
   film.onclick=()=>{if(!revealOnly)changePlay();revealOnly=false};
   import('../gyeongbokgung/gallery.js').then(({mountArchive})=>{
     mountArchive(guide,film,time=>{seek(time);resumeAfterSettings=true;guide.close()});
     el('.bar').hidden=Boolean(view);
   }).catch(error=>console.error('Palace archive unavailable',error));
 }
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
     el('.'+key).ariaLabel=key==='prev'?label('Previous scene','이전 장면','前のシーン'):label('Next scene','다음 장면','次のシーン');
     el('.'+key).onclick=()=>find('#'+key).click();
   }
 }else{
   el('.prev').onclick=()=>step(-1);el('.next').onclick=()=>step(1);
 }
 el('.full').hidden=!document.fullscreenEnabled;
 el('.full').onclick=async()=>{
   try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
   catch(error){console.warn('Fullscreen unavailable',error)}
 };
 window.addEventListener('keydown',event=>{
   if(event.altKey||event.ctrlKey||event.metaKey||find('dialog[open]'))return;
   if(event.target===host && (event.code==='Enter'||event.code==='Space'||(event.code.startsWith('Arrow') && (!film || event.composedPath()[0].matches('input'))))){
     event.stopImmediatePropagation();return;
   }
   if(event.target.closest('button,input,textarea,a'))return;
   const action={Space:changePlay,KeyM:changeSound,...(!view&&{Comma:()=>step(-1),Period:()=>step(1)}),...(walking()&&{KeyR:changePlay})}[event.code];
   if(action){event.preventDefault();event.stopImmediatePropagation();if(!event.repeat)action()}
 },true);
 for(const type of ['pointermove','pointerdown','focusin'])window.addEventListener(type,show,{passive:true});
 // Scene clocks own animation. Only repaint transport state while it is visible.
 update();
 setInterval(()=>{
   if(document.hidden)return;
   if(!host.classList.contains('idle')||!playing()||lastAudio!==(pendingAudio||audible()))update();
 },100);
}
const observer=new MutationObserver(mount);
if(config||film){
 observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden','data-state','aria-pressed','max']});
 mount();
}

// Keep the WAV running across loop seeks. The media clock pauses instantly,
// while its independent Web Audio voice finishes a short fade.
function palaceLoop(media){
 let context,buffer,voice,origin=0,enabled=true,native=!window.AudioContext;
 const view=find('#palace-view');
 const url=media instanceof HTMLAudioElement ? media.src : new URL('Soundtrack.wav',media.src);
 const score=fetch(url).then(response=>{
   if(!response.ok)throw Error('Soundtrack unavailable');
   return response.arrayBuffer();
 }).catch(error=>{useNative(error);return null});
 function useNative(error){
   console.warn('Using native palace audio',error);
   native=true;
   media.muted=!enabled;
   stop();
 }
 function stop(){
   if(!voice)return;
   const {source,gain}=voice;
   voice=null;
   const now=context.currentTime;
   // Retarget the current level even if paused midway through the attack.
   gain.setTargetAtTime(0,now,.09);
   source.stop(now+.55);
 }
 function sync(){
   if(native||!enabled||media.paused||media.ended){stop();return}
   if(!buffer||context.state!=='running'||media.seeking||media.readyState<3)return;
   const now=context.currentTime;
   if(voice){
     // Expensive camera moves can delay the media clock. During exploration
     // keep the live mix intact. Explicit seeks, mute and pause call stop().
     if(view?.dataset.exploring)return;
     const drift=Math.abs((now-origin)%buffer.duration-media.currentTime);
     if(Math.min(drift,Math.abs(buffer.duration-drift))<.15)return;
     stop();
   }
   const source=context.createBufferSource();
   source.buffer=buffer;
   source.loop=true;
   const level=context.createGain();
   level.gain.setValueAtTime(0,now);
   level.gain.setTargetAtTime(1,now,.14);
   source.connect(level).connect(context.destination);
   source.onended=()=>{source.disconnect();level.disconnect()};
   voice={source,gain:level.gain};
   origin=now-media.currentTime;
   source.start(now,media.currentTime%buffer.duration);
   media.dispatchEvent(new CustomEvent('ww-palace-mix',{detail:{source,output:level,origin}}));
 }
 function unlock(){
   if(!enabled||native)return;
   if(!context){
     try{context=new AudioContext()}
     catch(error){useNative(error);return}
     media.muted=true;
     score.then(async bytes=>{
       if(!bytes)return;
       buffer=await context.decodeAudioData(bytes);
       sync();
     }).catch(useNative);
   }
   context.resume().then(sync).catch(useNative);
 }
 // A brief wait during the automatic loop seek must not cut the score.
 let stall;
 media.addEventListener('waiting',()=>{
   clearTimeout(stall);
   stall=setTimeout(()=>{if(media.readyState<3)stop()},250);
 });
 media.addEventListener('playing',()=>clearTimeout(stall));
 media.addEventListener('pause',stop);
 for(const event of ['playing','seeked','timeupdate'])media.addEventListener(event,sync);
 media.addEventListener('error',()=>{stop();find('#error').hidden=false});
 window.addEventListener('pagehide',()=>{media.pause();stop()});
 if(media instanceof HTMLVideoElement)bridgeLoop(media);
 return {get enabled(){return enabled},unlock,stop,toggle(){
   enabled=!enabled;
   if(enabled)unlock();
   media.muted=!enabled||!native;
   sync();
 }};
}

function bridgeLoop(video){
 // Finish the film's existing dissolve on the exact opening frame.
 function bridge(){
   if(video.currentTime>.1||!video.requestVideoFrameCallback)return;
   const still=document.createElement('canvas');
   still.width=video.videoWidth;still.height=video.videoHeight;
   still.setAttribute('aria-hidden','true');
   still.getContext('2d').drawImage(video,0,0);
   video.after(still);
   function blend(_,frame){
     const t=Math.max(0,Math.min(1,1-(video.duration-frame.mediaTime-1/24)/.25));
     still.style.opacity=String(t*t*(3-2*t));
     video.requestVideoFrameCallback(blend);
   }
   video.requestVideoFrameCallback(blend);
 }
 if(video.readyState>=2)bridge();
 else video.addEventListener('loadeddata',bridge,{once:true});
}

// Keep pointer capture on the WebGL canvas, separate from the timeline and audio.
function bindLook(canvas){
 const [horizontal,vertical]=work==='canopy'?[.16,.10]:work==='abduction'?[.21,.13]:[.25,.15];
 const limit=n=>Math.max(-1,Math.min(1,n));
 let x=0,y=0,drag=null,moved=false;
 function aim(u,v){
   x=limit(u);y=limit(v);
   canvas.dispatchEvent(new CustomEvent('ww-look',{detail:{yaw:x*horizontal,pitch:y*vertical}}));
 }
 canvas.style.touchAction='none';
 canvas.style.cursor='grab';
 canvas.ariaLabel=label('Drag to look around · R to recenter · Space to pause or play','드래그로 둘러보기 · R로 정면 보기 · 스페이스 바로 재생 또는 일시 정지','ドラッグで見回す · Rで正面に戻る · スペースキーで再生・一時停止');
 canvas.addEventListener('pointerdown',e=>{
   if(!e.isPrimary||e.button!==0||drag)return;
   drag={id:e.pointerId,left:e.clientX,top:e.clientY,x,y};
   moved=false;
   canvas.setPointerCapture(e.pointerId);
   canvas.style.cursor='grabbing';
 });
 canvas.addEventListener('pointermove',e=>{
   if(e.pointerId!==drag?.id)return;
   const dx=e.clientX-drag.left,dy=e.clientY-drag.top;
   if(!moved&&Math.hypot(dx,dy)<4)return;
   moved=true;
   aim(drag.x+dx*2.8/canvas.clientWidth,drag.y-dy*2.8/canvas.clientHeight);
 });
 canvas.addEventListener('lostpointercapture',()=>{drag=null;canvas.style.cursor='grab'});
 // A drag must not activate Canopy's click-to-pause action or suppress keyboard play.
 canvas.addEventListener('click',e=>{
   if(moved&&e.detail){e.stopImmediatePropagation();moved=false}
 },true);
 window.addEventListener('keydown',e=>{
   if(e.code!=='KeyR'||e.altKey||e.metaKey||e.ctrlKey||e.target.closest('input,textarea'))return;
   e.stopImmediatePropagation();
   aim(0,0);
 },true);
}
