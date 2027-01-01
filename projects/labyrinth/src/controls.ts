// SPDX-License-Identifier: GPL-3.0-only
import { walkKeys } from '../runtime/walk-keys'
import { field, nodes, press, select, toast } from './interface'
import { LANTERN, look, symbols, useTool, wind, canWind, type Aim, type Game } from './game.ts'
import { clamp } from './maze.ts'
import { prizeAt, strike } from './treasure.ts'
import type { Dialogs } from './dialogs'

interface InputHost {
  ui: Dialogs
  game: () => Game
  pick: (u:number,v:number) => Aim
  pointAt: (u:number,v:number) => void
  running: () => boolean
  wake: () => void
  changed: () => void
  advance: () => void
}
type Grab={id: number; x:number; y:number; travel:number; touch:boolean}

export function controls(canvas: HTMLCanvasElement, host: InputHost) {
  const {ui,running,game,wake,changed,advance}=host
  const stick=select('stick'), knob=stick.querySelector('i')!, run=select('run')
  const lock=field('lock'), sensitivity=field('sensitivity')
  let pad:Grab|null = null, drag:Grab|null = null, right=0, ahead=0, sprint=false, captured=false
  const locked=()=>document.pointerLockElement===canvas
  const reticle=select('aim'), hud=select('hud')
  let idle=0
  function center() {
    window.clearTimeout(idle)
    canvas.classList.remove('pointing')
    hud.classList.remove('cursor-idle')
    host.pointAt(.5,.5)
  }
  function point(e:PointerEvent) {
    if(locked() || e.pointerType!=='mouse') return
    const u=clamp(e.clientX/innerWidth,0,1), v=clamp(e.clientY/innerHeight,0,1)
    host.pointAt(u,v)
    canvas.classList.add('pointing')
    reticle.style.setProperty('--u',u*100+'%')
    reticle.style.setProperty('--v',v*100+'%')
  }
  function activity(e:PointerEvent) {
    if(!running() || e.pointerType!=='mouse' || locked()) return
    hud.classList.remove('cursor-idle')
    window.clearTimeout(idle)
    idle=window.setTimeout(()=>hud.classList.add('cursor-idle'),2000)
  }
  select('game').addEventListener('pointermove',activity)
  select('game').addEventListener('pointerdown',activity)
  function toggleLantern() {
    const g=game()
    if(g.tool===LANTERN) {
      g.tool=g.previousTool
      g.erasing=g.previousErase
    } else {
      g.previousTool=g.tool
      g.previousErase=g.erasing
      useTool(g,LANTERN)
    }
    changed()
  }
  // A blow at something in reach comes before the tool in hand. Number keys
  // and the belt always use the tool.
  function act(index?:number,ray?:Aim,touch?:Aim) {
    if(!running()) return
    advance()
    const g=game()
    const blow=index===undefined?strike(g,touch??ray):''
    if(blow) {
      if(blow==='found') toast('보물상자가 나왔습니다. 눌러서 열어 보세요.',2600)
      else if(blow==='chest') toast('금화 '+g.chests.find(c=>c.opened===g.time)!.gold+'개를 찾았습니다',2400)
      changed()
      return
    }
    const result=useTool(g,index,ray)
    if (result==='no-wall') toast('돌벽이나 기둥을 겨냥하세요')
    else if(result==='no-mark') toast('지울 분필 표식을 겨냥하세요')
    else if(result==='no-floor') toast(g.tool===0?'바닥을 클릭하세요':'가까운 바닥을 클릭하세요')
    else if(result==='short') toast('남은 실이 짧습니다. 더 가까운 곳을 클릭하세요.')
    else if(result==='thread') toast(ray?'선택한 곳에 실을 고정했습니다':'발밑에서 붉은 실이 풀립니다')
    else if(result==='cut') toast('실을 끊었습니다. 끊은 실은 회수할 수 없습니다.')
    else if(result==='empty') toast('남은 실이 없습니다')
    else if(result==='erase') toast('표식을 지웠습니다')
    else if(result==='bread') toast('빵 부스러기를 뿌렸습니다',1190)
    else if(result==='chalk') toast('분필로 표시했습니다',1140)
    changed()
  }
  function reel() {
    if(!running()) return
    advance()
    const g=game()
    if(!wind(g)) toast(g.cutLength && !g.threading?'끊은 실은 회수할 수 없습니다':'감을 실이 없습니다')
    else toast(g.reeling?'실을 감아 회수합니다':'감기를 멈췄습니다',1150)
    changed()
  }
  select('wind').onclick=reel
  function glyph(which:number|null) {
    if(!running()) return
    const g=game()
    g.tool=1
    g.erasing=which===null
    if(which!==null) g.glyph=which%symbols.length
    changed()
  }
  function pace() {
    press(run,sprint!==keys.fast)
    toast(sprint!==keys.fast?'달리기':'걷기',950)
    wake()
  }
  // Advance to the instant a key changes. Even quick taps between two slow
  // frames then cover the correct distance at the previous speed.
  const movement=/^(Key[AWSD]|Shift(Left|Right)|Arrow(Up|Down|Left|Right))$/
  function stamp(e:KeyboardEvent) {
    if(running() && (e.code==='KeyE' || e.code==='Space' || e.code.startsWith('Arrow'))) center()
    if(movement.test(e.code) && !e.repeat && running()) advance()
  }
  window.addEventListener('keydown',stamp,true)
  window.addEventListener('keyup',stamp,true)
  const keys=walkKeys({ready:running,begin:wake,play:()=>act(),say:pace,
    aim:{tap:.018,slow:.37,fast:2.37,wait:.075,rise:.29,nod:.68}})
  window.addEventListener('keydown',e=>{
    if(!running() || e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey || e.repeat) return
    if(e.code==='Escape' || e.code==='KeyP') ui.show('paused')
    else if(e.code==='Slash' || e.key==='?') ui.show('guide')
    else if(e.code==='KeyE') act()
    else if(e.code==='KeyR') reel()
    else if(e.code==='KeyQ') glyph(game().glyph+(game().erasing?0:1))
    else if(e.code==='KeyX') eraseMode()
    else if(e.code==='Digit5') ui.show('chart')
    else if(e.code==='Digit1') toggleLantern()
    else if(/^Digit[234]$/.test(e.code)) act(Number(e.code.at(-1))-2)
    else return
    e.preventDefault()
  })
  for(const b of nodes('[data-tool]')) b.onclick=e=>{
    if(!running()) return
    const index=Number(b.dataset.tool), g=game()
    if(index===LANTERN) return toggleLantern()
    // Real mouse clicks choose a tool first. Touch and keyboard activations
    // keep the one-step controls, as does the explicit cut button.
    if(e.detail===0 || (index===2 && (g.threading || canWind(g)))) return act(index)
    if(index!==1) g.erasing=false
    g.tool=index
    changed()
  }
  nodes('#chalk-picker button:not(#eraser)').forEach((b,i)=>{b.onclick=()=>glyph(i)})
  function eraseMode() { glyph(game().tool===1 && game().erasing?game().glyph:null) }
  select('eraser').onclick=eraseMode
  run.onclick=()=>{sprint=!sprint;pace()}
  // Browsers can omit the click for a tap made during or immediately
  // after a two-finger turn. Activate the original button once on release.
  // Sliding off it cancels the tap. Mouse and keyboard retain native clicks.
  hud.addEventListener('touchend',event=>{
    if(!event.cancelable || !running()) return
    for(const touch of event.changedTouches) {
      const button=touch.target instanceof Element && touch.target.closest('button')
      if(!button) continue
      event.preventDefault()
      if(running() && button.contains(document.elementFromPoint(touch.clientX,touch.clientY))) button.click()
    }
  },{passive:false})
  const gain=()=>sensitivity.valueAsNumber/100
  function aim(dx:number,dy:number,touch:boolean) {
    if(dx===0 && dy===0) return
    const s=gain()*(touch?clamp(3.22/Math.min(innerWidth,innerHeight),.0042,.008):locked()?.00255:.0042)
    look(game(),dx*s,-dy*s)
    wake()
  }
  function requestLock() {
    if(!running() || !lock.checked || locked()) return
    try {
      const pending=canvas.requestPointerLock()
      pending?.catch(()=>{ /* The pointerlockerror event supplies feedback. */ })
    } catch { lock.checked=false;toast('화면을 드래그해 둘러보세요') }
  }
  const menu=document.querySelector<HTMLDialogElement>('#ww-guide')
  let restoring=false
  menu?.addEventListener('ww-menu-dismiss',event=>{
    if(!lock.checked || locked()) return
    event.preventDefault()
    if(restoring) return
    restoring=true
    try {
      canvas.requestPointerLock()?.catch(()=>{ /* Handled by pointerlockerror. */ })
    } catch { restoring=false;lock.checked=false }
  })
  document.addEventListener('pointerlockerror',()=>{
    restoring=false
    if (lock.checked) {lock.checked=false;toast('화면을 드래그해 둘러보세요')}
  })
  document.addEventListener('pointerlockchange',()=>{
    if(!locked() && captured && running() && !ui.page()) ui.show('paused')
    captured=locked()
    if(captured && restoring) {
      restoring=false
      menu?.close()
    }
    center()
  })
  canvas.oncontextmenu=e=>e.preventDefault()
  canvas.onpointerdown=e=>{
    if(!running() || e.button!==0) return
    advance()
    const touch=e.pointerType!=='mouse'
    if(touch) center()
    else point(e)
    if(!touch && lock.checked && !locked()) {requestLock();return}
    const start={id:e.pointerId,x:e.clientX,y:e.clientY,touch,travel:0}
    if(touch && !pad && e.clientX<innerWidth*.45) {
      pad=start
      stick.style.left=start.x+'px';stick.style.top=start.y+'px'
      stick.hidden=false
    } else if(!drag) drag=start
    else return
    if(!locked()) canvas.setPointerCapture(e.pointerId)
    canvas.focus({preventScroll:true})
    wake()
  }
  // Pointer lock supplies relative mouse motion, including between clicks.
  // Keep its click threshold without applying the unlocked drag a second time.
  canvas.addEventListener('mousemove',e=>{
    if(!running() || !locked()) return
    if(drag && !drag.touch) drag.travel+=Math.hypot(e.movementX,e.movementY)
    aim(e.movementX,e.movementY,false)
  })
  canvas.onpointermove=e=>{
    if(!running() || (e.pointerType==='mouse' && locked())) return
    point(e)
    if(pad && e.pointerId===pad.id) {
      const x=e.clientX-pad.x, y=e.clientY-pad.y, d=Math.hypot(x,y)
      pad.travel=Math.max(pad.travel,d)
      const t=clamp((d-6)/36,0,1)/Math.max(d,1)
      right=x*t; ahead=-y*t
      knob.style.transform='translate('+(right*36)+'px,'+(-ahead*36)+'px)'
      wake()
    } else if(drag && e.pointerId===drag.id) {
      if(!drag.touch && !(e.buttons&1)) {release(e.pointerId);return}
      const dx=e.clientX-drag.x, dy=e.clientY-drag.y
      drag.travel+=Math.hypot(dx,dy)
      drag.x=e.clientX;drag.y=e.clientY
      if(drag.travel>=(drag.touch?7:4)) aim(dx,dy,drag.touch)
    }
  }
  canvas.onpointerleave=()=>{if(!drag) center()}
  function release(id:number,click?:PointerEvent) {
    if(pad && id===pad.id) {
      const quick=pad.travel<7
      pad=null; right=ahead=0
      knob.style.transform=''
      stick.hidden=true
      if(click && quick && running()) {
        const box=canvas.getBoundingClientRect()
        const aim=host.pick((click.clientX-box.left)/box.width,(click.clientY-box.top)/box.height)
        if(prizeAt(game(),aim)) act(undefined,undefined,aim)
      }
    }
    if(drag && id===drag.id) {
      const {travel,touch}=drag
      drag=null
      if(click && !touch) point(click)
      if(click && travel < (touch?7:4)) {
        if(locked()) act()
        else {
          const box=canvas.getBoundingClientRect()
          const u=(click.clientX-box.left)/box.width, v=(click.clientY-box.top)/box.height
          // A tap strikes what the finger touched. Tools still work at the centre.
          if(u>=0 && u<=1 && v>=0 && v<=1) act(undefined,touch?undefined:host.pick(u,v),host.pick(u,v))
        }
      }
    }
    if(canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id)
  }
  canvas.onpointerup=e=>{if(running()) advance();release(e.pointerId,e)}
  canvas.onlostpointercapture=canvas.onpointercancel=e=>release(e.pointerId)
  function clear(exitLock=false) {
    center()
    if(pad) release(pad.id)
    if(drag) release(drag.id)
    keys.release()
    if(exitLock && locked()) {captured=false;document.exitPointerLock()}
  }
  window.addEventListener('blur',()=>clear())
  return {
    move:()=>({forward:keys.ahead+ahead,right:keys.side+right,fast:sprint!==keys.fast}),
    turn:(dt:number)=>{
      const [x,y]=keys.look(dt)
      if(x||y) look(game(),-x*gain(),y*gain())
    },
    clear, resume:requestLock, act,
  }
}
