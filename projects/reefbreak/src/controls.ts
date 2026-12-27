// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { clamp } from './swell.ts'
import type { Input } from './ride.ts'

const keys: Record<string, string> = {
  KeyW:'pump', ArrowUp:'pump', KeyS:'tuck', ArrowDown:'tuck',
  KeyD:'right', ArrowRight:'right', KeyA:'left', ArrowLeft:'left', Space:'air',
}
export type Scheme='touch'|'letters'|'arrows'
export function controls(canvas: HTMLCanvasElement, playing:()=>boolean, command:(code:string)=>boolean) {
  let scheme:Scheme=matchMedia('(pointer:coarse)').matches?'touch':'arrows'
  const held = new Map<string,string>()
  const tapped = new Map<string,number>()
  const buttons = document.querySelectorAll<HTMLButtonElement>('[data-input]')
  let air = false, drag: {id:number;x:number}|undefined, steer=0
  const down=(key:string)=>Array.from(held.values()).includes(key)
  function highlight() {
    for (const b of buttons) b.dataset.active = String(down(b.dataset.input!))
  }
  function press(key:string, action:string) {
    if(held.has(key))return
    held.set(key,action)
    if(action==='air')air=true
    else tapped.set(action,.075)
    highlight()
  }
  function release(key:string) {
    if(held.delete(key))highlight()
  }
  function clear() {
    held.clear();tapped.clear();highlight()
    air=false;steer=0;drag=undefined
  }
  window.addEventListener('keydown',e=>{
    if(e.metaKey||e.altKey||e.ctrlKey||e.isComposing){clear();return}
    const code=e.code
    if(keys[code]||code==='Enter'){
      if(code.startsWith('Key'))scheme='letters'
      else if(code.startsWith('Arrow')||scheme==='touch')scheme='arrows'
    }
    if((code==='Enter'||code==='Space')&&document.activeElement instanceof HTMLButtonElement) return
    if(!e.repeat && command(code)) {e.preventDefault();return}
    if (playing() && keys[code]) {
      e.preventDefault()
      if(!e.repeat)press(code,keys[code])
    }
  })
  window.addEventListener('keyup',e=>release(e.code))
  window.addEventListener('blur',clear)
  window.addEventListener('contextmenu',e=>{if(playing())e.preventDefault()})
  canvas.addEventListener('pointerdown',e=>{
    if(!playing()||drag||e.button!==0)return
    if(e.pointerType==='touch')scheme='touch'
    canvas.setPointerCapture(e.pointerId)
    drag={id:e.pointerId,x:e.clientX}
  })
  canvas.addEventListener('pointermove',e=>{
    if(drag?.id!==e.pointerId)return
    const length=Math.min(innerWidth*.18,118)
    const offset=e.clientX-drag.x
    steer=clamp(offset/length,-1,1)
    drag.x=e.clientX-steer*length
  })
  const end=(e:PointerEvent)=>{if(drag?.id===e.pointerId){drag=undefined;steer=0}}
  for(const event of ['pointercancel','lostpointercapture','pointerup'] as const)canvas.addEventListener(event,end)
  for(const button of buttons) {
    button.addEventListener('pointerdown',e=>{
      if(!playing()||e.button!==0)return
      e.preventDefault()
      scheme='touch'
      button.setPointerCapture(e.pointerId)
      press('p'+e.pointerId,button.dataset.input!)
    })
    for(const event of ['pointercancel','lostpointercapture','pointerup'] as const)button.addEventListener(event,e=>release('p'+e.pointerId))
    button.addEventListener('click',e=>{
      if(e.detail===0&&playing()){
        if(button.dataset.input==='air')air=true
        else tapped.set(button.dataset.input!,.27)
      }
    })
  }
  // Do not leave a toolbar button handling Space after a pointer click.
  document.addEventListener('click',e=>{
    if(e.detail>0 && e.target instanceof Element)e.target.closest('button')?.blur()
  })
  function next(dt:number): Input {
    const active=(key:string)=>down(key)||(tapped.get(key)??0)>0
    const dir=Number(active('right'))-Number(active('left'))
    const input={ steer: dir||steer, pump: active('pump'), tuck: active('tuck'), air }
    air=false
    for(const [key,value] of tapped){
      if(value<=dt)tapped.delete(key)
      else tapped.set(key,value-dt)
    }
    return input
  }
  return {clear,next,get scheme(){return scheme}}
}
