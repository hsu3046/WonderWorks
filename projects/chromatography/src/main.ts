// SPDX-License-Identifier: GPL-3.0-only · © 2026 AIB Inc.
import { createCue } from '../runtime/sound';
import './style.css';
import {createDraft,type Draft} from '../runtime/draft';
import {openInkTests} from './testViewer.ts';
import {Desk,initial,validateDraft} from './desk.ts';
import {inks} from './catalog.ts';
import {Drop,fallHeight} from './drop.ts';
import {Press,WIDTH,HEIGHT,HZ,type Dab} from './engine.ts';
import {clamp,Stroke,tools,tip,type Point} from './brush.ts';
import {mixOf,opening,Pad,validPage,type Fill} from './pad.ts';
import {layout,q,on,pressed,label} from './layout.ts';
import {drying,instantRate,type DryingRate} from './drying.ts';
import {icon} from './icons.ts';
import type {Writing} from './lettering.ts';
import {shapePointer} from './pointers.ts';
import type {Plate} from './studies.ts';

layout();
const canvas=q<HTMLCanvasElement>('#art'),root=q('#scene'),loading=q('#loading');
const notice=q('#notice'),panel=q('#desk'),cursor=q('#cursor');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let timer=0;
function message(text:string){
  notice.textContent=text;notice.hidden=false;
  clearTimeout(timer);timer=window.setTimeout(()=>notice.hidden=true,2600);
}

function recording(error?:unknown){
  if(error)console.warn('Live rendering is unavailable.',error);
  loading.hidden=true;root.className='recording';root.dataset.wwMode='recording';
  document.body.dataset.wwMode='recording';
  document.querySelector<HTMLDialogElement>('dialog[open]')?.close();
  root.inert=false;
  const film=q('#film');
  root.replaceChildren(film);film.hidden=false;
  const tests=document.createElement('button');
  tests.id='recorded-tests';tests.type='button';tests.textContent='Browse ink tests';
  tests.setAttribute('aria-haspopup','dialog');
  tests.onclick=()=>{q<HTMLVideoElement>('video',film).pause();openInkTests()};
  film.insertBefore(tests,q('#retry'));
  on('retry',()=>{
    const url=new URL(location.href);url.searchParams.delete('renderer');
    location.replace(url.href);
  });
}

