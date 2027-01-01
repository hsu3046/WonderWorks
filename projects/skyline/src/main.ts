// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. · https://www.aib.vote
import { createCue } from '../runtime/sound';
import './style.css'
import {asset} from './files'
import {World} from './world'
import {Annotations} from './annotations'
import {Catalog} from './catalog'
import {bind} from './controls'
import {eyeHeight} from './street'
import {metres,presets,sceneOrder} from './atlas'
import {get,paint,icon,pad} from './icons'

const loader=get('loader'),status=get('status'),retry=get('retry'),detail=get('featured')
const progress=get('progress').querySelector('i')!
const controller=new AbortController()
let timer=0,delay=0,world:World,annotations:Annotations,catalog:Catalog
// The local recorder imports this session from the Vite dev entry point.
// The production page never exposes it on the window.
export {world as studio}
let lastDetail='',lastView=''
function toast(text:string){
  const el=get('toast')
  el.textContent=text;el.hidden=false
  clearTimeout(timer);timer=window.setTimeout(()=>{el.hidden=true},2400)
}
function loading(text:string,n:number){
  document.body.dataset.state='loading'
  if(n<.1){
    retry.hidden=true;get('watch').hidden=true
    clearTimeout(delay)
    if(loader.hidden)delay=window.setTimeout(()=>{loader.hidden=false},280)
  }
  status.textContent=text
  progress.style.transform='scaleX('+n+')'
}
function ready(){
  clearTimeout(delay)
  document.body.dataset.state='ready'
  loader.hidden=true
}
function recording(reason:string){
  dispose()
  const wrap=get('recording'),clip=wrap.querySelector('video')!
  document.body.dataset.state='recording'
  document.body.dataset.wwMode='recording'
  get('scene').hidden=true
  wrap.hidden=false
  get('live').onclick=()=>location.reload()
  get('reason').textContent=reason+' 녹화 영상으로 감상할 수 있습니다.'
  clip.onerror=()=>{get('reason').textContent='영상 파일을 재생할 수 없습니다. Chrome에서 다시 열어 주세요.'}
  clip.src=asset('skyline.mp4')
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
    clip.play().catch(()=>{get('reason').textContent=reason+' 재생 버튼을 눌러 영상을 시작하세요.'})
  }
}
function failed(text:string,again:()=>void){
  clearTimeout(delay)
  document.body.dataset.state='failed'
  loader.hidden=false;retry.hidden=false
  retry.onclick=again
  get('watch').hidden=false
  get('watch').onclick=()=>recording(text)
  status.textContent=text
}
function updateDetail(){
  const b=world.focus?.meta
  detail.hidden=!b
  if(!b)return
  if(lastDetail!==b.id){
    lastDetail=b.id
    const levels:[number,string][]=[[0,'지면'],...b.levels.filter(l=>l[1]!=='건축 높이').slice(0,2),[b.height,'최고점']]
    detail.innerHTML=`
      <button id="back">${icon('back')} 함께 보기</button>
      <div class="place-name">${b.country} &nbsp; / &nbsp; ${b.city}</div>
      <h1>${b.name}</h1>
      <p class="english">${b.en}</p>
      <strong class="reading">${metres(b.height)}<small> m</small></strong>
      <div class="level-buttons"><button data-height="all">전체</button>${levels.map(([h,label])=>'<button data-height="'+h+'">'+label+'</button>').join('')}</div>
      <p class="description">${b.detail}</p>
      <button id="sources">높이별 보기와 자료 ${icon('next')}</button>`
    get('back').onclick=()=>world.ids.length===1?catalog.open():world.inspect(null)
    get('sources').onclick=()=>catalog.help(b)
    detail.querySelectorAll<HTMLButtonElement>('button[data-height]').forEach(el=>el.onclick=()=>{
      world.home(el.dataset.height==='all'?null:Number(el.dataset.height))
    })
  }
  get('back').innerHTML=icon('back')+(world.ids.length===1?'도감에서 더 고르기':'함께 보기')
  detail.querySelectorAll<HTMLButtonElement>('button[data-height]').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.height===String(world.target??'all'))))
}
const shift = createCue('#shot', mix => {
  mix.burst({filter:'bandpass',hz:850,to:190,level:.36,attack:.09,length:.6})
  mix.strike({hz:220,to:96,length:.17,level:.054,delay:.1})
})
function change(){
  const {phaseIndex,playing,focus,sceneIndex,ids,rig}=world
  const body=document.body
  body.dataset.light=String(phaseIndex)
  const stop=rig.street.stop,street=!!stop
  if(!street&&get('toast').classList.contains('street-tip'))get('toast').hidden=true
  const view=[phaseIndex,sceneIndex,focus?.meta.id,stop?.meta.id,rig.surveyMode,ids.join(',')].join(':')
  if(lastView && view!==lastView)shift()
  lastView=view
  body.dataset.view=street?'street':rig.surveyMode?'compare':'perspective'
  body.dataset.street=stop?.meta.id??''
  body.dataset.models=ids.join(',')
  body.dataset.focus=focus?.meta.id??''
  body.classList.toggle('inspecting',!!focus)
  get('times').querySelectorAll('button').forEach((el,i)=>el.setAttribute('aria-pressed',String(i===phaseIndex)))
  get('compare').setAttribute('aria-pressed',String(rig.surveyMode))
  get('street').setAttribute('aria-pressed',String(street))
  const gaze=get('gaze')
  gaze.hidden=!street
  gaze.setAttribute('aria-pressed',String(rig.street.lookingUp))
  get('gaze-label').textContent=rig.street.lookingUp?'정면':'꼭대기'
  gaze.setAttribute('aria-label',rig.street.lookingUp?'정면 보기':'꼭대기 보기')
  gaze.title=gaze.getAttribute('aria-label')+' (T)'
  for(const name of ['closer','farther']){
    const control=get(name),near=name==='closer'
    const shape=street?(near?'up':'down'):(near?'plus':'minus')
    if(control.dataset.icon!==shape){
      control.dataset.icon=shape;control.innerHTML=icon(shape)
      control.title=street?(near?'앞으로 이동':'뒤로 이동'):(near?'확대':'축소')
      control.setAttribute('aria-label',control.title)
    }
  }
  const orbit=get('orbit')
  orbit.hidden=street
  orbit.setAttribute('aria-pressed',String(playing))
  orbit.innerHTML=icon(playing?'pause':'orbit')
  orbit.title=playing?'회전 정지':'자동 회전'
  orbit.setAttribute('aria-label',orbit.title)
  const selected=presets[sceneIndex]
  get('count').textContent=String(ids.length)
  get('scene-no').textContent=stop?'눈높이 '+eyeHeight+' m   ·   '+pad(ids.indexOf(stop.meta.id)+1)+' / '+pad(ids.length):focus?pad(ids.indexOf(focus.meta.id)+1)+'   /   '+pad(ids.length):selected?'SCENE   '+pad(sceneOrder.indexOf(sceneIndex)+1)+'   /   '+pad(presets.length):'MY SELECTION'
  get('scene-title').textContent=stop?stop.meta.name:focus?(ids.length===1?'건축 도감':'함께 보기'):selected?.title??'나의 건축물'
  const scenes=get('scenes')
  scenes.setAttribute('aria-label',stop?stop.meta.name+' · 눈높이 위치 선택':focus?(ids.length===1?'건축 도감':'함께 보기'):'장면 목록 열기')
  scenes.setAttribute('aria-haspopup',focus&&ids.length>1?'false':'dialog')
  for(const id of ['previous','next']){
    const btn=get(id)
    btn.title=(id==='previous'?'이전 ':'다음 ')+((street||focus)&&ids.length>1?'건축물':'장면')
    btn.hidden=street&&ids.length===1
    btn.setAttribute('aria-label',btn.title)
  }
  updateDetail()
  annotations.refresh()
}
function dispose(){
  controller.abort()
  clearTimeout(timer);clearTimeout(delay)
  world?.dispose()
}
paint()
try{
  world=new World(get<HTMLCanvasElement>('viewport'),{loading,ready,failed,change,draw:()=>annotations.draw()})
  catalog=new Catalog(world)
  annotations=new Annotations(world)
  bind(world,annotations,catalog,controller.signal,toast)
  void world.start()
  if(import.meta.hot)import.meta.hot.dispose(dispose)
}catch(err){
  recording(err instanceof Error?err.message:'3D 화면을 준비하지 못했습니다.')
}
