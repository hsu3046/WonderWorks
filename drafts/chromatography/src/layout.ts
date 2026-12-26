// SPDX-License-Identifier: GPL-3.0-only · © 2026 AIB Inc.
import {icon, pipette, symbol, toolIcon, type Icon} from './icons.ts';
import {inks} from './catalog.ts';
import {tools,nibs,nibNames, type Tool} from './brush.ts';
import type {Plate} from './studies.ts';
import {drying} from './drying.ts';

export const button=(id:string,label:string,glyph:Icon,show=false)=>`<button class="action" id="${id}" type="button" aria-label="${label}" title="${label}">${icon(glyph)}${show?`<span>${label}</span>`:''}</button>`;
export const names:Record<Tool,string>={nib:'Fountain pen',brush:'Brush',drop:'Dropper',water:'Water'};
export const studies:Record<Plate,[name:string,desc:string]>={
  tide:['Tide','Teal and copper meet in one sweeping stroke.'],
  swab:['Writing samples','Compare five nibs and a brush with your current ink.'],
  meeting:['Wet on wet','Drop two inks onto a wet sheet and watch them mingle.'],
  methods:['Compare mixes','Compare a premix with layers on wet and dry paper.'],
  lilacs:['Three lilacs','Compare LAMY Dark Lilac with three recipes from Mountain of Ink.'],
  archive:['Ink chart','See all 42 inks side by side on the same paper.'],
  blank:['New sheet','Start with a blank sheet.']
};
export const shortStudy:Record<Plate,string>={
  tide:'Tide',swab:'Swatch',meeting:'Wet inks',methods:'Mixes',lilacs:'Lilacs',archive:'Chart',blank:'Blank'
};
export const q=<E extends HTMLElement=HTMLElement>(selector:string,root:ParentNode=document)=>root.querySelector<E>(selector)!;
export const all=<E extends HTMLElement=HTMLElement>(selector:string,root:ParentNode=document)=>Array.from(root.querySelectorAll<E>(selector));
export const on=(id:string,click:()=>void)=>{q('#'+id).onclick=click};
export const label=(node:HTMLElement,value:string)=>{node.title=value;node.setAttribute('aria-label',value)};
export const pressed=(node:HTMLElement,value:boolean)=>node.setAttribute('aria-pressed',String(value));
export function field(id:string,name:string,min:number,max:number,step=1){
  return `<label class="field" for="${id}"><span>${name}</span><input id="${id}" aria-label="${name}" type="range" min="${min}" max="${max}" step="${step}"><output for="${id}" id="${id}-value"></output></label>`;
}
export function setRange(id:string,value:number,caption:string){
  const input=q<HTMLInputElement>('#'+id);
  input.value=String(value);
  input.style.setProperty('--ratio',100*(value-Number(input.min))/(Number(input.max)-Number(input.min))+'%');
  input.setAttribute('aria-valuetext',caption);
  q('#'+id+'-value').textContent=caption;
}
export const swatch=(id:string,spot=false)=>{
  const k=inks.findIndex(ink=>ink.id===id);
  const w=spot?88:150,start=spot?146:0;
  const x=100*(240*(k%6)+start)/(1440-w),y=100*(Math.floor(k/6)*100+(spot?6:0))/(700-(spot?88:100));
  return `<i class="chip ${spot?'spot':'stroke'}" aria-hidden="true" style="background-size:${144000/w}% ${70000/(spot?88:100)}%;background-position:${x}% ${y}%"></i>`;
};
export function layout(){
  q('#scene').innerHTML=`
  <header class="top">
    <div class="brand">${symbol}<h1>Chromatography</h1></div>
    <div class="head-actions">
      ${button('ink-tests','Ink tests','proofs',true)}
      ${button('help','Guide','guide',true)}<span class="divider"></span>
      ${button('clear','New sheet','sheet',true)}
      ${button('save','Save PNG','save',true)}
    </div>
  </header>
  <section class="board" aria-label="Drawing surface">
    <div class="board-top">
      <div class="cluster">
        <button id="studies" class="action" aria-haspopup="dialog">${icon('plates',17)}<span>Studies</span><b id="plate"></b>${icon('down',14)}</button>
        <i class="divider"></i>
        ${button('undo','Undo (⌘ Z)','undo')}${button('redo','Redo (⇧ ⌘ Z)','redo')}
      </div>
      <div class="cluster time">
        <span id="phase"><i></i><span>Wet</span></span>
        <div id="speed" role="group" aria-label="Drying speed">
          ${drying.map(({rate,name,hint})=>`<button type="button" data-speed="${rate}" title="${hint}">${name}</button>`).join('')}
          <button type="button" id="speed-step" aria-haspopup="dialog">${icon('clock',15)}<span></span>${icon('down',13)}</button>
        </div>
      </div>
    </div>
    <div id="page-frame">
      <div id="leaf">
        <canvas id="art" tabindex="0" aria-label="Paper. Press or drag to draw. Use the arrow keys to move and hold Enter to draw."></canvas>
        <div id="cursor" aria-hidden="true" hidden>
          ${pipette}
        </div>
        <div id="page-status" hidden>Redrawing the sheet…</div>
        <button id="back-flag" hidden>Back of sheet · Return to front</button>
        <div id="key" hidden></div>
      </div>
    </div>
    <div class="board-bottom">
      <div class="cluster zoom">
        ${button('minus','Zoom out','minus')}<button id="zoom" title="Reset zoom">100%</button>${button('plus','Zoom in','plus')}
        ${button('pan','Pan','drag')}
      </div>
      <div class="tools" role="group" aria-label="Drawing tools">
        ${tools.map((t,i)=>`<button data-tool="${t}" title="${names[t]} (${i+1})" aria-label="${names[t]}">${toolIcon(t)}<span>${names[t]}</span></button>`).join('')}
      </div>
      <div class="cluster look">
        ${button('light','Move light','sun')}${button('tilt','Tilt paper','tilt')}
        <i class="divider"></i>${button('focus','Hide tools (F)','focus')}
      </div>
    </div>
  </section>
  <aside id="desk" aria-label="Inks and tools">
    <section class="drawer">
      <div class="deck-tabs">
        <div class="tabs" role="group" aria-label="Ink selection">
          <button id="one">Ink</button><button id="blend">Mix</button>
        </div>
        <button id="all" class="library-link" aria-haspopup="dialog">${icon('swatches',16)} All ${inks.length} inks ${icon('right',12)}</button>
      </div>
      <div id="single">
        <button id="current" aria-haspopup="dialog" title="Ink properties and review">
          <span id="brand"></span><strong id="ink-name"></strong>${icon('info',17)}<span id="flow-note"></span>
        </button>
        <div id="wells" class="wells"></div>
      </div>
      <div id="mixing" hidden>
        <div id="recipe"></div>
        <div class="mix-actions">
          <button id="add">${icon('plus',14)} Add ink</button>
          <button id="trials">Recipes ${icon('right',13)}</button>
        </div>
        <button id="methods" title="Compare premixing with wet and dry layers"><span id="ramp"></span>
          <span id="ratio"></span>Compare mixes ${icon('right',13)}</button>
      </div>
    </section>
    <section class="settings">
      <div class="group-title"><h2 id="tool-title">Brush</h2><button id="reset-tool">Reset</button></div>
      ${field('size','Width',5,130)}
      <div id="nibs" role="group" aria-label="Nib width presets" hidden>${nibs.map((n,i)=>`<button type="button" data-nib="${i}" aria-controls="size" title="${nibNames[i]}" aria-label="${n} · ${nibNames[i]}">${n}</button>`).join('')}</div>
      <div id="supply">${field('flow','Ink load',20,200)}${field('dilute','Water',0,95)}
        <div id="mica-row"><button id="mica" aria-haspopup="dialog">${icon('spark',16)}<span>Shimmer</span><b id="mica-name"></b>${icon('down',14)}</button>
          <button id="shake" title="Shake the bottle to disperse the shimmer">${icon('shake',16)}Shake</button></div>
      </div>
      <p id="water-note" hidden>Tap or drag to add water. Less water-resistant inks lift more readily when dry.</p>
    </section>
    <section class="paper">
      <div class="group-title"><h2>Paper</h2><button id="back">${icon('flip',15)}<span>Show back</span></button></div>
      <button id="stock" aria-haspopup="dialog"><i></i><b></b><small></small>${icon('down',16)}</button>
      <div id="rulings" role="group" aria-label="Paper ruling">${['Plain','Dots','Grid','Ruled'].map((n,i)=>`<button data-ruling="${i}">${n}</button>`).join('')}</div>
    </section>
    <div class="desk-foot"><button id="source">Field notes ${icon('right',12)}</button><span>© AIB Inc.</span></div>
  </aside>`;
}
