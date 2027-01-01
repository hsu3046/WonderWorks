// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { createCue } from '../../shared/runtime/sound';
import './style.css';
import {Viewer} from './viewer';
import {defaults,finishes,imageAddress,region,validateDraft,type PrismDraft,type Zone} from './settings';
import {decode,remoteImage} from './image';
import {cards,stepCard} from './cards';
import {createDraft} from '../../shared/runtime/draft';
const el=<T extends HTMLElement>(id:string)=>{const n=document.getElementById(id);if(!n)throw new Error(`Missing ${id}`);return n as T;};
const state=defaults();let viewer:Viewer|undefined;let generation=0;let controller:AbortController|undefined;let hasImage=false;
let displayedCard:number|null=null;let requestedCard:number|null=null;
const eventController=new AbortController(),signal=eventController.signal;
function message(text:string,error=false){el('status').textContent=text;el('status').classList.toggle('error',error);}
// Nothing is saved until the visitor changes something.
let opened=false,picture:string|null=null,source='',shown=0;
const draft=createDraft({work:'prism',validate:validateDraft,onError:text=>message(text,true),
 read:()=>{const card=cards[displayedCard??requestedCard??-1];return {settings:state,card:card?.id??null,picture,name:source};}});
async function keep(blob:Blob){
 const revision=shown;
 try{const id=await draft.keepPicture(blob);if(revision===shown){picture=id;draft.save();}}
 catch(error){console.warn('The picture was not kept',error);}
}
function update(){if(opened)draft.save();viewer?.update(state);el('finish-label').textContent=finishes[state.finish]!.name.toUpperCase();el('finish-description').textContent=finishes[state.finish]!.detail;el('compare').setAttribute('aria-pressed',String(state.compare));el('region-controls').hidden=state.zone==='full';el('finishes').querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===state.finish)));el('zones').querySelectorAll<HTMLButtonElement>('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.zone===state.zone)));}
for(const [i,f] of finishes.entries()){const b=document.createElement('button');b.className='finish';b.setAttribute('aria-label',f.name);b.innerHTML=`<span class="swatch ${f.family}"></span><strong>${f.name}</strong>`;b.title=f.tag;b.addEventListener('click',()=>{if(state.finish!==i)slide();state.finish=i;update();},{signal});el('finishes').append(b);}
const sliders=['intensity','glare','scale','grain','edge','frame'] as const;
function sync(){for(const key of sliders){el<HTMLInputElement>(key).value=String(Math.round(state[key]*100));el(`${key}-value`).textContent=key==='scale'?`${state[key].toFixed(1)}×`:`${Math.round(state[key]*100)}%`;}
 for(const key of ['top','bottom','left','right'] as const){
  const input=el<HTMLInputElement>(key);
  input.value=String(state[key]*100);
  el(`${key}-value`).textContent=input.value+'%';
 }
 el<HTMLInputElement>('tilt').value=String(state.tilt);el('tilt-value').textContent=`${state.tilt}°`;el<HTMLInputElement>('tint').value=state.tint;
 el<HTMLInputElement>('motion').checked=state.motion;update();}
for(const key of sliders)el<HTMLInputElement>(key).addEventListener('input',e=>{state[key]=Number((e.target as HTMLInputElement).value)/100;sync();},{signal});
el('zones').querySelectorAll<HTMLButtonElement>('button').forEach(b=>b.addEventListener('click',()=>{state.zone=b.dataset.zone as Zone;update();},{signal}));
for(const key of ['top','bottom','left','right'] as const)el<HTMLInputElement>(key).addEventListener('input',e=>{state[key]=Number((e.target as HTMLInputElement).value)/100;const [l,t,r,b]=region(state.top,state.bottom,state.left,state.right);state.left=l;state.top=t;state.right=r;state.bottom=b;sync();},{signal});
el('tint').addEventListener('input',()=>{state.tint=el<HTMLInputElement>('tint').value;update();},{signal});
el('tilt').addEventListener('input',()=>{state.tilt=Number(el<HTMLInputElement>('tilt').value);sync();},{signal});
el('motion').addEventListener('change',()=>{state.motion=el<HTMLInputElement>('motion').checked;update();},{signal});
el('compare').addEventListener('click',()=>{state.compare=!state.compare;update();},{signal});
el('reset').addEventListener('click',()=>{state.motion=false;sync();viewer?.reset();},{signal});el('restore').addEventListener('click',()=>{Object.assign(state,defaults());sync();viewer?.reset();},{signal});
const slide = createCue('#reset', mix => {
  mix.burst({filter:'bandpass', hz:3300, to:740, level:.34, length:.23, attack:.025});
  mix.strike({hz:2360, to:2700, level:.021, delay:.09, length:.28});
});
function collectionLabel(){
 const card=displayedCard===null?null:cards[displayedCard];
 el('card-name').textContent=card?card.name:'Your image';
 el('card-number').textContent=card?`${String(displayedCard!+1).padStart(2,'0')} / ${cards.length}`:`— / ${cards.length}`;
 el('card-species').textContent=card?card.species:'EXPLORE THE COLLECTION';
}
async function load(get:(abort:AbortSignal)=>Promise<Blob>,name:string,cardIndex:number|null=null,opening=false){
 requestedCard=cardIndex;
 const ticket=++generation;controller?.abort();const current=new AbortController();controller=current;
 const timer=setTimeout(()=>current.abort(),20000);message('Preparing your image…');el('stage').setAttribute('aria-busy','true');
 try{const blob=await get(current.signal);if(ticket!==generation)return;const image=await decode(blob);if(ticket!==generation||current.signal.aborted){if(current.signal.aborted&&ticket===generation)throw new Error('Image loading timed out. Try uploading the file.');return;}if(!viewer)throw new Error('WebGL is unavailable. Please use a browser with hardware acceleration.');viewer.setImage(image);hasImage=true;displayedCard=cardIndex;collectionLabel();source=name;el('source').textContent=name;shown++;
  if(!opening){
   slide();
   picture=null;draft.save();
   if(cardIndex===null)void keep(blob);else void draft.forgetPicture().catch(()=>undefined);
  }
  el('loading').classList.remove('error');el('loading').hidden=true;el<HTMLButtonElement>('save').disabled=false;message('Your card, in a different light.');
 }catch(error){if(ticket!==generation)return;requestedCard=displayedCard;const fallback=current.signal.aborted?'Image loading timed out. Try uploading the file.':error instanceof TypeError?'This server does not allow image access. Download the image and upload it here.':error instanceof Error?error.message:'The image could not be loaded.';message(fallback,true);if(!hasImage){el('loading').classList.add('error');el('loading').textContent='Drop a card image to begin.';}}
 finally{clearTimeout(timer);if(ticket===generation)el('stage').removeAttribute('aria-busy');}
}
function fileLoad(file:File){void load(async()=>file,file.name);}
async function sample(index=0,opening=false){const card=cards[index];if(!card)return;await load(s=>remoteImage(new URL(card.image,document.baseURI).href,s),`${card.name} · ${card.species}`,index,opening);}
/** Reopen the last card or picture. The visitor may already have chosen another one. */
async function open(kept:PrismDraft|null){
 const blob=kept?.picture?await draft.keptPicture(kept.picture).catch(()=>null):null;
 if(generation)return;
 if(kept&&blob)await load(async()=>blob,kept.name,null,true);
 else{picture=null;await sample(Math.max(0,cards.findIndex(card=>card.id===kept?.card)),true);}
 if(kept&&generation===1&&hasImage)message(kept.picture&&!blob?'Your settings are back, but this browser did not keep your image. Add it again.':'Welcome back. Everything is as you left it.');
}
function browse(delta:number){const index=stepCard(requestedCard,delta);if(index!==null)void sample(index);}
el('card-prev').addEventListener('click',()=>browse(-1),{signal});
el('card-next').addEventListener('click',()=>browse(1),{signal});
el('upload').addEventListener('click',()=>el<HTMLInputElement>('file').click(),{signal});
el<HTMLInputElement>('file').addEventListener('change',e=>{const input=e.target as HTMLInputElement;const file=input.files?.[0];if(file)fileLoad(file);input.value='';},{signal});
el('sample').addEventListener('click',()=>void sample(),{signal});
el('url-form').addEventListener('submit',e=>{e.preventDefault();try{const address=imageAddress(el<HTMLInputElement>('image-url').value);void load(s=>remoteImage(address,s),'Your linked image');}catch(error){message(error instanceof Error?error.message:'Check the image URL.',true);}},{signal});
// Document-level drop prevention stops a card file from navigating away from the studio.
let dragDepth=0;
document.addEventListener('dragenter',e=>{if(e.dataTransfer?.types.includes('Files')){e.preventDefault();dragDepth++;document.body.classList.add('dragging');}},{signal});
document.addEventListener('dragover',e=>{if(e.dataTransfer?.types.includes('Files'))e.preventDefault();},{signal});
document.addEventListener('dragleave',()=>{dragDepth=Math.max(0,dragDepth-1);if(!dragDepth)document.body.classList.remove('dragging');},{signal});
document.addEventListener('drop',e=>{if(!e.dataTransfer?.types.includes('Files'))return;e.preventDefault();dragDepth=0;document.body.classList.remove('dragging');const file=e.dataTransfer.files[0];if(file)fileLoad(file);},{signal});
el('save').addEventListener('click',async()=>{if(!viewer||!hasImage)return;const button=el<HTMLButtonElement>('save');button.disabled=true;try{const blob=await viewer.snapshot(),href=URL.createObjectURL(blob),a=document.createElement('a');a.href=href;a.download=`prism-${finishes[state.finish]!.family}.png`;a.click();setTimeout(()=>URL.revokeObjectURL(href),10000);message('Reflection saved. A still frame of your foil finish.');}catch(error){message(error instanceof Error?error.message:'Could not save the reflection.',true);}finally{button.disabled=!hasImage;}},{signal});
el<HTMLButtonElement>('save').disabled=true;
try{viewer=new Viewer(el('stage'),text=>{message(text,true);el<HTMLButtonElement>('save').disabled=true;},()=>browse(1));
 const kept=draft.load();if(kept){Object.assign(state,kept.settings);picture=kept.picture;source=kept.name;}
 sync();opened=true;void open(kept);
}catch(error){el('loading').classList.add('error');el('loading').textContent='This studio needs WebGL.';message(error instanceof Error?error.message:'Please enable hardware acceleration.',true);}
// A successful user image is never replaced by a late sample response.
if(import.meta.hot)import.meta.hot.dispose(()=>{generation++;controller?.abort();eventController.abort();viewer?.dispose();});
