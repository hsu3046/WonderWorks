// SPDX-License-Identifier: GPL-3.0-only · © 2026 AIB Inc.
import './testViewer.css';
import {icon,type Icon} from './icons.ts';
import {q,all,pressed,label} from './layout.ts';
import {testSheets,clipFile} from './testSheets.ts';
import {sheetZoom} from './sheetZoom.ts';

// Vite generates URLs, not requests. The portable HTML instead carries the
// media as text so browsing works on file:// without a server or a network.
const urls=import.meta.glob<string>('../docs/plates/*.{jpg,webp,mp4}',{eager:true,query:'?url',import:'default'});
function asset(name:string){
  if(name==='preview.mp4')return q<HTMLVideoElement>('#film video').src;
  return document.getElementById('ink-file-'+name)?.textContent||urls['../docs/plates/'+name];
}
const tool=(id:string,title:string,glyph:Icon)=>`<button type="button" id="${id}" title="${title}" aria-label="${title}">${icon(glyph)}</button>`;
const time=(n:number)=>'0:'+String(n).padStart(2,'0');
const videos=testSheets.filter(s=>s.seconds);
const ordinal=(n:number)=>String(n).padStart(2,'0');

export function openInkTests(){
  if(document.querySelector('#test-viewer[open]'))return;
  const dialog=document.createElement('dialog');
  dialog.id='test-viewer';
  dialog.setAttribute('aria-labelledby','tests-title');
  dialog.innerHTML=`<header class="tests-head">
    <h2 id="tests-title">${icon('proofs',21)}Ink tests</h2>
    <div class="test-actions">
      <button type="button" id="test-play" hidden></button>
      <div id="test-zoom" role="group" aria-label="Image zoom">
        ${tool('test-minus','Zoom out','minus')}
        <button type="button" id="test-fit" title="Fit image" aria-label="Fit image">100%</button>
        ${tool('test-plus','Zoom in','plus')}
      </div>
      ${tool('test-expand','Expand view','focus')}
      <span class="divider"></span>${tool('test-close','Close ink tests','close')}
    </div>
  </header>
  <nav class="test-catalogue" aria-label="Browse ink tests">
    <div class="test-filters" role="group" aria-label="Media type">
      <button type="button" id="test-all">All tests <span>${testSheets.length}</span></button>
      <button type="button" id="test-videos">Videos <span>${videos.length}</span></button>
    </div>
    <div class="test-list"></div>
  </nav>
  <section class="test-paper" aria-labelledby="test-name">
    <div class="test-board"><div id="test-view"></div></div>
    <footer>
      <div aria-live="polite" aria-atomic="true">
        <h3 id="test-name"></h3>
        <p id="test-text"></p>
      </div>
      <div class="test-pages">
        ${tool('test-prev','Previous test','left')}<span id="test-position"></span>${tool('test-next','Next test','right')}
      </div>
    </footer>
  </section>`;
  document.body.append(dialog);
  const get=(id:string)=>q<HTMLButtonElement>('#test-'+id,dialog);
  const list=q('.test-list',dialog),view=q('#test-view',dialog);
  const play=get('play'),expand=get('expand');
  let entries=testSheets,current=entries[0],video:HTMLVideoElement|undefined;
  const zoom=sheetZoom(view,q('#test-zoom',dialog),turn);
  list.style.setProperty('--strip','url("'+asset('Test-strip.jpg')+'")');

  function release(){
    zoom.show(null);
    view.removeAttribute('aria-busy');
    if(video){
      video.pause();video.removeAttribute('src');video.load();video=undefined;
    }
    view.replaceChildren();
  }
  function failure(){
    release();
    const retry=document.createElement('button');
    retry.textContent='Couldn’t load this test. Try again';
    retry.onclick=()=>display(false);
    view.append(retry);
  }
  function display(moving:boolean){
    release();
    const sheet=current;
    if(!sheet.seconds&&document.activeElement===play)get('next').focus({preventScroll:true});
    play.hidden=!sheet.seconds;
    get('zoom').hidden=moving;
    if(sheet.seconds){
      play.innerHTML=moving?icon('proofs',16)+'Still':icon('play',16)+time(sheet.seconds);
      label(play,moving?'Show still image':'Play recording · '+time(sheet.seconds));
      play.onclick=()=>display(!moving);
    }
    if(moving&&sheet.seconds){
      const film=document.createElement('video');
      video=film;film.controls=true;film.muted=true;film.playsInline=true;
      film.setAttribute('aria-label',sheet.title+' recording');
      film.onerror=()=>{if(video===film)failure()};
      film.src=asset(clipFile(sheet));
      view.append(film);
      film.play().catch(error=>{
        // Safari may require a second explicit tap on its native controls.
        if(video===film&&error.name!=='NotAllowedError'&&error.name!=='AbortError')failure();
      });
    }else{
      const image=new Image();
      image.alt=sheet.title+' · '+sheet.detail;
      image.draggable=false;image.decoding='async';
      view.setAttribute('aria-busy','true');
      image.onload=()=>{
        if(image.parentElement!==view)return;
        zoom.show(image);view.removeAttribute('aria-busy');
      };
      image.onerror=()=>{if(image.parentElement===view)failure()};
      view.append(image);
      image.src=asset(sheet.file);
    }
  }
  function select(index:number,showFilm=false){
    current=entries[index];
    q('#test-name',dialog).textContent=current.title;
    q('#test-text',dialog).textContent=current.caption;
    q('#test-position',dialog).textContent=ordinal(index+1)+' / '+ordinal(entries.length);
    const rows=all<HTMLButtonElement>('[data-test-file]',list);
    rows.forEach((row,i)=>row.setAttribute('aria-current',String(i===index)));
    const active=rows[index];
    if(list.contains(document.activeElement))active.focus({preventScroll:true});
    if(active.offsetTop<list.scrollTop||active.offsetTop+active.offsetHeight>list.scrollTop+list.clientHeight){
      list.scrollTop=active.offsetTop-(list.clientHeight-active.offsetHeight)/2;
    }
    display(showFilm);
  }
  function turn(direction:number){
    select((entries.indexOf(current)+entries.length+direction)%entries.length,entries===videos);
  }
  function browse(movies:boolean){
    entries=movies?videos:testSheets;
    pressed(get('all'),!movies);pressed(get('videos'),movies);
    list.innerHTML=entries.map((sheet,i)=>{
      const percent=100*testSheets.indexOf(sheet)/(testSheets.length-1);
      const heading=entries[i-1]?.group!==sheet.group&&!movies?`<h3>${sheet.group}</h3>`:'';
      return heading+`<button type="button" data-test-file="${sheet.file}">
        <span class="test-thumb" style="background-position:50% ${percent}%" aria-hidden="true">${sheet.seconds?icon('play',15):''}</span>
        <span><b>${sheet.title}</b><small>${sheet.detail}</small></span>
      </button>`;
    }).join('');
    all('[data-test-file]',list).forEach((el,i)=>el.onclick=()=>select(i,movies));
    list.scrollTop=0;
    select(Math.max(0,entries.indexOf(current)),movies);
  }
  get('all').onclick=()=>browse(false);
  get('videos').onclick=()=>browse(true);
  get('prev').onclick=()=>turn(-1);
  get('next').onclick=()=>turn(1);
  get('close').onclick=()=>dialog.close();
  expand.onclick=()=>{
    const wide=dialog.classList.toggle('wide');
    label(expand,wide?'Show test list':'Expand view');
    expand.innerHTML=icon(wide?'shrink':'focus');
    if(!wide)q('[aria-current=true]',list).scrollIntoView({block:'nearest'});
  };
  // A drag on a non-focusable image may put focus on the document.
  // Keep navigation active only for the lifetime of this modal.
  function keyboard(e:KeyboardEvent){
    if(!dialog.open||e.altKey||e.ctrlKey||e.metaKey||e.target instanceof HTMLVideoElement)return;
    if(zoom.key(e.key)){e.preventDefault();return}
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault();turn(e.key==='ArrowLeft'?-1:1);
    }
  }
  document.addEventListener('keydown',keyboard);
  dialog.onclick=e=>{if(e.target===dialog)dialog.close()};
  dialog.onclose=()=>{
    document.removeEventListener('keydown',keyboard);
    release();zoom.disconnect();dialog.remove();
  };
  dialog.showModal();
  browse(false);
  get('close').focus({preventScroll:true});
}
