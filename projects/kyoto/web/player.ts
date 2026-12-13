// SPDX-License-Identifier: GPL-3.0-only
// © 2026 AIB Inc. · https://www.aib.vote
import {request} from './assets.js'
import {duration,motion,shots} from './flight.js'
import {CameraControl,pointerControls} from './camera.js'
import {createRenderer,samples} from './renderer.js'

const element = <T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T
const canvas=document.querySelector('canvas')!
const stage=element('stage'), loading=element('loading'), message=element('message')
const play=element('play'), volume=element('volume'), speed=element('speed'), meter=element('meter')
const seek=element<HTMLInputElement>('seek'), elapsed=element('elapsed')
const bar=document.querySelector<HTMLElement>('.bar div')!
let failed=false,toastId=0
let cleanup=()=>{}
function fail(error:unknown) {
  if(failed) return
  failed=true
  cleanup()
  console.error(error)
  loading.hidden=false
  message.textContent=error instanceof Error ? error.message : 'The scene could not load. Please try again.'
  element('recovery').hidden=false
  element('retry').onclick=()=>location.reload()
  if(location.hostname==='127.0.0.1' || location.hostname==='localhost') {
    const link=element<HTMLAnchorElement>('original')
    link.href='http://127.0.0.1:4198/'
    link.hidden=false
  }
}
function notify(text:string) {
  const toast=element('toast')
  toast.textContent=text
  toast.hidden=false
  clearTimeout(toastId)
  toastId=window.setTimeout(()=>toast.hidden=true,1500)
}
function label(el:HTMLElement,text:string,key:string) {
  el.setAttribute('aria-label',text)
  el.title=text+' ('+key+')'
}
function clock(time:number) {
  return Math.floor(time/60)+':'+String(Math.floor(time)%60).padStart(2,'0')
}

