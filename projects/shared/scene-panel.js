// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Reparent live nodes so each scene keeps its state, input handlers and outputs.
import {standardMenu,placeTool} from './work-menu.js';
import {label,transport} from './session-tools.js';
import {bindMusic} from './music.js';
const layouts={
  kuroshio:['#tank-options'],
  'good-dog':['#settings'],
  lightning:['.instruments','.actions'],
  harbor:['#settings'],
  pond:['nav[aria-label="Camera viewpoints"]','#settings'],
  'moonlit-river':['nav[aria-label="Camera viewpoints"]','#settings'],
  'fog-mountain':['nav[aria-label="Camera viewpoints"]','#settings'],
  aquarium:['#tank-controls'],
  'bukchon-alley':['#settings'],
  'heel-walk':['#settings'],
  foliage:['.botanical nav','.console'],
  'golden-temple':['#controls'],
  'cd-collection':['#browse','#controls'],
  tension:['#controls'],
  crawler:['.input-section','.habitat-footer','.field-panel','.discovered'],
  foil:['#toggle-card','#reset-view','aside.studio'],
  bloom:['#transform','#reset','main>aside'],
  prism:['#card-prev','#card-next','.view-actions','main>aside'],
  chroma:['#pause','#restart','#snapshot','main>aside'],
  cassette:['.deck','main>aside'],
  origami:['.stage-tools','.transport','main>aside'],
  dearly:['#remove-stamp','.bottom-nav','.stationery']
};
const studios=new Set(['foil','bloom','prism','chroma','cassette','origami','dearly','crawler']);
// Keep each scene's audio engine and shortcuts as the source of truth.
export function soundControl(toggle){
  const button=document.createElement('button');
  button.id='ww-sound';
  button.type='button';
  button.onclick=event=>{
    toggle();
    // Space also steers, jumps or pauses. Do not leave it on the speaker after a click.
    if(event.detail)button.blur();
  };
  const work=document.body.dataset.wwWork;
  if(['harbor','aquarium','ocean','pendulum','shabon'].includes(work) && document.body.dataset.wwMode!=='recording') bindMusic(work,button);
  if (standardMenu) placeTool(button);
  else document.querySelector('#ww-camera,#ww-tools > #ww-fullscreen[data-ww-icon^=frame-],#ww-open').before(button);
  return on=>{
    button.dataset.wwIcon=on?'speaker-high':'speaker-slash';
    button.ariaLabel=button.title=on?label('Mute sound','소리 끄기','音を消す'):label('Enable sound','소리 켜기','音を出す');
    button.ariaPressed=String(on);
  };
}

function bindSound(work){
  const selector={
    'jiwon-cafe':'#sound','dinosaur-museum':'#sound',
    crawler:'#sound',bloom:'#sound',foil:'#sound',prism:'#sound',origami:'#sound',cassette:'#sound',
    'studio-8277':'#sound',chromatography:'#sound',skyline:'#sound',handcraft:'#sound',parallax:'#sound','good-dog':'#sound',harbor:'#sound',
    formicarium:'#sound',karst:'#sound',labyrinth:'#sound','gacha-yokocho':'#sound',chameleon:'#sound',kuroshio:'#sound','heel-walk':'#sound','small-hours':'#sound',paragliding:'#sound','plush-parlor':'#sound',pisa:'#sound',reefbreak:'#sound',
    'marble-post':'#sound','world-tree':'#sound','quarks-to-cosmos':'#sndBtn',afterglow:'#sound',lightning:'#sound','soft-serve':'#sound',dearly:'#sound',foliage:'#sound',pond:'#sound','moonlit-river':'#sound','fog-mountain':'#sound','bukchon-alley':'#sound',skyglider:'#sound',whiteout:'#sound','golden-temple':'#sound',
    'commerce-globe':'#sound',cocoon:'#sound','cd-collection':'#sound',membrane:'#sound',tension:'#sound',chroma:'#sound',citrus:'#sound',melon:'#sound',shabon:'[data-act=sound]',quarantine:'#sound'}[work] ?? (document.querySelector('.ww-stage') ? '#sound' : null);
  if(!selector)return;
  function bind(){
    const original=document.querySelector(selector);
    if(!original)return false;
    original.style.setProperty('display','none','important');
    const set=soundControl(()=>original.click());
    const state=work==='shabon'?document.querySelector('#snd'):original;
    const sync=()=>set(work==='shabon'?state.ariaPressed==='false':state.ariaPressed==='true');
    new MutationObserver(sync).observe(state,{attributes:true,attributeFilter:['aria-pressed'],childList:true,subtree:true,characterData:true});
    sync();
    return true;
  }
  if(!bind()){
    const observer=new MutationObserver(()=>{if(bind())observer.disconnect()});
    observer.observe(document.body,{subtree:true,childList:true});
  }
}

