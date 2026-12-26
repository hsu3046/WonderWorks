// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. https://www.aib.vote
import {walkKeys} from '../../shared/runtime/walk-keys';
import {phrase,placeOptions} from './options';
import {createScene,type Controls,type Readout,type Settings} from './scene';
import {createFlightSound} from './sound';

const $=<E extends HTMLElement=HTMLElement>(selector:string):E=>{const element=document.querySelector<E>(selector);if(!element)throw new Error(`Missing element: ${selector}`);return element;};
/** The chosen light lasts for this visit. Private windows may refuse storage; the piece then starts by day. */
function remembered(choice?:'day'|'night'):string|null{try{if(choice)sessionStorage.setItem('skyglider-light',choice);return sessionStorage.getItem('skyglider-light');}catch{return null;}}
const settings:Settings={speed:1,night:remembered()==='night',cinema:false};
const preview=new URLSearchParams(location.search).has('preview');
if(preview)document.body.classList.add('preview');
let noteTimer=0;
const notify=(text:string,ms=4500)=>{$('#notice').textContent=text;clearTimeout(noteTimer);noteTimer=window.setTimeout(()=>$('#notice').textContent='',ms);};
function fail(message:string){$('#loading').hidden=true;$('#error').hidden=false;$('#error-message').textContent=message;if(preview)parent.postMessage({type:'wonderworks:error'},location.origin);}

type World=Awaited<ReturnType<typeof createScene>>;
let world:World|undefined;
const soundButton=$<HTMLButtonElement>('#sound'),runButton=$<HTMLButtonElement>('#run'),takeoff=$<HTMLButtonElement>('#takeoff'),landButton=$<HTMLButtonElement>('#land'),startButton=document.createElement('button');

/** Browsers keep a page silent until the visitor does something. The first step, turn or press starts the sound; after that only its switch decides. */
let heard=preview;
soundButton.addEventListener('click',()=>{heard=true;});
function begin(){
  if(!world||preview)return;world.wake();document.body.classList.add('begun');if(!heard)soundButton.click();
  // The gallery starts its music as soon as the START button is gone.
  if(startButton.isConnected){startButton.remove();takeoff.hidden=false;document.dispatchEvent(new Event('ww-start'));}
}

// W, A, S and D move, the arrow keys look, Shift changes the pace and Space flies.
const pad={side:0,ahead:0},pressed={side:0,ahead:0};
/** Runs opposite to what Shift says after the switch in the settings has been used. */
let swapped=false;
const running=():boolean=>keys.fast!==swapped;
const showRun=():void=>runButton.setAttribute('aria-pressed',String(running()));
const fly=():void=>{begin();if(!world?.depart())world?.rise();};
const keys=walkKeys({
  ready:()=>world!==undefined&&!document.querySelector('dialog[open]'),
  begin(){begin();if(keys.side)pressed.side=keys.side;if(keys.ahead)pressed.ahead=keys.ahead;},
  play:()=>fly(),fast:'Run',steady:'Walk',
  say(){showRun();const run=running();notify(phrase(run?'run':'walk'),1500);},
});
const controls:Controls={
  move(){
    const side=keys.side||pad.side,ahead=keys.ahead||pad.ahead,tapped=!side&&!ahead&&(pressed.side!==0||pressed.ahead!==0),now={side:side||(tapped?pressed.side:0),ahead:ahead||(tapped?pressed.ahead:0),tapped};
    pressed.side=pressed.ahead=0;return now;
  },
  get fast(){return running();},
  look:dt=>keys.look(dt),
  release(){keys.release();pad.side=pad.ahead=pressed.side=pressed.ahead=0;},
};

