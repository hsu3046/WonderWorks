// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// This layer is mounted only by the gallery. Each work owns its input handlers,
// playback state and simulation. Never replace buttons or their event targets.
import {mountPanel,mountActions} from './scene-panel.js';
const guide = document.querySelector('#ww-guide');
const opener = document.querySelector('#ww-open');
// Use browser restoration for gallery visits, and a real card anchor for direct links.
const back = document.querySelector('#ww-back');
if(document.referrer && history.length>1){
  const from=new URL(document.referrer);
  if(from.origin===location.origin && /^\/((ko|ja)\/)?(index\.html)?$/.test(from.pathname)){
    back.href=from.href.split('#')[0]+back.hash;
    back.addEventListener('click',event=>{
      if(event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
      event.preventDefault();
      history.back();
    });
  }
}
// The frame follows the collection the visitor came from, then the work's own language.
const spoken = ['en','ko','ja'];
const language = Math.max(0, spoken.indexOf(document.querySelector('#ww-signature').lang || document.documentElement.lang));
const work = document.body.dataset.wwWork;
if(['citrus','melon'].includes(work)){
  const section=document.createElement('div');
  section.className='ww-jelly';
  const alternate=guide.querySelector('.ww-variants a');
  document.querySelector('#scene')?.addEventListener('dblclick',event=>{
    if(event.button===0&&alternate)location.assign(alternate.href);
  });
  section.append(...document.querySelectorAll('#lab .controls,#lab .readout,#lab #technical'));
  guide.querySelector('#ww-content').before(section);
}
const hidden = () => document.dispatchEvent(new Event('study-visibility'));

// Keep live instructions in their original DOM for scene updates.
const hints='#hint,.hint,#gesture-hint,.instructions,.observations small,.stage-bottom>span:first-child,body[data-ww-work=foliage] footer>span:first-child';
function collectHints(){
  for(const node of document.querySelectorAll(hints)){
    if(!node.closest('dialog')&&!node.querySelector('button,input,a'))node.classList.add('ww-instruction');
  }
}
collectHints();
mountPanel(work,guide);
window.addEventListener('load',collectHints,{once:true});
if(work==='ocean' && document.body.dataset.wwMode!=='recording'){
  const settings=document.querySelector('details#settings');
  if(settings){
    settings.querySelector('small')?.remove();
    guide.querySelector('#ww-content').before(settings);
    window.addEventListener('keydown',event=>{
      if(event.code!=='KeyH'||event.repeat)return;
      event.stopImmediatePropagation();
      if(guide.open)guide.close();else showGuide();
    },true);
  }
}
// A single disclosure per work. Keep the original elements and their listeners.
for(const details of guide.querySelectorAll('details')){
  details.open=true;
  const summary=details.querySelector('summary');
  if(summary && details.id!=='settings'){
    const label=document.createElement('strong');
    label.textContent=summary.textContent;
    summary.after(label);
  }
}
function showGuide() {
  if (opener.hidden || document.body.dataset.wwMode === 'recording') return;
  if (document.querySelector('dialog[open]') || document.pointerLockElement) return;
  collectHints();
  guide.showModal();
  guide.scrollTop=0;
  hidden();
}
opener.addEventListener('click', showGuide);
// Older browsers lack native backdrop dismissal. Ignore drags starting inside.
if(!('closedBy' in guide)){
  const outside=event=>{
    const r=guide.getBoundingClientRect();
    return event.target===guide && (event.clientX<r.left || event.clientX>=r.right || event.clientY<r.top || event.clientY>=r.bottom);
  };
  let backdropPointer=null;
  guide.addEventListener('pointerdown',event=>{backdropPointer=outside(event)?event.pointerId:null;});
  guide.addEventListener('click',event=>{
    if(backdropPointer!==null && outside(event))guide.close();
    backdropPointer=null;
  });
}
guide.querySelector('[data-ww-close]').addEventListener('click', () => guide.close());
guide.addEventListener('close', () => {
  hidden();
  const target=work==='commerce-globe'?document.querySelector('#scene'):opener;
  target.focus({preventScroll:true});
});
// Keep shortcuts out of the underlying simulation while reading the guide.
window.addEventListener('keydown', event => {
  if (guide.open) {
    event.stopImmediatePropagation();
    return;
  }
  if (event.key === '?' && !event.target.closest('input, textarea, [contenteditable]')) {
    event.preventDefault();
    showGuide();
  }
}, true);
if (document.fullscreenEnabled) {
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.id = 'ww-fullscreen';
  toggle.lang = spoken[language];
  const update = () => {
    const full = !!document.fullscreenElement;
    toggle.title = (full ? ['Exit fullscreen','전체 화면 종료','全画面を終了'] : ['Fullscreen','전체 화면','全画面'])[language];
    toggle.setAttribute('aria-label',toggle.title);
    toggle.dataset.wwIcon = full ? 'arrows-in' : 'arrows-out';
  };
  toggle.addEventListener('click', async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
      guide.close();
    } catch (error) {
      console.warn('Fullscreen unavailable',error);
      toggle.title = ['Fullscreen unavailable','전체 화면을 사용할 수 없습니다','全画面を使用できません'][language];
    }
  });
  document.addEventListener('fullscreenchange',update);
  update();
  // Games and freeform scenes have no transport bar or settings dialog.
  if (['whiteout','quarantine','skyglider','shabon','cocoon','membrane'].includes(work)) {
    toggle.classList.add('ww-compact');
    opener.after(toggle);
  } else guide.querySelector('#ww-actions').prepend(toggle);
}

