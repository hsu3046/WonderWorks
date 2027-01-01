// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {icon,type Icon} from './icons';
import notice from '../SOURCE_NOTICE.md?raw';
import {locale,copy,type Copy,type Lang} from './language';
import {branches,returnOffset,forkAt,chamber,clamp,last,observations,stops,water,type Explorer,type Observation,type Passage} from './route';

export const byId=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;
export const button=(id:string)=>byId<HTMLButtonElement>(id);
export const touch=matchMedia('(pointer: coarse)');
export const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const label=(el:HTMLElement,name:string)=>{
  el.setAttribute('aria-label',name);
  if(el.tagName==='BUTTON')el.title=name;
};
const number=(n:number)=>String(n+1).padStart(2,'0');
const caps=(keys:string)=>'<kbd>'+keys+'</kbd>';
const select=(id:string)=>byId<HTMLSelectElement>(id);
const row=(keys:string,title:string)=>'<div><span>'+title+'</span>'+caps(keys)+'</div>';

export class Hud {
  lang=locale();
  t=copy[this.lang];
  panel=byId<HTMLDialogElement>('panel');
  // The gallery shows the same settings and notes in its own window.
  private sheet=document.querySelector<HTMLDialogElement>('#ww-guide');
  film=byId<HTMLDialogElement>('fallback');
  point=0;
  private place=-1;
  private section=-1;
  private statusTimer=0;
  private hintTimer=0;
  private returnTimer=0;
  private waiting=0;
  private clock=0;
  private reverse=false;
  onBank:(s:number)=>void=()=>{};
  onReturn:()=>void=()=>{};
  onBranch:(side?:boolean)=>void=()=>{};
  branch(){this.onBranch();}
  private mask=-1;
  private junction=-2;
  private side=false;
  private progress=0;
  private starting=true;
  private paused=false;
  private touring=false;
  private finished=false;
  private chart?:Passage;
  private notes=false;
  private packing=false;
  private request?:{s:number;place?:Observation};
  lamp=true;
  onJump:(s:number,place?:Observation)=>void=()=>{};
  onSeek:(s:number,side:boolean)=>void=()=>{};
  onPause:()=>void=()=>{};
  onTour:()=>void=()=>{};
  onLamp:()=>void=()=>{};
  onShot:()=>void=()=>{};
  onResize:()=>void=()=>{};
  onDialog:()=>void=()=>{};
  onSpeed:(v:number)=>void=()=>{};

