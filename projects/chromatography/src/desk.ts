// SPDX-License-Identifier: GPL-3.0-only · © 2026 AIB Inc.
import {quick,papers,inks,reviewURL,bottles,type Ink} from './catalog.ts';
import {letterForm,letterDialog} from './letterDialog.ts';
import type {Writing} from './lettering.ts';
import {icon} from './icons.ts';
import {clamp,tip,tools,nibs,nibNames,nibStop,penAt,penStep,legacyPenPosition,type Setup,type Tool} from './brush.ts';
import {all,field,names,on,pressed,q,setRange,studies,swatch} from './layout.ts';
import {drying,type DryingRate} from './drying.ts';
import {formula,powders,single,sum,tint,trials,type Powder,type Recipe} from './mix.ts';
import {bottle,mixOf,range,record,validFill,validPage,type Fill,type Page} from './pad.ts';
import {plates,type Plate} from './studies.ts';
import {openInkTests} from './testViewer.ts';
import {writingSamples} from './writing.ts';
import {describe,flakeName,shade,sheen,copyNote} from './inkLabels.ts';

const autoMetal=(recipe:Recipe)=>powders[formula(recipe,'auto').mica.findIndex(Boolean)];
const initialSizes={nib:nibStop(2),brush:42,drop:63,water:70};
const bookFilters=['All','Shading','Colour separation','Sheen','Shimmer','Pigment','Iron gall','Water resistant','Wet flow','Dry flow'];
const properties=(i:Ink)=>[true,i.shade>=2,!!i.split,!!i.sheen,!!i.mica,i.kind==='pigment',i.kind==='gall',i.resistance==='high',
  i.flow==='wet'||i.flow==='veryWet',i.flow==='dry'||i.flow==='light'];