mountActions(work,guide,language,spoken[language]);

// These studios keep unfinished work in the browser. The button appears once there is some.
if(['foil','bloom','prism','cassette','origami','dearly'].includes(work)){
  const restart=document.createElement('button');
  restart.type='button';
  restart.id='ww-start-over';
  restart.textContent='Start over';
  restart.addEventListener('click',()=>{
    const kept=work==='dearly'?' Letters in your letterbox stay.':'';
    if(confirm('Start over? This clears your unfinished work from this browser.'+kept))document.dispatchEvent(new Event('ww-draft-clear'));
  });
  guide.append(restart);
}
// The dialog's name is translated, but the scene's own controls keep the language of the work.
for(const part of guide.children)part.lang||=document.documentElement.lang;

// Observe only controls that change state, never the scene's counters or frames.
const byId = {
  'ww-open':'gear-six', 'settings-close':'x','guide-close':'x','close-letter':'x','close-dialog':'x',
  reset:'arrow-counter-clockwise', 'reset-view':'arrow-counter-clockwise', restart:'arrow-counter-clockwise',
  restore:'arrow-counter-clockwise', capture:'camera', save:'camera', snapshot:'camera', download:'download-simple',
  'settings-toggle':'gear-six', 'card-prev':'caret-left','card-next':'caret-right',prev:'caret-left', next:'caret-right',
  'box-tab':'envelope-simple','write-tab':'pencil-simple',rewind:'rewind','guide-open':'info', 'random-button':'shuffle',
  'menuBtn':'gear-six',pause:'pause',play:'play',sound:'speaker-slash',snd:'speaker-high',fullscreen:'arrows-out',
};
const states = new Map([
  ['Pause','pause'],['Play','play'],['Resume','play'],['Sound off','speaker-slash'],
  ['Sound on','speaker-high'],['Restart','arrow-counter-clockwise'],['Replay','arrow-counter-clockwise'],
  ['Previous','caret-left'],['Next','caret-right'],['Drive','play'],['Drive again','arrow-counter-clockwise'],
]);
const compact = {
  chroma:['pause','restart','fullscreen'], foliage:['pause'], lightning:['pause','save'],
  skyglider:['pause','capture'], origami:['reset','capture','prev','next'],
  prism:['reset','card-prev','card-next'], foil:['reset-view'], bloom:['reset'],
  shabon:['menuBtn','snd'], cassette:['reset'],
};
const observed=new WeakSet();
function bind(button) {
  // Tour navigation already includes inline SVG arrows.
  if(work==='lock-in-youth' && button.closest('nav'))return;
  // Studio navigation and zoom already supply their own icons and labels.
  if(work==='studio-8277' && button.closest('#studio-toolbar'))return;
  // This journey draws its own transport icons.
  if(work==='quarks-to-cosmos' && button.closest('#tools'))return;
  // The ice cream counter and the poster card have their own buttons.
  if(work==='soft-serve' && button.closest('#bar,#card'))return;
  // The lane draws its own icons as well.
  if(work==='bukchon-alley' && button.closest('#bar'))return;
  // Aquarium already owns its SVG controls and state labels.
  if(work==='aquarium' && button.closest('#tank-controls'))return;
  if(button.id==='sound' && button.querySelector('svg'))return;
  if(observed.has(button))return;
  const id=button.id;
  const fixed=byId[id] || (button.hasAttribute('data-ww-close') ? 'x' : null);
  if(!fixed && !button.closest('#chrome,#controls,#menu')) return;
  observed.add(button);
  const small=compact[work]?.includes(id)||id.endsWith('-close')||id==='close-letter'||id==='close-dialog';
  if(small)button.classList.add('ww-compact');
  function sync(){
    // Leave standalone artwork labels intact. In the gallery only the SVG
    // represents an action, while the original text nodes keep their names.
    if (['reset','pause','play','rewind','save','settings-toggle','fullscreen'].includes(id) && !small) {
      for (const node of button.childNodes) {
        if (node.nodeType !== Node.TEXT_NODE) continue;
        const plain=node.data.replace(/^[▷Ⅱ▶◀☷↓]+\s*|\s*[↺↗]$/gu,'');
        if (plain!==node.data) node.data=plain;
      }
    }
    const label=button.textContent.trim();
    let icon=states.get(label)||fixed;
    if(id==='pause'||id==='play'){
      const state=button.getAttribute('aria-label')||label;
      if(/pause|일시정지/i.test(state))icon='pause';
      if(/play|resume|재생|계속/i.test(state))icon='play';
    }
    if(id==='snd')icon=button.getAttribute('aria-label')?.startsWith('Mute')?'speaker-high':'speaker-slash';
    if(id==='sound')icon=button.getAttribute('aria-pressed')==='true'?'speaker-high':'speaker-slash';
    if(id==='fullscreen')icon=document.fullscreenElement?'arrows-in':'arrows-out';
    if(icon && button.dataset.wwIcon!==icon)button.dataset.wwIcon=icon;
    else if(!icon)delete button.dataset.wwIcon;
  }
  sync();
  if(!fixed||['play','pause','sound','snd','fullscreen'].includes(id)){
    new MutationObserver(sync).observe(button,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['aria-label','aria-pressed']});
  }
}
function scan(node) {
  if(!(node instanceof Element))return;
  if(node.matches('button'))bind(node);
  else node.querySelectorAll('button').forEach(bind);
}
scan(document.body);
// Async scene boot may append buttons after the guide is ready.
for(const host of document.querySelectorAll('#controls, #session, #app, #ui')){
  new MutationObserver(records=>records.forEach(r=>r.addedNodes.forEach(scan))).observe(host,{childList:true});
}
// Golden Temple builds its entire toolbar after the 3D world is ready.
if(work==='golden-temple'&&!document.querySelector('#controls')){
  const toolbarObserver=new MutationObserver(()=>{
    const controls=document.querySelector('#controls');
    if(!controls)return;
    scan(controls);
    toolbarObserver.disconnect();
  });
  toolbarObserver.observe(document.body,{childList:true});
}

if (['canopy','watershed','christmas','kyoto','abduction','last-train','koenji','gyeongbokgung'].includes(work)) {
  import('./film-controls.js');
}

// In fullscreen the signature, sound and transport share one visibility clock.
// Leave the artwork and any open dialogs interactive while the chrome is idle.
const root=document.documentElement;
let idleTimer;
function revealFullscreen(){
  if(!document.fullscreenElement)return;
  root.classList.remove('ww-full-idle');
  clearTimeout(idleTimer);
  idleTimer=setTimeout(()=>{
    if(document.fullscreenElement&&!document.querySelector('dialog[open],input:active')&&
       !document.querySelector('#ww-player')?.shadowRoot.querySelector('input:active')){
      root.classList.add('ww-full-idle');
    }
  },2400);
}
document.addEventListener('fullscreenchange',()=>{
  clearTimeout(idleTimer);
  root.classList.toggle('ww-full-idle',!!document.fullscreenElement);
});
for(const event of ['pointermove','pointerup','keydown']){
  window.addEventListener(event,revealFullscreen,{passive:true,capture:true});
}
document.addEventListener('close',revealFullscreen,true);
