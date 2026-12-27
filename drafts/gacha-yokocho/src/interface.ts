// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { catalog,itemKey,offset,total } from './catalog'
import type { Shop } from './shop'
import type { Prize } from './showcase'

export function el<T extends HTMLElement=HTMLElement>(id:string){return document.getElementById(id) as T}
export function btn(id:string){return el<HTMLButtonElement>(id)}
const lines:Record<string,string>={
  book:'M12 6Q7 3 2 5V20Q7 18 12 21Q17 18 22 20V5Q17 3 12 6V21M6 9L9 10M6 13L9 14',
  add:'M5 12H19M12 5V19',left:'M15 5L8 12L15 19',
  close:'M6 6L18 18M6 18L18 6',full:'M4 9V4H9M15 4H20V9M20 15V20H15M9 20H4V15',
  play:'M6 4L20 12L6 20Z',pause:'M8 5V19M16 5V19',
  help:'M21.5 12A9.5 9.5 0 1 1 2.5 12A9.5 9.5 0 1 1 21.5 12M9.2 9A2.8 2.8 0 1 1 13.2 11.6Q12 12 12 14M12 17V17.1',
  sound:'M2 9H6L12 4V20L6 15H2ZM16 8Q20 12 16 16M19 5Q26 12 19 19',
  mute:'M2 9H6L12 4V20L6 15H2ZM16 9L22 15M16 15L22 9',
  undo:'M9 5L3 11L9 17M3 11H16A5 5 0 0 1 16 21H14',
  bulb:'M9 17L8 14A6 6 0 1 1 16 14L15 17ZM10 21H14'
}
export function icon(i:string){
  return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="'+(i==='pause'?3:1.9)+'" stroke-linejoin="round" stroke-linecap="round"><path d="'+lines[i]+'"/></svg>'
}
export function paintControls(){
  for(const i of document.querySelectorAll<HTMLElement>('[data-i]'))i.innerHTML=icon(i.dataset.i!)
  if(!document.fullscreenEnabled)btn('full').hidden=true
}
let timer=0
export function say(message:string){
  const note=el('notice')
  note.textContent=message;note.classList.add('on')
  clearTimeout(timer);timer=window.setTimeout(()=>note.classList.remove('on'),2210)
}
type SheetCallbacks={
  select:(index:number)=>void,inspect:(prize:Prize)=>void,visit:(station:'exchange'|'return')=>void,
  sync:()=>void,reset:()=>void,browse:()=>boolean
}
export function sheets(shop:Shop,actions:SheetCallbacks){
  const modal=el<HTMLDialogElement>('sheet'),heading=el('heading'),body=el('body')
  let filter='전체',phrase='',listY=0
  const seen=(i:number,v:number)=>shop.wallet.counts[itemKey(i,v)]??0
  function render(title:string,markup:string,small=true,back? :()=>void){
    heading.textContent=title
    body.innerHTML=markup
    modal.classList.toggle('compact',small)
    btn('up').hidden=!back
    btn('up').onclick=back??null
    if(!modal.open)modal.showModal()
    body.scrollTop=0
    btn('close').focus({preventScroll:true})
    actions.sync()
  }
  function hide(){modal.close();actions.sync()}
  btn('close').onclick=hide
  // A queued close event can arrive *during* the next shelf tap. Resume once,
  // synchronously, for both the button and the native Escape/back request.
  modal.addEventListener('cancel',event=>{event.preventDefault();hide()})
  modal.onclick=e=>{
    if(e.target!==modal)return
    const r=modal.getBoundingClientRect()
    if(e.clientX<r.left||e.clientY<r.top||e.clientX>r.right||e.clientY>r.bottom)hide()
  }
  function guide(){
    render('가챠 요코초',`
      <p>기계에 표시된 금액만큼 100엔 동전을 넣고, 손잡이를 시계 방향으로 돌려 보세요. 손잡이나 아래 버튼을 여섯 번 누르거나, 휠을 굴리거나, 손잡이를 잡고 원을 그려도 됩니다. 아래 배출구에서 캡슐을 꺼내면 열어 볼 수 있습니다.</p>
      <hr>
      <div class="guide">
        <b>이동</b><span><kbd>W A S D</kbd> · 바닥 탭 · 조이스틱</span>
        <b>시점</b><span>드래그 · 방향키</span>
        <b>빠른 걸음</b><span><kbd>Shift</kbd> 한 번 누르기</span>
        <b>선택과 조작</b><span>직접 탭 · <kbd>E</kbd> · <kbd>Space</kbd></span>
        <b>손잡이</b><span>여섯 번 클릭 · 휠 · 시계 방향 드래그</span>
        <b>옆 기계</b><span><kbd>←</kbd> <kbd>→</kbd> · 위아래 키로 단 이동</span>
        <b>상품 도감</b><span><kbd>C</kbd> · 포스터 탭</span>
        <b>동전 지갑</b><span><kbd>M</kbd> · 100엔 표시 탭</span>
        <b>모형 조작</b><span>움직이는 모형을 탭하거나 <kbd>F</kbd></span>
        <b>모형 감상</b><span>드래그로 회전 · 휠이나 두 손가락으로 확대</span>
        <b>일시 정지</b><span><kbd>P</kbd> · 매장에서 <kbd>Space</kbd></span>
        <b>돌아가기</b><span><kbd>Esc</kbd></span>
      </div>
      <hr>
      <p>미니 가챠도 손잡이가 돌아갑니다. 밥솥 뚜껑을 열고, 공벌레를 말거나 퀴즈 버저를 눌러 보세요. 효과음을 켜면 정답과 오답 소리를 들을 수 있습니다.</p>
      <p>손잡이를 다 돌리기 전에는 동전을 반환할 수 있습니다. 가상 지폐로 환전기에 들러 동전을 채우세요. 현금 결제는 없습니다.</p>
      <p>시리즈마다 각 종류가 나올 확률은 같으며 중복도 나옵니다. 뽑은 상품과 동전은 이 브라우저에 저장됩니다.</p>
      <button id="entrance" class="primary" ${actions.browse()?'':'disabled'}>처음 위치로 돌아가기</button>
      <hr>
      <small>일본의 캡슐 토이 전문점을 참고한 가상 매장입니다. 상품은 제조사별 발매 기록을 바탕으로 새로 모델링했습니다. 기계별 재고와 확률은 체험용 설정입니다.</small><br>
      <small>© 2026 AIB Inc. · <a href="https://www.aib.vote" target="_blank" rel="noopener noreferrer">www.aib.vote</a></small>`)
    btn('entrance').onclick=()=>{hide();actions.reset()}
  }
  function wallet(){
    render('동전 지갑',`
      <div class="row"><b>100엔 동전 · ${shop.coins}개</b><strong>¥${(shop.coins*100).toLocaleString()}</strong></div>
      <p>체험용 1,000엔 지폐 한 장을 100엔 동전 10개로 바꿉니다.</p>
      <button id="toChange" class="primary">환전기로 이동</button>
      <hr>
      <h3>빈 캡슐 · ${shop.wallet.empty}개</h3>
      <p>빈 껍데기는 매장 회수함에 반납할 수 있습니다. 상품은 도감에 그대로 남습니다.</p>
      <button id="toReturn" class="primary">캡슐 회수함으로 이동</button>
      <hr><small>가상 화폐로만 체험할 수 있습니다. 기계를 떠나면 아직 쓰지 않은 동전은 자동으로 돌아옵니다.</small>`)
    btn('toChange').onclick=()=>{hide();actions.visit('exchange')}
    btn('toReturn').onclick=()=>{hide();actions.visit('return')}
  }
  function lineup(i:number,back=false){
    const l=catalog[i],line=shop.machine
    const current=line?.line===i&&shop.remaining(line)>0
    const tiles=l.items.map((title,v)=>{
      const n=offset(i)+v,count=seen(i,v),secret=l.id==='soda'&&v===5&&!count
      return `<button class="variant" data-v="${v}" ${count?'':'disabled'}>
        <span class="pic" style="background-image:var(--photos);background-position:${(n%12)/11*100}% ${Math.floor(n/12)/8*100}%;${secret?'filter:brightness(0.25)':''}"></span>
        <span>${title}</span><small>${count?count+'개 · 돌려보기':'미수집'}</small></button>`
    }).join('')
    render(l.ko,`<p class="details" lang="ja">${l.jp}</p>
      <div class="row"><small>${l.maker} · ${l.date}</small><span class="detailPrice">${l.price}엔 · ${l.items.length}종</span></div>
      <div class="variants">${tiles}</div>
      <div class="row"><a href="${l.url}" target="_blank" rel="noopener noreferrer">일본 공식 상품 정보 ↗</a>
        <small>3D 모형은 체험용으로 재해석했습니다.</small></div>
      <button id="shopHere" class="primary">${current?'기계로 돌아가기':'이 상품 기계로 이동'}</button>`,true,back?()=>book(true):undefined)
    for(const b of body.querySelectorAll<HTMLButtonElement>('.variant')){
      b.onclick=()=>{hide();actions.inspect({index:i,v:Number(b.dataset.v),color:0})}
    }
    btn('shopHere').onclick=()=>{hide();if(!current)actions.select(i)}
  }
  function book(restore=false){
    if(!restore){filter='전체';phrase='';listY=0}
    render('상품 도감',`<div class="row"><strong>수집 ${Object.keys(shop.wallet.counts).length} / ${total}종</strong>
      <input id="find" type="search" placeholder="상품명으로 찾기" aria-label="상품 검색" autocomplete="off"></div>
      <div id="filters"></div><div id="list"></div>`,false)
    const list=el('list'),find=el<HTMLInputElement>('find')
    find.value=phrase
    function update(){
      const cards=catalog.map((l,i)=>{
        const n=l.items.filter((_,v)=>seen(i,v)>0).length
        if(filter==='수집한 상품'?!n:filter!=='전체'&&l.group!==filter)return ''
        if(![l.ko,l.jp,l.headline,l.maker,...l.items].join(' ').replace(/\s/g,'').toLowerCase().includes(phrase.replace(/\s/g,'').toLowerCase()))return ''
        return `<button data-line="${i}" class="card"><span class="art" style="background-image:var(--posters);background-position:${i%7/6*100}% ${Math.floor(i/7)/2*100}%"></span>
          <span>${l.ko}</span><small>¥${l.price}　·　${n}/${l.items.length}종</small></button>`
      }).join('')
      list.innerHTML=cards||'<p>해당 상품이 없습니다. 다른 분류나 검색어를 선택해 보세요.</p>'
      for(const b of list.querySelectorAll<HTMLButtonElement>('.card'))b.onclick=()=>{listY=body.scrollTop;lineup(Number(b.dataset.line),true)}
      for(const b of body.querySelectorAll<HTMLButtonElement>('#filters button')){
        const on=b.textContent===filter;b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on))
      }
    }
    for(const f of ['전체','동물','간식','소품','수집한 상품']){
      const control=document.createElement('button')
      control.textContent=f;control.onclick=()=>{filter=f;update()}
      el('filters').appendChild(control)
    }
    find.oninput=()=>{phrase=find.value;update()}
    update();body.scrollTop=listY
  }
  return {book,guide,wallet,lineup,modal,hide}
}
