// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// chapters.js is also consumed by the offline viewer, which runs without modules.
import {label} from '../shared/session-tools.js';
import {archiveText} from './archive-text.js';

/** The ten scenes and their history, in the settings window. `go` closes it and starts the tour there. */
export function mountArchive(guide,film,go){
  const chapters=palaceChapters;
  const lang=guide.querySelector('#ww-actions').lang;
  const asset=file=>'./watch/plates/'+file;
  const preview=file=>asset('small/'+file.split('.')[0]+'.jpg');
  const pad=n=>String(n).padStart(2,'0');
  const archive=document.createElement('section');
  archive.id='palace-archive';
  // The window's own button style is for its actions.
  archive.className='ww-editor';
  archive.lang=lang;
  archive.setAttribute('aria-labelledby','palace-archive-title');
  archive.innerHTML=`
    <h3 id="palace-archive-title">${label('Scenes','장면과 해설','場面と解説')}</h3>
    <div class="archive-strip"></div>
    <article aria-live="polite">
      <a class="plate-image" target="_blank" rel="noopener"><img alt=""></a>
      <div class="plate-index"></div>
      <h4 id="plate-place"></h4>
      <p class="plate-note"></p>
      <button type="button" class="plate-play"></button>
      <a class="plate-source" target="_blank" rel="noopener" lang="en"></a>
    </article>`;
  const el=selector=>archive.querySelector(selector);
  el('.plate-image').ariaLabel=label('Open the full-size image','원본 크기로 이미지 보기','画像を原寸で開く');
  let selected=-1;
  const buttons=chapters.map(([,name,,,image],index)=>{
    const button=document.createElement('button');
    button.type='button';
    const thumb=new Image();
    thumb.src=preview(image);
    thumb.alt='';
    button.append(thumb,name);
    button.onclick=()=>display(index);
    el('.archive-strip').append(button);
    return button;
  });
  function display(index){
    if(index===selected)return;
    selected=index;
    const [,,place,note,image,credit,href,koreanName]=chapters[index];
    const [title,text]=archiveText[lang]?.[index]??[place,note];
    // The Korean name is the sign on the building, unless the heading already says it.
    el('.plate-index').textContent=pad(index+1)+' / '+chapters.length+(koreanName===title?'':'  ·  '+koreanName);
    el('#plate-place').textContent=title;
    el('.plate-note').textContent=text;
    el('.plate-image').href=asset(image);
    el('article img').src=preview(image);
    el('article img').alt=credit;
    el('.plate-source').textContent=credit+' ↗';
    el('.plate-source').href=href;
    buttons.forEach((button,i)=>{button.ariaPressed=String(i===index)});
  }
  el('.plate-play').textContent=label('Tour from this scene','이 장면부터 투어 보기','この場面からツアーを見る');
  el('.plate-play').onclick=()=>go(chapters[selected][0]+1/24);
  guide.addEventListener('beforetoggle',event=>{
    if(event.newState==='open')display(Math.max(0,chapters.findLastIndex(([time])=>film.currentTime>=time)));
  });
  display(0);
  guide.append(archive);
}