export function mountPanel(work,guide){
  if(document.body.dataset.wwMode==='recording')return;
  if(['aquarium','ocean'].includes(work)){
    let enabled=true;
    const set=soundControl(()=>set(enabled=!enabled));
    set(enabled);
  }
  bindSound(work);
  if(work==='pendulum'){
    // The settings API arrives asynchronously from the scene iframe.
    const opener=document.getElementById('ww-open');
    opener.hidden=true;
    window.addEventListener('ww-cathedral-ready',event=>{
      if(event.detail?.frame!==document.querySelector('iframe')?.contentWindow)return;
      cathedralPanel(guide,event.detail.gui);
    });
    const gui=document.querySelector('iframe')?.contentWindow?.cathedral?.gui;
    if(gui)cathedralPanel(guide,gui);
  }
  // Keep live status separate from the fixed signature, even with a wrapped title.
  if(['cocoon','membrane'].includes(work)){
    // The original animation still writes to this status node.
    const status=document.querySelector('#readout');
    status.hidden=true;
    document.body.append(status);
  }
  if(['whiteout','cd-collection'].includes(work)){
    document.body.append(document.querySelector('#readout'));
  }
  if(['aquarium','prism','bloom','pendulum','dearly','chroma','foil','origami'].includes(work)){
    guide.classList.add('ww-wide');
  }
  const selectors=layouts[work];
  if(!selectors)return;
  const panel=document.createElement('div');
  panel.className='ww-scene';
  if(studios.has(work))document.body.classList.add('ww-studio');
  guide.querySelector('#ww-content').before(panel);
  function mount(){
    for(const selector of selectors){
      const el=document.querySelector(selector);
      if(!el||guide.contains(el))continue;
      if(el.matches('aside,.field-panel,.stationery,.input-section,.discovered')&&studios.has(work))el.classList.add('ww-editor');
      if(el.matches('#settings,#menu'))el.hidden=false;
      panel.append(el);
    }
  }
  if(work==='golden-temple'&&!document.querySelector('#controls')){
    const opener=document.getElementById('ww-open');
    opener.hidden=true;
    const observer=new MutationObserver(()=>{
      if(document.querySelector('#controls')){mount();opener.hidden=false;observer.disconnect()}
    });
    observer.observe(document.body,{childList:true});
  }
  mount();
  if(work==='prism'){
    const row=panel.querySelector('.view-actions');
    row.prepend(panel.querySelector('#card-prev'));
    row.append(panel.querySelector('#card-next'));
  }
  // Some modules build their controls only after the first GPU frame.
  window.addEventListener('load',mount,{once:true});
  guide.addEventListener('beforetoggle',e=>{
    if(e.newState!=='open')return;
    mount();
    if(work==='aquarium'&&panel.querySelector('#panel[hidden]')){
      panel.querySelector('#tabs:not([hidden]) button')?.click();
    }
    if(['pond','harbor','moonlit-river','fog-mountain'].includes(work))panel.querySelector('#settings').hidden=false;
  });
  panel.addEventListener('click',event=>{
    const button=event.target.closest('button');
    if(!button)return;
    if(button.matches('[data-act=restart]'))guide.close();
    if(button.matches('#strike,#browse,#transform,#toggle-card,#write-tab,#box-tab,[data-view],[data-camera],[data-chart]'))guide.close();
  });
}

