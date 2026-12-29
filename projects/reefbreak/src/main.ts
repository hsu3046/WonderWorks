// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three'
import { warm } from '../runtime/quality.ts'
import { createSound } from '../runtime/sound.ts'
import { asset } from './assets.ts'
import { athlete } from './athlete.ts'
import { board } from './board.ts'
import { coastline } from './coast.ts'
import { airCoach } from './coach.ts'
import { controls } from './controls.ts'
import { display, el, interfaceFor, results, selection, showHeight } from './interface.ts'
import { lens } from './lens.ts'
import { marineModels } from './marine.ts'
import { lineup } from './lineup.ts'
import { ocean, radiance } from './ocean.ts'
import { begin, step, tick, type Ride } from './ride.ts'
import { breaks, clamp, defaultBeach } from './swell.ts'
import { spray } from './spray.ts'
import { whitewater } from './whitewater.ts'
import { compose, defaultMix, hear, type SoundState } from './sound.ts'

const params=new URLSearchParams(location.search)
const manual=params.has('manual'), preview=manual||params.has('preview')
// A seed belongs to a whole ride. Keep the preview's set on launch, then
// redraw it on restart or beach selection. A replay can pin any uint32.
function drawSeed(){
  const value=params.get('seed')
  if(value!==null&&/^\d{1,10}$/.test(value))return Number(value)>>>0
  if(manual)return 0
  return Math.floor(Math.random()*4294967296)
}
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const loading=el('loading'), host=el('scene')
const ready=()=>{document.documentElement.dataset.ready='true';loading.hidden=true}
const error=(message:string)=>{
  loading.hidden=false
  el('interface').hidden=true
  el('loadText').textContent=message
  el('reload').hidden=false
  el('reload').onclick=()=>location.reload()
}
function recording(){
  const cinema=el('cinema'), player=cinema.querySelector('video')!
  player.onerror=()=>error('실시간 서핑에는 WebGL 2가 필요합니다. 미리보기 영상도 열 수 없어요.')
  cinema.hidden=false
  document.body.dataset.wwMode='recording'
  ready()
}

function demo(b:Ride) {
  const steer=.31*Math.sin(b.time*2.17+.69) + clamp((.406-b.u)*1.58,-.44,.44)
  return {steer,pump:!b.inside, tuck:b.inside,air:false}
}

