// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// This layer is mounted only by the gallery. Each work owns its input handlers,
// playback state and simulation. Never replace buttons or their event targets.
import {standardMenu,placeTool,mountWorkMenu} from './work-menu.js';
import {localizePanel} from './panel-labels.js';
import {mountTools,label as frameLabel} from './session-tools.js';
import {mountSheet} from './work-sheet.js';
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
const frameShortcut = standardMenu || ['afterglow','chameleon','kuroshio','reefbreak'].includes(work);
guide.querySelector('#ww-actions').lang=spoken[language];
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
const menu = standardMenu ? mountWorkMenu({
  guide, opener, language, back, onVisibility:hidden, prepare:collectHints,
  toggleCode:['ocean','dinosaur-museum'].includes(work) ? 'KeyH' : work === 'labyrinth' ? 'KeyP' : undefined,
  // Space belongs to these scenes. Do not leave it on the settings button.
  returnFocus:work === 'dinosaur-museum' ? () => document.querySelector('#scene canvas') :
    work === 'jiwon-cafe' ? () => document.getElementById('face') :
    ['commerce-globe','small-hours','paragliding','formicarium'].includes(work) ? () => document.querySelector('#world,#scene:not(main)') : undefined,
  yields:{
    'small-hours':'#paused:not([hidden])',
    paragliding:'#hud[hidden]',
    karst:'body.quiet',
    formicarium:'html[data-focus]',
    'dinosaur-museum':'#load:not([hidden]),#ww-open:disabled',
  }[work],
}) : null;
mountPanel(work,guide);
if(menu)mountSheet(work,guide,language,menu.open);
window.addEventListener('load',collectHints,{once:true});
if(work==='ocean' && document.body.dataset.wwMode!=='recording'){
  const settings=document.querySelector('details#settings');
  if(settings){
    settings.querySelector('small')?.remove();
    guide.querySelector('#ww-content').before(settings);
  }
}
// A single disclosure per work. Keep the original elements and their listeners.
for(const details of guide.querySelectorAll('details:not(.ww-own *)')){
  details.open=true;
  const summary=details.querySelector('summary');
  if(summary && details.id!=='settings'){
    const label=document.createElement('strong');
    label.textContent=summary.textContent;
    summary.after(label);
  }
}
// Reefbreak owns the pause sheet, its sound mixer and the nested surfing tutorial.
if (work === 'reefbreak') opener.setAttribute('aria-controls','pauseSheet');
function showGuide() {
  if (opener.hidden || document.getElementById('ww-loading') || document.body.dataset.wwMode === 'recording') return;
  if (document.querySelector('dialog[open]') || document.pointerLockElement) return;
  if (work === 'reefbreak') {
    document.getElementById('pause').click();
    return;
  }
  collectHints();
  // Focus the window, not its first button, so no outline shows until Tab.
  guide.tabIndex=-1;
  guide.showModal();
  guide.focus({preventScroll:true});
  guide.scrollTop=0;
  hidden();
}
if (!menu) opener.addEventListener('click', showGuide);
// Older browsers lack native backdrop dismissal. Ignore drags starting inside.
if(!('closedBy' in guide)){
  const outside=event=>{
    const r=guide.getBoundingClientRect();
    return event.target===guide && (event.clientX<r.left || event.clientX>=r.right || event.clientY<r.top || event.clientY>=r.bottom);
  };
  let backdropPointer=null;
  guide.addEventListener('pointerdown',event=>{backdropPointer=outside(event)?event.pointerId:null;});
  guide.addEventListener('click',event=>{
    if(backdropPointer!==null && outside(event)){
      if(menu)menu.dismiss();else guide.close();
    }
    backdropPointer=null;
  });
}
if (!menu) guide.querySelector('[data-ww-close]').addEventListener('click', () => guide.close());
if (!menu) guide.addEventListener('close', () => {
  hidden();
  const target=work==='chromatography'?document.querySelector('.sheet-fullscreen'):opener;
  if(!document.querySelector('dialog[open]'))target.focus({preventScroll:true});
});
// Preserve native button/link activation without also invoking scene shortcuts.
// Delegate to the containers because scene-specific actions can arrive later.
for(const bar of document.querySelectorAll('#ww-tools,#ww-signature')){
  bar.addEventListener('keydown',event=>{
    if(event.key==='Enter'||event.key===' ')event.stopPropagation();
  });
}
// Keep shortcuts out of the underlying simulation while reading the guide.
if (!menu) window.addEventListener('keydown', event => {
  if (guide.open) {
    event.stopImmediatePropagation();
    return;
  }
  if (!opener.hidden && event.key === '?' && !document.querySelector('dialog[open]') && !event.target.closest('input, textarea, [contenteditable]')) {
    event.preventDefault();
    event.stopImmediatePropagation();
    if(!event.repeat)showGuide();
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
    toggle.dataset.wwIcon = frameShortcut
      ? (full ? 'frame-in' : 'frame-out')
      : (full ? 'arrows-in' : 'arrows-out');
  };
  toggle.addEventListener('click', async event => {
    if (frameShortcut && event.detail) toggle.blur();
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
      if (!menu) guide.close();
    } catch (error) {
      console.warn('Fullscreen unavailable',error);
      toggle.title = ['Fullscreen unavailable','전체 화면을 사용할 수 없습니다','全画面を使用できません'][language];
    }
  });
  document.addEventListener('fullscreenchange',update);
  update();
  if (standardMenu) placeTool(toggle);
  else if (frameShortcut) opener.before(toggle);
  else guide.querySelector('#ww-actions').prepend(toggle);
}