  constructor(){
    document.querySelectorAll<HTMLElement>('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon as Icon));
    this.hints= this.hints.bind(this);
    this.translate();
    byId<HTMLAnchorElement>('notice').href='data:text/markdown;charset=utf-8,'+encodeURIComponent(notice);
    this.load(0);
    this.waiting=window.setTimeout(()=>{byId('late').hidden=false;},20000);
    button('play').onclick=()=>this.onPause();
    button('river').onclick=()=>this.onBranch(false);
    button('branch').onclick=()=>this.onBranch(true);
    button('tour').onclick=()=>this.onTour();
    button('lamp').onclick=()=>this.onLamp();
    button('photo').onclick=()=>this.onShot();
    button('settings').onclick=()=>this.open(false);
    button('name').onclick=button('location').onclick=()=>this.open(true);
    button('close').onclick=()=>this.panel.close();
    button('journal').onclick=()=>this.tab(true);
    button('options').onclick=()=>this.tab(false);
    button('reset').onclick=()=>this.choose(0);
    button('return').onclick=()=>{this.shut();this.onReturn();};
    button('hide').onclick=()=>{this.shut();this.toggleHidden();};
    button('unhide').onclick=()=>this.toggleHidden();
    window.addEventListener('pointermove',()=>{
      if(this.hidden && !touch.matches)this.revealReturn();
    },{passive:true});
    button('sound').addEventListener('click',()=>queueMicrotask(()=>this.audio()));
    new MutationObserver(()=>this.audio()).observe(button('sound'),{attributes:true,attributeFilter:['aria-pressed']});
    for(const id of ['fullscreen','full'])button(id).onclick=()=>this.full();
    document.addEventListener('fullscreenchange',()=>this.fullIcon());
    this.panel.addEventListener('click',e=>{if(e.target===this.panel)this.panel.close();});
    this.panel.addEventListener('close',()=>this.onDialog());
    select('speed').onchange=()=>this.onSpeed(Number(select('speed').value));
    select('quality').onchange=()=>this.onResize();
    select('language').onchange=()=>{
      this.lang=select('language').value as Lang;
      this.translate();
      this.onDialog();
    };
    this.sheet?.addEventListener('ww-menu-open',()=>this.expand(chamber(this.point)));
    let pointer=-1,side=false;
    const profile=byId('profile');
    const aim=(e:PointerEvent)=>{
      const r=profile.getBoundingClientRect();
      const s=clamp((e.clientX-r.left)/r.width)*last;
      // Choose the closest trail on press. Stay on it while dragging across
      // a junction, where the two curves have the same screen coordinates.
      if(e.type==='pointerdown' && this.chart){
        const y=(e.clientY-r.top)*62/r.height;
        const a=Math.abs(this.level(s,false)-y),b=Math.abs(this.level(s,true)-y);
        side=Math.abs(a-b)<1.4?this.side:b<a;
      }
      this.onSeek(s,side);
    };
    profile.addEventListener('pointerdown',e=>{
      if(e.button || (e.target as HTMLElement).closest('button'))return;
      pointer=e.pointerId;
      profile.setPointerCapture(pointer);
      aim(e);
    });
    profile.addEventListener('pointermove',e=>{ if(e.pointerId===pointer)aim(e); });
    profile.addEventListener('lostpointercapture',()=>pointer=-1);
    touch.addEventListener('change',this.hints);
    this.panel.addEventListener('keydown',e=>{
      if(e.code==='Escape') e.stopPropagation();
    });
  }
  get quality(){return select('quality').value;}
  get hidden(){return document.body.classList.contains('quiet');}
  private revealReturn(){
    const el=button('unhide');
    clearTimeout(this.returnTimer);
    el.classList.add('visible');
    this.returnTimer=window.setTimeout(()=>el.classList.remove('visible'),2100);
  }
  toggleHidden(){
    const hidden=document.body.classList.toggle('quiet');
    byId('hud').inert=hidden;
    byId('unhide').hidden=!hidden;
    if(hidden){
      byId('world').focus({preventScroll:true});
      this.revealReturn();
    }
  }
  load(percent:number,packing=false){
    this.progress=Math.max(this.progress,percent);
    this.packing=packing;
    byId('fill').style.transform='scaleX('+this.progress+')';
    byId('percent').textContent=Math.floor(this.progress*100)+'%';
    byId('progress').textContent=packing?this.t.prepare:this.t.loading;
  }
  ready(p:Passage) {
    this.starting=false;
    this.load(1,true);
    clearTimeout(this.waiting);
    byId('loading').classList.add('fade');
    document.body.classList.remove('preparing');
    window.setTimeout(()=>byId('loading').hidden=true,reduced.matches?0:490);
    byId('world').classList.toggle('lit',this.lamp);
    this.chart=p;
    this.profile();
    button('play').disabled=button('photo').disabled=false;
    this.hintTimer=window.setTimeout(()=>this.experienced(),11500);
    if(this.request){this.onJump(this.request.s,this.request.place);this.request=undefined;}
  }
  fallback(){
    this.starting=false;
    clearTimeout(this.waiting);
    this.shut();
    byId('loading').classList.add('error');
    for(const id of ['hud','world','shade','loading','unhide','iris','flash']) byId(id).hidden=true;
    document.body.dataset.wwMode='recording';
    byId('failure').textContent=this.t.failed;
  }
  experienced(){
    clearTimeout(this.hintTimer);
    document.body.classList.add('experienced');
  }
  say(text:string){
    const note=byId('status');
    note.textContent=text;
    note.classList.add('on');
    clearTimeout(this.statusTimer);
    this.statusTimer=window.setTimeout(()=>note.classList.remove('on'),1700);
  }
  private choose(s:number,place?:Observation){
    this.shut();
    if(this.starting) this.request={s,place};
    else this.onJump(s,place);
  }
  private fullIcon(){
    const full=Boolean(document.fullscreenElement);
    button('fullscreen').hidden=!document.fullscreenEnabled;
    button('full').style.visibility=document.fullscreenEnabled?'visible':'hidden';
    for(const id of ['fullscreen','full']){
      button(id).innerHTML=icon(full?'shrink':'expand');
      label(button(id),full?this.t.shrink:this.t.full);
    }
  }
  full(){
    if(!document.fullscreenEnabled) return;
    const p=document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen();
    p.catch(()=>this.fullIcon());
  }
  private audio(){
    button('sound').innerHTML=icon(button('sound').getAttribute('aria-pressed')==='true'?'volume':'muted');
  }
  setLamp(lamp:boolean){
    this.lamp=lamp;
    button('lamp').setAttribute('aria-pressed',String(lamp));
    byId('world').classList.toggle('lit',lamp);
    this.say(lamp?this.t.lightOn:this.t.lightOff);
  }
  playback(paused:boolean,tour:boolean,finished=false,force=false){
    if(!force && paused===this.paused && tour===this.touring && finished===this.finished)return;
    this.paused=paused; this.touring=tour; this.finished=finished;
    const play=button('play');
    play.innerHTML=icon(paused?'play':'pause');
    label(play,paused?this.t.play:this.t.pause);
    byId('tour-icon').innerHTML=icon(finished?'repeat':tour?'compass':'play');
    byId('tour-label').textContent=finished?this.t.repeat:tour?this.t.stop:this.t.auto;
    button('tour').setAttribute('aria-pressed',String(tour));
  }
  private translate(){
    const t=this.t=copy[this.lang];
    document.documentElement.lang=this.lang;
    document.title=t.title+(this.lang==='en'?'':' · Where Water Sleeps');
    select('language').value=this.lang;
    document.querySelectorAll<HTMLElement>('[data-label]').forEach(b=>label(b,t[b.dataset.label as keyof Copy] as string));
    document.querySelectorAll<HTMLElement>('[data-text]').forEach(b=>b.textContent=t[b.dataset.text as keyof Copy] as string);
    byId('world').setAttribute('aria-label',t.title+' · '+t.controls+' (?)');
    this.fullIcon();
    this.hints();
    this.playback(this.paused,this.touring,this.finished,true);
    this.place=-1;
    this.clock=0;
    if(this.chart)this.profile();
    this.buildNotes();
    byId('intro').textContent=t.intro;
    if(this.starting)this.load(this.progress,this.packing);
  }
  private hints(){
    const t=this.t;
    byId('hints').innerHTML=touch.matches ? '<span>'+t.touchMove+'</span><span>'+t.touchLook+'</span>' :
      '<span>'+caps('W A S D')+t.move+'</span><span>'+caps(t.drag)+t.look+'</span><span>'+caps(t.wheel)+t.follow+'</span>';
    const keys=touch.matches?[t.touchMove,t.touchLook,t.touchDive].map(v=>'<div>'+v+'</div>').join('')+row(t.tap,t.splash):
      row('W A S D',t.move)+row(t.drag+' / ← ↑ ↓ →',t.look)+row('Q / E',t.dive)+row(t.wheel,t.follow)+
      row('Shift',t.fast)+row('Space',t.play+' · '+t.pause)+row(t.click,t.splash)+row('T',t.auto)+row('B',t.branch)+
      row(t.pointer,t.aim)+row('L',t.lamp)+row('M',t.sound)+row('C',t.photo)+row('F',t.full)+row('H',t.hide)+row('R',t.heading);
    byId('help').innerHTML=keys;
  }
  private buildNotes(){
    const pages=byId('entries');
    pages.replaceChildren();
    this.t.zones.forEach((name,i)=>{
      const article=document.createElement('article');
      article.innerHTML='<h2><button aria-controls="note'+i+'"><small>'+number(i)+'</small>'+name+icon('right')+'</button></h2>'+
        '<div id="note'+i+'"><p>'+this.t.notes[i]+'</p><div class="targets"><button class="jump">'+this.t.jump+icon('forward')+
        '</button><button class="observe">'+icon('eye')+this.t.see[i]+'</button><button class="bank">'+icon('compass')+this.t.caves[i]+'</button></div></div>';
      article.querySelector('h2 button')!.addEventListener('click',()=>this.expand(i));
      article.querySelector('.jump')!.addEventListener('click',()=>this.choose(stops[i]));
      article.querySelector('.observe')!.addEventListener('click',()=>this.choose(observations[i].s,observations[i]));
      article.querySelector('.bank')!.addEventListener('click',()=>{
        this.shut();
        this.onBank(branches[i][0]);
      });
      pages.append(article);
    });
    this.expand(this.section<0?chamber(this.point):this.section);
  }
  private shut(){
    for(const dialog of [this.panel,this.sheet])if(dialog?.open)dialog.close();
  }
  private expand(i:number){
    this.section=i;
    byId('entries').querySelectorAll<HTMLElement>('article').forEach((item,k)=>{
      item.querySelector('button')!.setAttribute('aria-expanded',String(i===k));
      byId('note'+k).hidden=k!==i;
      if(i===k && (this.sheet?.open || this.panel.open && this.notes))requestAnimationFrame(()=>item.scrollIntoView({block:'nearest'}));
    });
  }
  private tab(notes:boolean){
    this.notes=notes;
    byId('notes').hidden=!notes;
    byId('prefs').hidden=notes;
    button('journal').setAttribute('aria-pressed',String(notes));
    button('options').setAttribute('aria-pressed',String(!notes));
    byId('scroll').scrollTop=0;
    if(notes)this.expand(chamber(this.point));
  }
  open(notes:boolean){
    if(this.hidden)this.toggleHidden();
    if(this.sheet){
      document.dispatchEvent(new CustomEvent('ww-menu',{detail:notes?'notes':'settings'}));
      return;
    }
    this.panel.showModal();
    this.tab(notes);
    this.onDialog();
  }
  // A plan view, with east pointing down. The chart exaggerates lateral
  // distance for legibility. Picking and the pin use this same projection.
  private level(s:number,side=false){
    const i=forkAt(s);
    const center=31+this.chart!.axis(s)*.26;
    if(!side || i<0)return center;
    const [a,b,d]=branches[i];
    return center+Math.sign(d)*26*Math.sin(Math.PI*(s-a)/(b-a))**1.25;
  }
  private plotLines(){
    const trace=(from:number,to:number,mask:number,returning=false)=>{
      const points=[];
      for(let j=from*4;j<=to*4;j++){
        const s=j/4, i=forkAt(s);
        const side=i>=0 && Boolean(mask & (1<<i));
        const y=this.level(s,side)+(returning?16*returnOffset(s)/returnOffset(0):0);
        points.push((j===from*4?'M':'L')+(s*480/last).toFixed(3)+' '+y.toFixed(3));
      }
      return points.join(' ');
    };
    const ends=' M0 31 a8 8 0 0 0 0 16 M480 32.3 a8 8 0 0 1 0 16 '+
      trace(0,branches[0][0],0,true)+trace(branches[branches.length-1][1],last,0,true);
    byId('contour').setAttribute('d',trace(0,last,0)+ends);
    byId('fork').setAttribute('d',branches.map(([a,b],i)=>trace(a,b,1<<i)).join(' '));
    const plan=trace(0,last,this.mask,this.reverse);
    for(const id of ['trail','plan'])byId(id).setAttribute('d',plan);
  }
  private choices(view:Explorer){
    const i=view.next;
    if(this.mask===view.routeMask && this.junction===i && this.reverse===view.returning)return;
    this.reverse=view.returning;
    this.mask=view.routeMask;
    this.junction=i;
    this.plotLines();
    const group=byId('junction');
    group.classList.toggle('loop',i<0);
    if(i<0){
      const turn=this.reverse?this.t.forward:this.t.returnTrip;
      button('river').innerHTML=icon('repeat')+turn;
      label(button('river'),turn);
      button('river').setAttribute('aria-pressed','false');
      return;
    }
    byId('next-fork').textContent=this.t.next+' '+number(i);
    const left=(branches[i][2]<0)!==this.reverse;
    const river=button('river'), branch=button('branch');
    const side=view.via(i);
    river.innerHTML=icon('up')+this.t.zones[i];
    branch.innerHTML=icon('up')+this.t.caves[i];
    river.setAttribute('aria-pressed',String(!side));
    branch.setAttribute('aria-pressed',String(side));
    label(river,this.t.main+' · '+this.t.zones[i]);
    label(branch,this.t.side+' · '+this.t.caves[i]);
    group.classList.toggle('west',left);
  }
  private profile(){
    const plot=byId('stops');
    plot.replaceChildren();
    this.junction=-2;
    this.plotLines();
    stops.forEach((s,i)=>{
      const b=document.createElement('button');
      const name=number(i)+' · '+this.t.zones[i];
      b.innerHTML='<span>'+name+'</span>';
      b.setAttribute('aria-label',name);
      b.style.left=s*100/last+'%';
      b.style.top=this.level(s)*100/62+'%';
      b.onclick=()=>this.onJump(s);
      plot.append(b);
    });
    this.place=-1;
  }
  frame(view:Explorer,force=false){
    const s=this.point=clamp(view.s,0,last), now=performance.now();
    this.choices(view);
    this.playback(this.paused,view.tour);
    const k=view.onSide?forkAt(s):chamber(s);
    if(k!==this.place || this.side!==view.onSide) {
      this.place=k;
      this.side=view.onSide;
      byId('location').classList.toggle('side',this.side);
      byId('pin').classList.toggle('side',this.side);
      byId('place').textContent=(this.side?this.t.caves:this.t.zones)[k];
      byId('number').textContent=number(k);
      byId('stops').querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-current',String(i===k)));
      force=true;
    }
    // Use the same horizontal SVG coordinate for the clip and the pin,
    // independent of the length of the rendered line and the aspect ratio.
    const x=s*480/last;
    const start=Math.floor(s*4)/4, low=this.level(start,this.side);
    const y=low+(this.level(Math.min(last,start+.25),this.side)-low)*(s-start)*4;
    const angle=view.bendAngle;
    const offset=angle===null?0:8*Math.sin(angle)*(s>last/2?1:-1);
    byId('pin').style.left=(x+offset)/4.8+'%';
    const rise=angle===null?(this.reverse?16*returnOffset(s)/returnOffset(0):0):8*(1-Math.cos(angle));
    byId('pin').style.top=(y+rise)*100/62+'%';
    byId('extent').setAttribute('x',String(this.reverse?x:0));
    byId('extent').setAttribute('width',String(this.reverse?480-x:x));
    if(!force && now-this.clock<56)return;
    this.clock=now;
    const below=view.submerged;
    const h=below?water(s)-view.y:view.y;
    byId('water').textContent=below?this.t.depth:this.t.elevation;
    byId('height').textContent=(below?'':h<-.05?'−':'+')+Math.abs(h).toFixed(1)+' m';

  }
}
