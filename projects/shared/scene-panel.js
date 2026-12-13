// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Reparent live nodes so each scene keeps its state, input handlers and outputs.
const layouts={
  lightning:['#sound','.instruments','.actions','#reset'],
  harbor:['#pause','footer.hud nav','#settings'],
  pond:['#feed','footer nav','#settings','#observation'],
  aquarium:['#tank-controls'],
  foliage:['.botanical nav','.console'],
  skyglider:['.journey-controls','#home','.tools','.telemetry','#guide .speed-label','#guide #speed'],
  'golden-temple':['#controls','#hud'],
  afterglow:['#lighting','#reset','#repeat','#rate'],
  kyoto:['#center','#speed','#reset','#stats'],
  watershed:['#prev','#next','#speed'],
  christmas:['#language'],
  shabon:['#menu'],
  'lock-in-youth':['#day','body>nav','body>aside','#download'],
  gyeongbokgung:['#chapters','#stage aside'],
  'cd-collection':['#browse','#controls','#readout','#byline'],
  'commerce-globe':['#session','#controls','#readout'],
  tension:['#controls','#readout'],cocoon:['#controls','#readout'],membrane:['#controls','#readout'],
  whiteout:['#controls','#readout'], quarantine:['#controls','#readout'],
  crawler:['.input-section','.habitat-footer','.field-panel','.discovered'],
  foil:['#toggle-card','#reset-view','aside.studio'],
  bloom:['#transform','#reset','main>aside'],
  prism:['#card-prev','#card-next','.view-actions','main>aside'],
  chroma:['#pause','#restart','#snapshot','main>aside'],
  cassette:['.deck','main>aside'],
  origami:['#about','.stage-tools','.transport','main>aside'],
  dearly:['#desk-note','#sound','#remove-stamp','.bottom-nav','.stationery']
};
const studios=new Set(['foil','bloom','prism','chroma','cassette','origami','dearly','crawler']);
export function mountPanel(work,guide){
  if(work==='pendulum'){
    window.addEventListener('ww-cathedral-ready',event=>{
      if(event.detail?.frame!==document.querySelector('iframe')?.contentWindow)return;
      cathedralPanel(guide,event.detail.gui);
    });
    const gui=document.querySelector('iframe')?.contentWindow?.cathedral?.gui;
    if(gui)cathedralPanel(guide,gui);
  }
  const selectors=layouts[work];
  if(!selectors)return;
  const panel=document.createElement('div');
  panel.className='ww-scene';
  if(studios.has(work))document.body.classList.add('ww-studio');
  guide.querySelector('#ww-description').after(panel);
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
    const observer=new MutationObserver(()=>{
      if(document.querySelector('#controls')){mount();observer.disconnect()}
    });
    observer.observe(document.body,{childList:true});
  }
  mount();
  // Some modules build their controls only after the first GPU frame.
  window.addEventListener('load',mount,{once:true});
  guide.addEventListener('beforetoggle',e=>{
    if(e.newState!=='open')return;
    mount();
    if(work==='shabon')panel.querySelector('#menu').hidden=false;
    if(work==='lock-in-youth')panel.querySelector('aside').hidden=false;
    if(work==='pond'||work==='harbor')panel.querySelector('#settings').hidden=false;
  });
  panel.addEventListener('click',event=>{
    const button=event.target.closest('button');
    if(!button)return;
    if(button.matches('[data-act=restart]')||work==='lock-in-youth'&&button.closest('aside'))guide.close();
    if(button.matches('#takeoff,#land,#feed,#strike,#browse,#transform,#toggle-card,#write-tab,#box-tab,[data-view],[data-camera]')||
       (['whiteout','quarantine'].includes(work)&&button.closest('#controls')))guide.close();
  });
  if(work==='aquarium'){
    const reset=panel.querySelector('#reset');
    if(reset)reset.textContent='정면으로 돌아가기';
  }
  if(work==='shabon'){
    window.addEventListener('keydown',e=>{
      if(e.key==='Escape'&&!guide.open){e.stopImmediatePropagation();document.querySelector('#ww-open').click();}
    },true);
    guide.addEventListener('close',()=>window.__app?.openMenu?.(false));
  }
}

// lil-gui lives inside the renderer's iframe. Its controllers own validation,
// listeners, and expensive finish-change callbacks (e.g. light baking).
function cathedralPanel(guide,gui){
  if(guide.querySelector('.ww-cathedral'))return;
  const box=document.createElement('div');
  box.className='ww-scene ww-cathedral';
  const readers=[];
  function add(group){
    for(const controller of group.controllers){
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
      const heading=document.createElement('h3');heading.textContent=folder._title;box.append(heading);
      add(folder);
    }
  }
  function refresh(){for(const read of readers)read()}
  add(gui);refresh();
  guide.querySelector('dl').before(box);
  let timer;
  function sync(){
    clearInterval(timer);
    if(guide.open){refresh();timer=setInterval(refresh,500)}
  }
  guide.addEventListener('toggle',sync);sync();
}
