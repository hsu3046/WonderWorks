// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import './style.css'
import { createDraft } from '../runtime/draft'
import { walkKeys } from '../runtime/walk-keys'
import { type Stage,build } from './stage'
import { strokes } from './ratchet'
import { Shop,restore,emptyWallet,type Wallet } from './shop'
import { Tour,arc } from './tour'
import { machines,fixtures,distance,route,stop,clamp,type Machine,type Target } from './layout'
import { catalog,itemKey,total } from './catalog'
import { btn,el,icon,paintControls,say,sheets } from './interface'
import { Showcase,type Prize } from './showcase'
import { handle,slot,plunger,outlet } from './cabinets'
import {chute} from './returns'
import {cash,changer} from './change'
import { Mechanism } from './mechanism'
import { foley } from './sound'
import { filePath,releaseSheets } from './graphics'
import { dispose,tau } from './sculpt'

const canvas=el<HTMLCanvasElement>('world')
const reduced=matchMedia('(prefers-reduced-motion:reduce)')
const save=createDraft<Wallet>({
  work:'gacha-yokocho',read:()=>shop.wallet,validate:restore,delay:16,
  onError:()=>say('브라우저 저장 공간을 쓸 수 없어 이 창에서만 수집할 수 있습니다.')
})
const shop=new Shop(save.load()??emptyWallet())
function visible(id:string,v:boolean){el(id).hidden=!v}
const ui=(id:string,s:string)=>{el(id).textContent=s}
function start(stage:Stage){
  const {scene,camera,renderer,cabinets}=stage,tour=new Tour(camera,stage.specimens),display=new Showcase(stage),fx=new Mechanism(scene,stage.paper)
  paintControls()
  for(const file of ['photos','posters'])document.documentElement.style.setProperty('--'+file,'url("'+filePath(file+'.webp')+'")')
  let paused=false,away=false,dirty=true,recording=false
  const crank=shop.crank
  let refundAt:Machine|null=null,repeat:Machine|null=null,album=false,first=false
  let mode='',last=0,frame=0,walked=0,quality=1,cost=16,samples=0,stationAction=false
  let stickX=0,stickY=0,stickId=-1,spinId=-1,angle=0,moved=0
  let originX=0,originY=0,dragged=0,high=0,center=false
  const pointers=new Map<number,{x:number,y:number,travel:number}>()
  const uiSheet=sheets(shop,{sync,visit,select:find,inspect,reset:home,browse:()=>!locked()&&!paused&&!tour.approach})
  const active=()=>!paused&&!away&&!document.hidden&&!uiSheet.modal.open&&!document.querySelector('#ww-guide[open]')
  const walking=()=>!display.prize&&!tour.target&&!tour.approach
  const sound=foley(btn('sound'),walking)
  const locked=()=>!!shop.wallet.pending||crank.ending||fx.busy||!!display.prize
  const keys=walkKeys({ready:()=>active()&&walking(),play:pause,fast:'빠른 걸음',steady:'보통 걸음',say,
    aim:{tap:.024,slow:.24,fast:1.92,wait:.035,rise:.191,nod:.7},
    begin:()=>{tour.route=[];dirty=true}
  })
  function zone(id:string,anchor:readonly [number,number,number],w:number,h:number,on:boolean){
    const [x,y,z]=anchor
    const p=tour.at(x,y,z),q=tour.at(x+w/2,y+h/2,z)
    const e=btn(id)
    e.hidden=false;e.tabIndex=id==='insert'?0:-1
    Object.assign(e.style,{left:p.x+'px',top:p.y+'px',width:2*(q.x-p.x)+'px',height:2*(p.y-q.y)+'px'})
    e.classList.toggle('active',on)
  }
  function refresh(){
    dirty=true
    const prize=display.prize,m=shop.machine,target=tour.target,ready=!tour.approach
    const focus=!!m&&ready&&!prize,selected=!!target&&ready&&!prize,using=!!target&&target.kind!=='machine'&&selected
    const pending=shop.wallet.pending,busy=locked()
    mode=prize?(display.closed?'capsule':display.opening?'opening':'prize'):!ready?'move':target?(using?target.kind:'focus'):'walk'
    document.body.dataset.mode=mode
    document.body.dataset.current=m?String(m.id):''
    document.body.dataset.kind=m?catalog[m.line].id:''
    ui('balance','× '+shop.coins);ui('owned',Object.keys(shop.wallet.counts).length+'/'+total)
    visible('back',ready&&!!(target||prize)&&!pending&&!crank.ending&&!fx.busy&&!display.opening)
    btn('back').setAttribute('aria-label',album?'도감으로':'매장으로')
    btn('back').querySelector('span')!.textContent=album?'도감으로':'매장으로'
    visible('book',!busy&&ready&&!selected)
    visible('wallet',!busy&&ready&&!using)
    btn('wallet').disabled=paused
    btn('book').disabled=paused
    visible('stick',walking())
    visible('selected',focus&&!busy)
    visible('shade',selected)
    visible('zones',selected)
    visible('dock',ready&&!!(target||prize))
    const revealed=!!prize&&!display.closed&&!display.opening
    visible('light',revealed&&!!display.control)
    visible('wrong',revealed&&display.judge)
    visible('item',!!prize)
    el('item').style.visibility=revealed?'visible':'hidden'
    visible('refund',focus&&shop.escrow>0&&!crank.ending)
    for(const id of ['poster','insert','push','turn','take','device','paper'])visible(id,false)
    fx.offer=false
    visible('action',true)
    btn('action').disabled=false
    if(prize){
      const l=catalog[prize.index],n=shop.wallet.counts[itemKey(prize.index,prize.v)]
      ui('itemName',l.items[prize.v]);ui('itemSeries',l.ko+' · '+l.items.length+'종')
      ui('badge',first&&!album?'첫 수집':n+'개 보유')
      ui('hint','')
      ui('action',display.closed?'캡슐 열기':display.opening?'여는 중…':album?'도감으로 돌아가기':repeat&&shop.remaining(repeat)?'한 번 더 뽑기':'다른 기계 찾기')
      btn('action').disabled=display.opening
      btn('light').querySelector('i')!.hidden=!l.light
      btn('light').querySelector('span')!.textContent=display.control
      display.frame(el('item').getBoundingClientRect().bottom,el('buttons').getBoundingClientRect().top)
    }else if(m&&focus){
      const l=catalog[m.line],empty=!shop.remaining(m)
      ui('series','NO. '+String(m.id+1).padStart(3,'0')+'   /   '+l.maker)
      ui('name',l.ko)
      ui('lineup',l.price+'엔 · '+l.items.length+'종　상품 보기 ›')
      const due=shop.due,amount=l.price/100
      ui('hint',!pending&&empty?'품절':'')
      if(due&&!empty&&!pending&&!crank.ending){
        el('hint').innerHTML='<span class="coins">'+Array.from({length:amount},(_,i)=>'<b class="'+(i<shop.escrow?'paid':'')+'"></b>').join('')+'</span>'+
          (shop.coins?'100엔 '+(amount-due)+' / '+amount+'개 투입　·　잔액 '+shop.coins*100+'엔':'동전이 부족합니다')
      }
      const action=pending?(fx.settled?'캡슐 꺼내기':'뽑는 중…'):crank.ending?'회전 중…':empty?'다른 기계 찾기':!due?windLabel():shop.coins?'':'환전기로 이동'
      ui('action',action);visible('action',!!action)
      btn('action').disabled=crank.ending||!!pending&&!fx.settled
      if(!busy||crank.ending){
        if(!busy)zone('poster',[0,.454,.021],.206,.241,false)
        if(!empty){
          if(due)zone('insert',slot,.048,.048,true)
          if(shop.escrow&&!busy)zone('push',plunger,.024,.024,false)
          zone('turn',handle,.133,.133,!due)
          drawDial()
        }
      }else if(fx.settled)zone('take',outlet,.101,.106,true)
    }else if(using){
      const exchange=target.kind==='exchange',empty=!shop.wallet.empty&&!exchange
      const full=exchange&&shop.coins>989
      ui('hint',exchange?'잔액 '+shop.coins*100+'엔':'빈 캡슐 '+shop.wallet.empty+'개')
      ui('action',fx.busy?(exchange?'교환 중…':'반납 중…'):empty||full?'매장으로 돌아가기':exchange?'1,000엔 → 100엔 10개':'빈 캡슐 모두 반납')
      btn('action').disabled=fx.busy
      if(!fx.busy&&!empty&&!full){
        const device=btn('device')
        device.classList.toggle('round',!exchange)
        if(exchange){
          const {inlet,held}=changer
          zone('device',[0,inlet.y-target.y,inlet.z],inlet.width+.006,inlet.height+.006,true)
          fx.offer=!fx.paidOut
          if(fx.offer)zone('paper',[held.x,held.y-target.y,held.z],cash.length,cash.width,false)
        }else zone('device',[0,chute.y-target.y,chute.z],chute.radius*2,chute.radius*2,true)
      }
    }
    visible('paused',paused)
    btn('pause').innerHTML=icon(paused?'play':'pause')
    btn('pause').setAttribute('aria-label',paused?'계속하기':'일시 정지')
    btn('pause').title=paused?'계속하기 (P)':'일시 정지 (P)'
  }
  function cancel(){
    keys.release();stickX=stickY=0;spinId=stickId=-1;pointers.clear()
    el('stick').firstElementChild!.removeAttribute('style')
    tour.route=[];visible('reticle',false)
  }
  function go(t:Target|null,instant=false){
    if(locked())return
    cancel();repeat=null;canvas.style.cursor=''
    if(shop.escrow){say('동전 '+shop.escrow+'개를 돌려받았습니다');sound.cue('return')}
    shop.select(t?.kind==='machine'?t:null)
    fx.aim(t);tour.go(t,reduced.matches||instant);refresh()
  }
  function home(){
    if(locked())return
    cancel();shop.select(null);fx.aim(null);refundAt=null;tour.reset();refresh()
  }
  function find(index:number){
    const items=machines.filter(m=>m.line===index&&shop.remaining(m))
    items.sort((a,b)=>{
      const rank=(m:Machine)=>distance(tour.eye,stop(m))+Math.abs(m.row-1)*.66
      return rank(a)-rank(b)
    })
    if(!items.length){say('이 시리즈는 모두 품절입니다');return}
    go(items[0])
  }
  function visit(kind:'exchange'|'return'){
    const list=fixtures.filter(m=>m.kind===kind)
    list.sort((a,b)=>distance(tour.eye,a)-distance(tour.eye,b))
    refundAt=kind==='exchange'?shop.machine:null
    go(list[0])
  }
  function neighbor(m:Machine,dx:number,dy:number){
    return machines.find(n=>n.bank===m.bank&&n.column===m.column+dx&&n.row===m.row+dy)
  }
  function shift(dx:number,dy=0){
    if(!shop.machine||!active()||locked()||tour.approach)return
    const n=neighbor(shop.machine,dx,dy)
    if(n)go(n)
  }
  function inspect(prize:Prize){
    cancel();album=true
    display.show(prize,false);refresh()
  }
  function exit(){
    if(!active())return
    if(display.prize){
      if(display.closed||display.opening){say('캡슐을 먼저 열어 주세요');return}
      display.hide()
      if(album){
        album=false;refresh();uiSheet.book(true);return
      }
    }
    if(locked()){if(shop.wallet.pending)say('배출구의 캡슐을 꺼내 주세요');return}
    refundAt=null;go(null)
  }
  const windLabel=()=> '돌리기　'+crank.clicks+' / '+strokes
  function drawDial(){
    const dial=btn('turn')
    dial.style.setProperty('--progress',clamp(shop.turn,0,1)*360+'deg')
    if(!shop.due){
      dial.setAttribute('aria-label','손잡이 돌리기 · '+crank.clicks+' / '+strokes)
      if(!crank.ending)ui('action',windLabel())
    }else dial.setAttribute('aria-label','동전 투입 후 돌릴 수 있습니다')
  }
  function turn(dt:number){
    const prev=crank.tooth
    const done=shop.advance(dt,reduced.matches,Math.random)
    dirty=true
    if(done){
      save.save();sound.cue('ratchet');sound.cue('landing')
      fx.drop(shop.wallet.pending!.shell,reduced.matches)
      spinId=-1;refresh()
    }else{
      if(crank.tooth>prev)sound.cue('ratchet')
      if(prev<11&&crank.tooth===11)sound.cue('load')
      if((prev<4&&crank.tooth>=4)||(prev<8&&crank.tooth>=8))sound.cue('handle')
      drawDial()
    }
  }
  function wind(input:()=>void=()=>crank.push()){
    if(!active()||!shop.machine||!shop.remaining(shop.machine)||locked()||tour.approach)return
    if(shop.due){
      if(!crank.active){crank.blocked();sound.cue('stop')}
      return
    }
    const idle=!crank.active
    input()
    if(idle&&crank.active)sound.cue('handle')
    if(crank.ending)refresh()
  }
  function refund(){
    if(!active()||locked())return
    const n=shop.refund()
    if(n){
      fx.pushing=0;fx.clearCoins();sound.cue('return')
      say('동전 '+n+'개를 돌려받았습니다');refresh()
    }
  }
  function mainAction(){
    if(!active()||tour.approach||crank.ending||fx.busy)return
    const target=tour.target,p=display.prize
    if(p){
      if(display.opening)return
      if(display.closed){
        const key=itemKey(p.index,p.v)
        first=!shop.wallet.counts[key]
        if(!shop.open())return
        sound.cue('snap');save.save();display.open();refresh();return
      }
      if(album){exit();return}
      display.hide()
      if(repeat&&shop.remaining(repeat)){
        fx.aim(repeat);repeat=null;refresh()
      }else{go(null);uiSheet.book()}
      return
    }
    if(!target){
      const next=tour.guided()
      if(next)go(next);else uiSheet.book()
      return
    }
    if(target.kind==='machine'){
      const pending=shop.wallet.pending
      if(pending){
        if(!fx.settled)return
        sound.cue('take');repeat=target
        fx.aim(target);cabinets.update(camera,shop,0,0)
        display.show({index:target.line,v:pending.kind,color:pending.shell},true)
      }else if(!shop.remaining(target))find(target.line)
      else if(!shop.due)wind()
      else if(shop.coins===0)visit('exchange')
      else if(shop.insert()){fx.insert();sound.cue('coin')}
    }else{
      if(target.kind==='exchange'){
        if(!shop.exchange()){exit();return}
        fx.changing=0;sound.cue('change')
      }else{
        const n=shop.recycle()
        if(!n){exit();return}
        fx.recycling=0;fx.turned=n;sound.cue('recycle')
      }
      stationAction=true;save.save()
    }
    refresh()
  }
  function finishStation(){
    stationAction=false
    if(tour.target?.kind==='exchange'){
      say('100엔 동전 10개를 받았습니다')
      if(refundAt){const next=refundAt;refundAt=null;go(next);return}
    }else say('빈 캡슐 '+fx.turned+'개를 반납했습니다')
    refresh()
  }
  function pause(){
    if(uiSheet.modal.open)return
    paused=!paused
    refresh();sync()
  }
  function sync(){
    cancel()
    last=0;dirty=true
    cancelAnimationFrame(frame);frame=0
    sound.update(active())
    schedule()
  }
  function schedule(){if(!frame&&active())frame=requestAnimationFrame(loop)}
  function loop(now:number){
    frame=0
    if(!active())return
    const elapsed=last?now-last:0,dt=Math.min(.075,elapsed/1000)
    last=now
    if(display.prize){
      if(!reduced.matches||dirty||display.opening||display.active){
        renderer.info.reset()
        if(display.draw(dt,reduced.matches))refresh()
        dirty=false
      }
    }else{
      const before={x:tour.eye.x,z:tour.eye.z}
      const approaching=tour.approach
      if(approaching){
        tour.advance(dt);dirty=true
        if(!tour.approach)refresh()
      }else if(walking()){
        const [dx,dy]=keys.look(dt)
        if(dx||dy){tour.look(dx,dy);dirty=true}
        if(tour.move(keys.side+stickX,keys.ahead+stickY,keys.fast,dt,reduced.matches)||tour.eye.y!==camera.position.y)dirty=true
        const ground=tour.route.at(-1)
        const mark=el('reticle')
        if(ground){
          const point=tour.project(ground,0)
          mark.hidden=false;mark.style.left=point.x+'px';mark.style.top=point.y+'px'
        }else mark.hidden=true
      }
      walked+=distance(before,tour.eye)
      if(walked>.637){walked=0;sound.cue('step')}
      if(crank.active&&(!fx.paying||shop.due||reduced.matches))turn(dt)
      const activity=fx.active,settled=fx.settled
      if(activity||dirty){
        fx.update(dt,reduced.matches)
        if(fx.settled!==settled)refresh()
        if(stationAction&&!fx.busy)finishStation()
        if(elapsed&&elapsed<160&&!recording){
          cost=cost*.935+elapsed*.065
          if(++samples>76){
            const next=clamp(quality+(cost>26?-.096:cost<18?.053:0),.69,1)
            if(Math.abs(next-quality)>.009){quality=next;stage.resize(quality)}
            samples=0
          }
        }
        cabinets.update(camera,shop,fx.door,fx.plunger)
        renderer.info.reset()
        renderer.render(scene,camera)
        dirty=false
      }
    }
    sound.update(true);schedule()
  }
  btn('action').onclick=mainAction
  for(const id of ['insert','take','device','paper'])btn(id).onclick=mainAction
  btn('refund').onclick=btn('push').onclick=refund
  btn('book').onclick=()=>{if(!locked())uiSheet.book()}
  btn('poster').onclick=btn('product').onclick=()=>{if(shop.machine&&!locked())uiSheet.lineup(shop.machine.line)}
  btn('wallet').onclick=()=>{if(!locked())uiSheet.wallet()}
  btn('back').onclick=exit
  btn('help').onclick=uiSheet.guide
  function playToy(wrong=false){
    if(!active()||!display.control||display.closed||display.opening)return
    const cue=display.toggle(wrong)
    if(cue)sound.cue(cue)
    refresh()
  }
  btn('light').onclick=()=>playToy()
  btn('wrong').onclick=()=>playToy(true)
  btn('pause').onclick=btn('resume').onclick=pause
  btn('full').onclick=async()=>{
    try{
      if(document.fullscreenElement)await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    }catch{say('이 환경에서는 전체 화면을 사용할 수 없습니다.')}
  }
  const dial=btn('turn')
  // Take the rendered centre once per event. This also tracks zoom, resize and
  // edge machines whose camera position has been clamped by the store wall.
  function bearing(e:PointerEvent){
    const b=dial.getBoundingClientRect()
    const x=e.clientX-b.left-b.width/2,y=e.clientY-b.top-b.height/2
    return Math.hypot(x,y)<b.width*.115?NaN:Math.atan2(y,x)
  }
  dial.addEventListener('pointerdown',e=>{
    if(!active()||locked()||spinId>=0||e.button!==0)return
    dial.setPointerCapture(e.pointerId);spinId=e.pointerId
    originX=e.clientX;originY=e.clientY
    angle=bearing(e);center=Number.isNaN(angle)
    moved=high=dragged=0
    if(shop.due)wind()
  })
  dial.addEventListener('pointermove',e=>{
    if(e.pointerId!==spinId||!active()||locked()||shop.due)return
    moved=Math.max(moved,Math.hypot(e.clientX-originX,e.clientY-originY))
    if(moved<5)return
    const a=bearing(e)
    if(center){
      // A grip right on the spindle has no polar direction. Pulling horizontally
      // along the bar lets a small touch screen advance it without tracing a circle.
      dragged=(e.clientX-originX)/(dial.clientWidth*2.4)
    }else if(Number.isFinite(angle)&&Number.isFinite(a)){
      dragged+=arc(a-angle)/tau
    }
    angle=a
    if(dragged>high){
      const step=dragged-high
      high=dragged;wind(()=>crank.push(step))
    }
  })
  dial.addEventListener('pointerup',e=>{
    if(e.pointerId!==spinId)return
    spinId=-1
    if(!shop.due&&moved<5)wind()
    else if(high)wind(()=>crank.release())
    else if(!shop.due)wind(()=>crank.blocked())
  })
  dial.addEventListener('lostpointercapture',e=>{if(e.pointerId===spinId)spinId=-1})
  dial.onclick=e=>{if(!e.detail&&spinId<0)wind()}
  window.addEventListener('wheel',e=>{
    if(e.ctrlKey||e.metaKey||mode!=='focus'||!active()||!shop.machine||shop.wallet.pending)return
    e.preventDefault()
    const delta=Math.abs(e.deltaY)>=Math.abs(e.deltaX)?e.deltaY:e.deltaX
    if(delta)wind(()=>crank.wheel(delta,e.deltaMode))
  },{passive:false})
  const stick=btn('stick')
  function updateStick(e:PointerEvent){
    if(e.pointerId!==stickId)return
    const b=stick.getBoundingClientRect(),dx=e.clientX-b.left-b.width/2,dy=e.clientY-b.top-b.height/2
    const len=Math.hypot(dx,dy),k=clamp((len-5)/31,0,1)/Math.max(1,len)
    stickX=dx*k;stickY=-dy*k
    stick.firstElementChild!.setAttribute('style','transform:translate('+stickX*24+'px,'+(-stickY*24)+'px)')
  }
  stick.onpointerdown=e=>{
    if(!active()||!walking()||stickId>=0)return
    stickId=e.pointerId;stick.setPointerCapture(stickId);updateStick(e)
  }
  stick.onpointermove=updateStick
  stick.onlostpointercapture=()=>{stickId=-1;stickX=stickY=0;stick.firstElementChild!.removeAttribute('style')}
  canvas.onpointerdown=e=>{
    if(!active()||tour.approach||e.button!==0)return
    canvas.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,travel:0})
    if(pointers.size>1)for(const p of pointers.values())p.travel=100
    tour.route=[]
  }
  canvas.onpointermove=e=>{
    if(!active())return
    const p=pointers.get(e.pointerId)
    if(!p){
      if(e.pointerType==='mouse'&&walking()){
        const hit=tour.pick(e.clientX,e.clientY)
        canvas.style.cursor=hit.target||hit.sample!==undefined?'pointer':hit.point?'crosshair':'grab'
      }
      return
    }
    const dx=e.clientX-p.x,dy=e.clientY-p.y
    p.travel+=Math.hypot(dx,dy)
    if(pointers.size===2&&display.prize){
      const other=[...pointers.values()].find(q=>q!==p)!
      const old=Math.hypot(p.x-other.x,p.y-other.y)
      if(old>8)display.enlarge(Math.hypot(e.clientX-other.x,e.clientY-other.y)/old)
    }else if(pointers.size===1&&p.travel>4){
      if(display.prize)display.rotate(dx*.01,dy*.01)
      else if(walking()){
        tour.look(dx*.0041,dy*.0036);tour.move(0,0,false,0,true)
      }
    }
    p.x=e.clientX;p.y=e.clientY;dirty=true
  }
  canvas.onpointerup=e=>{
    const p=pointers.get(e.pointerId)
    pointers.delete(e.pointerId)
    if(!p||p.travel>7||!active()||tour.approach)return
    if(display.prize){
      if(display.closed)mainAction()
      else if(!display.opening&&display.control){
        const hit=display.hit(e.clientX,e.clientY)
        if(hit)playToy(hit==='wrong')
      }
      return
    }
    if(walking()){
      const hit=tour.pick(e.clientX,e.clientY)
      if(hit.target)go(hit.target)
      else if(hit.sample!==undefined){uiSheet.lineup(hit.sample)}
      else if(hit.point){
        tour.route=route(tour.eye,hit.point)
        dirty=true
      }else say('기계를 누르거나 바닥을 눌러 이동하세요')
    }else if(shop.machine&&!locked()){
      const t=tour.pick(e.clientX,e.clientY).target
      if(t&&t!==shop.machine)go(t)
    }
  }
  canvas.onlostpointercapture=e=>{pointers.delete(e.pointerId)}
  canvas.onpointerleave=()=>{canvas.style.cursor=''}
  canvas.onwheel=e=>{
    if(!active()||e.ctrlKey)return
    if(display.prize){e.preventDefault();display.enlarge(Math.exp(-e.deltaY*.0015));dirty=true}
  }
  window.addEventListener('keydown',e=>{
    if(e.metaKey||e.ctrlKey||e.altKey||uiSheet.modal.open||e.defaultPrevented)return
    const code=e.code
    if(e.repeat&&!(display.prize&&code.startsWith('Arrow')))return
    if(code==='KeyP'){pause();return}
    if(code==='Slash'||code==='F1'){e.preventDefault();uiSheet.guide();return}
    if(code==='Escape'){
      if(paused)pause()
      else if(!walking())exit()
      else if(tour.route.length)cancel()
      else pause()
      return
    }
    if(!active()||tour.approach)return
    if(code==='KeyE'||(code==='Space'||code==='Enter')&&!(e.target instanceof HTMLButtonElement)){e.preventDefault();mainAction();return}
    if(display.prize){
      if(code==='KeyF')playToy()
      if(code.startsWith('Arrow')){
        e.preventDefault()
        display.rotate(code==='ArrowRight'?.116:code==='ArrowLeft'?-.116:0,code==='ArrowUp'?-.116:code==='ArrowDown'?.116:0);dirty=true
      }
      if(code==='Equal'||code==='Minus'){display.enlarge(code==='Equal'?1.08:.92);dirty=true}
      return
    }
    if(locked())return
    if(code==='KeyC')uiSheet.book()
    if(code==='KeyM')uiSheet.wallet()
    if(code==='KeyR')refund()
    if(shop.machine&&code.startsWith('Arrow')){
      e.preventDefault()
      shift(code==='ArrowRight'?1:code==='ArrowLeft'?-1:0,code==='ArrowUp'?1:code==='ArrowDown'?-1:0)
    }
  })
  window.addEventListener('resize',()=>{
    stage.resize(quality);tour.resize()
    if(display.prize)display.capture()
    refresh();sync()
  })
  window.addEventListener('blur',cancel)
  // Photograph the active view even when animation is idle or paused.
  canvas.addEventListener('ww-redraw',()=>{
    if(display.prize)display.redraw()
    else renderer.render(scene,camera)
  })
  for(const event of ['study-visibility','visibilitychange'])document.addEventListener(event,sync)
  reduced.addEventListener('change',sync)
  window.addEventListener('pagehide',e=>{
    away=true;sync()
    if(e.persisted)return
    display.hide();save.stop();stage.env.dispose();stage.floor.dispose();dispose(scene);renderer.dispose();releaseSheets()
  })
  window.addEventListener('pageshow',()=>{away=false;sync()})
  if(shop.wallet.pending){
    const m=machines[shop.wallet.pending.machine]
    tour.go(m,true);tour.advance(0);fx.aim(m);fx.drop(shop.wallet.pending.shell,true)
    say('아직 열지 않은 캡슐이 있습니다.')
  }else if(new URLSearchParams(location.search).get('view')==='exchange'){
    go(fixtures[3],true);tour.advance(0)
  }
  recording=new URLSearchParams(location.search).has('preview')
  refresh();loop(performance.now())
  visible('loading',false);visible('controls',true)
  document.documentElement.dataset.ready='true'
  if(import.meta.hot)import.meta.hot.dispose(()=>{away=true;sync();renderer.dispose();releaseSheets()})
}
async function init(){
  try{
    if(new URLSearchParams(location.search).get('renderer')==='recording'){recorded();return}
    if(!canvas.getContext('webgl2',{antialias:true,powerPreference:'high-performance'}))throw Error('WebGL 2 unavailable')
    start(await build(canvas,shop))
  }catch(error){
    console.warn('Could not load the live shop.',error)
    recorded()
  }
}
function recorded(){
  const loading=el('loading'),video=el<HTMLVideoElement>('walk')
  loading.innerHTML='<strong>가챠 요코초 · 녹화 영상</strong><span>실시간으로 조작하려면 WebGL 2가 필요합니다.</span><button>실시간 매장 열기</button>'
  document.documentElement.dataset.wwMode='recording'
  document.body.dataset.wwMode='recording'
  loading.querySelector('button')!.before(video)
  video.hidden=false;video.preload='auto'
  video.onerror=()=>{video.hidden=true;loading.querySelector('strong')!.textContent='매장을 불러오지 못했습니다'}
  if(!reduced.matches)void video.play().catch(()=>{video.controls=true})
  loading.querySelector('button')!.onclick=()=>{
    const address=new URL(location.href)
    address.searchParams.delete('renderer')
    location.replace(address)
  }
}
void init()