let shown='';
/** One button at a time: up while the squirrel stands, down while it flies. */
function onStatus({mode,canLand}:Readout){
  const state=`${mode}${canLand}`;if(state===shown)return;shown=state;
  const standing=mode==='perched'||mode==='grounded';document.body.classList.toggle('flying',!standing);if(!standing)document.body.classList.add('begun');
  takeoff.hidden=!standing||startButton.isConnected;landButton.hidden=!canLand;
  $('#takeoff span').textContent=phrase(mode==='grounded'?'again':'takeoff');$('#land span').textContent=phrase('land');
}
try{
  world=await createScene($<HTMLCanvasElement>('#world'),settings,controls,onStatus,text=>$('#load-message').textContent=text,fail,createFlightSound(soundButton));
  const valley=world;$('#loading').hidden=true;document.body.classList.add('ready');
  takeoff.onclick=fly;
  if(document.body.dataset.wwWork&&!preview){
    startButton.id='ww-game-start';startButton.textContent='START';startButton.onclick=()=>{fly();$('#world').focus({preventScroll:true});};
    document.body.append(startButton);shown='';
  }
  let told=false;
  const land=()=>{begin();if(!valley.land()||told)return;told=true;notify(phrase(matchMedia('(hover:none)').matches?'arrows':'keys'));};
  landButton.onclick=land;
  const lightButton=$<HTMLButtonElement>('#light'),showLight=()=>lightButton.setAttribute('aria-pressed',String(settings.night));
  const toggleLight=async()=>{
    settings.night=!settings.night;const night=settings.night;showLight();lightButton.setAttribute('aria-busy','true');
    try{await valley.setNight(night);if(settings.night!==night)return;remembered(night?'night':'day');}
    catch{if(settings.night===night){settings.night=false;showLight();notify('The night sky could not load. Check the connection and try again.');}}
    finally{if(settings.night===night||!night)lightButton.removeAttribute('aria-busy');}
  };
  showLight();lightButton.onclick=()=>void toggleLight();
  runButton.onclick=()=>{swapped=!swapped;showRun();};
  const toggleCinema=()=>{settings.cinema=!settings.cinema;document.body.classList.toggle('cinema',settings.cinema);$('#restore-ui').hidden=!settings.cinema;$('#cinema').setAttribute('aria-pressed',String(settings.cinema));document.querySelector<HTMLDialogElement>('dialog[open]')?.close();};
  $('#cinema').onclick=toggleCinema;$('#restore-ui').onclick=toggleCinema;
  $('#speed').oninput=e=>{settings.speed=Number((e.target as HTMLInputElement).value);$('#speed-value').textContent=`${settings.speed.toFixed(1)}×`;};
  $('#capture').onclick=async()=>{try{const blob=await valley.snapshot(),url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download='skyglider-a-moment-in-the-valley.png';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}catch(error){notify(error instanceof Error?error.message:'The photograph could not be saved.');}};
  placeOptions(open=>{if(open)controls.release();});
  document.querySelectorAll<HTMLButtonElement>('[data-steer]').forEach(button=>{
    const axis=button.dataset.steer as 'side'|'ahead',way=Number(button.dataset.way);
    button.addEventListener('pointerdown',e=>{e.preventDefault();button.setPointerCapture(e.pointerId);pad[axis]=pressed[axis]=way;begin();});
    // A touch counts as a wish to hear something only when the finger is lifted.
    button.addEventListener('pointerup',begin);
    for(const name of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(name,()=>{if(pad[axis]===way)pad[axis]=0;});
  });
  $('#world').addEventListener('pointerup',begin);
  addEventListener('keydown',e=>{
    if(e.repeat||e.metaKey||e.ctrlKey||e.altKey||document.querySelector('dialog[open]')||(e.target as HTMLElement).closest('input,textarea,select,[contenteditable=true]'))return;
    if(e.code==='KeyL')land();if(e.code==='KeyH')toggleCinema();if(e.code==='KeyN')void toggleLight();if(e.code==='KeyM')soundButton.click();
  });
  addEventListener('pagehide',e=>{if(e.persisted)valley.setActive(false);else valley.dispose();});addEventListener('pageshow',e=>{if(e.persisted)valley.setActive(true);});
  if(preview){
    valley.depart();valley.setActive(false);
    addEventListener('message',event=>{
      if(event.origin!==location.origin||event.source!==parent)return;
      if(event.data?.type==='wonderworks:play')valley.setActive(true);
      if(event.data?.type==='wonderworks:pause')valley.setActive(false);
    });
    parent.postMessage({type:'wonderworks:ready'},location.origin);
  }
  if(import.meta.env.DEV)Object.defineProperties(window,{skygliderDiagnostics:{value:valley.diagnostics},skygliderSeek:{value:valley.seek}});
}catch(error){console.error(error);fail(error instanceof Error?error.message:'WebGL2 could not start. Please reload in a browser with hardware acceleration.');}
