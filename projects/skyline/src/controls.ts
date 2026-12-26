// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import type {Catalog} from './catalog'
import type {Annotations} from './annotations'
import {get,icon} from './icons'
import type {World} from './world'
import {presets,startScene} from './atlas'
type Point={x:number,y:number}

export function bind(w:World,labels:Annotations,catalog:Catalog,signal:AbortSignal,toast:(s:string)=>void){
  const {canvas,rig}=w
  const points=new Map<number,Point>()
  let origin:Point|null=null
  let lastTap=-Infinity,pinching=false
  const pinch=()=>{
    const [a,b]=Array.from(points.values())
    if(!a||!b)return null
    return {x:.5*(a.x+b.x),y:.5*(a.y+b.y),d:Math.hypot(a.x-b.x,a.y-b.y)}
  }
  let clean=false
  const cleanView=(on:boolean)=>{
    clean=on
    get('hud').hidden=on;get('restore').hidden=!on
    if(!on)labels.reset()
    w.wake()
  }
  const back=()=>{
    if(clean)cleanView(false)
    else if(rig.street.active)street()
    else if(w.focus)w.inspect(null)
    else w.home()
  }
  const scale=(amount:number)=>{rig.zoom(amount);w.manual()}
  const toggle=()=>rig.street.active?w.gaze():w.play(!w.playing)
  const street=()=>{
    w.toggleStreet()
    get('toast').classList.toggle('street-tip',rig.street.active)
    if(rig.street.active&&!clean)toast(matchMedia('(pointer:coarse)').matches?'드래그로 둘러보기 · 두 손가락으로 이동':'드래그로 둘러보기 · 휠 또는 WASD로 이동')
    else get('toast').hidden=true
  }
  const options={signal}
  const cancel=()=>{
    for(const id of points.keys())if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id)
    points.clear()
    origin=null;lastTap=-Infinity;pinching=false
    canvas.classList.remove('dragging','hot')
    rig.street.release()
  }
  window.addEventListener('blur',cancel,options)
  window.addEventListener('resize',cancel,options)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel()},options)
  for(const el of document.querySelectorAll('dialog'))el.addEventListener('focusin',cancel,options)
  signal.addEventListener('abort',cancel,{once:true})
  canvas.oncontextmenu=e=>e.preventDefault()
  canvas.addEventListener('pointerdown',e=>{
    if(w.busy)return
    canvas.setPointerCapture(e.pointerId)
    const p={x:e.clientX,y:e.clientY}
    points.set(e.pointerId,p)
    if(points.size>1)pinching=true
    origin=!pinching&&e.button===0?p:null
    canvas.classList.add('dragging')
  },options)
  canvas.addEventListener('pointermove',e=>{
    if(w.busy)return
    const x=e.clientX,y=e.clientY
    const prev=points.get(e.pointerId)
    if(!prev){
      if(e.pointerType!=='touch')canvas.classList.toggle('hot',!w.focus&&!rig.street.active&&!!rig.pick(x,y))
      return
    }
    // Lifting the second finger should not turn the remaining touch into a head turn.
    if(pinching&&points.size===1)return
    const prevPinch=points.size>1?pinch():null
    points.set(e.pointerId,{x,y})
    if(origin&&Math.hypot(x-origin.x,y-origin.y)<5)return
    // Keep the slow initial movement that crossed the tap threshold.
    const start=origin??prev
    origin=null
    const current=prevPinch&&pinch()
    const looking=rig.street.lookingUp
    if(prevPinch&&current){
      rig.drag(current.x-prevPinch.x,current.y-prevPinch.y,true)
      if(current.d>5&&prevPinch.d>5)rig.zoom(prevPinch.d/current.d,current.x/w.width,current.y/w.height)
    }else rig.drag(x-start.x,y-start.y,e.shiftKey||e.buttons===2||e.buttons===4)
    w.manual(looking!==rig.street.lookingUp)
  },options)
  const end=(e:PointerEvent)=>{
    if(!points.has(e.pointerId))return
    const tap=origin&&e.type==='pointerup'&&points.size===1&&Math.hypot(e.clientX-origin.x,e.clientY-origin.y)<7
    points.delete(e.pointerId);origin=null
    if(!points.size){pinching=false;canvas.classList.remove('dragging')}
    if(!tap||w.busy){lastTap=-Infinity;return}
    if(performance.now()-lastTap<330)w.home()
    else if(!w.focus&&!clean){
      const hit=rig.pick(e.clientX,e.clientY,true)
      if(hit)w.inspect(hit.meta.id)
    }
    lastTap=performance.now()
  }
  for(const type of ['pointerup','pointercancel','lostpointercapture'] as const)canvas.addEventListener(type,end,options)
  canvas.addEventListener('wheel',e=>{
    e.preventDefault()
    if(w.busy)return
    const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?w.height:1)
    rig.zoom(Math.exp(Math.max(-.43,Math.min(.43,delta*(e.ctrlKey?.008:.00125)))),e.clientX/w.width,e.clientY/w.height)
    w.manual()
  },{passive:false,signal})
  get('home').onclick=get('home-compact').onclick=()=>w.home()
  get('closer').onclick=()=>scale(.72)
  get('farther').onclick=()=>scale(1/.72)
  get('brand').onclick=()=>{w.exitPeaks();w.rig.surveyMode=false;void w.select(presets[startScene].ids,startScene,'',false)}
  get('previous').onclick=()=>w.step(-1)
  get('next').onclick=()=>w.step(1)
  get('scenes').onclick=()=>rig.street.active?catalog.open(false,true):w.focus?(w.ids.length===1?catalog.open():w.inspect(null)):catalog.open(true)
  get('street').onclick=street
  get('gaze').onclick=()=>w.gaze()
  get('compare').onclick=()=>w.compare()
  get('difference').onclick=()=>w.compareTips()
  get('tag').onclick=()=>labels.toggle()
  get('orbit').onclick=toggle
  get('clean').onclick=()=>cleanView(true)
  get('restore').onclick=()=>cleanView(false)
  get('shot').onclick=()=>w.capture()
  get('times').querySelectorAll('button').forEach((el,i)=>el.onclick=()=>w.light(i))
  const full=get('full')
  if(!document.fullscreenEnabled)full.hidden=true
  full.onclick=async()=>{
    try{
      if(document.fullscreenElement)await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    }catch{get('toast').classList.remove('street-tip');toast('이 화면에서는 전체 화면 모드를 사용할 수 없습니다.')}
  }
  document.addEventListener('fullscreenchange',()=>{
    const on=!!document.fullscreenElement
    full.innerHTML=icon(on?'shrink':'expand')
    full.title=on?'전체 화면 종료':'전체 화면'
    full.setAttribute('aria-label',full.title)
  },options)
  const directionKeys=['KeyW','KeyA','KeyS','KeyD']
  window.addEventListener('keyup',e=>rig.street.key(e.code,false),options)
  window.addEventListener('keydown',e=>{
    if(e.metaKey||e.ctrlKey||e.altKey||w.busy||catalog.active)return
    const key=e.key.toLowerCase()
    if(rig.street.active&&!e.shiftKey&&directionKeys.includes(e.code)){
      if(!e.repeat){rig.street.key(e.code,true);w.manual()}
      e.preventDefault()
      return
    }
    if(e.repeat&&!key.startsWith('arrow')&&!['+','-','='].includes(key))return
    if((key===' '||key==='enter')&&e.target instanceof HTMLButtonElement&&e.target.matches(':focus-visible'))return
    const dx=key==='arrowleft'?-12:key==='arrowright'?12:0
    const dy=key==='arrowup'?12:key==='arrowdown'?-12:0
    if(dx||dy){
      const looking=rig.street.lookingUp
      rig.drag(rig.street.active?-dx:dx,dy,e.shiftKey)
      w.manual(looking!==rig.street.lookingUp)
    }
    else if(key==='='||key==='+')scale(.86)
    else if(key==='-'||key==='_')scale(1/.86)
    else if(key==='r'||key==='home')w.home()
    else if(key==='escape')back()
    else if(key==='h')cleanView(!clean)
    else if(key===' ')toggle()
    else if(key==='c')w.compare()
    else if(key==='g'||e.code==='KeyG')street()
    else if((key==='t'||e.code==='KeyT')&&rig.street.active)w.gaze()
    else if(key==='s')w.chart()
    else if(key==='l')labels.toggle()
    else if(key==='b')catalog.open()
    else if(key==='?')catalog.help()
    else if(key==='['||key===']')w.step(key==='['?-1:1)
    else return
    e.preventDefault()
  },options)
}
