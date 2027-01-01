// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { WebGLRenderer } from 'three'
import { settled } from '../runtime/quality'
import { createSound } from '../runtime/sound'
import { asset } from './assets'
import { loadMaps, releaseMaps } from './maps'
import { sizes, type Size } from './maze.ts'
import { LANTERN, useTool } from './game.ts'
import { icons, select, field, toast } from './interface'
import { mazeLabel, dialogs, freshSeed, parseCode } from './dialogs'
import { controls } from './controls'
import { expedition, type Expedition } from './expedition'
import { REVEAL } from './arrival.ts'
import { compose, hearing } from './audio'

const url=new URLSearchParams(location.search)
const canvas=select<HTMLCanvasElement>('view')
const motion=matchMedia('(prefers-reduced-motion: reduce)')
const loader=select('loader'), hud=select('hud')
const progress=select<HTMLProgressElement>('progress')
const status=select('loading-status')
const manual=url.has('manual') && url.has('test')
const ready=(mode:string)=>{document.documentElement.dataset.ready=mode}
const defer=()=>new Promise<void>(ok=>requestAnimationFrame(()=>ok()))

function recording() {
  const video=select('recording').querySelector('video')!
  document.body.dataset.wwMode='recording'
  video.src=document.body.dataset.wwWork?'/media/previews/labyrinth.mp4':asset('labyrinth.mp4')
  loader.hidden=hud.hidden=true
  select('recording').hidden=false
  ready('recording')
}
function fail(error:unknown) {
  console.error(error)
  hud.hidden=progress.hidden=true
  status.textContent='미궁을 준비하지 못했습니다. 파일과 그래픽 설정을 확인한 뒤 다시 시도하세요.'
  select('retry').hidden=loader.hidden=false
  select('retry').onclick=()=>location.reload()
  ready('error')
}
async function boot() {
  icons()
  if(url.get('renderer')==='recording') return recording()
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,powerPreference:'high-performance'})
  if (!gl) return recording()
  const renderer=new WebGLRenderer({canvas,context:gl,antialias:false,alpha:false})
  const videoCard=gl.getExtension('WEBGL_debug_renderer_info')
  const tiny=!!videoCard && /swiftshader|llvmpipe|software rasterizer/i.test(gl.getParameter(videoCard.UNMASKED_RENDERER_WEBGL))
  const maps=await loadMaps(value=>{progress.value=8+value*57})
  const env={renderer,maps,motion,tiny,manual,smooth:!url.has('fast')}
  const soundButton=select<HTMLButtonElement>('sound')
  const sound=createSound(soundButton,compose,{room:2.42,volume:.87})
  const snapshot=()=>hearing(trip.g,trip.world.lamps.lamps,!!trip.world.gems.value,field('music').valueAsNumber/100)
  let trip:Expedition, generating=false, away=false, lost=false
  let previous=0, pending=0, repaint=0, dirty=false, sleeping=true, contextVersion=0
  let pulse=0

  const active=()=>!away && !lost && !document.hidden && !document.querySelector('#ww-guide[open]')
  const running=():boolean=>!!trip && !generating && !ui.page() && active()
  function wake() {
    if (!pending && running() && !manual) pending=requestAnimationFrame(frame)
  }
  function advance(now=performance.now()) {
    if (!running()) return
    const delta=previous?Math.min(.27,Math.max(0,(now-previous)/1000)):0
    previous=now
    trip.tick(delta,input.move(),input.turn)
  }
  // Software rasterizers can spend several hundred milliseconds presenting
  // a frame. Keep the controller and footfalls on the same simulation clock
  // even then. advance() always consumes only time left since the last tick.
  function betweenFrames() {
    const now=performance.now()
    if (!running() || !previous || now-previous<70) return
    advance(now)
    sound.update(true,snapshot)
  }
  function changed() {
    dirty=true
    trip.hud()
    sound.update(running(),snapshot)
    wake()
  }
  function frame() {
    pending=0
    if(!running()) return
    const now=performance.now()
    if (!manual) advance(now)
    sound.update(true,snapshot)
    trip.paint(now,dirty)
    dirty=false
    if(trip.g.escaped) {
      if(!hud.inert) {
        input.clear(true)
        hud.inert=true
        hud.classList.add('leaving')
        canvas.classList.add('leaving')
      }
      if(trip.g.arrival>=REVEAL) {
        ui.show('done')
        return
      }
    }
    wake()
  }
  function quiet() {
    sleeping=true
    previous=0
    window.clearInterval(pulse)
    cancelAnimationFrame(pending)
    pending=0
    input.clear(true)
    sound.update(false,snapshot)
  }
  function sync() {
    if(!running()) return quiet()
    if(sleeping) {
      previous=performance.now()
      sleeping=false
      if (tiny && !manual) pulse=window.setInterval(betweenFrames,50)
    }
    sound.update(true,snapshot)
    wake()
  }
  function refresh() {
    if(!trip || generating || !active() || repaint) return
    repaint=requestAnimationFrame(()=>{
      repaint=0
      if(!trip || generating || !active()) return
      trip.settings()
      trip.pose()
      trip.optics.draw()
    })
  }
  canvas.addEventListener('ww-redraw',()=>{
    if(trip && !generating && !lost) trip.optics.draw()
  })
  const ui=dialogs({
    stamp:maps.stamp.image,
    game:()=>trip.g,
    open(page) {
      sync()
      if(!page) {canvas.focus({preventScroll:true});input.resume()}
    },
    render:refresh,
    start:(seed,size)=>void start(seed,size).catch(fail),
  })
  const input=controls(canvas,{
    pointAt(u,v) {
      if(!trip) return
      trip.pointAt(u,v)
      if(trip.g.tool===LANTERN) {dirty=true;wake()}
    },
    ui,game:()=>trip.g,pick:(u,v)=>trip.pick(u,v),running:()=>running() && !trip.g.escaped,wake,changed,advance:()=>{if(!manual)advance()},
  })
  function finishView() {
    if(!running() || !trip.g.escaped || trip.g.arrival<.65) return
    trip.g.arrival=REVEAL
    wake()
  }
  canvas.addEventListener('click',finishView)
  window.addEventListener('keydown',e=>{
    if(!e.repeat && ['Escape','Enter','Space'].includes(e.code)) finishView()
  })
  select('quality').onchange=refresh
  field('bob').checked=!motion.matches
  field('gems').checked=url.has('gems')
  motion.addEventListener('change',()=>{
    if(motion.matches) field('bob').checked=false
    refresh()
  })
  // Use a trusted activation to start the mixer. The speaker's own click
  // owns its toggle, including when it is the very first interaction.
  const firstInput=new AbortController()
  function enableSound(event:Event) {
    if(!running() || !event.isTrusted) return
    if(event instanceof PointerEvent && event.type==='pointerdown' && event.pointerType!=='mouse') return
    if(event.target instanceof Element && event.target.closest('#sound,#ww-sound') &&
      (!(event instanceof KeyboardEvent) || ['Enter','Space'].includes(event.code))) return
    soundButton.click()
  }
  for(const name of ['keydown','pointerdown','pointerup','touchend','click'])
    window.addEventListener(name,enableSound,{capture:true,signal:firstInput.signal})
  soundButton.addEventListener('click',event=>{
    const automatic=!firstInput.signal.aborted && !event.isTrusted && !event.detail
    firstInput.abort()
    const on=soundButton.getAttribute('aria-pressed')==='true'
    soundButton.setAttribute('aria-label',soundButton.title=on?'소리 끄기':'소리 켜기')
    if(event.detail) canvas.focus({preventScroll:true})
    if(!automatic) toast(on?'소리 켜짐':'소리 꺼짐',1000)
    sound.update(running(),snapshot)
  })
  function contextLost() {
    if(lost) return
    contextVersion++
    lost=true;sync()
    trip?.release()
    releaseMaps(maps)
    loader.hidden=false;hud.hidden=true
    status.textContent='그래픽을 복구하고 있습니다'
    select('retry').hidden=false
    select('retry').onclick=()=>location.reload()
  }
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();contextLost()})
  canvas.addEventListener('webglcontextrestored',()=>{
    lost=false
    select('retry').hidden=true
    if(!trip || generating) return
    loader.hidden=true
    hud.hidden=false
    refresh();sync()
    toast('다시 탐사할 수 있습니다')
  })
  if(gl.isContextLost()) contextLost()
  async function waitForContext() {
    while(lost) await new Promise<void>(resolve=>{
      canvas.addEventListener('webglcontextrestored',()=>resolve(),{once:true})
    })
  }
  addEventListener('resize',refresh)
  addEventListener('pageshow',()=>{away=false;sync()})
  addEventListener('pagehide',e=>{
    away=true;sync()
    if(!e.persisted) {trip?.dispose();releaseMaps(maps);renderer.dispose()}
  })
  for(const type of ['visibilitychange','study-visibility']) document.addEventListener(type,sync)
  async function start(seed:number,size:Size) {
    const replacing=!!trip
    generating=true
    quiet()
    hud.hidden=true
    loader.hidden=false
    document.documentElement.removeAttribute('data-ready')
    progress.value=68
    status.textContent='미궁의 통로를 연결하고 있습니다'
    await defer()
    if(lost) await waitForContext()
    trip?.dispose()
    trip=expedition(env,seed,size)
    progress.value=87
    // A restore can arrive in the middle of asynchronous shader compilation.
    // Rebuild just the GPU state and finish generating the requested plan.
    let version:number
    do {
      await defer()
      if(lost) await waitForContext()
      version=contextVersion
      status.textContent='야광석에 빛을 담고 있습니다'
      trip.settings()
      trip.pose()
      try {
        await trip.optics.prepare()
        await settled(renderer.getContext() as WebGL2RenderingContext)
      } catch (error) {
        if(version===contextVersion && !renderer.getContext().isContextLost()) throw error
      }
      await document.fonts.ready
      await defer()
    } while(lost || version!==contextVersion || renderer.getContext().isContextLost())
    progress.value=100
    if(url.has('test')) {
      Object.assign(window,{test:{...trip,frame,useTool,input,ui,env,refresh,changed,advance}})
    }
    generating=false
    hud.inert=false
    hud.classList.remove('leaving')
    canvas.classList.remove('leaving')
    loader.hidden=true
    hud.hidden=false
    dirty=false
    sync()
    ready('live')
    if(replacing) toast(mazeLabel(size,seed),2200)
  }
  const code=parseCode(url.get('seed')??'')
  const size=sizes.find(n=>n===(code?.size??Number(url.get('size'))))??16
  await start(code?.seed??freshSeed(),size)
}
void boot().catch(fail)
