// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { fallLimit, type Ride } from './ride.ts'
import { breaks, clamp } from './swell.ts'
import { bigWave, feverDuration } from './fever.ts'
import { aerial, tapAction } from './tricks.ts'
import { course, type Cue } from './coach.ts'
import type { Scheme } from './controls.ts'

export const el = <E extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as E
const btn=(id:string)=>el<HTMLButtonElement>(id)
const sheet=(id:string)=>el<HTMLDialogElement>(id)
const format=(n:number)=> Math.floor(n).toLocaleString('en-US')
const write=(key:string,value:string)=>{
  const node=el(key)
  if(node.textContent!==value)node.textContent=value
}
const gauge=(key:string,value:number)=>{el(key).style.transform='scaleX('+clamp(value)+')'}
const goalKey=(index:number)=>'wonderworks.reefbreak.heat.'+index
const scoreOf=(index:number)=>{
  try{
    const score=Number(localStorage.getItem(goalKey(index)))
    return Number.isFinite(score)&&score>0?score:0
  }catch {return 0}
}
const clock=(t:number)=> Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')
const difficulty=['입문','중급','상급','익스트림']

export function selection(index:number,free:boolean) {
  const spot=breaks[index]
  write('spotName',spot.name)
  write('kind',spot.type)
  write('level',difficulty[index])
  write('threshold',spot.label+'에서는 '+bigWave[index].toFixed(1)+' m 이상인 큰')
  btn('heat').setAttribute('aria-pressed',String(!free))
  btn('free').setAttribute('aria-pressed',String(free))
  Array.from(el('dots').children).forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)))
  const record=scoreOf(index)
  write('objective',free?'몇 번 넘어져도 계속 탈 수 있어요':fallLimit+'번 빠지면 종료 · 목표 '+format(spot.goal)+'점'+(record?'  ·  최고 '+format(record)+'점':''))
}

// Rebuild the keycaps only on a new command. The shrinking time bar is
// purely visual, so assistive technology reads each instruction once.
function showLesson(b:Ride,cue:Cue|undefined,scheme:Scheme){
  const card=el('lesson')
  card.hidden=!cue
  if(!cue)return
  const {action,name,progress,fraction}=cue
  card.style.opacity=action==='landed'?String(clamp(b.eventClock*5)):'1'
  gauge('lessonTime',fraction)
  const signature=[action,name,progress,scheme,b.eventPoints].join('/')
  if(card.dataset.command===signature)return
  card.dataset.command=signature
  card.dataset.action=action
  write('lessonState',action==='landed'?'✓ 착지 성공':'점프 코치')
  write('lessonCount',progress+' / '+course.length)
  write('lessonName',name)
  const cap=(label:string)=>{
    const node=document.createElement('kbd')
    node.textContent=label
    return node
  }
  const keys=el('lessonKeys'),touch=scheme==='touch',letters=scheme==='letters'
  switch(action){
    case 'turn':keys.replaceChildren(cap(letters?'A':'←'),' / ',cap(letters?'D':'→'),' 중 하나');break
    case 'flip':keys.replaceChildren(cap(touch?'플립':'SPACE'),' 한 번 더');break
    case 'grab':keys.replaceChildren(cap(touch?'숙이기':letters?'S':'↓'),' 착지까지 꾹');break
    case 'extend':keys.replaceChildren(cap(touch?'가속':letters?'W':'↑'),' 지금 누르기');break
    case 'wait':keys.replaceChildren('하강할 때 ',cap(touch?'그랩':'SPACE'));break
    case 'tail':keys.replaceChildren(cap(touch?'그랩':'SPACE'),' 지금 누르기');break
    case 'landed':keys.replaceChildren('+'+format(b.eventPoints));break
  }
}

