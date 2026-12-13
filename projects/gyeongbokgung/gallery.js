// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// chapters.js is also consumed by the offline viewer, which runs without modules.
export function mountArchive(host,film,{seek,changePlay,show}){
  const chapters=palaceChapters;
  const rail=document.createElement('nav');
  rail.id='palace-archive';
  rail.slot='archive';
  rail.setAttribute('aria-label','Palace archive');
  const strip=document.createElement('div');
  strip.className='archive-strip';
  rail.append(strip);
  const reader=document.createElement('dialog');
  reader.id='palace-reader';
  reader.setAttribute('closedby','any');
  reader.setAttribute('aria-labelledby','plate-place');
  reader.innerHTML=`
    <div class="plate-layout">
      <a class="plate-image" target="_blank" rel="noopener" aria-label="Open full resolution image"><img alt=""></a>
      <section>
        <header><span class="plate-index"></span><button type="button" aria-label="Close archive" autofocus>×</button></header>
        <h2 id="plate-place"></h2>
        <p class="plate-note"></p>
        <a class="plate-source" target="_blank" rel="noopener"></a>
        <footer>
          <button type="button" aria-label="Previous reference">‹</button>
          <button type="button" class="plate-play">Play Scene</button>
          <button type="button" aria-label="Next reference">›</button>
        </footer>
      </section>
    </div>`;
  const el=selector=>reader.querySelector(selector);
  const asset=file=>'./watch/plates/'+file;
  const preview=file=>asset('small/'+file.split('.')[0]+'.jpg');
  const pad=n=>String(n).padStart(2,'0');
  let current=-1,selected=0;
  function display(index){
    selected=(index+chapters.length)%chapters.length;
    const [time,,place,note,image,credit,href,koreanName]=chapters[selected];
    el('.plate-index').textContent=pad(selected+1)+' / '+pad(chapters.length)+'  ·  '+koreanName;
    el('#plate-place').textContent=place;
    el('.plate-note').textContent=note;
    el('.plate-image').href=asset(image);
    el('img').src=preview(image);
    el('img').alt=credit;
    el('.plate-source').textContent=credit+' ↗';
    el('.plate-source').href=href;
    el('.plate-play').textContent='▶  Play Scene  0:'+pad(time);
    reader.scrollTop=0;
  }
  const buttons=chapters.map(([,label,place,,image],index)=>{
    const button=document.createElement('button');
    button.type='button';
    button.setAttribute('aria-label','View history of '+place);
    button.setAttribute('aria-haspopup','dialog');
    const thumb=new Image();
    thumb.src=preview(image);
    thumb.alt='';
    button.append(thumb,label);
    button.onclick=()=>{
      display(index);
      reader.showModal();
    };
    strip.append(button);
    return button;
  });
  host.append(rail);
  document.body.append(reader);
  function sync(){
    const index=chapters.findLastIndex(([time])=>film.currentTime>=time);
    if(index<0||index===current)return;
    buttons[current]?.removeAttribute('aria-current');
    current=index;
    const button=buttons[index];
    button.setAttribute('aria-current','time');
    if(!reader.open&&!strip.matches(':hover')&&!strip.querySelector(':focus-visible'))centerCurrent();
  }
  function centerCurrent(){
    const button=buttons[current];
    if(!button)return;
    const box=strip.getBoundingClientRect(),item=button.getBoundingClientRect();
    if(item.left<box.left||item.right>box.right)strip.scrollLeft+=item.left-box.left+(item.width-box.width)/2;
  }
  for(const event of ['timeupdate','seeked'])film.addEventListener(event,sync);
  sync();
  el('header button').onclick=()=>reader.close();
  el('[aria-label="Previous reference"]').onclick=()=>display(selected-1);
  el('[aria-label="Next reference"]').onclick=()=>display(selected+1);
  reader.onkeydown=event=>{
    if(event.key==='ArrowLeft'||event.key==='ArrowRight'){
      event.preventDefault();
      display(selected+(event.key==='ArrowLeft'?-1:1));
    }
  };
  reader.onclick=event=>{if(event.target===reader)reader.close()};
  el('.plate-play').onclick=()=>{
    reader.close();
    seek(chapters[selected][0]+1/24);
    if(film.paused)changePlay();
  };
  reader.onclose=()=>{
    centerCurrent();
    show();
  };
}
