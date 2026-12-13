// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {MathUtils, Raycaster, Vector2, Vector3} from 'three'
import {FISH} from '../vendor/fish/fish-kit.js'
import {Water} from './water'
import {initial,catalog,label,type Swimmer} from './stock'
import {decor,decorNames,type Item} from './garden'
import {icon} from './icons'

const get=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T
const status=get('status'),panel=get('panel'),tabs=get('tabs'),controls=get('tank-controls'),watch=get('watch')
const modes=['fish','rock','leaf','sand','light','look'] as const
const titles=['물고기','돌과 유목','수초','모래','환경','관찰']
let dismiss=0
function message(text:string){
  status.hidden=false
  status.textContent=text
  clearTimeout(dismiss)
  dismiss=window.setTimeout(()=>status.hidden=true,2600)
}
function thumb(i:number){
  return `<span class="thumb" style="background-position:${i%10/9*100}% ${Math.floor(i/10)*5}%"></span>`
}
function button(id:string,key:Parameters<typeof icon>[0],name?:string){
  const b=get(id)
  b.innerHTML=icon(key)
  b.title=name??b.getAttribute('aria-label')!
  b.setAttribute('aria-label',b.title)
}
function setting(name:string,min:number,max:number,value:number,unit:string,update:(v:number)=>void){
  const row=document.createElement('label')
  row.className='setting'
  row.innerHTML=`<span>${name}</span><input type="range" min="${min}" max="${max}" value="${Math.round(value)}"><output></output>`
  const input=row.querySelector('input')!,output=row.querySelector('output')!
  output.value=input.value+unit
  input.oninput=()=>{output.value=input.value+unit;update(input.valueAsNumber)}
  panel.append(row)
}
async function boot(){
  const app=new Water()
  const {renderer,school,garden}=app
  const canvas=renderer.domElement
  canvas.setAttribute('aria-label','열대어 수조. 물고기를 선택하면 따라갑니다.')
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault()
    fail('그래픽 연결이 끊겼습니다.')
  })
  await Promise.all([garden.setup(),...Object.entries(initial).map(([id,n])=>school.add(id,n,true))])
  school.settle(garden.floor)
  let mode=-1,selected:Item|undefined
  const marker=document.createElement('span')
  marker.id='marker'
  marker.hidden=true
  controls.append(marker)
  let last=performance.now()
  let scheduled:number|undefined
  let countsChanged:(()=>void)|undefined
  const suspended=()=>document.hidden || !!document.querySelector('#ww-guide[open]')
  function redraw(){
    if(scheduled===undefined && !suspended())scheduled=requestAnimationFrame(frame)
  }
  function invalidate(){
    redraw()
    renderer.shadowMap.needsUpdate=true
  }
  function frame(now:number){
    scheduled=undefined
    if(suspended())return
    const dt=Math.max(0,Math.min(.065,(now-last)/1000))
    last=now
    app.render(dt,app.paused)
    if(selected){
      const v=projected.copy(selected.model.position)
      v.y+=selected.size.y*selected.scale*.42
      v.project(app.camera)
      marker.style.transform='translate('+((v.x+1)*innerWidth*.5)+'px,'+((1-v.y)*innerHeight*.5)+'px)'
    }
    if(!app.paused)redraw()
  }
  app.render(0,true)
  if(!app.paused)redraw()
  controls.hidden=false
  status.hidden=true
  setTimeout(()=>get('hint').style.opacity='0',5500)
  function pause(){
    button('pause',app.paused?'play':'pause',app.paused?'재생':'일시 정지')
  }
  pause()
  get('pause').onclick=()=>{app.paused=!app.paused;pause();last=performance.now();redraw()}
  button('hide','hide')
  get('hide').onclick=()=>{controls.hidden=true;message('화면을 누르면 메뉴가 돌아옵니다')}
  button('full','full')
  get('full').hidden=!document.fullscreenEnabled
  get('full').onclick=async()=>{
    try {
      if(document.fullscreenElement)await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    }catch{message('이 브라우저에서는 전체 화면을 열 수 없습니다.')}
  }
  document.onfullscreenchange=()=>button('full',document.fullscreenElement?'shrink':'full',document.fullscreenElement?'전체 화면 종료':'전체 화면')
  function exitPanel(){
    mode=-1
    selected=undefined
    marker.hidden=true
    app.editing=false
    countsChanged=undefined
    redraw()
    panel.hidden=true
    get('hint').hidden=true
    for(const tab of tabs.children)tab.setAttribute('aria-pressed','false')
  }
  function follow(s?:Swimmer){
    exitPanel()
    app.reset()
    app.focus=s
    watch.hidden=!s
    tabs.hidden=!!s
    if(s)get('species').textContent=label(s.fish.info.id)
    redraw()
  }
  function switchFish(direction:number){
    const pool=school.members
    if(!pool.length){message('먼저 물고기를 추가하세요.');return}
    const i=app.focus?pool.indexOf(app.focus):-1
    follow(i<0?pool.find(s=>s.fish.length>.07 && Math.abs(s.point.x)<.35 && s.point.z>0)??pool[0]:
      pool[(i+direction+pool.length)%pool.length])
  }
  button('previous','previous')
  button('next','next')
  get('previous').onclick=()=>switchFish(-1)
  get('next').onclick=()=>switchFish(1)
  get('reset').onclick=get('back').onclick=()=>follow()
  function heading(title:string,extra=''){
    panel.innerHTML=`<div class="row"><h2>${title}</h2>${extra}<button class="close" aria-label="닫기">${icon('close')}</button></div>`
    panel.querySelector('button.close')!.addEventListener('click',exitPanel)
    panel.scrollTop=0
  }
  function fishList(){
    heading('물고기','<input type="search" id="query" autocomplete="off" placeholder="이름 검색" aria-label="물고기 이름 검색">')
    const query=get<HTMLInputElement>('query')
    const grid=document.createElement('div')
    grid.className='grid'
    panel.append(grid)
    const counts=new Map<string,number>()
    const update=()=>{
      counts.clear()
      for(const s of school.members)counts.set(s.fish.info.id,(counts.get(s.fish.info.id)??0)+1)
      panel.querySelector('h2')!.textContent='물고기 · '+school.members.length+'마리'
      for(const node of grid.querySelectorAll<HTMLElement>('.card')){
        const n=counts.get(node.dataset.id!)??0
        node.querySelector('output')!.value=String(n)
        node.querySelector<HTMLButtonElement>('.minus')!.disabled=!n
      }
    }
    const render=()=>{
      grid.replaceChildren()
      const search=query.value.trim().toLowerCase()
      for(const f of catalog){
        const id=f.id,name=label(id)
        if(![name,f.id,f.en,f.ja].some(s=>s.toLowerCase().includes(search)))continue
        const item=document.createElement('div')
        item.className='card'
        item.dataset.id=id
        item.innerHTML=`<button title="${f.en}" aria-label="${name} 추가">${thumb(FISH.indexOf(f))}${name}</button>
          <div class="qty"><button class="minus" aria-label="${name} 한 마리 빼기">−</button><output></output><button aria-label="${name} 한 마리 추가">+</button></div>`
        item.onclick=async e=>{
          const b=(e.target as Element).closest('button')
          if(!b || b.disabled)return
          if(b.classList.contains('minus')){
            const s=school.members.find(s=>s.fish.info.id===id)
            if(s)school.remove(s)
          }else{
            b.disabled=true
            try{await school.add(id,1)}
            catch(error){message(error instanceof RangeError?'최대 160마리까지 넣을 수 있습니다.':name+' 모델을 읽을 수 없습니다.')}
            finally{b.disabled=false}
          }
          redraw()
          countsChanged?.()
        }
        grid.append(item)
      }
      if(!grid.children.length)grid.innerHTML='<p class="empty">검색 결과가 없습니다.</p>'
      grid.scrollTop=0
      update()
    }
    countsChanged=update
    query.oninput=render
    render()
  }
  function edit(item:Item){
    selected=item
    marker.hidden=false
    redraw()
    const model=item.model
    heading(decorNames[decor.indexOf(item.id)],'<button class="action" id="list">목록</button><button class="action" id="remove">삭제</button>')
    const position=()=>{garden.position(item,model.position.x,model.position.z,item.scale,model.userData.angle);garden.contact();invalidate()}
    setting('크기',25,175,item.scale*100,'%',v=>{item.scale=v/100;position()})
    setting('회전',-180,180,(MathUtils.radToDeg(model.userData.angle)+540)%360-180,'°',v=>{model.userData.angle=MathUtils.degToRad(v);position()})
    setting('깊이',-28,28,model.position.z*100,'㎝',v=>{model.position.z=v/100;position()})
    panel.insertAdjacentHTML('beforeend','<p>수조에서 드래그해 위치를 바꿀 수 있습니다.</p>')
    get('list').onclick=()=>open(mode)
    get('remove').onclick=()=>{garden.remove(item);invalidate();open(mode)}
  }
  let request=0
  function objectList(index:number){
    heading(titles[index])
    const grid=document.createElement('div')
    grid.className='grid'
    panel.append(grid)
    decor.forEach((id,i)=>{
      if((i<12?1:i<25?2:3)!==index)return
      const card=document.createElement('div')
      card.className='card'
      card.innerHTML=`<button>${thumb(180+i)}${decorNames[i]}</button>`
      const b=card.querySelector('button')!
      if(index===3)b.setAttribute('aria-pressed',String(id===garden.sand))
      b.onclick=async()=>{
        const ticket=++request
        b.disabled=true
        try{
          if(index===3){
            await garden.setSand(id,()=>ticket===request)
            if(grid.isConnected && ticket===request)objectList(index)
          }else{
            const item=await garden.place(id,app.pan.x,0,i===0?.55:1)
            garden.contact()
            if(grid.isConnected && ticket===request)edit(item)
          }
          invalidate()
        }catch{message('장식 모델을 불러오지 못했습니다.')}
        finally{b.disabled=false}
      }
      grid.append(card)
    })
    if(index!==3)panel.insertAdjacentHTML('beforeend','<p>목록에서 추가하거나 수조 안의 장식을 눌러 편집하세요.</p>')
  }
  function environment(){
    heading('수조 환경')
    const row=document.createElement('div')
    row.className='row'
    panel.append(row)
    const colors=['#19498b','#128077','#ae7239','#282c71']
    ;['푸른 물','청록빛','노을','달빛'].forEach((name,i)=>{
      const b=document.createElement('button')
      b.className='swatch'
      b.setAttribute('aria-pressed',String(i===app.mood))
      b.innerHTML=`<i style="background:linear-gradient(155deg,${colors[i]},#050914)"></i>${name}`
      b.onclick=()=>{
        app.setMood(i)
        for(const c of row.children)c.setAttribute('aria-pressed',String(c===b))
        redraw()
      }
      row.append(b)
    })
    setting('밝기',30,200,app.uniforms.intensity.value*100,'%',v=>{app.uniforms.intensity.value=v/100;redraw()})
    setting('유영 속도',20,200,app.speed*100,'%',v=>app.speed=v/100)
    setting('물살',0,150,app.flow.value*100,'%',v=>{app.flow.value=v/100;redraw()})
    setting('기포',0,100,app.bubbles.geometry.drawRange.count/3.4,'%',v=>{app.bubbles.geometry.setDrawRange(0,Math.round(v*3.4));redraw()})
    setting('부유물',0,100,app.particles.geometry.drawRange.count/21,'%',v=>{app.particles.geometry.setDrawRange(0,v*21);redraw()})
  }
  app.particles.geometry.setDrawRange(0,2100)
  function open(index:number){
    exitPanel()
    if(index===5){switchFish(1);return}
    mode=index
    app.editing=index>=1 && index<=3
    if(app.editing)app.zoom=1
    panel.hidden=false
    tabs.children[index].setAttribute('aria-pressed','true')
    if(index===0)fishList()
    else if(index===4)environment()
    else objectList(index)
  }
  modes.forEach((m,i)=>{
    const b=document.createElement('button')
    b.innerHTML=icon(m)+titles[i]
    b.setAttribute('aria-pressed','false')
    b.onclick=()=>mode===i?exitPanel():open(i)
    tabs.append(b)
  })
  const contacts=new Map<number,Vector2>()
  const origin=new Vector2()
  const ray=new Raycaster()
  const cursor=new Vector2()
  const projected=new Vector3()
  let moved=false
  function point(x:number,y:number){
    cursor.set(2*x/innerWidth-1,1-2*y/innerHeight)
    ray.setFromCamera(cursor,app.camera)
  }
  function pickFish(x:number,y:number) {
    let nearest:Swimmer|undefined,best=1
    for(const s of school.members){
      projected.copy(s.point).project(app.camera)
      const pixels=innerHeight/(app.uniforms.spread.value*(app.camera.position.z-s.point.z))
      const radius=s.fish.length*pixels
      const dx=(projected.x+1)*innerWidth/2-x,dy=(1-projected.y)*innerHeight/2-y
      const score=(dx/Math.max(20,radius*.5))**2+(dy/Math.max(19,radius*.24))**2
      if(score<best){nearest=s;best=score}
    }
    return nearest
  }
  function tap(x:number,y:number) {
    if(controls.hidden){controls.hidden=false;status.hidden=true;return}
    if(mode===1||mode===2){
      point(x,y)
      const items=garden.items.filter(i=>(decor.indexOf(i.id)<12)===(mode===1))
      const hit=ray.intersectObjects(items.map(i=>i.model),true)[0]
      let node=hit?.object
      while(node && node.parent && node.parent!==garden.group)node=node.parent
      const item=items.find(i=>i.model===node)
      if(item){edit(item);return}
    }
    if(mode!==-1){exitPanel();return}
    const s=pickFish(x,y)
    if(s || app.focus)follow(s===app.focus?undefined:s)
    else if(app.zoom!==1 || app.pan.lengthSq())follow()
  }
  function zoom(scale:number){
    if(app.focus)follow()
    app.zoom=MathUtils.clamp(app.zoom*scale,1,4.5)
    redraw()
  }
  canvas.onwheel=e=>{
    e.preventDefault()
    zoom(Math.exp(-e.deltaY*.0015))
  }
  canvas.onpointerdown=e=>{
    if(e.button!==0)return
    canvas.setPointerCapture(e.pointerId)
    contacts.set(e.pointerId,new Vector2(e.clientX,e.clientY))
    moved=contacts.size>1
    origin.set(e.clientX,e.clientY)
  }
  canvas.onpointermove=e=>{
    const prev=contacts.get(e.pointerId)
    if(!prev)return
    const p=new Vector2(e.clientX,e.clientY)
    if(!moved && origin.distanceTo(p)<6)return
    moved=true
    if(contacts.size===2){
      const other=[...contacts.values()].find(v=>v!==prev)!
      zoom(p.distanceTo(other)/Math.max(1,prev.distanceTo(other)))
    }else if(contacts.size===1 && selected && !controls.hidden){
      const item=selected
      const {position,userData}=item.model
      const dx=(p.x-prev.x)*app.uniforms.spread.value*(app.camera.position.z-position.z)/innerHeight
      const dz=(p.y-prev.y)*.85/innerHeight
      garden.position(item,MathUtils.clamp(position.x+dx,-.79,.79),MathUtils.clamp(position.z+dz,-.28,.28),item.scale,userData.angle)
      garden.contact()
      const row=panel.querySelector('.setting:last-of-type')
      if(row){
        const v=Math.round(position.z*100)
        row.querySelector('input')!.value=String(v)
        row.querySelector('output')!.value=v+'㎝'
      }
      invalidate()
    }else if(contacts.size===1&&!app.focus){
      const factor=1.4*app.uniforms.spread.value/innerHeight
      const maxX=Math.max(.06,.77-.65*app.camera.aspect*app.uniforms.spread.value)
      app.pan.x=MathUtils.clamp(app.pan.x-(p.x-prev.x)*factor,-maxX,maxX)
      app.pan.y=MathUtils.clamp(app.pan.y+(p.y-prev.y)*factor,-.12,.17)
      redraw()
    }
    prev.copy(p)
  }
  canvas.onpointerup=e=>{
    if(contacts.delete(e.pointerId) && !moved && !contacts.size && Math.hypot(e.clientX-origin.x,e.clientY-origin.y)<6)tap(e.clientX,e.clientY)
  }
  canvas.onlostpointercapture=canvas.onpointercancel=e=>{contacts.delete(e.pointerId)}
  window.onblur=()=>contacts.clear()
  window.onresize=()=>{contacts.clear();app.resize();redraw()}
  document.addEventListener('visibilitychange',resume)
  document.addEventListener('study-visibility',resume)
  function resume(){
    contacts.clear()
    if(scheduled!==undefined)cancelAnimationFrame(scheduled)
    scheduled=undefined
    last=performance.now()
    redraw()
  }
  window.onkeydown=e=>{
    if(e.key==='Escape'){
      controls.hidden=false
      if(mode!==-1)exitPanel()
      else follow()
      return
    }
    if(e.target instanceof HTMLInputElement || e.metaKey || e.ctrlKey || e.altKey)return
    if(e.code==='Space' && !(e.target instanceof HTMLButtonElement)){
      e.preventDefault()
      get('pause').click()
    }
    if(e.key==='ArrowLeft')switchFish(-1)
    if(e.key==='ArrowRight')switchFish(1)
    if(e.key.toLowerCase()==='r')follow()
    if(e.key==='+'||e.key==='=')zoom(1.2)
    if(e.key==='-')zoom(1/1.2)
  }
}
function fail(text:string){
  status.hidden=false
  clearTimeout(dismiss)
  status.textContent=text
  const retry=document.createElement('button')
  retry.textContent='다시 시도'
  retry.className='action'
  retry.onclick=()=>location.reload()
  status.append(retry)
}
boot().catch(error=>{
  console.error(error)
  fail('수조를 열 수 없습니다. WebGL 2 지원 여부와 모델 파일을 확인하세요.')
})