export function display(b:Ride,cue:Cue|undefined,scheme:Scheme) {
  // A landing can put the board directly under the next pitching lip.
  // Make room for a warning while there is still time to crouch.
  if(b.risk>.2&&b.line&&cue?.action==='landed')cue=undefined
  write('score',format(b.score))
  write('combo','×'+b.combo.toFixed(2).replace(/0$/,''))
  el('combo').hidden=b.combo<=1
  gauge('goal',b.free?b.chain/3.6:b.score/b.spot.goal)
  const left=fallLimit-b.falls
  el('timer').classList.toggle('challenge',!b.free)
  write('remaining',clock(b.time))
  if(!b.free){
    const lives=el('lives')
    if(lives.dataset.left!==String(left)){
      lives.dataset.left=String(left)
      lives.setAttribute('aria-label','남은 기회 '+left+'회')
      lives.replaceChildren(...Array.from({length:fallLimit},(_,i)=>{
        const heart=document.createElement('span')
        heart.textContent=i<left?'♥':'♡'
        return heart
      }))
    }
  }
  write('speed',Math.round(b.speed*3.6).toString())
  gauge('pace',b.speed/(b.spot.pace*1.62))
  const f=b.fever,active=f.remaining>0
  el('rush').hidden=!(active||f.ready||f.charge>0)
  el('speedometer').classList.toggle('boosting',active)
  if(!el('rush').hidden){
    write('chargeLabel',active?'FEVER':'BIG WAVE')
    write('countdown',active?(Math.ceil(f.remaining*10-1e-8)/10).toFixed(1)+'s':'')
    write('reward',active?'기술 점수 ×2':'사면에서 0.7초 유지')
    gauge('charge',active?f.remaining/feverDuration:f.charge)
  }
  write('swell',b.wave.height.toFixed(1)+' m')
  write('distance',Math.round(b.s)+' m')
  let status=''
  if(b.barrel>0)status='배럴'
  else if(b.airtime)status=aerial(b,b.crouch>.62).name
  else if(b.cutback>0)status='컷백 진입'
  else if(b.crouch>.5)status='숙이기'
  else if(b.pump>.5)status='펌핑'
  else if(b.inside)status='배럴 진입'
  write('status',b.wipe?'':status)
  const second=tapAction(b)
  write('jump',second==='flip'?'플립':second==='tail'?'그랩':'점프')
  showLesson(b,cue,scheme)
  write('tube',b.barrel>0?b.barrel.toFixed(1)+' s':b.hop>.2?'+'+b.hop.toFixed(1)+' m':'')
  el('stunt').hidden=b.eventClock<=0||!!cue||!!b.airtime
  if (b.eventClock>0) {
    write('move',b.event)
    write('bonus',b.eventPoints?'+'+format(b.eventPoints):b.wipe&&!b.free?'남은 기회 '+left+'회':'')
    el('stunt').style.opacity=String(clamp(b.eventClock*3.4))
  }
  const barrel=b.inside&&b.crouch<.38&&(!b.line||b.line.startsWith('↓'))
  el('danger').hidden=(!b.line&&!barrel)||!!cue
  el('danger').classList.toggle('barrel',barrel)
  if(barrel&&!cue)el('stunt').hidden=true
  if(b.line||barrel){
    const tuck=scheme==='touch'?'숙이기':scheme==='letters'?'S':'↓'
    write('warning',barrel?tuck+' 길게 눌러 배럴 타기':b.line)
    el('danger').classList.toggle('enter',barrel&&!b.line)
    gauge('risk',b.risk)
  }
  el('hints').style.opacity=b.time<8&&!cue?'1':'0'
}

export function showHeight(b:Ride){
  write('height',b.wave.height.toFixed(1)+' m')
}

export function results(b:Ride, preview:boolean){
  const previous=scoreOf(b.index)
  const score=Math.floor(b.score)
  let best=false, failed=false
  if(score>previous&&!preview){
    try{localStorage.setItem(goalKey(b.index),String(score)); best=true}
    catch{failed=true}
  }
  write('finishTitle',b.spot.name.toUpperCase()+'   /   '+clock(b.time)+'   ·   낙수 '+b.falls+'회')
  write('outcome',score>=b.spot.goal?'목표 달성!':'라이딩 종료')
  write('finalScore',format(score))
  write('record',failed?'이 브라우저에서는 기록을 저장할 수 없어요.':
    (best?'새 최고 기록!  ·  ':previous?'최고 '+format(previous)+'점  ·  ':'')+'목표 '+format(b.spot.goal)+'점')
  const stats=el('stats')
  stats.replaceChildren()
  for(const [label,value] of [
    ['최고 속도',Math.round(b.topSpeed*3.6)+' km/h'],['거리',Math.round(b.s)+' m'],['최대 콤보','×'+b.bestCombo],
    ['턴',b.turns+'회'],['에어',b.aerials+'회'],['최장 배럴',b.bestTube.toFixed(1)+'초'],
    ['피버',b.fever.count+'회'],['성공한 기술',b.styles.length+'종'],['최고 기술 점수',format(b.bestTrick)]
  ]){
    const row=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd')
    dt.textContent=label;dd.textContent=value
    row.append(dt,dd);stats.append(row)
  }
  const dialog=sheet('results')
  dialog.showModal()
  dialog.scrollTop=0
}