type Mode='paint'|'pan';
type Contact={stroke:Stroke;fill:Fill;time:number};
async function studio(){
  if(new URLSearchParams(location.search).get('renderer')==='recording'){recording();return;}
  const press=new Press(canvas);
  const events=new AbortController(), options={signal:events.signal};
  let desk:Desk;
  let busy=true,away=false,dirty=true,disposed=false,raf=0,last=0,stepTime=0,frame=0;
  const minScale=.25,maxScale=5;
  let focus=false,back=false,scale=1,zoom=1,cx=.5,cy=.5;
  let mode:Mode='paint',drag:{id:number;x:number;y:number;cx:number;cy:number}|null=null;
  let seed=72;
  let keyX=WIDTH/2,keyY=HEIGHT/2;
  let activeTime=0,epoch=0,glintTimer=0;
  const lampStart=Math.random()*117;
  const touches=new Map<number,Contact>();
  const drops=new Map<Drop,Fill>();
  const draft:Draft<ReturnType<typeof validateDraft>>=createDraft({work:'chromatography',read:()=>{
      // Keep the preceding recoverable page if a very long session exceeds
      // the replay budget. The current page remains available for PNG export.
      if(!validPage(pad.page))throw Error('Page exceeds local replay budget');
      return {settings:state,page:pad.page};
    },
    validate:validateDraft,onError:()=>message('This browser couldn’t save your work. Save a PNG to keep a copy.'),delay:700});
  const saved=draft.load(),state=saved?.settings??initial();
  const pad=new Pad(press,saved?.page??opening());
  const openDialog=()=>!!document.querySelector('dialog[open],#ww-guide[open]');
  // A picker covers the sheet but does not stop the ink drying underneath.
  const running=()=>!disposed&&!away&&!document.hidden&&!busy;
  const moving=()=>pad.wet||drops.size>0||touches.size>0;
  const now=()=>activeTime+(epoch?(performance.now()-epoch)*.001:0);
  const history=()=>{
    q<HTMLButtonElement>('#undo').disabled=!pad.canUndo;
    q<HTMLButtonElement>('#redo').disabled=!pad.canRedo;
  };
  function clock(){
    history();
    const el=q('#phase');
    el.dataset.phase=pad.wet?'wet':drops.size?'flight':'dry';
    q('span',el).textContent=drops.size&&!pad.wet?'Falling':pad.wet?'Wet':'Dry';
    const current=drying.findIndex(d=>d.rate===state.speed);
    for(const {rate} of drying)pressed(q('[data-speed="'+rate+'"]'),rate===state.speed);
    const speedIcon=q('#speed-step i');
    if(speedIcon.dataset.glyph!==drying[current].glyph){
      speedIcon.dataset.glyph=drying[current].glyph;
      speedIcon.innerHTML=icon(drying[current].glyph,18);
    }
    q('#speed-step span').textContent=drying[current].name;
    label(q('#speed-step'),'Choose drying speed · '+drying[current].name);
  }
  function supply(c:Contact,marks:Dab[],ms:number){
    if(!c.stroke.dropper){pad.put(c.fill,marks);return;}
    for(const mark of marks){
      if(mark.length!==13)throw Error('Invalid drop');
      const drop=new Drop(mark,mixOf(c.fill),ms*.001);
      if(!reduced.matches)drops.set(drop,c.fill);
      else {pad.put(c.fill,drop.take(Infinity));ink(true);}
    }
  }
  function land(ms=Infinity){
    if(!drops.size)return;
    const wet=pad.wet;
    for(const [drop,fill] of drops){
      const landed=drop.landed;
      pad.put(fill,drop.take(ms*.001));
      if(!landed&&drop.landed)ink(true);
      if(drop.complete){drops.delete(drop);draft.save();}
    }
    dirty=true;
    if(wet!==pad.wet)clock();
  }
  function applying(){
    // An airborne drop has not touched the sheet. A held pipette may
    // refill while the preceding drop finishes drying.
    for(const c of touches.values())if(!c.stroke.dropper)return true;
    for(const d of drops.keys())if(d.landed)return true;
    return false;
  }
  const gleaming=()=>press.hasShimmer&&!reduced.matches&&!openDialog();
  function schedule(){
    if(raf||!running())return;
    if(dirty||moving()){
      clearTimeout(glintTimer);glintTimer=0;
      raf=requestAnimationFrame(draw);
    }else if(!glintTimer&&gleaming()){
      // A dry sheet only needs the light pass, at about 20 frames per second.
      glintTimer=window.setTimeout(()=>{
        glintTimer=0;
        if(!raf&&running()&&gleaming())raf=requestAnimationFrame(draw);
      },42);
    }
  }
  function refresh(save=false){
    dirty=true;
    press.ruling=state.ruling;press.back=back;
    press.view(back?1-cx:cx,cy,zoom);
    schedule();
    if(save)draft.save();
  }
  function draw(t:number){
    raf=0;
    if(!running())return;
    const elapsed=last?Math.min(.1,Math.max(0,(t-last)/1000)):0;
    last=t;
    if(moving()){
      stepTime+=elapsed;
      while(stepTime>=1/HZ){
        stepTime-=1/HZ;
        const tick=t-stepTime*1000;
        for(const c of touches.values()){
          if(tick<=c.time)continue;
          if(!c.stroke.mouse&&!c.stroke.dropper&&tick-c.time<=95)continue;
          if(c.stroke.dropper&&reduced.matches)continue;
          const marks=c.stroke.hold(1/HZ);
          if(marks.length){supply(c,marks,tick);dirty=true;}
        }
        land(tick);
        const finished=pad.move(state.speed,state.speed===instantRate&&applying());
        dirty=true;
        if(finished){clock();draft.save()}
        else if(state.speed!==instantRate&&++frame%20===0&&pad.wet&&!touches.size&&!drops.size&&press.checkDry()){
          pad.dry();clock();draft.save();break;
        }
      }
    }
    // A rapid release still completes its flight. Rendering the transient
    // between solver ticks keeps the acceleration smooth on high-Hz screens.
    if(drops.size)land(t);
    const gleam=gleaming();
    if(dirty){
      press.draw(drops.keys(),t*.001,gleam?lampStart+now():undefined);
      dirty=false;
    }else if(gleam&&!moving())press.glint(lampStart+now());
    if(!moving()){last=0;stepTime=0;}
    schedule();
  }
  function sync(){
    activeTime=now();epoch=running()?performance.now():0;
    cancelAnimationFrame(raf);clearTimeout(glintTimer);glintTimer=0;raf=0;last=0;stepTime=0;
    if(!running()||openDialog())endAll();
    if(!running()||reduced.matches)land();
    clock();refresh();
  }
  function setZoom(value:number,x=cx,y=cy){
    // Below 100% shrink the sheet itself so the margins never receive ink.
    scale=clamp(value,minScale,maxScale);
    zoom=Math.max(1,scale);
    q('#leaf').style.inset=Math.max(0,(1-scale)*50)+'%';
    const bound=.5/zoom;
    cx=clamp(x,bound,1-bound);cy=clamp(y,bound,1-bound);
    q<HTMLButtonElement>('#zoom').disabled=zoom===1;
    q('#zoom').textContent=Math.round(scale*100)+'%';
    root.classList.toggle('zoomed',zoom>1);
    q<HTMLButtonElement>('#minus').disabled=scale===minScale;
    q<HTMLButtonElement>('#plus').disabled=scale===maxScale;
    if(zoom===1&&mode==='pan')pickMode('paint');
    refresh();
  }
  function pickMode(next:Mode){
    endAll();mode=next;
    q('#zoom').setAttribute('aria-pressed',String(mode==='pan'));
    canvas.dataset.mode=mode;root.dataset.mode=mode;
    cursor.hidden=true;
  }
  function flip(){
    if(busy)return;
    endAll();back=!back;
    if(back&&mode!=='pan')pickMode('paint');
    desk.paper();refresh();
  }
  function resize(){
    const box=q('#page-frame');
    const maxW=box.clientWidth,maxH=box.clientHeight;
    if(!maxW||!maxH)return;
    // Match the framebuffer to the visible paper, keeping the simulation and export independent.
    const dpr=Math.min(2.7,Math.max(1.35,devicePixelRatio),Math.sqrt(3600000/(maxW*maxH)));
    press.resize(Math.round(maxW*dpr),Math.round(maxH*dpr));
    refresh();
  }
  function expand(){
    focus=!focus;
    root.classList.toggle('focused',focus);
    q('#focus').innerHTML=icon(focus?'shrink':'focus');
    label(q('#focus'),focus?'Show tools (Esc)':'Hide tools (F)');
    canvas.focus({preventScroll:true});resize();
  }
  function edit(fn:()=>Promise<void>,showProgress=true){
    if(busy)return;
    endAll();land();busy=true;sync();root.inert=true;
    const status=q('#page-status');
    const show=showProgress?window.setTimeout(()=>status.hidden=false,180):0;
    void fn().then(()=>{
      desk.paper();history();draft.save();
    }).catch(error=>{
      console.error(error);message('Couldn’t redraw the page. Save your work and reopen the studio.');
    }).finally(()=>{
      clearTimeout(show);status.hidden=true;busy=false;root.inert=false;sync();
    });
  }
  function sheet(plate:Plate,other='yama'){
    if(busy)return;
    // A new study starts face up. Changing just the stock or undoing that
    // change keeps the same side, crop and zoom for a direct comparison.
    back=false;pickMode('paint');setZoom(1);
    edit(()=>pad.start(plate,state.fill,other));
  }
  function setSpeed(rate:DryingRate){
    if(busy)return;
    // Fix the current wash as soon as this mode is chosen. Leave any
    // airborne drop and unfinished contact patch on their own clock.
    if(rate===instantRate&&pad.wet&&!applying()){
      if(state.speed!==instantRate)checkpoint(state.speed);
      pad.dry();
    }
    state.speed=rate;clock();refresh(true);
  }
  function recall(forward:boolean){
    edit(async()=>{state.speed=await pad.recall(forward,state.speed)});
  }
  function archiveAt(p:Point){
    const col=Math.floor((p.x-47)/158),row=Math.floor((p.y-49)/129);
    return col>=0&&col<7&&row>=0&&row<6?inks[col+7*row]:null;
  }
  function checkpoint(speed?:DryingRate){
    // Overlapping clicks keep independent flight times and undo entries.
    pad.begin(Array.from(drops,([drop,fill])=>({fill,marks:drop.remaining()})),speed);
  }
  function begin(id:number,p:Point,mouse=false){
    if(!running()||openDialog()||back)return;
    if(pad.page.plate==='archive'){
      const ink=archiveAt(p);
      if(ink){
        desk.choose(ink.id);
        q('#key').textContent=ink.maker+'  ·  '+ink.name;
        message(ink.name+' selected. Try it on a new sheet.');
      }
      return;
    }
    if(!touches.size)checkpoint();
    const fill=desk.fill(now()),stroke=new Stroke(desk.setup,mixOf(fill),++seed,mouse);
    const wasWet=pad.wet;
    const contact={stroke,fill,time:performance.now()};
    touches.set(id,contact);
    if(!stroke.dropper)ink(false);
    supply(contact,stroke.move(p),contact.time);
    if(!wasWet)frame=0;
    clock();refresh(true);
  }
  function move(id:number,p:Point){
    const c=touches.get(id);if(!c)return;
    if(!c.stroke.mouse&&!c.stroke.dropper)c.time=performance.now();
    const marks=c.stroke.move(p);
    if(marks.length){pad.put(c.fill,marks);refresh();}
  }
  function end(id:number){
    const c=touches.get(id);
    if(c){
      // Motion and dwell have already metered the whole stroke. Lifting adds no ink.
      touches.delete(id);
      if(!touches.size){cursor.classList.remove('writing');cursor.style.setProperty('--pressure','0')}
      refresh(true);
    }
    if(drag?.id===id){
      drag=null;canvas.classList.remove('grabbing');
    }
  }
  function endAll(){
    for(const id of touches.keys())end(id);
    if(drag)end(drag.id);
    cursor.hidden=true;
  }
  function coords(e:PointerEvent,rect=canvas.getBoundingClientRect()):Point{
    return {
      x:clamp(cx+((e.clientX-rect.left)/rect.width-.5)/zoom,-.18,1.18)*WIDTH,
      y:clamp(cy+((e.clientY-rect.top)/rect.height-.5)/zoom,-.18,1.18)*HEIGHT,
      p:e.pointerType==='pen'?clamp(e.pressure,.04,1):.5,t:e.timeStamp,
      tiltX:e.pointerType==='pen'?e.tiltX:undefined,tiltY:e.pointerType==='pen'?e.tiltY:undefined,
    };
  }
  function cursorAt(p:Point,height=canvas.clientHeight,down=touches.size>0){
    const x=((p.x/WIDTH-cx)*zoom+.5),y=((p.y/HEIGHT-cy)*zoom+.5);
    cursor.style.left=(x*100)+'%';cursor.style.top=(y*100)+'%';
    const setup=desk.setup,radius=tip(setup);
    shapePointer(cursor,setup,height/HEIGHT*zoom,p.p,down);
    if(setup.tool==='drop')cursor.style.setProperty('--height',(fallHeight+1.14*clamp(4+.239*radius,6,26))*(height/HEIGHT)*zoom+'px');
    if(setup.tool==='water')cursor.style.width=(radius*200*zoom/WIDTH)+'%';
    else cursor.style.removeProperty('width');
    cursor.hidden=mode!=='paint'||!!drag||back||busy||pad.page.plate==='archive';
    if(pad.page.plate==='archive'&&!back&&mode==='paint'){
      const ink=archiveAt(p);
      q('#key').textContent=ink?ink.maker+'  ·  '+ink.name:'Select a swatch to use its ink';
    }
  }
  canvas.addEventListener('pointerdown',e=>{
    if(!running()||openDialog()||e.button!==0&&e.button!==1)return;
    e.preventDefault();
    canvas.focus({preventScroll:true});
    const p=coords(e);
    if(back&&mode!=='pan'){message('Turn the sheet over to draw on the front.');return;}
    canvas.setPointerCapture(e.pointerId);
    if(mode!=='paint'||(zoom>1&&e.button===1)){
      if(drag)return;
      cursor.hidden=true;
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,cx,cy};
      canvas.classList.add('grabbing');
    }else if(e.button===0){
      keyX=clamp(p.x,0,WIDTH);keyY=clamp(p.y,0,HEIGHT);
      if(e.pointerType!=='touch')cursorAt(p,canvas.clientHeight,true);
      else cursor.hidden=true;
      begin(e.pointerId,p,e.pointerType==='mouse');
    }
  },options);
  canvas.addEventListener('pointermove',e=>{
    if(!running()||openDialog())return;
    const rect=canvas.getBoundingClientRect(),p=coords(e,rect);
    if(drag?.id===e.pointerId){
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      setZoom(zoom,drag.cx-(back?-1:1)*dx/rect.width/zoom,drag.cy-dy/rect.height/zoom);
    }else if(touches.has(e.pointerId)){
      const events=e.getCoalescedEvents?.();
      if(events?.length)for(const c of events)move(e.pointerId,coords(c,rect));
      else move(e.pointerId,p);
    }
    if(e.pointerType!=='touch')cursorAt(p,rect.height);
  },options);
  canvas.addEventListener('pointerleave',()=>cursor.hidden=true,options);
  canvas.addEventListener('pointerup',e=>{
    if(touches.has(e.pointerId))move(e.pointerId,coords(e));
    end(e.pointerId);
  },options);
  for(const name of ['pointercancel','lostpointercapture'] as const)canvas.addEventListener(name,e=>end(e.pointerId),options);
  q('#page-frame').addEventListener('wheel',e=>{
    if(busy||e.ctrlKey||touches.size)return;
    e.preventDefault();
    const r=q('#page-frame').getBoundingClientRect();
    const next=clamp(scale*Math.exp(-e.deltaY*.0022),minScale,maxScale);
    const dx=(e.clientX-r.left)/r.width-.5,dy=(e.clientY-r.top)/r.height-.5;
    const shift=1/zoom-1/Math.max(1,next);
    setZoom(next,cx+(back?-1:1)*dx*shift,cy+dy*shift);
    if(!cursor.hidden)cursorAt({x:(cx+dx/scale)*WIDTH,y:(cy+dy/scale)*HEIGHT,p:.5,t:e.timeStamp},canvas.clientHeight);
  },{signal:events.signal,passive:false});
  function write({marks,times,duration}:Writing,fresh:boolean){
    if(busy)return;
    endAll();land();
    const fill=desk.fill(now());
    // Reserve room for the animation and its drying ticks before editing a draft.
    const commands=fresh?[]:pad.page.commands;
    if(!validPage({...pad.page,commands:[...commands,{marks,fill},{wait:Math.ceil(duration*HZ)+5,speed:state.speed}]})
      ||commands.length>19500){
      message('This sheet is full. Try a shorter message or a new sheet.');return;
    }
    back=false;pickMode('paint');setZoom(1);
    edit(async()=>{
      if(fresh)await pad.start('blank',fill,'yama');else checkpoint();
      desk.paper();
      const pen={...desk.setup,tool:'nib' as const,nib:2.5,size:48};
      let index=0,elapsed=0,lastTime=performance.now(),ticks=0;
      try{
        while(index<marks.length){
          const time=await new Promise<number>(resolve=>requestAnimationFrame(resolve));
          if(disposed)return;
          elapsed=reduced.matches?duration:Math.min(duration,elapsed+Math.min(100,time-lastTime)/1000);
          lastTime=time;
          const from=index;
          while(index<marks.length&&(elapsed>=duration||times[index]<=elapsed))index++;
          if(index>from)pad.put(fill,marks.slice(from,index));
          if(index&&!reduced.matches){
            let [x,y]=marks[index-1];
            // Travel between strokes with the pen raised, leaving the paper untouched.
            const lifting=index<marks.length&&times[index]-times[index-1]>.006;
            if(lifting){
              const progress=clamp((elapsed-times[index-1])/(times[index]-times[index-1]));
              x+=(marks[index][0]-x)*progress;
              y+=(marks[index][1]-y)*progress-10*Math.sin(Math.PI*progress);
            }
            cursor.style.left=x/WIDTH*100+'%';cursor.style.top=y/HEIGHT*100+'%';
            cursor.style.removeProperty('width');
            shapePointer(cursor,pen,canvas.clientHeight/HEIGHT,.5,!lifting);
            cursor.hidden=reduced.matches;
          }
          if(!reduced.matches)while(ticks<Math.floor(elapsed*HZ)){
            pad.move(state.speed,true);ticks++;
          }
          press.draw();clock();
        }
      }finally{cursor.hidden=true;cursor.classList.remove('writing')}
    },false);
  }
  desk=new Desk(state,{
    now,write,tool:()=>{if(back)flip();pickMode('paint')},change:()=>refresh(true),isBack:()=>back,page:()=>pad.page,
    stock:i=>edit(()=>pad.stock(i)),message,flip,sheet,visibility:sync
  });
  const ink = createCue<boolean>('#save', (mix, drop) => {
    if (!drop) {
      mix.burst({hz:3400, to:740, level:.24, length:.24});
      return;
    }
    // A wet impact followed by a rising bubble and a smaller satellite drop.
    const hz = 460 + Math.random() * 100;
    mix.burst({hz:1750, to:490, q:.65, attack:.001, level:.37, length:.11});
    mix.strike({hz, to:hz * 5, attack:.003, level:.20, length:.16, delay:.005});
    mix.strike({hz:hz * 2.25, to:hz * 6, attack:.002, level:.065, length:.085, delay:.045});
  });
  for(const {rate} of drying)q('[data-speed="'+rate+'"]').onclick=()=>setSpeed(rate);
  on('speed-step',()=>desk.chooseSpeed(setSpeed));
  on('undo',()=>recall(false));on('redo',()=>recall(true));
  on('focus',expand);
  function togglePan(){
    if(zoom===1||busy)return;
    pickMode(mode==='pan'?'paint':'pan');
    if(mode==='pan')message('Drag to move the sheet.');
  }
  on('zoom',togglePan);
  on('minus',()=>setZoom(scale>1?Math.max(1,scale/1.4):scale-.25));
  on('plus',()=>setZoom(scale<1?Math.min(1,scale+.25):scale*1.4));
  on('save',async()=>{
    if(busy)return;
    // Snapshot just the sheet. Exporting must not force a bead out of the air.
    const save=q<HTMLButtonElement>('#save');
    save.disabled=true;
    try{
      const blob=await press.png(),url=URL.createObjectURL(blob),a=document.createElement('a');
      a.href=url;a.download='Ink-Flow-Simulator-'+pad.page.plate+(back?'-back':'')+'.png';a.click();
      setTimeout(()=>URL.revokeObjectURL(url),60000);
      message('PNG  ·  3600 × 2700');
    }catch(error){console.error(error);message('Couldn’t save the PNG. Please try again.')}
    finally{save.disabled=false;}
  });
  window.addEventListener('keydown',e=>{
    if(!running()||openDialog()||e.altKey||e.target instanceof HTMLInputElement)return;
    const key=e.key.toLowerCase();
    if(e.ctrlKey||e.metaKey){
      if(key==='z'){e.preventDefault();if(e.shiftKey?pad.canRedo:pad.canUndo)recall(e.shiftKey)}
      else if(key==='s'){e.preventDefault();q('#save').click();}
      return;
    }
    if(key==='escape'){
      if(mode!=='paint')pickMode('paint');else if(focus)expand();else if(back)flip();else setZoom(1);
      return;
    }
    if(key==='p'&&zoom>1&&!e.repeat){
      togglePan();
      return;
    }
    if(key==='f'&&!e.repeat){expand();return;}
    if(/^[1-4]$/.test(key))desk.tool(tools[Number(key)-1]);
    if(e.target!==canvas)return;
    const amount=(e.shiftKey?22:6)/zoom;
    if(key==='enter'||key.startsWith('arrow')){
      e.preventDefault();
      keyX=clamp(keyX+(key==='arrowright'?amount:key==='arrowleft'?-amount:0),0,WIDTH);
      keyY=clamp(keyY+(key==='arrowdown'?amount:key==='arrowup'?-amount:0),0,HEIGHT);
      const p={x:keyX,y:keyY,p:.5,t:performance.now()};
      if(mode==='pan')setZoom(zoom,keyX/WIDTH,keyY/HEIGHT);
      else{
        cursorAt(p,canvas.clientHeight,key==='enter'||touches.has(-1));
        if(key==='enter'&&!e.repeat)begin(-1,p);else move(-1,p);
      }
    }
  },options);
  window.addEventListener('keyup',e=>{if(e.key==='Enter')end(-1)},options);
  canvas.addEventListener('blur',()=>end(-1),options);
  window.addEventListener('blur',endAll,options);
  // Queue the last wet tick before the runtime flushes a pending draft.
  document.addEventListener('visibilitychange',()=>{
    sync();
    if(document.hidden)draft.save();
  },{...options,capture:true});
  document.addEventListener('study-visibility',sync,options);
  reduced.addEventListener('change',sync,options);
  window.addEventListener('pagehide',()=>{away=true;sync();draft.save()},{...options,capture:true});
  window.addEventListener('pageshow',()=>{away=false;sync()},options);
  const observer=new ResizeObserver(resize);observer.observe(q('#page-frame'));
  const guide=new MutationObserver(sync);guide.observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']});
  function dispose(){
    disposed=true;events.abort();observer.disconnect();guide.disconnect();cancelAnimationFrame(raf);clearTimeout(glintTimer);press.dispose();
  }
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault();draft.save();dispose();recording();
  },options);
  if(import.meta.hot)import.meta.hot.dispose(dispose);
  root.inert=true;pickMode('paint');resize();setZoom(1);
  await press.prepare();await pad.replay();
  busy=false;root.inert=false;loading.hidden=true;root.dataset.wwMode='live';
  panel.scrollTop=0;document.body.dataset.ready='true';sync();
}
studio().catch(recording);