const sampleLink=(name:string,url:string)=>`<a href="${url}" target="_blank" rel="noopener noreferrer">${name}${icon('link',13)}</a>`;
const anchor=(slug:string,name:string)=>sampleLink(name,reviewURL(slug));
const cardTitle=(ink:Ink)=>`<small>${ink.maker}</small><b>${ink.name}</b>`;
const tags=(ink:Ink)=>[
  ...(ink.kind!=='dye'?[describe[ink.kind]]:[]), ink.split?'Colour separation':ink.shade>=2?'Shading':'',
  ink.sheen?'Sheen':'',ink.mica?flakeName[ink.mica[0]]+' shimmer':''
].filter(Boolean).join(' · ')||'Dye';
const idName=(id:string)=>bottles.get(id)!.name;
const idLabel=(id:string)=>bottles.get(id)!.maker+' '+idName(id);
export type Settings={
  fill:Fill; solid:string; blend:Recipe; sizes:Record<Tool,number>; tool:Tool; flow:number; dilute:number;
  speed:DryingRate; ruling:number;
};
export const initial=():Settings=>({
  fill:bottle('chivor'), solid:'chivor',blend:[{id:'chivor',parts:2},{id:'yama',parts:1}],
  sizes:{...initialSizes}, tool:'brush',flow:100,dilute:0,speed:5,ruling:0,
});
export function validateDraft(raw:unknown):{settings:Settings;page:Page}{
  if(!record(raw)||!validPage(raw.page)||!record(raw.settings))throw Error('Invalid sheet');
  const a=raw.settings;
  const sizes=a.sizes,legacy='nib' in a;
  if(!validFill(a.fill)||typeof a.solid!=='string'||!bottles.has(a.solid)||!validFill({recipe:a.blend,powder:'original',amount:1})||!Array.isArray(a.blend)||a.blend.length<2||
    !record(sizes)||!tools.every(t=>t==='nib'&&!legacy?range(sizes[t],0,100):range(sizes[t],5,130))||
    !tools.some(t=>t===a.tool)||!range(a.flow,20,200)||!range(a.dilute,0,95)||
    !drying.some(d=>d.rate===a.speed)||!range(a.ruling,0,3)||!Number.isInteger(a.ruling))throw Error('Invalid controls');
  const settings={...a};
  delete settings.light;
  if(legacy){
    if(!range(a.nib,0,4)||!Number.isInteger(a.nib)||!range(sizes.nib,5,130))throw Error('Invalid nib');
    settings.sizes={...sizes,nib:legacyPenPosition(a.nib,sizes.nib)};
    delete settings.nib;
  }
  // Upgrade only the active well. Older marks keep their own powder and dose.
  if('paused' in settings){
    delete settings.paused;
    if(a.fill.powder==='original')settings.fill={...a.fill,powder:'auto'};
  }
  return {settings:settings as Settings,page:raw.page};
}
type Connect={
  write:(result:Writing,fresh:boolean)=>void;
  now:()=>number; change:()=>void; tool:()=>void; stock:(index:number)=>void; sheet:(plate:Plate,second?:string)=>void;
  flip:()=>void; message:(str:string)=>void; visibility:()=>void; page:()=>Page; isBack:()=>boolean;
};
export class Desk {
  private use:Connect;
  private state:Settings;
  private dialog=q<HTMLDialogElement>('#dialog');
  private filter=0;
  private activeSince=0;
  // Approximate settling, faster in Rouge Hématite. Only count time on a visible sheet.
  private suspension(now:number){
    const dose=this.state.fill.recipe;
    const rouge=dose.find(p=>p.id==='rouge')?.parts??0;
    const seconds=43-23*rouge/sum(dose);
    return clamp(.15+.85*Math.exp(-(now-this.activeSince)/seconds),.15,1);
  }
  private describeShake(){
    const percent=Math.round(100*this.suspension(this.use.now()));
    const el=q('#shake');
    el.title='About '+percent+'% of the shimmer is suspended. Shake to mix it back in.';
    el.setAttribute('aria-label',el.title);
  }
  private shakeFrame=0;
  private get blend(){return this.state.fill.recipe.length>1;}
  private get ink(){return bottles.get(this.state.solid)!;}
  get setup():Setup{
    const s=this.state;
    const contact=s.tool==='nib'?penAt(s.sizes.nib):{size:s.sizes[s.tool],nib:2};
    return {tool:s.tool,flow:s.flow,dilute:s.dilute,...contact};
  }
  // Settling only changes the charge picked up by the next stroke, not dry marks.
  fill(now:number){
    const f=this.state.fill;
    if(!mixOf(f).mica.some(x=>x>0))return f;
    this.describeShake();
    return {...f,amount:f.amount*this.suspension(now)};
  }
  constructor(state:Settings,use:Connect){
    this.use=use;this.state=state;
    this.dialog.onclose=()=>{if(!this.dialog.open)this.use.visibility()};
    this.dialog.onclick=e=>{if(e.target===this.dialog)this.close()};
    on('clear',()=>this.use.sheet('blank'));
    on('lettering',()=>{
      this.show('Handwriting',letterForm(),'letter-dialog');
      letterDialog(mixOf(this.state.fill),this.setup,this.use.page().plate!=='archive'&&!this.use.isBack(),
        (result,fresh)=>{this.close();this.use.write(result,fresh)});
    });
    on('one',()=>{if(this.blend)this.changeFill(bottle(this.state.solid))});
    on('blend',()=>{if(!this.blend)this.combine(this.state.blend)});
    on('methods',()=>this.use.sheet('methods'));
    on('all',()=>this.library(this.blend?0:-1));
    on('current',()=>this.details(this.ink));
    on('add',()=>this.library(this.state.fill.recipe.length));
    on('trials',()=>this.presets());
    on('mica',()=>this.powder());
    on('shake',()=>this.shake());
    q('#shake').onpointerenter=()=>this.describeShake();
    q('#shake').onfocus=()=>this.describeShake();
    on('reset-tool',()=>{
      state.flow=100;state.dilute=0;state.sizes[state.tool]=initialSizes[state.tool];
      this.sliders();use.change();
    });
    on('stock',()=>this.materials());
    on('back',use.flip);
    on('back-flag',use.flip);
    on('studies',()=>this.gallery());
    on('ink-tests',openInkTests);
    q('#ink-tests').setAttribute('aria-haspopup','dialog');
    for(const name of ['size','flow','dilute'] as const){
      const el=q<HTMLInputElement>('#'+name);
      el.oninput=()=>{
        if(name==='size')state.sizes[state.tool]=el.valueAsNumber;else state[name]=el.valueAsNumber;
        this.sliders();use.change();
      };
    }
    all('[data-tool]').forEach((el,i)=>el.onclick=()=>this.tool(tools[i]));
    all('[data-nib]').forEach((el,i)=>el.onclick=()=>{state.sizes.nib=nibStop(i);this.sliders();use.change()});
    all('[data-ruling]').forEach((el,i)=>el.onclick=()=>{state.ruling=i;this.paper();use.change()});
    this.sync();
  }
  sync(){this.dyes();this.sliders();this.paper()}
  tool(tool:Tool){
    this.state.tool=tool;
    this.sliders();this.use.tool();this.use.change();
  }
  sliders(){
    const s=this.state,t=s.tool;
    all('[data-tool]').forEach(el=>pressed(el,el.dataset.tool===t));
    q('#tool-title').textContent=names[t];
    const pen=t==='nib',setup=this.setup,grade=Math.round(setup.nib);
    const range=q<HTMLInputElement>('#size');
    range.min=pen?'0':'5';range.max=pen?'100':'130';range.step=pen?String(penStep):'1';
    q('#nibs').hidden=!pen;
    all('[data-nib]').forEach((el,i)=>pressed(el,grade===i));
    const width=Number((tip(setup)*2).toFixed(pen?2:0))+' px';
    setRange('size',s.sizes[t],pen?nibs[grade]+' · '+width:width);
    if(pen)range.setAttribute('aria-valuetext',nibNames[grade]+' · '+width);
    setRange('flow',s.flow,s.flow+'%');
    setRange('dilute',s.dilute,s.dilute+'%');
    q('#supply').hidden=t==='water';q('#water-note').hidden=t!=='water';
  }
  paper(){
    const page=this.use.page(),paper=papers[page.paper],back=this.use.isBack();
    q('#stock b').textContent=paper.name;q('#stock small').textContent=paper.label;
    q('#stock i').style.backgroundColor='#'+paper.hex;
    all('[data-ruling]').forEach((el,i)=>pressed(el,this.state.ruling===i));
    pressed(q('#back'),back);q('#back span').textContent=back?'Show front':'Show back';q('#back-flag').hidden=!back;
    const title=studies[page.plate][0];
    q('#plate').textContent=title;
    q('#studies').setAttribute('aria-label','Studies · '+title);
    const key=q('#key');
    key.dataset.chart=page.plate;
    key.hidden=back||!['archive','lilacs','meeting','swab','methods'].includes(page.plate);
    const summary=page.sample.recipe.map(a=>idName(a.id)).join(' + ');
    if(page.plate==='lilacs'||page.plate==='methods'){
      const messages=page.plate==='methods'?['Premixed','Wet layers','Dry layers']:['Dark Lilac','3 ∶ 1','2 ∶ 1','6 ∶ 2 ∶ 1'];
      key.replaceChildren(...messages.map(c=>{const el=document.createElement('span');el.textContent=c;return el}));
    }else key.textContent=page.plate==='meeting'?summary+'  ×  '+idName(page.second):
      page.plate==='archive'?'Select a swatch to use its ink':summary+'    ·    EF   F   M   B   Flex';
  }
  private changeFill(fill:Fill){
    this.state.fill=fill;
    this.activeSince=this.use.now();this.describeShake();
    if(this.state.tool==='water')this.tool('brush');
    this.dyes();this.use.change();
  }
  choose(id:string){
    this.state.solid=id;
    // An explicit ink selection seeds the next experiment. Merely switching
    // tabs preserves an existing recipe, including its ratios.
    const old=this.state.blend;
    this.state.blend=[{id,parts:old[0].parts},...old.slice(1).map(item=>
      item.id===id?{id:old[0].id,parts:item.parts}:item)];
    this.changeFill(bottle(id));
  }
  combine(recipe:Recipe){
    this.state.blend=recipe;
    this.changeFill({recipe,powder:'auto',amount:1});
  }
  private dyes(){
    const s=this.state;
    pressed(q('#blend'),this.blend);pressed(q('#one'),!this.blend);
    q('#single').hidden=this.blend;q('#mixing').hidden=!this.blend;
    if(this.blend)this.recipe();
    else{
      q('#brand').textContent=this.ink.maker;
      q('#ink-name').textContent=this.ink.name;
      const dryTime=this.ink.id==='kiwa'?'40':this.ink.dryNote??String(this.ink.dry);
      const flow=this.ink.flow==='estimate'?'Average flow (est.)':describe[this.ink.flow]+' flow';
      q('#flow-note').textContent=flow+'  ·  '+dryTime+' s';
      q('#current').classList.toggle('long',this.ink.name.length>19);
      const ids=quick.includes(s.solid)?quick:[...quick.slice(0,11),s.solid];
      const wells=q('#wells');
      if(wells.dataset.list!==ids.join()){
        wells.dataset.list=ids.join();
        wells.innerHTML=ids.map(id=>`<button data-ink="${id}" aria-label="${idLabel(id)}" title="${idLabel(id)}">${swatch(id,true)}</button>`).join('');
        all('[data-ink]',wells).forEach(el=>el.onclick=()=>this.choose(el.dataset.ink!));
      }
      all('[data-ink]',wells).forEach(el=>pressed(el,el.dataset.ink===s.solid));
    }
    this.tone();
  }
  private tone(){
    const f=this.state.fill,ink=mixOf(f);
    const color=tint(ink.od);
    document.documentElement.style.setProperty('--ink',color);
    const metals=powders.filter((_,i)=>ink.mica[i]>.001);
    const powder=metals.map(p=>flakeName[p]).join(' + ');
    q('#mica').dataset.foil=metals[0]??'none';
    q('#mica-name').textContent=(powder||'None')+(f.powder==='original'?' · Original':'');
    q<HTMLButtonElement>('#shake').disabled=!powder;
    if(!this.blend)return;
    const r=f.recipe,total=sum(r);
    let cumulative=0;
    r.forEach(({parts},i)=>{
      const before=Math.round(100*cumulative/total);
      cumulative+=parts;
      const pct=Math.round(100*cumulative/total)-before;
      setRange('part'+i,parts,pct+'%');
      q('#part'+i).setAttribute('aria-valuetext',parts+' / '+total+' ('+pct+'%)');
    });
    q('#ratio').textContent=r.map(a=>a.parts).join(' ∶ ');
    const ramp=q('#ramp');
    ramp.style.background='linear-gradient(100deg,'+[.35,.6,.8,1,1.22,1.55,1.85].map(d=>tint(ink.od,d)).join(',')+')';
    ramp.title='Estimated colour '+color.toUpperCase();
  }
  private recipe(){
    const list=q('#recipe'),r=this.state.fill.recipe;
    list.innerHTML=r.map(({id},i)=>`<div class="ingredient">
      <button data-part="${i}" title="Replace ${idLabel(id)}">${swatch(id,true)}<span>${idName(id)}</span>${icon('down',12)}</button>
      ${field('part'+i,idName(id)+' proportion',1,12)}
      ${r.length>2?`<button data-remove="${i}" aria-label="Remove ${idName(id)}">${icon('close',13)}</button>`:''}
    </div>`).join('');
    q<HTMLButtonElement>('#add').disabled=r.length===3;
    all('[data-remove]',list).forEach(el=>el.onclick=()=>this.combine(this.state.fill.recipe.filter((_,i)=>i!==Number(el.dataset.remove))));
    all('[data-part]',list).forEach((el,i)=>{
      el.onclick=()=>this.library(i);
      const input=q<HTMLInputElement>('#part'+i);
      input.oninput=()=>{
        const next=this.state.fill.recipe.map((p,j)=>j===i?{...p,parts:input.valueAsNumber}:p);
        this.state.blend=next;this.state.fill={...this.state.fill,recipe:next};this.activeSince=this.use.now();
        this.tone();this.use.change();
      };
    });
  }
  private shake(){
    this.activeSince=this.use.now();this.describeShake();
    const target=q('#shake');
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
      target.classList.add('shaking');
      clearTimeout(this.shakeFrame);this.shakeFrame=window.setTimeout(()=>target.classList.remove('shaking'),560);
    }
    this.use.message('Shimmer mixed in. Try a fresh stroke.');
  }
  private show(title:string,body:string,style=''){
    const d=this.dialog;
    d.className=style;
    d.innerHTML=`<section class="dialog-shell">
      <div class="dialog-head"><h2 id="dialog-title">${title}</h2><button id="dismiss" aria-label="Close">${icon('close',20)}</button></div>
      ${body}</section>`;
    on('dismiss',()=>this.close());
    if(!d.open)d.showModal();
    d.scrollTop=0;
    this.use.visibility();
    q('#dismiss').focus({preventScroll:true});
  }
  private close(){this.dialog.close();this.use.visibility();}
  private library(slot=-1,callback?:(id:string)=>void){
    const title=callback?'Choose a second ink':slot<0?'Ink library':slot===this.state.fill.recipe.length?'Add an ink':'Replace ink '+(slot+1);
    this.show(`${title}<span id="count" aria-live="polite"></span>`,`<div class="library-top"><label class="search">${icon('search')}<input id="find" type="search" placeholder="Ink or brand" aria-label="Search inks"></label></div>
      <div id="filters">${bookFilters.map(f=>`<button>${f}</button>`).join('')}</div><div id="book"></div>`,'library');
    const input=q<HTMLInputElement>('#find'),book=q('#book');
    this.filter=0;
    const render=()=>{
      const normalize=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f\s\-’']/g,'').toLowerCase();
      const text=normalize(input.value);
      const list=inks.filter(i=>properties(i)[this.filter]&&normalize([i.maker,i.name,i.ko,tags(i)].join(' ')).includes(text));
      q('#count').textContent=list.length+' / '+inks.length;
      all('#filters button').forEach((b,i)=>pressed(b,this.filter===i));
      book.innerHTML=list.length?list.map(ink=>{
        const inUse=slot>=0&&this.state.fill.recipe.some((p,i)=>i!==slot&&p.id===ink.id);
        return `<article><button data-id="${ink.id}" ${inUse?'disabled':''} aria-label="Choose ${idLabel(ink.id)}">
          ${swatch(ink.id)}${cardTitle(ink)}<em>${inUse?'Already in the mix':tags(ink)}</em></button>
          <button data-detail="${ink.id}" title="About ${ink.name}" aria-label="About ${ink.name}">${icon('info',16)}</button></article>`;
      }).join(''):'<p>No matching inks. Try a different name or filter.</p>';
      all('[data-id]',book).forEach(el=>el.onclick=()=>select(el.dataset.id!));
      all('[data-detail]',book).forEach(el=>el.onclick=()=>this.details(bottles.get(el.dataset.detail!)!,select,()=>this.library(slot,callback)));
      book.scrollTop=0;
    };
    const select=(id:string)=>{
      this.close();
      if(callback){callback(id);return;}
      if(slot<0){this.choose(id);return;}
      const recipe=this.state.fill.recipe;
      if(recipe.some((p,i)=>p.id===id&&i!==slot)){this.use.message('This ink is already in the mix. Adjust its amount instead.');return;}
      const next=recipe.slice();next[slot]={id,parts:next[slot]?.parts??1};this.combine(next);
    };
    input.oninput=render;
    all('#filters button').forEach((b,i)=>b.onclick=()=>{this.filter=i;render()});
    render();
  }
  private details(ink:Ink,choose?:(id:string)=>void,back?:()=>void){
    const props=[
      ['Type',describe[ink.kind]],['Flow',describe[ink.flow]],['Drying time',(ink.dryNote??ink.dry)+' s'],['Water resistance',describe[ink.resistance]+(ink.id==='fire'?' (est.)':'')],
      ['Shading',shade[ink.shade]+(ink.split?' · Colour separation':'')],['Sheen',sheen[ink.sheen?.[0]??0]],['Bottled shimmer',ink.mica?flakeName[ink.mica[0]]:'None'],
      ['Auto shimmer',flakeName[autoMetal(single(ink.id))]]
    ];
    const note:Record<string,string>={
      chivor:'A red sheen forms where the teal ink pools. Small gold flakes catch the light at different moments. Compare the same stroke on Rhodia and Tomoe River.',
      haha:'Pale blue separates into violet and green. Paint a broad stroke, then touch one edge with a little water.',
      amethyste:'Silver flakes and a faint gold sheen sit over purple ink. The amount of shimmer varies from stroke to stroke.',
      sands:'Gold shimmer can mask the shading in this yellow ink. The reviewer found the ink a little runny.',
      sunset:'A thin line is bright orange. A pool dries more slowly and takes on a deeper orange.',
      copper:'A dark brown sheen forms over the copper colour. Try different nib widths on Tomoe River.',
      salix:'Pale violet-blue turns a deeper blue as it dries. Add a drop of water to the dry mark and compare it with a dye ink.',
      kiwa:'The pigment stays visible under a wash. In the review, the surface looked dry after 40 seconds but the sheen could still smudge for up to 100 seconds.',
      nitrogen:'Magenta sheen can cover the deep blue. Compare an extra-fine line with a broad one.',
      rouge:'A strong green sheen can hide the gold shimmer. The reviewer found that the ink could smudge for up to 90 seconds even when it looked dry.',
      grey:'A hint of silver is easiest to see in a pool. It rarely shows in ordinary writing.',
      '123':'Green and violet separate from the grey. The drying range covers all the inks in Ink Studio Set 1.',
      '162':'Grey and violet emerge from pale green. The drying range covers all the inks in Ink Studio Set 15.',
      fire:'The reviewer described the drying time as average. The studio uses 30 seconds as an estimate. This ink appears in the third lilac recipe.'
    };
    const sources=[anchor(ink.review,'Read the review'),...writingSamples(ink.id).map(([title,url])=>sampleLink(title,url))];
    this.show(ink.name,`<div class="detail-mark">${swatch(ink.id)}${swatch(ink.id,true)}</div>
      <div class="origin">${ink.maker}</div><dl>${props.map(([a,b])=>`<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl>
      <p>${note[ink.id]??(ink.split?'Wet one side of a stroke. Watch a second colour gather at the edge as the dyes travel through the paper.':ink.mica?'Shimmer settles in the bottle over time. Shake it, then try a broad nib.':ink.sheen?'Look for a second colour reflected at the edges of a dark pool as it dries.':'Lay down a thin stroke, then go over part of it again to bring out the shading.')}</p>
      <p class="muted">${copyNote(ink)} Nib, paper and ink load affect drying. ${sources.join(' · ')}</p>
      <div class="bar">${back?'<button id="list-back">Library</button>':''}<button class="primary" id="apply-ink">${choose?'Use this ink':'See writing samples'}</button></div>`,'small-dialog');
    if(back)on('list-back',back);
    on('apply-ink',()=>{this.close();if(choose)choose(ink.id);else this.use.sheet('swab')});
  }
  private powder(){
    const original=this.state.fill;
    let selected=original.powder;
    const metal=autoMetal(original.recipe);
    const options:Powder[]=['auto','original','none',...powders];
    this.show('Shimmer',`<div class="metals">
        <button data-metal="auto" data-foil="${metal}"><i></i>Match the ink · ${flakeName[metal]}</button>
        ${options.slice(1).map(p=>`<button data-metal="${p}"><i></i>${flakeName[p]}</button>`).join('')}
      </div>
      ${field('dose','Amount',10,200,5)}
      <p>Auto keeps the original shimmer or picks a colour for plain inks and mixes. Choose As bottled to use only the original shimmer.</p>
      <button id="apply-mica" class="primary">Apply to next stroke</button>`,'small-dialog');
    const range=q<HTMLInputElement>('#dose');
    const refresh=(amount:number)=>{
      all('[data-metal]').forEach(el=>pressed(el,el.dataset.metal===selected));
      range.disabled=selected==='none'||(selected==='original'&&!formula(original.recipe).mica.some(Boolean));
      setRange('dose',amount,range.disabled?'—':amount+'%');
    };
    all('[data-metal]').forEach((el,i)=>el.onclick=()=>{selected=options[i];refresh(range.valueAsNumber)});
    range.oninput=()=>refresh(range.valueAsNumber);refresh(Math.round(original.amount*100));
    on('apply-mica',()=>{this.close();this.changeFill({...original,powder:selected,amount:range.valueAsNumber/100})});
  }
  presets(){
    this.show('Three lilacs',`<p>Mountain of Ink tested three recipes to match LAMY Dark Lilac from 2016. Pick one to draw with it.</p>
      <div class="list trials">${trials.map((recipe,i)=>`<button data-trial="${i}"><i style="background:${tint(formula(recipe).od)}"></i><span><b>${i===2?'6 : 2 : 1':i===0?'3 : 1':'2 : 1'}</b><small>${recipe.map(p=>idName(p.id)).join(' + ')}</small></span>${icon('right',16)}</button>`).join('')}</div>
      <p class="muted">The third recipe doubles the original measures of 3, 1 and ½. Colours are estimates based on the photographed samples. ${anchor('ink-mixing','Mixing notes')}</p>
      <button id="compare-trials" class="primary">Compare all three with the original</button>`,'small-dialog');
    all('[data-trial]').forEach((el,i)=>el.onclick=()=>{this.close();this.combine(trials[i])});
    on('compare-trials',()=>{this.close();this.use.sheet('lilacs')});
  }
  materials(){
    this.show('Choose paper',`<p>Compare the same strokes on another paper. Choose Show back to compare shadows and bleed-through.</p>
      <div class="list stocks">${papers.map((p,i)=>`<button data-stock="${i}" aria-pressed="${i===this.use.page().paper}">
        <i style="background:${'#'+p.hex}"></i><span><b>${p.name} <small>${p.label}</small></b><small>${p.note}</small></span>${icon(i===this.use.page().paper?'check':'right',16)}</button>`).join('')}</div>
      <p class="muted">${anchor(papers[this.use.page().paper].review,'Read the review of this paper')}</p>`,'small-dialog');
    all('[data-stock]').forEach((el,i)=>el.onclick=()=>{this.close();this.use.stock(i)});
  }
  gallery(){
    const examples=plates.filter(name=>name!=='blank');
    const icons=['plates','swatches','blend','paper','dot','spark'] as const;
    const settings=document.getElementById('ww-open');
    this.show('Studies',`<nav class="study-actions">
      <button id="help">${icon('guide')}Studio guide</button>
      <button id="source">${icon('info')}Field notes</button>
      ${settings?'<button id="gallery-settings" aria-haspopup="dialog">Gallery settings</button>':''}
    </nav><div class="list examples">${examples.map((name,i)=>`<button data-plate="${name}">
      ${icon(icons[i],22)}<span><b>${studies[name][0]}</b><small>${studies[name][1]}</small></span>${icon('right',15)}</button>`).join('')}</div>
      <p class="muted">Compare mixes uses the recipe in the Mix tab. Select a swatch on the ink chart to use it. Undo returns to your previous sheet.</p>`,'small-dialog');
    if(settings)on('gallery-settings',()=>{this.close();settings.click()});
    on('help',()=>this.guide());
    on('source',()=>this.notes());
    all('.examples button[data-plate]',this.dialog).forEach((el,i)=>el.onclick=()=>{
      const choice=examples[i];
      if(choice==='meeting'){
        this.library(-1,id=>this.use.sheet('meeting',id));return;
      }
      if(choice==='methods'&&!this.blend)this.combine(this.state.blend);
      this.close();this.use.sheet(choice);
    });
  }
  chooseSpeed(select:(rate:DryingRate)=>void){
    // A cyclic switch could dry a wash on the way from Fast to Slow.
    this.show('Drying speed',`<div class="list">${drying.map(({name,rate,hint,glyph})=>
      `<button data-rate="${rate}" aria-pressed="${rate===this.state.speed}">
        ${icon(glyph,22)}<span><b>${name}</b><small>${hint}</small></span>${rate===this.state.speed?icon('check'):''}
      </button>`).join('')}</div>`,'small-dialog');
    all('[data-rate]',this.dialog).forEach((el,i)=>el.onclick=()=>{this.close();select(drying[i].rate)});
  }
  private backToStudies(id:string){
    const back=document.createElement('button');
    back.innerHTML=icon('left');
    back.setAttribute('aria-label','Studies');
    back.onclick=()=>{this.gallery();q('#'+id).focus()};
    q('.dialog-head',this.dialog).prepend(back);
  }
  guide(){
    this.show('Studio guide',`<div class="guide-body">
      <h3>Brush and water</h3><p>Paint the same line twice, first with Water at 0%, then at 70%. The wetter line stays glossy longer and wicks a little further into the fibres. Hold the brush still to let ink collect. Drag again to pull the pool along. A second pass adds liquid and takes longer to dry.</p>
      <h3>Fountain pen</h3><p>A nib delivers less water than a brush. Look for gentle shading at turns and a finer edge. Move Width from EF (extra fine) through F (fine), M (medium) and B (broad) to Flex. Tap a mark to jump to that width. Try a slow downstroke and a quick upstroke. Broad strokes respond to direction, while Flex opens under pressure. A compatible stylus also controls pressure and tilt.</p>
      <h3>Dropper</h3><p>Aim with the small ring and press once. The drop falls from the glass tip, then wets the paper. Hold and move to release more drops at regular intervals. With reduced motion enabled, each press places one drop straight on the sheet.</p>
      <h3>Mixing order</h3><p>Let two inks meet on a wet sheet or blend up to three in the Mix tab. Choose Compare mixes to see the same recipe premixed, layered while wet and layered after drying.</p>
      <h3>Shimmer and light</h3><p>Shimmer matches the ink automatically. Open Shimmer to pick a different colour or choose None. Watch individual flakes catch the light, even after the ink dries. Their positions stay fixed. Reduced motion keeps the reflections still.</p>
      <h3>Paper and ink</h3><p>Choose Show back, then switch from Tomoe River to Wow Office Works. A soft shadow means you can see the writing through the sheet. Sharper spots of colour mean ink has reached the reverse. Switch back to the front and compare Kon-peki with Kiwa-guro on the same fibres.</p>
      <h3>Spreading and drying</h3><p>Slow lets the edge spread slowly before its colour deepens. Fast shortens both stages. Choose Instant to fix wet ink in place immediately. New strokes dry just after you lift. On small screens, tap the drying icon to choose a speed.</p>
      <p>The setting changes how ink moves on the paper. Your hand and falling drops keep their own pace. Ink keeps drying while you choose another colour.</p>
      <h3>Saving and shortcuts</h3><p>This browser keeps your last sheet when storage is available. Save PNG captures the full page without the tools.</p>
      <p>Use 1–4 to select a tool, F to hide the tools and Esc to return. Press ⌘/Ctrl + Z to undo or add Shift to redo. Focus the paper and move with the arrow keys. Hold Enter as you move to draw.</p></div>`,'small-dialog');
    this.backToStudies('help');
  }
  notes(){
    this.show('Field notes',`<div class="guide-body"><h3>Ink and paper</h3>
      <p>Kelli McCown’s reviews at Mountain of Ink informed the ink and paper profiles. Select an ink name to find its individual review.</p>
      <div class="sources">${anchor('ink-properties','Flow and shading')}${anchor('dual-shaders','Colour separation')}${anchor('sheen-sheen-sheen','Sheen')}${anchor('shimmer-ink','Shimmer')}${anchor('ink-mixing','Mixing tests')}${anchor('copy-paper-conundrum','Copy papers')}</div>
      <h3>How the studio works</h3><p>Drawing on DrawME’s watercolour model, the studio follows water, two mobile dyes and colour bound to the paper. Each new layer absorbs more light. Lighting, paper colour and display settings can change how a swatch looks.</p>
      <p>Mixes estimate the colour on screen. They cannot predict chemical reactions, sediment or whether a real blend is safe for a pen.</p>
      <h3>Ink Flow Simulator</h3><p>© 2026 <a href="https://www.aib.vote" target="_blank" rel="noopener noreferrer">AIB Inc.</a> · GNU GPL v3</p></div>`,'small-dialog');
    this.backToStudies('source');
  }
}
