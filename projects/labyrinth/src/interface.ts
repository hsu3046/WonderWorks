// SPDX-License-Identifier: GPL-3.0-only
import { bullSign } from './ornament'
import { canWind, chalkTarget, markAt, SPOOL, type Aim, type Game } from './game.ts'
import { prizeAt } from './treasure.ts'
import { makePlan, type Size } from './maze.ts'

export const select = <T extends HTMLElement=HTMLElement>(id: string) => document.getElementById(id) as T
export const field = (id: string) => select<HTMLInputElement>(id)
export const nodes = (s:string) => Array.from(document.querySelectorAll<HTMLButtonElement>(s))
export const press = (node: HTMLElement, state: boolean) => node.setAttribute('aria-pressed',String(state))

const images: Record<string,string> = {
  dice:'<g transform="rotate(-21 12 12)"><rect x="4" y="4" width="16" height="16" rx="3.2"/><path stroke-width="2.3" d="M8.2 8h0M15.8 8h0M8.2 16h0M15.8 16h0M12 12h0"/></g>',
  audio:'<path d="M3 9h4l5-4v14l-5-4H3zM15 8q4 4 0 8m3-11q7 7 0 14"/>',
  mute:'<path d="M3 9h4l5-4v14l-5-4H3zM16 9.5l5 5m-5 0 5-5"/>',
  help:'<circle cx="12" cy="12" r="9.1"/><path d="M9.65 9.1c.25-3.14 5.16-3.03 5.16.18 0 2.67-2.81 2.21-2.81 4.2"/><path d="M12 16.75h0" stroke-width="2.2"/>',
  expand:'<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/>',
  shrink:'<path d="M9 4v5H4m16 0h-5V4m0 16v-5h5M4 15h5v5"/>',
  pause:'<path stroke-width="3.55" d="M8 5.8v12.4m8-12.4v12.4"/>',
  close:'<path d="M5 5l14 14M19 5L5 19"/>',
  hourglass:'<path d="M5 3h14M5 21h14M7 3v3c0 3.6 5 4.3 5 6 0 1.6-5 2-5 6v3M17 3v3c0 3.6-5 4.3-5 6 0 1.6 5 2 5 6v3"/><path d="M8 7h8l-4 4zM8 20l4-4 4 4z" fill="currentColor" stroke="none"/>',
  gold:'<ellipse cx="12" cy="6.6" rx="7" ry="3.1"/><path d="M5 6.6v4.9c0 1.7 3.1 3.1 7 3.1s7-1.4 7-3.1V6.6M5 11.5v5c0 1.7 3.1 3.1 7 3.1s7-1.4 7-3.1v-5"/>',
  walk:'<path fill="currentColor" stroke="none" d="M12 16c-.17-2.05 1.63-4.86.51-8.78-.63-2.24-2.22-3.01-4.1-2.16-2.59 1.17-2.93 5.4-2.22 7.73l1.45 4.22zM8.02 18.39l4.45-1c1.14 3.34-.34 4.56-1.36 4.77-1.47.25-2.54-1.16-3.09-3.77z" transform="rotate(-7 9 15) translate(-1 1)"/><path fill="currentColor" stroke="none" d="M15.26 12.18C15.29 10 13.4 8 14 4.63c.45-2.48 2.38-3.79 4.35-2.66 2.26 1.29 2.65 5.34 1.77 7.87l-1.04 3.37zM14.85 13.65l3.91 1.02c-.72 3.16-1.57 3.87-2.96 3.59-1.23-.24-2.04-1.52-.95-4.61z" transform="rotate(16 18 7)"/>',
  run:'<circle cx="16" cy="4" r="2"/><path stroke-width="2.1" d="M4 11l3-4h5l4 4h5M12 7l-3 7 6 3 1.5 5M9 14l-2.5 4H2"/>',
}