mountActions(work,guide,language,spoken[language]);
if (work==='afterglow') {
  // Keep the authored map button and its live position in the shared toolbar.
  const map=document.getElementById('map');
  if(map){
    opener.before(map);
    map.addEventListener('click',event=>{if(event.detail)map.blur()});
  }
}
mountTools();
if (!standardMenu && frameShortcut && document.fullscreenEnabled) {
  // Place the existing toggle after the camera, in the same visual and keyboard order.
  opener.before(document.getElementById('ww-fullscreen'));
}
if (work === 'chromatography') {
  // Keep the studio's focus mode available on devices without native fullscreen.
  const full = guide.querySelector('#ww-fullscreen');
  const focus = full || document.createElement('button');
  focus.classList.add('sheet-fullscreen');
  if (!full) {
    focus.type = 'button';
    focus.title = focus.ariaLabel = ['Hide tools','도구 숨기기','ツールを隠す'][language];
    focus.addEventListener('click', () => document.getElementById('focus')?.click());
  }
  opener.before(focus);
  const syncFrame = () => {
    const frame = document.querySelector('#focus svg');
    if (frame) focus.replaceChildren(frame.cloneNode(true));
  };
  syncFrame();
  document.addEventListener('fullscreenchange',syncFrame);
}

// These studios keep unfinished work in the browser. The button appears once there is some.
if(['foil','bloom','prism','cassette','origami','dearly'].includes(work)){
  const restart=document.createElement('button');
  restart.type='button';
  restart.id='ww-start-over';
  restart.lang=spoken[language];
  restart.textContent=frameLabel('Start over','처음부터 다시 만들기','最初から作り直す');
  restart.addEventListener('click',()=>{
    const kept=work==='dearly'?frameLabel(' Letters in your letterbox stay.', ' 편지함의 편지는 그대로 남습니다.', ' ポストに届いた手紙は残ります。'):'';
    if(confirm(frameLabel('Start over? This clears your unfinished work from this browser.', '이 브라우저에 저장된 작업을 지우고 처음부터 다시 만들까요?', 'このブラウザに保存した作業途中のデータを消して、最初から作り直しますか？')+kept))document.dispatchEvent(new Event('ww-draft-clear'));
  });
  guide.append(restart);
}
// Keep the full illustrated help sheet of an authored work one step from
// Settings. Use the work's own opener, including its playback and focus rules.
const manuals={
  chameleon:['#guide-btn','Field guide and music','관찰 안내와 음악','観察ガイドと音楽'],
  'gacha-yokocho':['#help','Using the machines','가챠 사용법','カプセルトイの遊び方'],
  'plush-parlor':['#settings','Claw and sound settings','집게 조작과 소리 설정','クレーン操作と音の設定'],
  pisa:['#guide','Experiment controls','낙하 실험 조작법','落下実験の操作'],
  handcraft:['#help','Rig, export and controls','리그 설정과 내보내기 · 조작법','リグ設定・書き出し・操作方法'],
  parallax:['#handbook','Flight controls','비행 안내','飛行ガイド'],
  'world-tree':['#guide','Forest controls','숲길 조작법','森の歩き方と操作'],
  'marble-post':['#guide','Scenes and controls','장면과 조작법','場面と操作方法'],
  'studio-8277':['#help','Controls and saving files','조작 방법과 파일 저장','操作方法とファイルの保存'],
  'skyline':['#help','Controls and credits','사용법과 출처','使い方と出典'],
};
const manual=manuals[work];
if (manual && document.querySelector(manual[0])) {
  const button=document.createElement('button');
  button.type='button';
  button.id='ww-manual';
  button.lang=spoken[language];
  button.textContent=manual[language+1];
  button.setAttribute('aria-haspopup','dialog');
  button.addEventListener('click',()=>{
    const source=document.querySelector(manual[0]);
    if(!source || source.disabled)return;
    guide.close();
    source.click();
  });
  guide.querySelector('#ww-content').append(button);
}
// Preserve the original language for authored material and localize the UI separately.
for(const part of guide.children)part.lang||=document.documentElement.lang;
localizePanel(work,guide,spoken[language]);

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
  origami:['reset','capture','prev','next'],
  prism:['reset','card-prev','card-next'], foil:['reset-view'], bloom:['reset'],
  shabon:['menuBtn','snd'], cassette:['reset'],
};
const observed=new WeakSet();
function bind(button) {
  if(['marble-post','world-tree','skyline','chromatography','motion-reel',
    'gacha-yokocho','plush-parlor','pisa','reefbreak','parallax','handcraft','chameleon','kuroshio','heel-walk','small-hours','paragliding','karst','labyrinth','formicarium','dinosaur-museum'].includes(work) &&
    !button.closest('#ww-tools,#ww-actions'))return;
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
      if(/pause|일시\s*정지|一時停止/i.test(state))icon='pause';
      if(/play|resume|재생|계속|再生|再開/i.test(state))icon='play';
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
  root.classList.toggle('ww-full-idle',!!document.fullscreenElement && !guide.open);
});
for(const event of ['pointermove','pointerup','keydown']){
  window.addEventListener(event,revealFullscreen,{passive:true,capture:true});
}
document.addEventListener('close',revealFullscreen,true);