async function init() {
  const adapter=await navigator.gpu?.requestAdapter({powerPreference:'high-performance'})
  if(!adapter) throw Error('WebGPU is unavailable. Open this page in Chrome with hardware acceleration enabled.')
  const device=await adapter.requestDevice()
  device.addEventListener('uncapturederror',e=>fail(Error(e.error.message)))
  device.lost.then(event=>{if(event.reason!=='destroyed') fail(Error('The GPU connection was lost. Please try again.'))})
  const decode=async()=>{
    const bytes=await (await request('assets/kyoto.m4a')).arrayBuffer()
    const decoder=new OfflineAudioContext(2,1,48000)
    return decoder.decodeAudioData(bytes)
  }
  const [renderer,score]=await Promise.all([
    createRenderer(canvas,device,p=>bar.style.width=(5+88*p)+'%'),decode()
  ])
  if(failed) return
  message.textContent='Preparing lighting and reflections…'
  bar.style.width='97%'
  // Warm the five transitions before starting the audio clock.
  device.pushErrorScope('validation')
  for(const time of [3.25,10.35,17.05,21.85,31.95,0]) {
    renderer.draw(time,true,0,0,2,true)
    await device.queue.onSubmittedWorkDone()
  }
  const issue=await device.popErrorScope()
  if(issue) throw Error(issue.message)
  if(failed) return
  loading.hidden=true
  document.querySelectorAll<HTMLElement>('.ui').forEach(el=>el.hidden=false)

  let audio:AudioContext|undefined, output:GainNode|undefined, source:AudioBufferSourceNode|undefined
  let intent=false, dragging=false, muted=false, dramatic=!matchMedia('(prefers-reduced-motion: reduce)').matches
  let position=0, origin=0, raf=0, lastUI=-Infinity, lastMove=0
  let next=0, previous=0, quality=1, frames=0, lastCount=0, missed=0, good=0, hz=0
  const camera=new CameraControl(renderer.view)
  let shift=false, sample=0, refine=0, settle=0
  const help=element('help')
  const hints=element('hints')
  const toggleHints=(open:boolean)=>{
    hints.hidden=!open
    help.setAttribute('aria-expanded',String(open))
  }
  const syncDrama=()=>speed.setAttribute('aria-pressed',String(dramatic))
  syncDrama()
  const now=()=>source && audio ? (audio.currentTime-origin+duration)%duration : position
  const reveal=()=>{stage.classList.remove('idle');lastMove=performance.now()}
  function update(time:number,level:number) {
    elapsed.textContent=clock(time)
    if(!dragging) seek.value=String(time)
    seek.style.setProperty('--pos',(time/duration*100)+'%')
    seek.setAttribute('aria-valuetext',clock(time))
    if(!meter.hidden) {
      const width=renderer.widths[level]
      meter.textContent=(source ? hz+' fps' : 'Paused')+' · '+width+' × '+width*9/16+' · '+motion(time,dramatic).speed.toFixed(2)+'×'
    }
  }
  function schedule() {
    if(!raf && !document.hidden && !failed) raf=requestAnimationFrame(tick)
  }
  // Never mix samples across input, camera changes or a timeline seek.
  function invalidate() {
    sample=-1
    settle=performance.now()+95
    clearTimeout(refine)
    reveal()
    schedule()
  }
  const frame=1000/60
  function tick(stamp:number) {
    raf=0
    if(document.hidden || failed || (!source && !camera.active && sample>=samples)) return
    const run=!!source
    if(run && (stamp+1<next || stamp-previous<frame*.57)) {schedule();return}
    const time=now()
    camera.step(stamp,shift)
    const moving=run || dragging || camera.active
    if(moving) sample=-1
    else if(sample<0 && stamp>=settle) sample=0
    const level=run && shots(motion(time,dramatic)).alt>=0 ? 0 : moving || sample<0 ? quality : 2
    const refineStill=!moving && sample>=0
    try {
      if(renderer.draw(time,dramatic,camera.yaw,camera.pitch,level,false,camera.offset,!run,sample)) {
        previous=stamp
        frames++
        if(refineStill && ++sample<samples) schedule()
      } else {missed++; if(!run) schedule()}
    } catch(e) {fail(e);return}
    if(run) {
      // After a delayed submission take the current audio time once. Do
      // not issue catch-up frames on consecutive high-refresh callbacks.
      next=next===0 || stamp-next>frame*.75 ? stamp+frame : next+frame
      const interval=stamp-lastCount
      if(interval>=1000) {
        hz=Math.round(frames*1000/interval)
        if(hz<52 || missed>5) {quality=Math.max(0,quality-1);good=0}
        else if(hz>=58 && missed===0 && ++good>=5) {quality=Math.min(2,quality+1);good=0}
        else if(hz<58 || missed>0) good=0
        frames=0;missed=0;lastCount=stamp
      }
      if(stamp-lastMove>2400 && !stage.classList.contains('idle')) stage.classList.add('idle')
      schedule()
    }
    if(!run && camera.active) schedule()
    else if(!run && !dragging && sample<0) {
      clearTimeout(refine)
      refine=window.setTimeout(()=>{if(!source && !dragging) schedule()},Math.max(1,settle-performance.now()+17))
    }
    if(stamp-lastUI>=90 || (!run && (sample<=1 || sample===samples))) {update(time,level);lastUI=stamp}
  }
  function stop() {
    position=now()
    if(source) {source.stop();source.disconnect();source=undefined}
    cancelAnimationFrame(raf)
    raf=0
  }
  function sync() {
    if(failed) return
    const run=intent && !document.hidden && !dragging
    if(run && !source) {
      toggleHints(false)
      try {
        if(!audio) {
          audio=new AudioContext({sampleRate:48000})
          output=audio.createGain()
          output.connect(audio.destination)
        }
        if(audio.state!=='running') audio.resume().catch(fail)
        output!.gain.value=muted?0:1
        source=audio.createBufferSource()
        source.buffer=score
        source.loop=true
        source.loopEnd=duration
        source.connect(output!)
        origin=audio.currentTime-position
        source.start(0,position)
        next=0;previous=0;frames=0;missed=0;good=0;lastCount=performance.now()
      } catch(e) {fail(e);return}
    } else if(!run && source) stop()
    stage.classList.toggle('playing',intent)
    label(play,intent?'Pause':'Play','Space')
    invalidate()
  }
  function jump(time:number) {
    camera.center()
    stop()
    position=Math.max(0,Math.min(duration-.001,time))
    update(position,quality)
    sync()
  }
  function toggle() {
    intent=!intent
    if(intent) camera.resume()
    else camera.pause()
    sync()
  }
  function restart() {jump(0)}
  function center() {camera.center();invalidate();notify('View reset')}
  function mute() {
    muted=!muted
    if(output && audio) output.gain.setTargetAtTime(muted?0:1,audio.currentTime,.009)
    label(volume,muted?'Unmute':'Mute','M')
    volume.setAttribute('aria-pressed',String(muted))
    reveal()
  }
  async function fullscreen() {
    try {
      if(document.fullscreenElement) await document.exitFullscreen()
      else await stage.requestFullscreen()
    } catch {notify('Full screen is unavailable in this browser.')}
  }
  function effect() {
    dramatic=!dramatic
    syncDrama()
    notify(dramatic?'Speed ramps on':'Speed ramps off')
    invalidate()
  }
  function stats() {
    meter.hidden=!meter.hidden
    element('stats').setAttribute('aria-pressed',String(!meter.hidden))
    reveal();update(now(),source?quality:2)
  }
  help.onclick=()=>toggleHints(!!hints.hidden)
  element('center').onclick=center
  play.onclick=toggle
  volume.onclick=mute
  speed.onclick=effect
  element('full').onclick=fullscreen
  element('reset').onclick=restart
  element('stats').onclick=stats
  document.onfullscreenchange=()=>{label(element('full'),document.fullscreenElement?'Exit full screen':'Full screen','F');invalidate()}
  document.onvisibilitychange=sync
  document.onkeydown=e=>{
    if(e.ctrlKey||e.metaKey||e.altKey) return
    reveal()
    if(e.target===seek && e.code.startsWith('Arrow')) return
    // Enter activates the focused control. Space always controls playback.
    if(!intent && camera.key(e.code,true)) {
      e.preventDefault()
      shift=e.shiftKey
      toggleHints(false)
      if(!e.repeat) invalidate()
      return
    }
    if(e.code.startsWith('Shift')) shift=true
    if(e.repeat && !e.code.startsWith('Arrow')) return
    switch(e.code) {
      case 'Space':toggle();break
      case 'KeyF':void fullscreen();break
      case 'KeyI':stats();break
      case 'KeyM':mute();break
      case 'KeyD': case 'KeyV':effect();break
      case 'KeyC':center();break
      case 'Escape':toggleHints(false);break
      case 'KeyR':restart();break
      case 'ArrowRight':jump(now()+3);break
      case 'ArrowLeft':jump(now()-3);break
      default:return
    }
    e.preventDefault()
  }
  document.onkeyup=e=>{
    if(camera.key(e.code,false)) invalidate()
    if(e.code.startsWith('Shift')) shift=false
  }
  window.addEventListener('blur',()=>{shift=false;camera.release()})
  seek.onpointerdown=e=>{dragging=true;seek.setPointerCapture(e.pointerId);sync()}
  seek.oninput=()=>jump(seek.valueAsNumber)
  seek.onlostpointercapture=()=>{dragging=false;sync()}
  stage.onpointermove=reveal
  stage.addEventListener('focusin',reveal)
  pointerControls(canvas,camera,()=>intent,toggle,()=>{toggleHints(false);invalidate()})
  cleanup=()=>{clearTimeout(refine);stop();void audio?.close();device.destroy()}
  window.addEventListener('pagehide',e=>{if(!e.persisted) cleanup()})
  window.addEventListener('pageshow',e=>{if(e.persisted) sync()})
  reveal()
  update(0,2)
  schedule()
}
init().catch(fail)