export function icons() {
  for(const node of document.querySelectorAll<HTMLElement>('[data-icon]')) {
    const name = node.dataset.icon!
    node.innerHTML = name==='bull' ? bullSign :
      '<svg viewBox="0 0 24 24" aria-hidden="true" stroke="currentColor" fill="none" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">'+images[name]+'</svg>'
  }
  for (const b of nodes('#sizes button')) {
    const n=Number(b.dataset.size) as Size
    const canvas=b.querySelector('canvas')!, c=canvas.getContext('2d')!
    canvas.width=canvas.height=168
    const w=144/n
    c.translate(12,12)
    c.lineCap='square'
    c.strokeStyle='#edcc8c'
    c.lineWidth=n===10?2.9:n===16?2:1.45
    const plan=makePlan(n*36+212,n)
    c.beginPath()
    for(const r of plan.rooms.slice(0,plan.entry)) {
      const x=r.id%n*w, y=(n-1-Math.floor(r.id/n))*w
      for (let d=0;d<4;d++) {
        if (r.links[d]!==-1 || (r.id===plan.finish && d===plan.gate.dir)) continue
        const u=x+((d===1||d===2)?w:0), v=y+(d>1?w:0)
        c.moveTo(u,v)
        c.lineTo(u+[w,0,-w,0][d],v+[0,w,0,-w][d])
      }
    }
    c.stroke()
  }
}

export function timing(seconds:number) {
  const n = (v:number)=>String(Math.floor(v)).padStart(2,'0')
  return (seconds>=3600?n(seconds/3600)+':':'')+n(seconds/60%60)+':'+n(seconds%60)
}
const compass = ['N','NE','E','SE','S','SW','W','NW']
// Inventory order can change independently of the tool IDs.
const gear = nodes('[data-tool]').sort((a,b)=>Number(a.dataset.tool)-Number(b.dataset.tool))
const glyphs = nodes('#chalk-picker button:not(#eraser)'), eraser=select('eraser')
const purse=select('gold')
const crosshair = select('aim'), bearing = select('bearings')
const small = select('place-hint'), status = select('notice')
const thread = select('thread')
let fading=0

export function toast(message:string, millis=1950) {
  window.clearTimeout(fading)
  status.textContent = message
  status.classList.toggle('show',!!message)
  if(message) fading=window.setTimeout(()=>status.classList.remove('show'),millis)
}

function compassRing() {
  // Duplicate the ends so the scale is continuous at north.
  for(let k=-21;k<=93;k++) {
    const el=document.createElement('span')
    el.style.left = 'calc(var(--tick) * '+k+')'
    if(k%9===0) {
      el.textContent = compass[(k/9+8)%8]
      el.className = k%18===0?'cardinal':'diagonal'
    } else if(k%3===0) el.className='large'
    bearing.append(el)
  }
}
compassRing()

// The three channels are successive strokes, not colour. A small, lazily
// populated set of icons keeps the selector, reticle, wall and map in sync.
const iconsByAtlas=new WeakMap<HTMLCanvasElement, Map<number,HTMLCanvasElement>>()
const size=84
export function chalkIcon(atlas:HTMLCanvasElement,hand:number,glyph:number) {
  const side=atlas.width/glyphs.length
  const y=hand*side%atlas.height, key=y+glyph
  let cache=iconsByAtlas.get(atlas)
  if(!cache) {
    cache=new Map()
    iconsByAtlas.set(atlas,cache)
  }
  const existing=cache.get(key)
  if(existing) return existing
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=size
  const c=canvas.getContext('2d',{willReadFrequently:true})!
  c.drawImage(atlas,glyph*side,y,side,side,0,0,size,size)
  const image=c.getImageData(0,0,size,size), p=image.data
  for (let j=0;j<p.length;j+=4) {
    p[j+3]=Math.max(p[j],p[j+1],p[j+2])*1.4
    p[j]=255;p[j+1]=244;p[j+2]=220
  }
  c.putImageData(image,0,0)
  cache.set(key,canvas)
  return canvas
}

function chalkPicker(atlas: HTMLCanvasElement) {
  const aim=document.createElement('canvas')
  aim.width=aim.height=size
  crosshair.querySelector('canvas')?.remove()
  crosshair.append(aim)
  const pen=aim.getContext('2d')!
  let shown=-1
  return (hand:number,selected:number)=>{
    if (shown!==hand) {
      shown=hand
      glyphs.forEach((b,i)=>b.replaceChildren(chalkIcon(atlas,hand,i)))
    }
    pen.clearRect(0,0,size,size)
    pen.drawImage(chalkIcon(atlas,hand,selected),0,0)
  }
}