async function startGame(){
  if(params.get('renderer')==='recording')return recording()
  const canvas=document.createElement('canvas')
  const context=canvas.getContext('webgl2',{antialias:true,alpha:false,powerPreference:'high-performance'})
  if(!context)return recording()
  const renderer=new T.WebGLRenderer({canvas,context,antialias:true})
  const scene=new T.Scene()
  const camera=new T.PerspectiveCamera(55,1,.04,880)
  const optics=lens(camera)
  const requested=params.get('spot')
  let selected=requested!==null&&/^[0-3]$/.test(requested)?Number(requested):defaultBeach
  let view=clamp(parseInt(params.get('camera')??'0')||0,0,2)
  let playing=false,paused=reduced.matches,free=false,active=false,stopped=false
  let seed=drawSeed()
  let b=begin(selected,true,seed)
  let frameId=0, last=0, acc=0
  const loader=new T.TextureLoader()
  const [model, maps, marine]=await Promise.all([
    fetch(asset('athlete.bin')).then(r=>{if(!r.ok)throw Error('선수 모델을 불러올 수 없어요.');return r.arrayBuffer()}),
    Promise.all(['slope.png','foam.webp','skin.webp','skin-normal.webp','waikiki.webp','sunset.webp','oahu.webp','waimea.webp']
      .map(name=>loader.loadAsync(asset(name)))),
    marineModels(),
    Promise.all([document.fonts.load('64px Brush'),document.fonts.load('30px Racing')])
      .catch(()=>console.warn('서체를 열 수 없어 기본 서체로 표시합니다.')),
  ])
  const [spectrum,froth,map,normalMap,...coast]=maps
  const skin={map,normalMap}
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=normalMap.anisotropy=4
  for(const tex of [spectrum,froth]){tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=2}
  const light=radiance(scene,{coast,spectrum,froth})
  const wash=whitewater()
  const sea=ocean(scene,light.shared,wash)
  const shore=coastline(scene,light.shared)
  const spindrift=spray(scene,light.shared,wash,sea.occlusion.uniforms)
  const surfer=athlete(model,skin)
  const rider=board(scene,surfer)
  const offshore=lineup(scene,surfer.mesh.geometry,skin,rider.deck,marine(light.shared),sea.wakes,spindrift.material)
  sea.under.bind(rider.player)
  function hidden(){return stopped||document.hidden||!!document.querySelector('#pauseSheet[open]')}
  const mix={...defaultMix}
  const listen=()=>hear(b,wash,mix)
  const soundButton=el<HTMLButtonElement>('sound')
  const sound=createSound<SoundState>(soundButton,compose,{quiet:hidden,volume:.81})
  const toggle=el<HTMLButtonElement>('mixToggle')
  toggle.onclick=()=>soundButton.click()
  // The first real game gesture unlocks Web Audio. Disarm all the
  // listeners together, including when M or the speaker was used first.
  const first=new AbortController()
  const options={capture:true,signal:first.signal}
  function unlock(e:Event){
    if(!e.isTrusted)return
    const button=e.target instanceof Element?e.target.closest('button'):null
    const soundKey=button===soundButton||button===toggle||button?.id==='ww-sound'
    if(e instanceof KeyboardEvent){
      if(e.repeat||e.isComposing||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return
      if(e.code==='KeyM'||!(/^(Key[A-Z]|Arrow(Left|Right|Up|Down)|Space|Enter|Escape)$/.test(e.code)))return
      if(soundKey&&(e.code==='Enter'||e.code==='Space'))return
    }else if(soundKey||(!button&&e.target!==canvas))return
    first.abort()
    soundButton.click()
  }
  window.addEventListener('keydown',unlock,options)
  window.addEventListener('click',unlock,options)
  window.addEventListener('pointerup',unlock,options)
  soundButton.addEventListener('click',()=>{
    first.abort()
    const on=soundButton.getAttribute('aria-pressed')==='true'
    toggle.setAttribute('aria-pressed',String(on))
    toggle.textContent=on?'소리 끄기':'소리 켜기'
    if(!active)sound.update(false,listen)
  })
  for(const name of ['music','effects'] as const){
    const input=el<HTMLInputElement>(name+'Level')
    const output=input.nextElementSibling as HTMLOutputElement
    input.value=String(Math.round(100*mix[name]))
    input.oninput=()=>{
      mix[name]=input.valueAsNumber/100
      output.value=input.value+'%'
    }
  }
  const ui=interfaceFor({
    paused:()=>paused, playing:()=>playing,
    pause(){paused=!paused;sync()},
    choose(n){selected=n>=10?n-10:(selected+n+breaks.length)%breaks.length;reset(false,paused)},
    mode(value){free=value;selection(selected,free)},
    start:()=>reset(true,false),
    beach:()=>reset(false,reduced.matches),
    view(){view=(view+1)%3;optics.reset();draw(0);return view},
    suspend:sync,
  })
  const running=()=>playing&&!paused&&!ui.guide.open&&!b.finished&&!hidden()
  // Resuming closes the modal after the pause flag changes.
  el('pauseSheet').addEventListener('close',sync)
  const input=controls(canvas,running,ui.command)
  const coach=airCoach(), teaching=el<HTMLInputElement>('coach')
  teaching.onchange=()=>coach.reset()
  function size() {
    const width=innerWidth, height=innerHeight
    const ratio=Math.min(2,devicePixelRatio,Math.sqrt(2450000/(width*height)))
    renderer.setPixelRatio(ratio)
    renderer.setSize(width,height)
    camera.aspect=width/height
    optics.reset()
  }
  function prepare(demoRun:boolean){
    acc=0
    coach.reset()
    b=begin(selected,demoRun||free,seed)
    sea.reset()
    spindrift.reset()
    optics.reset()
    if(demoRun){
      const offset=[1.75,1.21,.435,3.33][selected]
      for(let i=0;i<Math.round(offset/tick);i++){
        step(b,demo(b),false)
        sea.sample(b)
      }
    } else sea.sample(b)
  }
  function reset(live:boolean,hold:boolean){
    if(!live||playing)seed=drawSeed()
    playing=live
    paused=hold
    document.body.dataset.phase=playing?'ride':'beach'
    prepare(!live)
    selection(selected,free)
    draw(0)
    sync()
  }
  function draw(dt:number){
    optics.frame(b,view,dt,!playing,reduced.matches)
    light.update(b,camera,reduced.matches)
    spindrift.update(b,renderer.domElement.height)
    sea.update(b)
    shore(b)
    offshore(b)
    rider.update(b,view===2)
    sea.under.capture(renderer,camera)
    if(b.spot.curl>.7)sea.occlusion.capture(renderer,camera)
    renderer.render(scene,camera)
    if(playing)display(b,coach.read(b,teaching.checked),input.scheme)
    else showHeight(b)
  }
  function advance(dt:number){
    if(!active)return
    acc+=dt*(playing?1:.63)
    while(acc>=tick-1e-10&&!b.finished){
      step(b,playing?input.next(tick):demo(b),playing)
      sea.sample(b)
      acc-=tick
    }
    draw(dt)
    sound.update(active,listen)
    if(b.finished){results(b,preview);sync()}
  }
  // The coach only changes the wall-clock rate. Physics, scoring, the
  // camera and Fever share the same fixed-step simulation underneath.
  function realtime(dt:number){
    advance(playing&&teaching.checked?dt*coach.pace(dt):dt)
  }
  function frame(t:number){
    if(!active)return
    const delta=last?clamp((t-last)*.001,0,.088):1/60
    last=t
    realtime(delta)
    if(active)frameId=requestAnimationFrame(frame)
  }
  function sync(){
    active=!paused&&!b.finished&&!hidden()&&!ui.guide.open
    cancelAnimationFrame(frameId)
    input.clear()
    last=0
    sound.update(active,listen)
    if(active&&!manual)frameId=requestAnimationFrame(frame)
  }
  // Repaint a discarded WebGL buffer without advancing a paused ride.
  canvas.addEventListener('ww-redraw',()=>renderer.render(scene,camera))
  const studyVisibility=()=>{sync()}
  const visibility=()=>{
    if(document.hidden&&playing&&!b.finished&&!paused&&!ui.guide.open){paused=true;ui.pauseUI()}
    sync()
  }
  const suspend=()=>{
    if(running()){paused=true;ui.pauseUI();sync()}
  }
  canvas.addEventListener('webglcontextlost',event=>{
    event.preventDefault();stopped=true;sync()
    error('그래픽 연결이 끊어졌어요. 장면을 다시 열어 주세요.')
  })
  window.addEventListener('resize',()=>{size();if(!stopped)draw(0)})
  window.addEventListener('blur',suspend)
  document.addEventListener('visibilitychange',visibility)
  document.addEventListener('study-visibility',studyVisibility)
  window.addEventListener('pagehide',()=>{stopped=true;sync()})
  window.addEventListener('pageshow',()=>{if(stopped){stopped=false;sync()}})
  reduced.addEventListener('change',()=>{
    if(reduced.matches&&!playing){paused=true;ui.pauseUI()}
    sync()
  })
  size()
  prepare(true)
  selection(selected,false)
  ui.pauseUI()
  draw(0)
  await warm(renderer,scene,camera)
  host.replaceChildren(canvas)
  el('interface').hidden=false
  sync()
  if(manual){
    // Deterministic test and film clock. It never writes a local record.
    function advanceBy(seconds:number){
      const frames=Math.round(seconds*60)
      for(let i=0;i<frames&&active;i++)advance(1/60)
    }
    Object.assign(window,{sim:{
      get b(){return b},get paused(){return paused}, get active(){return active},
      get view(){return view},get playing(){return playing},hear:listen,
      advance:advanceBy,realtime,measure:(ticks:number)=>advance(tick*clamp(ticks,1,60)),draw:()=>draw(0),info:renderer.info, surfer,rider,camera,sea,
    }})
    advanceBy(clamp(Number(params.get('time')),0,60))
  }
  draw(0)
  ready()
}
startGame().catch((reason:unknown)=>{
  console.error('Reefbreak',reason)
  error('장면을 불러오지 못했어요. 파일과 브라우저의 그래픽 설정을 확인하세요.')
})