// lil-gui lives inside the renderer's iframe. Its controllers own validation,
// listeners, and expensive finish-change callbacks (e.g. light baking).
function cathedralPanel(guide,gui){
  if(guide.querySelector('.ww-cathedral'))return;
  const box=document.createElement('div');
  box.className='ww-scene ww-cathedral';
  document.getElementById('ww-open').hidden=false;
  const readers=[];
  function add(group){
    for(const controller of group.controllers){
      if(controller.property==='paused'){
        const sync=transport(()=>{
          controller.setValue(!controller.getValue());
          controller._callOnFinishChange();
        },()=>!controller.getValue());
        document.querySelector('iframe').contentWindow.addEventListener('keydown',event=>{
          // The frame can register its own keydown handler after the settings panel.
          if(event.code==='Space')requestAnimationFrame(sync);
        });
        continue;
      }
      if(controller._name==='Sound'){
        const set=soundControl(()=>{
          controller.setValue(!controller.getValue());
          controller._callOnFinishChange();
          set(controller.getValue());
        });
        document.querySelector('iframe').contentWindow.addEventListener('keyup',event=>{
          if(event.code==='KeyM')set(controller.getValue());
        });
        set(controller.getValue());
        continue;
      }
      if(!['radius','amplitude','earth','daylight','sunElevation','glass','reflections'].includes(controller.property))continue;
      const row=document.createElement('label');
      const title=document.createElement('span');
      title.textContent=controller._name;
      row.append(title);
      const value=controller.getValue();
      const output=document.createElement('output');
      if(controller._disabled){
        row.append(output);
        readers.push(()=>{output.value=String(controller.getValue())});
      }else if(controller._values){
        const choices=document.createElement('div');
        controller._values.forEach((v,i)=>{
          const b=document.createElement('button');
          b.type='button';b.textContent=controller._names[i];
          b.onclick=()=>{controller.setValue(v);controller._callOnFinishChange();refresh()};
          readers.push(()=>b.setAttribute('aria-pressed',String(controller.getValue()===v)));
          choices.append(b);
        });
        row.append(choices);
      }else{
        const input=document.createElement('input');
        input.type=typeof value==='boolean'?'checkbox':'range';
        if(input.type==='range'){
          input.min=controller._min;input.max=controller._max;input.step=controller._step;
          row.append(output);
          readers.push(()=>{input.value=controller.getValue();output.value=input.value});
        }else readers.push(()=>{input.checked=controller.getValue()});
        input.oninput=()=>{controller.setValue(input.type==='range'?input.valueAsNumber:input.checked);refresh()};
        input.onchange=()=>controller._callOnFinishChange();
        row.append(input);
      }
      box.append(row);
    }
    for(const folder of group.folders){
      if(!['Pendulum','Light','Materials'].includes(folder._title))continue;
      const heading=document.createElement('h3');heading.textContent=folder._title;box.append(heading);
      add(folder);
    }
  }
  function refresh(){for(const read of readers)read()}
  add(gui);refresh();
  // The model arrives after the frame, so name the language of its controls here.
  box.lang=document.documentElement.lang;
  guide.querySelector('#ww-content').before(box);
  let timer;
  function sync(){
    clearInterval(timer);
    if(guide.open){refresh();timer=setInterval(refresh,500)}
  }
  guide.addEventListener('toggle',sync);sync();
}

// Forward common actions through their original buttons. This preserves scene
// shortcuts, delegated events, export formats and the native disabled state.
export function mountActions(work,guide,language,lang){
  const bar=guide.querySelector('#ww-actions');
  const close=bar.querySelector('[data-ww-close]');
  const names={
    reset:['Reset view','시점 초기화','視点をリセット','arrow-counter-clockwise'],
    restart:['Restart','다시 시작','最初から','arrow-counter-clockwise'],
  };
  const special={
    foil:'#reset-view',
    chroma:'#restart'
  };
  const restart=['chroma','citrus','melon','crawler'];
  let activeSource;
  function mount(){
    const source=guide.querySelector(special[work]||'#reset')||
      [...guide.querySelectorAll('button:not(#ww-actions button)')].find(b=>/^(Restart|Replay|New cell)$/i.test(b.textContent.trim()));
    if(!source || activeSource===source)return;
    activeSource=source;
    source.dataset.wwDelegated='reset';
    // These studios have their own editing controls or a start-over action.
    if (['foliage','ocean','cassette','bloom','foil','prism'].includes(work))return;
    const button=document.createElement('button');
    button.type='button';
    button.dataset.action='reset';
    button.lang=lang;
    const name=names[restart.includes(work)?'restart':'reset'];
    button.title=button.ariaLabel=name[language];
    button.dataset.wwIcon=name[3];
    const sync=()=>{
      button.disabled=source.disabled;
      button.hidden=source.hidden;
    };
    button.onclick=()=>source.click();
    new MutationObserver(sync).observe(source,{attributes:true,attributeFilter:['disabled','hidden']});
    bar.insertBefore(button,close);
    sync();
  }
  guide.addEventListener('beforetoggle',e=>{if(e.newState==='open')mount()});
  guide.addEventListener('toggle',()=>{if(guide.open)mount()});
}
