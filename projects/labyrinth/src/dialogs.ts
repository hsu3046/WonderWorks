// SPDX-License-Identifier: GPL-3.0-only
import { drawChart } from './chart'
import { field, nodes, press, select, timing, toast } from './interface'
import { type Game } from './game.ts'
import { type Size } from './maze.ts'

const titles = {
  paused:'일시 정지', guide:'조작법', generate:'새 미궁', chart:'탐사 지도', done:'미궁 탈출',
}
export type Page = keyof typeof titles
export function freshSeed() {
  return 100000 + crypto.getRandomValues(new Uint32Array(1))[0] % 900000
}
export function parseSeed(input:string) {
  input=input.trim().replace(/^#/, '')
  return /^\d{1,10}$/.test(input) && Number(input)<=4294967295 ? Number(input) : null
}

interface Host {
  stamp: HTMLCanvasElement
  game: () => Game
  open: (page: Page | undefined) => void
  render: () => void
  start: (seed:number, size:Size) => void
}

export function mazeLabel(size:Size,seed:number) {
  return size+' × '+size+'  ·  미궁 번호 #'+seed
}

export function dialogs(host:Host) {
  const panel=select<HTMLDialogElement>('panel'), stack:Page[]=[]
  let size:Size=16,replacing=false
  const page=()=>stack.at(-1)
  const code=() => {
    const {seed,size}=host.game().plan
    return mazeLabel(size,seed)
  }
  function choose(n:Size) {
    size=n
    for (const b of nodes('[data-size]')) press(b,Number(b.dataset.size)===n)
  }
  function error(message:string) {
    select('seed-error').textContent=message
    field('seed').setAttribute('aria-invalid',String(!!message))
    if (message) field('seed').focus()
  }
  function chart() {
    const g=host.game()
    drawChart(select<HTMLCanvasElement>('parchment'),g,host.stamp)
  }
  function prepare() {
    const g=host.game()
    choose(g.plan.size)
    field('seed').value=''
    error('')
    select('reset-note').hidden=!g.started || g.escaped
  }
  function refresh() {
    const key=page()
    if (!key) {
      if(panel.open) panel.close()
      host.open(undefined)
      return
    }
    host.open(key)
    select('dialog-title').textContent=titles[key]
    // Parts that moved into the gallery's window are shown by its own tabs.
    for(const id of Object.keys(titles)) if(panel.contains(select(id))) select(id).hidden=key!==id
    select('close').hidden=key==='done'
    panel.dataset.page=key
    for(const element of document.querySelectorAll('.code')) element.textContent=code()
    const g=host.game()
    if (key==='generate') prepare()
    else if (key==='chart') chart()
    else if (key==='done') {
      select('end-time').textContent=timing(g.elapsed)
      select('end-gold').textContent=String(g.gold)
      select('end-distance').textContent=Math.round(g.distance)+' m'
    }
    if(!panel.open) panel.showModal()
    const focus = key==='chart'?select('close'):select(key).querySelector<HTMLButtonElement>('[aria-pressed=true],.primary')
    focus?.focus({preventScroll:true})
    panel.scrollTop=0
  }
  const gallery=document.querySelector<HTMLDialogElement>('#ww-guide')
  if(gallery) {
    // The settings, instructions and new maze live in the gallery's window.
    gallery.addEventListener('ww-menu-open',()=>{
      gallery.querySelector('.code')!.textContent=code()
      prepare()
    })
    gallery.addEventListener('close',()=>{
      host.render()
      // Leaving without a new maze returns to the result of the last one.
      if(!replacing && host.game().escaped && !page()) show('done')
      replacing=false
    })
  }
  function show(next:Page) {
    if(gallery && (next==='paused' || next==='guide' || next==='generate')) {
      if(page()) {stack.length=0;panel.close()}
      const part={paused:'settings',guide:'help',generate:'generate'}[next]
      document.dispatchEvent(new CustomEvent('ww-menu',{detail:part}))
      return
    }
    if(page()===next) return
    stack.push(next)
    refresh()
  }
  function back() {
    if (page()==='done' || !page()) return
    if (page()==='chart' && !host.game().escaped) host.game().foldedAt=host.game().time
    stack.pop()
    refresh()
  }
  function start(seed:number,n:Size) {
    stack.length=0
    panel.close()
    host.start(seed,n)
    replacing=!!gallery?.open
    gallery?.close()
  }
  function create() {
    const text=field('seed').value.trim()
    let number=text?parseSeed(text):freshSeed()
    if(!text && number===host.game().plan.seed) number=number===999999?100000:number+1
    if (number===null) return error('0에서 4294967295 사이의 숫자를 입력하세요.')
    start(number,size)
  }
  select('map').onclick=select('review').onclick=()=>show('chart')
  select('pause').onclick=()=>show('paused')
  select('close').onclick=back
  for (const b of nodes('[data-open]')) b.onclick=()=>show(b.dataset.open as Page)
  for (const b of nodes('[data-back]')) b.onclick=back
  for (const b of nodes('[data-size]')) b.onclick=()=>choose(Number(b.dataset.size) as Size)
  panel.oncancel=e=>{e.preventDefault();back()}
  panel.onclick=e=>{
    if (e.target!==panel) return
    const r=panel.getBoundingClientRect()
    if (e.clientX<r.left || e.clientY<r.top || e.clientX>r.right || e.clientY>r.bottom) back()
  }
  select<HTMLFormElement>('recipe').onsubmit=e=>{e.preventDefault();create()}
  select('again').onclick=()=>{
    const {seed,size}=host.game().plan
    start(seed,size)
  }
  field('seed').oninput=()=>error('')
  window.addEventListener('resize',()=>{if(page()==='chart') chart()})
  for (const id of ['sensitivity','brightness','music']) {
    const input=field(id)
    input.oninput=()=>{
      document.querySelector('output[for='+id+']')!.textContent=input.value+'%'
      if (id==='brightness') host.render()
    }
  }
  field('gems').onchange=field('bob').onchange=host.render
  const full=select('full'),expand=select('expand')
  full.hidden=expand.hidden=!document.fullscreenEnabled
  full.onclick=expand.onclick=async()=>{
    try {
      if(document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
      syncFullscreen()
    } catch {
      if(page()) full.textContent='지원 안 됨'
      else toast('전체 화면을 사용할 수 없습니다')
    }
  }
  function syncFullscreen() {
    const active=!!document.fullscreenElement
    full.textContent=expand.title=active?'전체 화면 종료':'전체 화면'
    expand.setAttribute('aria-label',expand.title)
    press(expand,active)
  }
  syncFullscreen()
  document.addEventListener('fullscreenchange',syncFullscreen)
  select('lock-setting').hidden=!('requestPointerLock' in document.documentElement)
  // Escape is left to the native dialog when it is open. Keyboard shortcuts
  // in the underlying scene cannot move the visitor while reading the map.
  window.addEventListener('keydown',e=>{
    const key=page()
    if(!key || e.defaultPrevented || e.repeat || e.ctrlKey || e.altKey || e.metaKey || e.target===field('seed')) return
    if ((key==='chart' && e.code==='Digit5') || (key==='guide' && e.code==='Slash') ||
        (key==='paused' && e.code==='KeyP')) {
      e.preventDefault();back()
    } else if (key==='paused' && e.code==='Slash') {
      e.preventDefault();show('guide')
    }
  })
  function dismiss() {stack.length=0;panel.close();toast('')}
  return {show,page,dismiss}
}
export type Dialogs=ReturnType<typeof dialogs>
