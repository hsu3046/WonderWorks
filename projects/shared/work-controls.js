// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// This layer is mounted only by the gallery. Each work owns its input handlers,
// playback state and simulation. Never replace buttons or their event targets.
const guide = document.querySelector('#ww-guide');
const opener = document.querySelector('#ww-open');
const korean = document.documentElement.lang === 'ko';
const work = document.body.dataset.wwWork;
const hidden = () => document.dispatchEvent(new Event('study-visibility'));

function showGuide() {
  if (document.querySelector('dialog[open]') || document.pointerLockElement) return;
  guide.showModal();
  hidden();
}
opener.addEventListener('click', showGuide);
guide.querySelector('[data-ww-close]').addEventListener('click', () => guide.close());
guide.addEventListener('close', () => {
  hidden();
  opener.focus({preventScroll:true});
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
  const update = () => {
    const full = !!document.fullscreenElement;
    toggle.textContent = full ? (korean ? '전체 화면 종료' : 'Exit fullscreen') : (korean ? '전체 화면' : 'Fullscreen');
    toggle.dataset.wwIcon = full ? 'arrows-in' : 'arrows-out';
  };
  toggle.addEventListener('click', async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
      guide.close();
    } catch (error) {
      console.warn('Fullscreen unavailable',error);
      toggle.textContent = korean ? '전체 화면을 사용할 수 없습니다' : 'Fullscreen unavailable';
    }
  });
  document.addEventListener('fullscreenchange',update);
  update();
  guide.append(toggle);
}

// Observe only controls that change state, never the scene's counters or frames.
const byId = {
  'ww-open':'info', 'settings-close':'x','guide-close':'x','close-letter':'x','close-dialog':'x',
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
