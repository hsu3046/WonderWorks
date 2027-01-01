// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {controls} from './control-labels.js';

// Each selector names a native control strip outside the shared dialog.
// Never translate the whole document. It can contain letters, user-supplied
// URLs, a web page, archive material or a collection of album titles.
const strips = {
  'heel-walk':'#view,#note,.tags,.desk',
  formicarium:'#hud,#loading,#directions',
  paragliding:'#hud,#atlas,#toast,#end,#loading,#fallback,#scene',
  kuroshio:'#scene,#recording,#notice',
  'good-dog':'#view,#keys,#acts,#load',
  chameleon:'#chameleon-guide,#hud,#compass-hint',
  handcraft:'#dialogTitle,#rigTools,#content,#mode,.views,.layers,#browse,#dismiss,#search,#close',
  parallax:'#panel,#bridge,#mapModes,#lock,#contacts,#hud > header,#telemetry,#routeHint',
  'gacha-yokocho':'#sheet','plush-parlor':'#guide',pisa:'#sheet',reefbreak:'#guideSheet,#pauseSheet,#landing,#results,#toast',
  'gyeongbokgung':'#palace-archive,#palace-reader footer,#palace-reader header,.plate-image',
  'marble-post':'#stage,#loading b,#interface header,#inspection,#holdView,#hint,#transport,#guideSheet',
  'motion-reel':'#intro,#transport',
  'quarks-to-cosmos':'#cap,#tip,#way',
  'world-tree':'#world,#load span,#tools,#dock,#notes,#reload,#recording',
  'studio-8277':'#studio-toolbar,#dimensions,#manual,#thermal',
  'soft-serve':'#tip,#tray,#bar,#card',
  'bukchon-alley':'#bar',
  harbor:'#harbor-cameras',
  quarantine:'.keys,dialog#pause,#ward-menu',
  skyglider:'.touch-steer,#restore-ui',
  skyline:'#brand,#loader b,#sky-controls,#dock,#scene-picker,#zoom,#actions,#restore,#shelf,#guide,#recording,#featured',
  chromatography:'.top,.board-top,.tools,#desk,#speed,#flip,#zoom-controls,#back-flag,#zoom,#minus,#plus,#pan,#page-status,#dialog,#test-viewer,#retry,#focus,#film',
};
const korean = new Set(['formicarium','paragliding','kuroshio','parallax','gacha-yokocho','plush-parlor','pisa','reefbreak','skyline','world-tree','marble-post','studio-8277']);
// The ink studio's #brand is a maker's name. The skyline button names the work.
// The cave has its own language menu.
const exclude = 'body[data-ww-work=karst] .ww-own,.ww-tabs,body[data-ww-work=handcraft] #loaded,svg,script,style,kbd,textarea,[contenteditable],#ww-actions,#ww-description,#ww-content,.ww-variants,[data-ww-delegated],#sound,#pause:not(dialog),#ww-start-over,#card-name,#letterbox,#ink-name,body:not([data-ww-work=skyline]) #brand';
const fields = ['aria-label','title','placeholder'];