export function instrumentPanel(g:Game,atlas:HTMLCanvasElement,aimed:()=>Aim) {
  const preview=chalkPicker(atlas)
  let previous=-10,last=-1,lastClock='',lastTool=''
  const remaining=select('remaining'),reel=select('wind'),action=reel.querySelector('span')!
  let lastCutting=false,lastLength='',winding=false,previouslyEmpty=false,wasAttached=false
  let counted=-1
  function update() {
    if(counted!==g.gold) {
      if(counted>=0) {purse.parentElement!.classList.remove('gain');void purse.offsetWidth;purse.parentElement!.classList.add('gain')}
      purse.textContent=String(counted=g.gold)
    }
    if(previous!==g.yaw) {
      previous=g.yaw
      const amount=(g.yaw*36/Math.PI%72+72)%72
      bearing.style.transform='translate3d(calc(var(--tick) * '+(-amount).toFixed(3)+'),0,0)'
    }
    const current=timing(g.elapsed)
    if(current!==lastClock) select('time').textContent=lastClock=current
    if(last!==Math.floor(g.distance)) {
      last=Math.floor(g.distance)
      select('meters').textContent=last+' m'
    }
    const empty=g.threadUsed>=SPOOL
    const left=Math.max(0,SPOOL-g.threadUsed)
    const amount=(left>99.95?'100':left.toFixed(1))+' m'
    const attached=canWind(g)
    const cutting=g.threading || attached
    if(lastCutting!==cutting || lastLength!==amount || winding!==g.reeling || wasAttached!==attached || empty!==previouslyEmpty) {
      remaining.textContent=lastLength=amount
      reel.hidden=!attached
      if(winding && !attached && g.lastSound!=='cut') toast('연결된 실을 회수했습니다',1250)
      wasAttached=attached
      winding=g.reeling
      press(reel,winding)
      action.textContent=winding?'감기 멈춤':'실 감기'
      lastCutting=cutting
      const label=cutting?'붉은 실 끊기':empty?'붉은 실 소진':'붉은 실 풀기'
      thread.title=label+' (4) · 남은 실 '+amount+' / '+SPOOL+' m'+(attached?' · R 실 감기 · 끊으면 회수 불가':'')
      thread.setAttribute('aria-label',label+', 남은 실 '+amount)
      if(empty && !previouslyEmpty && attached) toast('실을 다 풀었습니다. 끊기 전에 감을 수 있습니다.')
      previouslyEmpty=empty
    }
    const id=g.tool+'-'+g.erasing+'-'+g.glyph+'-'+g.threading+'-'+g.inscriptions+'-'+empty+'-'+cutting
    if(id!==lastTool) {
      lastTool=id
      gear.forEach((b,i)=>press(b,i===g.tool))
      const icon=g.erasing ? eraser.querySelector('svg')! : gear[g.tool].querySelector('img')!
      crosshair.dataset.item=g.erasing?'eraser':gear[g.tool].id
      select('tip').replaceChildren(icon.cloneNode(true))
      thread.classList.toggle('laying',g.threading)
      select('chalk-picker').hidden=g.tool!==1
      press(eraser,g.erasing)
      glyphs.forEach((b,i)=>press(b,!g.erasing && i===g.glyph))
      if(g.tool===1) preview(g.inscriptions,g.glyph)
    }
    const prize=g.escaped?null:prizeAt(g,aimed())
    crosshair.classList.toggle('prize',!!prize)
    const target = g.tool===1 && !prize ? chalkTarget(g) : null
    const old=target ? g.marks[markAt(g,target)] : undefined
    crosshair.classList.toggle('valid',!!target && !g.erasing)
    crosshair.classList.toggle('over-mark',!!old)
    const msg = prize ? prize.chest?'보물상자 열기':'깨뜨리기' : g.erasing ? old?'표식 지우기':'' : !target?'':old?'기호 덧쓰기':'분필로 표시'
    if(small.textContent!==msg) small.textContent=msg
  }
  toast('')
  update()
  return update
}
