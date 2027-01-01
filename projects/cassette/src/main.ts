// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { createCue } from '../../shared/runtime/sound';
import './style.css';
import {Viewer} from './viewer';
import {cleanTitle,defaults,MAX_TITLE,shells,validateDraft,type Transport} from './settings';
import {createDraft} from '../../shared/runtime/draft';
const el=<T extends HTMLElement>(id:string)=>{const n=document.getElementById(id);if(!n)throw new Error(`Missing ${id}`);return n as T;};
const state=defaults();let viewer:Viewer|undefined;let titleTimer=0;let transportChosen=false;
const events=new AbortController(),signal=events.signal;
function status(text:string,error=false){el('status').textContent=text;el('status').classList.toggle('error',error);}
const titleInput=el<HTMLInputElement>('title');
// The label redraws a moment after typing stops. Save what is typed, not what is drawn.
const draft=createDraft({work:'cassette',validate:validateDraft,onError:text=>status(text,true),
 read:()=>({shell:shells[state.shell]!.id,holo:state.holo,title:titleInput.value})});
const kept=draft.load();if(kept)Object.assign(state,kept);
const transports:Transport[]=['rewind','play','stop'];
const latch = createCue<Transport>('#save', (mix, action) => {
 const hz = action==='rewind' ? 810 : action==='stop' ? 410 : 590;
 mix.burst({hz:3600, to:600, length:.085, level:.36});
 mix.strike({hz, to:hz*.48, length:.09, delay:.032, level:.11});
 mix.burst({hz:1500, length:.07, delay:.052, level:.26});
});
function syncTransport(){latch(state.transport);for(const t of transports)el(t).setAttribute('aria-pressed',String(state.transport===t));}
function syncShell(){el('shells').querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===state.shell)));el('shell-name').textContent=shells[state.shell]!.name;}
for(const [i,shell] of shells.entries()){const b=document.createElement('button');b.type='button';b.className='swatch';b.style.setProperty('--swatch',shell.color);b.setAttribute('aria-label',`${shell.name} shell`);b.title=shell.name;b.addEventListener('click',()=>{state.shell=i;draft.save();viewer?.setShell(shell);syncShell();status(`${shell.name} shell.`);},{signal});el('shells').append(b);}
try{
 viewer=new Viewer(el('stage'),message=>status(message,true),transport=>{state.transport=transport;syncTransport();status(transport==='play'?'End of tape. Auto-reverse: playing.':'End of tape. Auto-reverse: rewinding.');});
 const holdStill=()=>{state.auto=false;el('auto').setAttribute('aria-pressed','false');viewer?.setAuto(false);if(!transportChosen){state.transport='stop';viewer?.setTransport('stop');syncTransport();}status('Holding still. Press play or drag to move.');};
 if(viewer.prefersStill)holdStill();
 matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change',e=>{if(e.matches)holdStill();},{signal});
 viewer.setTitle(state.title);viewer.setShell(shells[state.shell]!);viewer.setHolo(state.holo);viewer.setAuto(state.auto);viewer.setTransport(state.transport);
 el('loading').hidden=true;
}catch(error){
 el('loading').classList.add('error');
 el('loading').textContent='The cassette needs WebGL. Try a browser with hardware acceleration.';
 status(error instanceof Error?error.message:'WebGL is unavailable.',true);
}
for(const t of transports)el(t).addEventListener('click',()=>{transportChosen=true;state.transport=t;viewer?.setTransport(t);syncTransport();status(t==='rewind'?'Rewinding.':t==='play'?'Playing side A.':'Stopped.');},{signal});
el('auto').addEventListener('click',()=>{state.auto=!state.auto;el('auto').setAttribute('aria-pressed',String(state.auto));viewer?.setAuto(state.auto);status(state.auto?'Turning on its own. Drag any time.':'Holding still. Drag to turn it.');},{signal});
el('reset').addEventListener('click',()=>{viewer?.reset();status('Back to the front.');},{signal});
el('holo').addEventListener('input',()=>{state.holo=Number(el<HTMLInputElement>('holo').value)/100;draft.save();el('holo-value').textContent=`${Math.round(state.holo*100)}%`;viewer?.setHolo(state.holo);},{signal});
titleInput.maxLength=MAX_TITLE;titleInput.value=state.title;
function applyTitle(){window.clearTimeout(titleTimer);titleTimer=0;const title=cleanTitle(titleInput.value);if(title===state.title)return;state.title=title;viewer?.setTitle(title);}
titleInput.addEventListener('input',()=>{draft.save();window.clearTimeout(titleTimer);titleTimer=window.setTimeout(applyTitle,180);},{signal});
titleInput.addEventListener('blur',applyTitle,{signal});
titleInput.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();applyTitle();titleInput.blur();}},{signal});
el('save').addEventListener('click',async()=>{
 const button=el<HTMLButtonElement>('save');if(!viewer||button.disabled)return;applyTitle();button.disabled=true;status('Saving a picture…');
 const title=state.title;
 try{const blob=await viewer.snapshot();const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=`cassette-${title.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'tape'}.png`;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);status('Saved. A little tape, kept.');}
 catch(error){status(error instanceof Error?error.message:'Could not save this picture.',true);}
 finally{button.disabled=false;}
},{signal});
syncTransport();syncShell();el<HTMLInputElement>('holo').value=String(Math.round(state.holo*100));el('auto').setAttribute('aria-pressed',String(state.auto));el('holo-value').textContent=`${Math.round(state.holo*100)}%`;
if(kept&&viewer)status('Welcome back. Your tape is just as you left it.');
if(import.meta.hot)import.meta.hot.dispose(()=>{window.clearTimeout(titleTimer);events.abort();viewer?.dispose();});
