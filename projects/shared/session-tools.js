// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// A work keeps its own clock and event handlers. The gallery only forwards
// gestures and mirrors the accessible state of a button that actually exists.
import {standardMenu,placeTool} from './work-menu.js';
import {photograph} from './photo.js';
const work = document.body.dataset.wwWork;
const tools = document.getElementById('ww-tools');
const opener = document.getElementById('ww-open');
const lang = document.getElementById('ww-signature').lang;
const index = ['en','ko','ja'].indexOf(lang);
export const label = (en, ko, ja) => [en,ko,ja][index] || en;
const play = label('Play','재생','再生');
const pause = label('Pause','일시 정지','一時停止');
export const startText = label('START','시작','スタート');
const restart = label('RESTART','다시 시작','もう一度');
const save = label('Save a photo','사진 저장','写真を保存');
tools.lang = lang;
tools.setAttribute('role','group');
tools.ariaLabel = label('Controls','작품 조작','作品の操作');
const originals = {
  'jiwon-cafe':'#photo',
  karst:'#photo',
  formicarium:'#capture',
  'dinosaur-museum':'#capture',
  chameleon:'#photo',kuroshio:'#photo','small-hours':'#photo',paragliding:'#photo',
  'plush-parlor':'#photo', pisa:'#photo',
  chroma:'#snapshot', foliage:'#save', prism:'#save', foil:'#save', cassette:'#save',
  origami:'#capture', skyglider:'#capture', skyline:'#shot', chromatography:'#save',
};
const players = {
  'jiwon-cafe':'#play',
  karst:'#play',
  'gacha-yokocho':'#pause','plush-parlor':'#pause',parallax:'#pause',handcraft:'#play','heel-walk':'#play',
  skyline:'#orbit', 'marble-post':'#play', 'world-tree':'#pause', 'bukchon-alley':'#play',
  'quarks-to-cosmos':'#tour', origami:'#play', cassette:'#play',
  harbor:'#pause', foliage:'#pause', chroma:'#pause', crawler:'#pause',
  'moonlit-river':'#pause', 'fog-mountain':'#pause',
  'golden-temple':'#controls button', cocoon:'#controls button', membrane:'#controls button',
};
export function action(name, click) {
  const button=document.createElement('button');
  button.id='ww-'+name;
  button.type='button';
  button.addEventListener('click', event=>{
    click();
    if(event.detail)button.blur();
  });
  const frame=tools.querySelector('#ww-fullscreen[data-ww-icon^=frame-]');
  if (standardMenu && name==='camera') placeTool(button);
  else if (name==='play') tools.prepend(button);
  else if (name==='camera' && frame) frame.before(button);
  else opener.before(button);
  return button;
}
export function syncButton(button,icon,title) {
  button.dataset.wwIcon=icon;
  button.title=button.ariaLabel=title;
}
function mirror(source,button,update) {
  const sync=()=>{
    button.disabled=source.disabled;
    button.hidden=source.hidden;
    update();
  };
  new MutationObserver(sync).observe(source,{attributes:true,attributeFilter:['disabled','hidden','aria-label','aria-pressed'],childList:true,characterData:true,subtree:true});
  sync();
}
// The keyboard path and the gallery button always share a single clock.
export function transport(toggle, playing) {
  const button=action('play',()=>{toggle();sync()});
  function sync() {
    const active=playing();
    syncButton(button,active?'pause':'play',active?pause:play);
  }
  sync();
  return sync;
}
function attachPlayback(source) {
  const tape=work==='cassette';
  const started=()=> {
    if (tape || work==='quarks-to-cosmos' || work==='skyline') return source.ariaPressed==='true';
    return /pause|일시\s*정지|一時停止/i.test(source.ariaLabel || source.textContent);
  };
  // A continuous transport (step, play, step) remains usable as a unit.
  // Suppress only the standalone button that this tool replaces.
  if (!['marble-post','bukchon-alley','quarks-to-cosmos','cassette','origami'].includes(work)) {
    source.dataset.wwDelegated='pause';
  }
  const button=action('play',()=> {
    if (tape && started()) document.querySelector('#stop').click();
    else source.click();
  });
  mirror(source,button,()=>{
    const active=started();
    const title=work==='skyline' ? (active?label('Stop rotating','회전 멈추기','回転を停止'):label('Auto-rotate','자동 회전','自動回転')) : (active?pause:play);
    syncButton(button,active?'pause':'play',title);
  });
}
// Film players also have a transport in a shadow tree. Mirror the same clock.
export function attachPlayer(toggle) {
  if (!document.getElementById('ww-play')) attachPlayback(toggle);
}
function mount(){
  if (work==='reefbreak' && !document.getElementById('ww-view')) {
    const view=action('view',()=>document.getElementById('view').click());
    syncButton(view,'eye',label('Switch view (C)','시점 전환 (C)','視点切り替え (C)'));
    tools.prepend(view);
  }
  if (work==='lightning' && !document.getElementById('ww-play')) {
    const canvas=document.querySelector('#world[data-ww-paused]');
    if (canvas) {
      const sync=transport(()=>canvas.dispatchEvent(new Event('ww-play')),()=>canvas.dataset.wwPaused==='false');
      new MutationObserver(sync).observe(canvas,{attributes:true,attributeFilter:['data-ww-paused']});
    }
  }
  if (players[work] && !document.getElementById('ww-play')) {
    const source=[...document.querySelectorAll(players[work])].find(button=>button.id||/^(pause|play|resume)$/i.test(button.textContent.trim()));
    if (source) attachPlayback(source);
  }
  if (originals[work] && !document.getElementById('ww-camera')) {
    const source=document.querySelector(originals[work]);
    if(source) {
      const button=action('camera',()=>source.click());
      syncButton(button,'camera',save);
      source.dataset.wwDelegated='capture';
      mirror(source,button,()=>{});
    }
  }
}
function translateStart() {
  const start=document.querySelector(work==='afterglow' ? '#start span' : '#ww-game-start');
  if (!start) return;
  const update=()=>{
    const value=start.textContent.trim();
    const text=value==='START'?startText:value==='RESTART'?restart:null;
    if(text && text!==value)start.textContent=text;
  };
  start.lang=lang;
  update();
  new MutationObserver(update).observe(start,{childList:true});
}
export function mountTools() {
  if(document.body.dataset.wwMode==='recording')return;
  const finalMount=()=>{
    mount();
    translateStart();
    if (!originals[work] && !['dearly','motion-reel','crawler'].includes(work) &&
        document.querySelector('canvas,iframe[data-scene]')) {
      const button=action('camera',async()=>{
        button.disabled=true;
        try {
          await photograph(work);
          notify(label('Photo saved','사진을 저장했습니다.','写真を保存しました。'));
        } catch (error) {
          console.warn('Photo unavailable',error);
          notify(label('Could not save this frame. Try again after playback starts.',
            '이 장면을 저장할 수 없습니다. 재생한 뒤 다시 시도해 주세요.',
            'この場面を保存できませんでした。再生してからもう一度お試しください。'));
        } finally {
          button.disabled=false;
        }
      });
      syncButton(button,'camera',save);
    }
  };
  mount();
  if(document.getElementById('ww-loading')) document.addEventListener('ww-first-frame',finalMount,{once:true});
  else finalMount();
}

let toastTimer;
function notify(message) {
  let status=document.getElementById('ww-notice');
  if (!status) {
    status=document.createElement('div');
    status.id='ww-notice';
    status.lang=lang;
    status.setAttribute('role','status');
    document.body.append(status);
  }
  clearTimeout(toastTimer);
  status.hidden=false;
  status.textContent=message;
  toastTimer=setTimeout(()=>{status.hidden=true},3300);
}