export function localizePanel(work, guide, lang) {
  const from=korean.has(work)?1:0;
  const to=['en','ko','ja'].indexOf(lang);
  if (to===from || to<0) return;
  const translations=new Map();
  const supplement=document.getElementById('ww-panel-copy');
  const entries=supplement?[...controls,...JSON.parse(supplement.textContent)]:controls;
  for (const row of entries) {
    if (!translations.has(row[from])) translations.set(row[from],row[to]);
  }
  if (work==='melon') translations.set('High',to===1?'강하게':'強い');
  if (work==='lightning') translations.set('Drift',to===1?'구름 이동 속도':'雲の速さ');
  if (work==='prism') translations.set('Cosmos',to===1?'우주':'宇宙');
  if (work==='heel-walk') { // Here these name a camera and an earlier version.
    translations.set('Back',to===1?'뒤':'後ろ');
    translations.set('Compare',to===1?'비교':'比較');
  }
  if (work==='soft-serve') translations.set('Flow',to===1?'나오는 양':'量');
  if (from===1) translations.set('일시정지',translations.get('일시 정지'));
  function translate(value) {
    if (!value) return;
    const token=value.trim().replace(/\s+/g,' ');
    const direct=translations.get(token);
    if (direct) return direct;
    // Hotkeys, step counters, and units remain the work's own.
    const suffix=token.match(/^(.+?)( \([^()]+\)| · [\d.]+(?: m)?)$/);
    if (suffix && translations.has(suffix[1])) return translations.get(suffix[1])+suffix[2];
    const step=token.match(/^(\d+ \/ \d+ · )(.+)$/);
    if (step && translations.has(step[2])) return step[1]+translations.get(step[2]);
    if(work==='paragliding'){
      const agl=token.match(/^지상 ([0-9,]+ m)$/);
      if(agl)return (to===2?'対地高度 ':'AGL ')+agl[1];
      const rate=token.match(/^비행 시간 (\d+)배속$/);
      if(rate)return (to===2?'時間倍率 ':'Time scale ')+rate[1]+'×';
      const landing=token.match(/^인터라켄 착륙장 중심에서 ([0-9,]+ m) 떨어진 곳에 착륙했습니다\.$/);
      if(landing)return to===2?'着陸地点はインターラーケンの着陸場の中心から'+landing[1]+'です。'
        :'You landed '+landing[1]+' from the centre of the Interlaken field.';
      if(token.includes(' · '))return token.split(' · ').map(part=>translate(part)??part).join(' · ');
    }
    if(work==='reefbreak'){
      const goal=token.match(/^(\d+)번 빠지면 종료 · 목표 ([\d,]+)점(?: · 최고 ([\d,]+)점)?$/);
      if(goal){
        const [,falls,points,best]=goal;
        return to===2?falls+'回落ちると終了 · 目標 '+points+'点'+(best?' · 最高 '+best+'点':'')
          :falls+' wipeouts · Goal '+points+(best?' · Best '+best:'');
      }
      const result=token.match(/^(.+ · )낙수 (\d+)회$/);
      if(result)return result[1]+(to===2?'落水'+result[2]+'回':result[2]+' wipeouts');
    }
    if(work==='soft-serve'){
      const keys=token.match(/^(.+): press 1 to (\d+)$/);
      if(keys)return (translations.get(keys[1])??keys[1])+(to===1?': 1~'+keys[2]+' 키로 고르기':'：1〜'+keys[2]+'キーで選ぶ');
    }
    if(work==='skyline'){
      const count=token.match(/^(\d+)곳 함께 보기$/);
      if(count)return to===2?count[1]+'か所を並べる':'Show '+count[1]+' together';
    }
    if(work==='skyline'||work==='chromatography'){
      const parts=token.split(' · ');
      if(parts.length>1 && parts.some(part=>translations.has(part)))return parts.map(part=>translations.get(part)??part).join(' · ');
    }
    if (work==='pendulum') {
      const glass=token.match(/^([0-9.]+%) through the glass$/);
      if (glass) return (to===1?'유리 투과율 ':'ガラスの透過率 ')+glass[1];
    }
    if(work==='chromatography') {
      const ink=token.match(/^(About|Choose) (.+)$/);
      if(ink) {
        if(ink[1]==='About')return ink[2]+(to===1?' 정보':'の詳細');
        if(!ink[2].includes(' ')||/^[A-Z]/.test(ink[2]))return ink[2]+(to===1?' 선택':'を選ぶ');
      }
      const flow=token.match(/^(.+) flow · (.+)$/);
      const names = {'Very wet':['아주 풍부함','非常に多い'], Wet:['풍부함','多い'], 'Slightly wet':['약간 풍부함','やや多い'],
        Average:['보통','標準'],'Slightly dry':['약간 적음','やや少ない'],Dry:['적음','少ない']};
      const amount=flow && names[flow[1]]?.[to-1];
      if(amount) return (to===1?'잉크 양 ':'インク量 ')+amount+' · '+flow[2];
    }
  }
  function text(node) {
    const element=node.parentElement;
    if(!element || !node.data.trim() || element.closest(exclude))return;
    const label=translate(node.data);
    if(label && label!==node.data.trim()) {
      // Preserve surrounding spaces and adjacent SVGs, sliders and counters.
      node.replaceData(node.data.search(/\S/),node.data.trim().length,label);
      element.lang=lang;
    }
  }
  function attribute(element,field) {
    const source=element.getAttribute(field);
    const label=translate(source);
    if(label && label!==source && !element.closest(exclude)) {
      element.setAttribute(field,label);
      element.lang=lang;
    }
  }
  function apply(root) {
    if(root.nodeType===Node.TEXT_NODE)return text(root);
    if(root.nodeType!==Node.ELEMENT_NODE || root.closest(exclude))return;
    const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
    while(walker.nextNode())text(walker.currentNode);
    for(const el of [root,...root.querySelectorAll('[aria-label],[title],[placeholder]')]) {
      for(const name of fields)attribute(el,name);
    }
  }
  // Only translate what a scene actually changed. Never clone controls or
  // replace their parents — the original listeners and keyboard state survive.
  const watch=new MutationObserver(records=>{
    for(const r of records) {
      if(r.type==='attributes') attribute(r.target,r.attributeName);
      else if(r.type==='characterData') text(r.target);
      else for(const node of r.addedNodes)apply(node);
    }
  });
  const roots=new WeakSet();
  function bind(root) {
    if(roots.has(root))return;
    roots.add(root);
    apply(root);
    watch.observe(root,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:fields});
  }
  // Waiting for the first open lets the studios wire their original controls.
  guide.addEventListener('beforetoggle',e=>{if(e.newState==='open') bind(guide)});
  guide.addEventListener('toggle',()=>{if(guide.open)bind(guide)});
  if(guide.open)bind(guide);
  const scene=work==='marble-post' && document.getElementById('scene');
  if(scene)attribute(scene,'aria-label');
  if (!strips[work]) return;
  const init=()=>document.querySelectorAll(strips[work]).forEach(bind);
  init();
  // Some work-specific dialogs are created on their first visit.
  if (supplement) document.addEventListener('beforetoggle',event=>{
    if(event.newState==='open' && event.target.matches(strips[work]))bind(event.target);
  },true);
  if(work==='gyeongbokgung')document.addEventListener('ww-archive-ready',init,{once:true});
  document.addEventListener('ww-first-frame',init,{once:true});
  window.addEventListener('load',init,{once:true});
}
