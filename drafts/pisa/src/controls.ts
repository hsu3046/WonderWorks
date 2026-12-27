// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {Vector2} from 'three'
import {views,type Camera} from './camera'

const walkKeys=['KeyW','KeyA','KeyS','KeyD']
const arrows=['ArrowLeft','ArrowRight','ArrowUp','ArrowDown']
export function gestures(canvas:HTMLCanvasElement,pad:HTMLElement,rig:Camera,signal:AbortSignal,
  invalidate:()=>void,command:(key:string)=>void,unlock:()=>void,pick:(x:number,y:number)=>(()=>void)|null){
  const options={signal}
  const pointers=new Map<number,Vector2>()
  let tap:{id:number,x:number,y:number,activate:()=>void}|undefined
  const centre=()=>Array.from(pointers.values()).reduce((v,p)=>v.add(p),new Vector2()).divideScalar(pointers.size)
  const distance=()=>{const [a,b]=pointers.values();return Math.max(4,a.distanceTo(b))}
  let multi:{origin:Vector2,span:number,mode:'zoom'|'slide'|null,first?:number,samples:number}|undefined
  canvas.addEventListener('pointerdown',e=>{
    if(e.button!==0&&e.button!==2||pointers.size>=2||multi)return
    const item=e.button===0&&!pointers.size?pick(e.clientX,e.clientY):null
    tap=item?{id:e.pointerId,x:e.clientX,y:e.clientY,activate:item}:undefined
    canvas.classList.remove('inspect')
    canvas.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId,new Vector2(e.clientX,e.clientY))
    if(pointers.size===2)multi={origin:centre(),span:distance(),mode:null,samples:0}
    canvas.focus({preventScroll:true})
    canvas.classList.add('dragging')
  },options)
  canvas.addEventListener('pointermove',e=>{
    const p=pointers.get(e.pointerId)
    if(!p){
      if(e.pointerType==='mouse'&&!pointers.size)canvas.classList.toggle('inspect',!!pick(e.clientX,e.clientY))
      return
    }
    if(tap){
      if(Math.hypot(e.clientX-tap.x,e.clientY-tap.y)<6)return
      tap=undefined
    }
    if(multi){
      // Keep the last finger inert until both are lifted. A pinch should
      // never turn the head, unlock the lens or take a step by accident.
      if(pointers.size!==2)return
      p.set(e.clientX,e.clientY)
      const now=centre(),delta=now.clone().sub(multi.origin),span=distance()
      if(!multi.mode){
        // A simultaneous swipe arrives as two separate pointer events.
        // Observe both fingers before classifying, while allowing a pinch
        // with one stationary fingertip after three single-finger samples.
        multi.first??=e.pointerId
        if(e.pointerId===multi.first&&++multi.samples<3)return
        const change=Math.abs(span-multi.span),travel=delta.length()
        if(Math.max(change,travel)<6)return
        multi.mode=change>travel*1.36?'zoom':'slide'
      }
      if(multi.mode==='zoom')rig.magnify(Math.log(multi.span/span))
      else rig.orbit(delta.x,delta.y,true)
      multi.span=span;multi.origin=now
    }else{
      rig.orbit(e.clientX-p.x,e.clientY-p.y,e.shiftKey||e.buttons===2)
      p.set(e.clientX,e.clientY)
    }
    invalidate()
  },options)
  const release=(e:PointerEvent)=>{
    if(!pointers.delete(e.pointerId))return
    if(tap?.id===e.pointerId){
      const point=tap
      tap=undefined
      if(e.type==='pointerup'&&!rig.clean&&Math.hypot(e.clientX-point.x,e.clientY-point.y)<6){
        point.activate()
      }
    }
    if(!pointers.size){multi=undefined;canvas.classList.remove('dragging')}
  }
  canvas.addEventListener('pointerleave',()=>canvas.classList.remove('inspect'),options)
  for(const name of ['pointercancel','pointerup','lostpointercapture'] as const)canvas.addEventListener(name,release,options)
  canvas.addEventListener('contextmenu',e=>e.preventDefault(),options)
  canvas.addEventListener('wheel',e=>{
    e.preventDefault()
    rig.magnify(Math.sign(e.deltaY)*Math.min(.32,Math.abs(e.deltaY)*(e.deltaMode?.046:.0011)))
    invalidate()
  },{signal,passive:false})
  canvas.addEventListener('dblclick',()=>{
    rig.select(rig.view,false,rig.view==='follow'?rig.focus:-1)
    invalidate()
  },options)

  // The pad owns one independent pointer. A second thumb can look around
  // on the canvas without entering the two-finger zoom mode.
  const held=new Set<string>()
  const turning=new Set<string>()
  const thumb=pad.querySelector('span')!
  let stick:{id:number,x:number,y:number,reach:number}|undefined
  const down=(code:string)=>Number(held.has('Key'+code))
  function steer(shift:boolean){
    const key=(code:string)=>Number(turning.has('Arrow'+code))
    rig.steer(key('Right')-key('Left'),key('Down')-key('Up'),shift&&!held.size)
    invalidate()
  }
  function keyboard(fast=false){
    if(stick)return
    rig.drive(down('D')-down('A'),down('W')-down('S'),fast)
    invalidate()
  }
  const push=(e:PointerEvent)=>{
    if(!stick||e.pointerId!==stick.id)return
    const x=(e.clientX-stick.x)/stick.reach,y=(e.clientY-stick.y)/stick.reach
    const range=Math.hypot(x,y),scale=Math.min(1,range)/Math.max(range,.001)
    const speed=Math.max(0,Math.min(1,(range-.13)/.87))/Math.max(range,.001)
    thumb.style.transform='translate('+x*scale*stick.reach+'px,'+y*scale*stick.reach+'px)'
    rig.drive(x*speed,-y*speed)
    invalidate()
  }
  pad.addEventListener('pointerdown',e=>{
    if(stick||!rig.grounded||e.button!==0)return
    e.preventDefault()
    pad.setPointerCapture(e.pointerId)
    const b=pad.getBoundingClientRect()
    stick={id:e.pointerId,x:b.left+b.width/2,y:b.top+b.height/2,reach:b.width*.32}
    pad.classList.add('gripped')
    push(e)
  },options)
  pad.addEventListener('pointermove',push,options)
  pad.addEventListener('contextmenu',e=>e.preventDefault(),options)
  const centreStick=()=>{
    stick=undefined
    pad.classList.remove('gripped')
    thumb.style.transform=''
  }
  for(const name of ['pointercancel','pointerup','lostpointercapture'] as const)pad.addEventListener(name,e=>{
    if(stick?.id!==e.pointerId)return
    centreStick();keyboard(e.shiftKey)
  },options)
  function cancel(){
    if(stick&&pad.hasPointerCapture(stick.id))pad.releasePointerCapture(stick.id)
    for(const id of pointers.keys())if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id)
    centreStick();held.clear();turning.clear();pointers.clear()
    canvas.classList.remove('dragging','inspect')
    tap=multi=undefined
    rig.cancelInput()
  }
  for(const name of ['blur','resize','pagehide'] as const)window.addEventListener(name,cancel,options)
  document.addEventListener('visibilitychange',cancel,options)
  document.getElementById('views')?.addEventListener('click',cancel,{signal,capture:true})
  signal.addEventListener('abort',cancel,{once:true})

  // A mouse click also focuses a button. Space controls time unless the
  // visitor arrived at a button by keyboard navigation.
  let navigating=false
  window.addEventListener('click',e=>{if(e.detail)navigating=false},options)
  window.addEventListener('keyup',e=>{
    const shift=e.code.startsWith('Shift')
    const walked=held.delete(e.code)
    if(walked||held.size&&shift)keyboard(e.shiftKey)
    if(turning.delete(e.code)||turning.size&&(shift||walked))steer(e.shiftKey)
  },options)
  window.addEventListener('keydown',e=>{
    const code=e.code
    if(code==='Tab')navigating=true
    if(e.altKey||e.metaKey||e.ctrlKey||document.querySelector('dialog[open]'))return
    const el=e.target
    if(el instanceof HTMLInputElement&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(code))return
    if(navigating&&el instanceof HTMLButtonElement&&code==='Space')return
    if(rig.grounded&&walkKeys.includes(code)){
      if(!e.repeat){held.add(code);keyboard(e.shiftKey);if(turning.size)steer(e.shiftKey)}
    }else if((held.size||turning.size)&&code.startsWith('Shift')){
      if(held.size)keyboard(e.shiftKey)
      if(turning.size)steer(e.shiftKey)
    }else if(arrows.includes(code)){
      if(!e.repeat){turning.add(code);steer(e.shiftKey)}
    }else if(code==='Equal'||code==='NumpadAdd')rig.magnify(-.12)
    else if(code==='Minus'||code==='NumpadSubtract')rig.magnify(.12)
    else if(code.startsWith('Digit')&&views[Number(code.at(-1))-1]){
      if(!e.repeat){cancel();command(views[Number(code.at(-1))-1])}
    }else if(['KeyH','KeyR','KeyB','KeyM','KeyI','KeyL','KeyV','KeyG','KeyF','Space','Escape'].includes(code)){
      if(!e.repeat){
        if(code==='KeyH'||code==='KeyV'||code==='Escape')cancel()
        command(code)
      }
    }else return
    // B and M have already applied the visitor's choice to their channel.
    if(e.isTrusted&&!e.repeat&&code!=='Escape')unlock()
    e.preventDefault()
    invalidate()
  },options)
  return cancel
}