interface Commands {
  playing(): boolean
  paused(): boolean
  pause(): void
  choose(n: number): void
  mode(free:boolean): void
  start():void
  beach():void
  view():number
  suspend():void
}

export function interfaceFor(actions: Commands) {
  const guide=sheet('guideSheet'), pause=sheet('pauseSheet'), end=sheet('results')
  let timer=0
  function toast(message:string){
    const node=el('toast')
    node.hidden=false
    write('toast',message)
    clearTimeout(timer)
    timer=window.setTimeout(()=>{node.hidden=true},1480)
  }
  function help(){
    if(guide.open)guide.close()
    else guide.showModal()
    actions.suspend()
  }
  function togglePause() {
    if(guide.open||end.open)return
    // The gallery gear is also available before a ride starts. Preserve reduced motion there.
    if(!actions.playing() && document.body.dataset.wwWork==='reefbreak'){
      if(pause.open)pause.close()
      else pause.showModal()
      actions.suspend()
      return
    }
    actions.pause()
    pauseUI()
  }
  function pauseUI(){
    const held=actions.paused()
    btn('pause').setAttribute('aria-label',held?'재생':'일시정지')
    btn('pause').title=(held?'재생':'일시정지')+' (P)'
    btn('pause').querySelector('use')?.setAttribute('href',held?'#i-play':'#i-pause')
    if(held&&actions.playing()&&!pause.open)pause.showModal()
    if(!held&&pause.open)pause.close()
  }
  function close() {
    for(const dialog of [end,guide,pause])if(dialog.open)dialog.close()
    el('toast').hidden=true
  }
  function run(beach:boolean) {
    close()
    if(beach)actions.beach()
    else actions.start()
    pauseUI()
    if(document.activeElement instanceof HTMLElement)document.activeElement.blur()
  }
  function camera(){
    const i=actions.view()
    toast(['추적 시점','와이드 시점','1인칭 시점'][i])
  }
  async function fullscreen(){
    try{
      if(document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    }catch{toast('여기서는 전체 화면을 사용할 수 없어요.')}
  }
  btn('fullscreen').hidden=!document.fullscreenEnabled
  btn('fullscreen').onclick=()=>void fullscreen()
  btn('view').onclick=camera
  btn('guide').onclick=btn('closeGuide').onclick=btn('gotIt').onclick=btn('helpPaused').onclick=help
  btn('pause').onclick=btn('resume').onclick=togglePause
  btn('prev').onclick=()=>actions.choose(-1)
  btn('next').onclick=()=>actions.choose(1)
  for(const [i,spot] of breaks.entries()){
    const dot=document.createElement('button')
    dot.type='button';dot.title=spot.label
    dot.setAttribute('aria-label',spot.label)
    dot.onclick=()=>actions.choose(10+i)
    el('dots').append(dot)
  }
  btn('heat').onclick=()=>actions.mode(false)
  btn('free').onclick=()=>actions.mode(true)
  btn('start').onclick=btn('restart').onclick=btn('again').onclick=()=>run(false)
  btn('shore').onclick=btn('beaches').onclick=()=>run(true)
  for(const dialog of [pause,guide,end]){
    dialog.addEventListener('cancel',e=>{
      e.preventDefault()
      if(dialog===pause)togglePause()
      else if(dialog===guide)help()
      else run(true)
    })
    dialog.addEventListener('click',e=>{
      if(e.target!==dialog||dialog===end)return
      const r=dialog.getBoundingClientRect()
      if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom) {
        if(dialog===pause)togglePause()
        else help()
      }
    })
  }
  function command(code:string) {
    if(code==='KeyH'&&!end.open){help();return true}
    if(guide.open)return false
    if(end.open){
      if(code==='KeyR'||code==='Enter'||code==='Space'){run(false);return true}
      return false
    }
    if(code==='KeyP'||code==='Escape'&&!pause.open){togglePause();return true}
    if(pause.open&&!actions.playing())return false
    if(code==='KeyR'&&actions.playing()){run(false);return true}
    if(code==='KeyM'){btn('sound').click();return true}
    if(pause.open)return false
    if(code==='KeyC'){camera();return true}
    if(code==='KeyF'&&document.fullscreenEnabled){void fullscreen();return true}
    if(actions.playing())return false
    if(code==='ArrowLeft'||code==='KeyA'){actions.choose(-1);return true}
    if(code==='ArrowRight'||code==='KeyD'){actions.choose(1);return true}
    if(code==='Space'||code==='Enter'){run(false);return true}
    return false
  }
  return {command,guide,pauseUI,togglePause,toast}
}
