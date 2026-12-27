// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {views,type Camera,type View} from './camera'
import {guideKeys,guideLabels,type Guides} from './markers'
import {programme,type Music} from './music'
import {asset} from './skyline/files'
import {glyphs,icon,type Icon} from './icons'
import {chart,csv,cursorTime,outcome,mass,energy,quantities,download} from './measure'
import {colours,gravities,heights,objects,speeds,type Body,type Setup,type Trial} from './physics'

export function byId<T extends HTMLElement=HTMLElement>(id:string){return document.getElementById(id) as T}
export const button=(id:string)=>byId<HTMLButtonElement>(id)
export const sheet=()=>byId<HTMLDialogElement>('sheet')
const viewLabels=['전경','종루','따라가기','지상','광장']
const viewsLong=['전경','종루 꼭대기에서 내려다보기','물체 따라가기','지상에서 걷기 · 드래그로 시선 변경 · 다시 눌러 원위치','광장']
const viewSuffix=['','에서 아래로','','에서 위로','']
const positions=['종루','꼭대기 회랑','5단 회랑','3단 회랑','첫 회랑']
const format=(v:number)=>Number(v.toFixed(2)).toString()
const pressed=(b:Element,value:boolean)=>b.setAttribute('aria-pressed',String(value))
const mark=(body:Body)=>`<img alt="" draggable="false" src="${asset('items/'+body.id+'.webp')}">`
const speak=(text:string)=>{byId('announcement').textContent=text}
const put=(el:Element,value:string)=>{if(el.textContent!==value)el.textContent=value}
const progress=(input:HTMLInputElement,t:number,limit:number)=>{
  input.value=String(t)
  input.style.setProperty('--progress',100*t/limit+'%')
  input.setAttribute('aria-valuetext',t.toFixed(3)+'초')
}

let messageTimer=0
export function message(text:string){
  const el=byId('toast')
  put(el,text);el.classList.add('seen')
  clearTimeout(messageTimer)
  messageTimer=window.setTimeout(()=>el.classList.remove('seen'),2300)
}

type Hosts={guides:Guides,music:Music,wake:()=>void,place:()=>void,photo:()=>void,hold:(held:boolean)=>void}
export class Desk {
  private trial:Trial
  private rig:Camera
  private host:Hosts
  private rows:{height:HTMLElement,speed:HTMLElement,card:HTMLElement}[]=[]
  private state=''
  private slider=byId<HTMLInputElement>('timeline')
  private dialog=sheet()
  private page=byId('content')
  private lastTime=-1
  private tracked=-2
  private visitedGround=false
  private introducedLens=false
  private introducedStone=false
  constructor(trial:Trial,rig:Camera,host:Hosts){
    this.trial=trial;this.rig=rig;this.host=host
    glyphs()
    byId('views').innerHTML=views.map((id,i)=>id==='follow'||id==='sky'?'':`<button id="view-${id}" title="${viewsLong[i]} (${i+1})" aria-label="${viewsLong[i]} (${i+1})">${icon(id)}<span>${viewLabels[i]}${viewSuffix[i]?`<span class="view-long">${viewSuffix[i]}</span><span class="view-short">${id==='top'?' ↓':' ↑'}</span>`:''}</span></button>`).join('')
    const closeMenu=()=>{if(this.dialog.open)this.dialog.close()}
    views.forEach(id=>button('view-'+id).onclick=()=>{closeMenu();this.command(id)})
    button('more').onclick=button('back').onclick=()=>this.open('more','실험 도구','')
    button('play').onclick=()=>this.command('Space')
    button('reset').onclick=()=>this.command('KeyR')
    button('guide').onclick=()=>this.guide()
    button('view-follow').onclick=()=>this.targets()
    button('display').onclick=()=>this.display()
    button('guides').onclick=()=>this.command('KeyG')
    button('playlist').onclick=()=>this.playlist()
    button('music').onclick=()=>host.music.toggle()
    host.music.change=()=>this.updateMusic()
    button('hide').onclick=button('restore').onclick=()=>{closeMenu();this.command('KeyH')}
    button('photo').onclick=()=>{closeMenu();host.photo()}
    button('vacuum').onclick=()=>{if(trial.setup.air)this.change({air:false})}
    button('air').onclick=()=>{
      if(trial.setup.air)return
      this.change({air:true})
      if(!this.introducedLens&&rig.subject<0&&trial.setup.bodies.some(b=>b.id==='feather')){
        message('목록에서 깃털을 누르면 확대해서 따라갑니다')
        this.introducedLens=true
      }
    }
    button('rate').onclick=()=>this.rate()
    button('settings').onclick=()=>this.settings()
    button('graph').onclick=button('measure').onclick=()=>this.graph()
    button('choose').onclick=()=>this.picker()
    button('close').onclick=()=>this.dialog.close()
    this.slider.oninput=()=>{
      trial.seek(cursorTime(this.slider.valueAsNumber,trial.run,trial.run.stop))
      this.sync()
    }
    this.dialog.addEventListener('close',()=>{
      if(this.dialog.open)return
      host.hold(false)
      this.page.replaceChildren()
      this.sync()
    })
    this.dialog.addEventListener('click',e=>{
      if(e.target===this.dialog&&this.dialog.open){
        const box=this.dialog.getBoundingClientRect()
        if(e.clientX<box.left||e.clientY<box.top||e.clientX>box.right||e.clientY>box.bottom)this.dialog.close()
      }
    })
    button('sound').addEventListener('click',()=>{
      const sound=button('sound')
      if(sound.title.includes('unavailable')){message('이 브라우저에서는 효과음을 재생할 수 없습니다.');return}
      message(sound.getAttribute('aria-pressed')==='true'?'효과음 켜짐':'효과음 꺼짐')
      host.wake()
    })
    this.configure()
  }
  command(code:string){
    const {rig,trial}=this
    if(code==='Space')trial.toggle()
    else if(code==='KeyR')trial.reset()
    else if(code==='KeyV')rig.select(rig.view==='top'?'ground':'top')
    else if(code==='KeyF')rig.lock(trial.setup.bodies.findIndex(b=>b.id==='feather'))
    else if(code==='Escape'&&!rig.clean){
      rig.cancelInput()
      if(rig.subject>=0)rig.unfocus()
    }
    else if(code==='KeyM')button('sound').click()
    else if(code==='KeyB'){
      button('music').click()
      const {music}=this.host
      message(music.enabled?music.track.author+' · '+music.track.title:'배경음악 꺼짐')
    }
    else if(code==='KeyL')button('light').click()
    else if(code==='KeyI')this.guide()
    else if(code==='KeyG'){
      this.host.guides.toggle()
      this.updateGuides()
    }else if(code==='KeyH'||(code==='Escape'&&rig.clean)){
      rig.clean=!rig.clean
      document.body.classList.toggle('clean',rig.clean)
      button('restore').hidden=!rig.clean
      if(!rig.clean)window.dispatchEvent(new Event('resize'))
      if(rig.clean)byId('world').focus({preventScroll:true})
    }else if(views.includes(code as View)){
      rig.select(code as View)
    }
    this.sync()
  }
  track(index:number){
    this.rig.lock(index)
    this.sync()
  }
  follow(body:Body){
    const i=this.trial.setup.bodies.indexOf(body)
    if(i<0)return
    this.rig.select('follow',false,i)
    this.sync()
  }
  private change(next:Partial<Setup>){
    const focus=this.trial.setup.bodies[this.rig.focus]
    this.trial.configure(next)
    this.rig.focus=focus?this.trial.setup.bodies.indexOf(focus):-1
    this.host.place()
    this.configure()
  }
  private configure(){
    const {trial}=this
    const {setup,run}=trial
    const gravity=gravities.find(entry=>entry.g===setup.g)!
    put(byId('altitude'),format(setup.height)+' m')
    put(byId('planet'),gravity.name)
    document.querySelectorAll('.conditions').forEach(el=>put(el,'· '+format(setup.height)+' m · '+gravity.name))
    button('settings').setAttribute('aria-label',`높이 ${setup.height}미터, ${gravity.name} 중력. 조건 바꾸기`)
    pressed(button('air'),setup.air)
    pressed(button('vacuum'),!setup.air)
    this.slider.max=String(run.stop)
    byId('events').innerHTML=run.tracks.map((t,i)=>`<b style="left:${100*t.duration/run.stop}%;background:${colours[i]}"></b>`).join('')
    byId('roster').innerHTML=setup.bodies.map((b,i)=>`
      <button id="item-${b.id}" class="reading" style="--ink:${colours[i]}" title="${b.name} 확대 추적 · 다시 눌러 해제${b.id==='feather'?' (F)':''}">
        <span class="spot"></span>${mark(b)}
        <span class="label"><b>${b.name}</b><small>${mass(b.kg)}</small></span>
        <span class="height"></span><span class="speed"></span>
      </button>`).join('')
    button('choose').setAttribute('aria-label','낙하 물체 선택. 현재 '+setup.bodies.map(b=>b.name+' '+mass(b.kg)).join(', '))
    this.rows=setup.bodies.map((b,i)=>{
      const card=button('item-'+b.id)
      if(b.id==='feather')card.setAttribute('aria-keyshortcuts','F')
      card.onclick=()=>this.track(i)
      return {card,height:card.querySelector<HTMLElement>('.height')!,speed:card.querySelector<HTMLElement>('.speed')!}
    })
    this.tracked=-2
    this.state=''
    this.lastTime=-1
    this.sync()
  }
  private sync(){
    const {rig}=this
    put(byId('hint'),rig.view==='top'?'종루 꼭대기 · V로 지상 시점 전환':rig.grounded?'WASD로 이동 · 드래그로 시선 변경':'드래그로 회전 · 휠로 확대')
    views.forEach(v=>pressed(button('view-'+v),rig.view===v))
    byId('walkPad').hidden=!rig.grounded
    if(rig.grounded&&!rig.clean&&!this.visitedGround){
      this.visitedGround=true
      message(matchMedia('(pointer:coarse)').matches?'발자국을 끌어 걷기 · 화면을 밀어 둘러보기':'WASD로 걷기 · 드래그로 둘러보기')
    }
    put(byId('rateValue'),this.trial.speed+'×')
    button('rate').setAttribute('aria-label','재생 속도 '+this.trial.speed+'배. 변경하기')
    this.paint()
    this.host.wake()
  }
  paint(){
    const {trial}=this
    const {run,time,state}=trial
    if(this.tracked!==this.rig.subject){
      this.tracked=this.rig.subject
      if(this.rig.focus>=0){
        if(trial.setup.bodies[this.tracked]?.id==='feather')this.introducedLens=true
        byId('toast').classList.remove('seen')
      }
      this.rows.forEach(({card},i)=>{
        card.classList.toggle('selected',this.tracked===i)
        pressed(card,this.tracked===i)
      })
    }
    if(this.state!==state||byId('result').hidden===trial.landed){
      const labels:Record<typeof state,[Icon,string]>={
        ready:['play',run.tracks.length===1?'놓기':'동시에 놓기'],
        running:['pause','일시 정지'],paused:['play','계속하기'],done:['reset','다시 놓기'],
      }
      const [symbol,label]=labels[state]
      button('play').innerHTML=icon(symbol)+'<span>'+label+'</span>'
      byId('result').hidden=!trial.landed
      if(trial.landed){
        const {title,note}=outcome(trial)
        put(byId('measure').querySelector('strong')!,title)
        put(byId('measure').querySelector('span')!,note)
        speak(title+'. '+note)
      }else speak(state==='running'?'낙하 중':state==='paused'?time.toFixed(3)+'초에서 일시 정지':'실험 준비 완료')
      document.body.dataset.phase=state
      this.state=state
    }
    if(this.lastTime===time)return
    this.lastTime=time
    // Show the measured fall time and the subsequent motion separately,
    // reusing the same clock space rather than extending the control bar.
    put(byId('time'),trial.measured.toFixed(3))
    const after=byId('afterTime')
    after.hidden=time<=run.duration||trial.ended
    if(!after.hidden)put(after,'착지 후 '+(time-run.duration).toFixed(2)+' s')
    progress(this.slider,time,run.stop)
    this.slider.setAttribute('aria-label',time>run.duration?'착지 후 움직임 되감기':'실험 시간 이동')
    for(let i=0;i<run.tracks.length;i++){
      const track=run.tracks[i],at=track.at(time),row=this.rows[i]
      const h=at.landed?track.duration.toFixed(3)+' s':at.height.toFixed(2)+' m'
      const v=(at.landed?track.impact:at.speed).toFixed(2)+' m/s'
      put(row.height,h);put(row.speed,v)
      row.card.classList.toggle('landed',at.landed)
      row.card.setAttribute('aria-label',[track.body.name,mass(track.body.kg),at.landed?'착지 '+h:'남은 높이 '+h,
        at.landed?'충돌 직전 '+v:'속력 '+v,'확대 추적'].join(', '))
    }
  }
  private open(id:string,title:string,body:string){
    const nested=this.dialog.open&&this.dialog.dataset.page==='more'&&id!=='more'
    button('back').hidden=!nested
    byId('menu').hidden=id!=='more'
    this.page.hidden=id==='more'
    this.dialog.dataset.page=id
    put(byId('sheetTitle'),title)
    this.page.innerHTML=body
    this.host.hold(true)
    if(!this.dialog.open)this.dialog.showModal()
    else button(nested?'back':'close').focus({preventScroll:true})
    this.dialog.scrollTop=0
  }
  private updateMusic(){
    const {music}=this.host
    pressed(button('music'),music.enabled)
    put(byId('musicState'),music.error?'재생 오류':music.waiting?'준비됨':music.enabled?music.track.author:'꺼짐')
    if(this.dialog.open&&this.dialog.dataset.page==='playlist'){
      programme.forEach((_,i)=>{
        const playing=music.enabled&&!music.waiting&&music.index===i
        const row=button('track-'+i)
        pressed(row,playing)
        row.querySelector('i')!.innerHTML=icon(playing?'pause':'play')
      })
      put(byId('programmeInfo'),music.error||'네 곡을 한 번씩 무작위 순서로 재생합니다.')
    }else if(music.error)message(music.error)
  }
  private playlist(){
    const {music}=this.host
    this.open('playlist','배경음악',`
      <p id="programmeInfo" role="status"></p>
      <div class="programme">${programme.map((t,i)=>`
        <button id="track-${i}"><i></i><span>${t.title}<small>${t.author} · ${t.no}</small></span><time>${t.duration}</time></button>`).join('')}
      </div>
      <label class="volume">음량<input type="range" id="volume" min="0" max="100" aria-label="배경음악 음량"><output for="volume" id="level"></output></label>`)
    programme.forEach((_,i)=>button('track-'+i).onclick=()=>music.choose(i))
    const volume=byId<HTMLInputElement>('volume')
    const showLevel=()=>{
      volume.value=String(music.volume)
      volume.style.setProperty('--progress',music.volume+'%')
      volume.setAttribute('aria-valuetext',music.volume+'%')
      put(byId('level'),music.volume+'%')
    }
    volume.oninput=()=>{music.setVolume(volume.valueAsNumber);showLevel()}
    showLevel()
    this.updateMusic()
  }
  private updateGuides(){
    const {guides}=this.host
    pressed(button('guides'),guides.enabled)
    put(byId('guideState'),guides.all?'켜짐':guides.enabled?'일부 켜짐':'꺼짐')
    byId('hint').hidden=!guides.enabled
    byId('world').classList.remove('inspect')
    this.host.wake()
  }
  private display(){
    const {guides}=this.host
    this.open('display','낙하 가이드',`
      <p class="intro">물체는 실제 크기로 보입니다. 필요한 표시만 켜 보세요.</p>
      <div class="menu-list option-list">${guideKeys.map(key=>`<button id="show-${key}" aria-pressed="${guides.flags[key]}">${guideLabels[key]}<span class="switch"></span></button>`).join('')}</div>`)
    for(const key of guideKeys){
      const control=button('show-'+key)
      control.onclick=()=>{
        guides.flags[key]=!guides.flags[key]
        pressed(control,guides.flags[key])
        this.updateGuides()
      }
    }
  }
  private targets(){
    const {rig,trial}=this
    const active=(i:number)=>rig.view==='follow'&&rig.focus===i
    this.open('follow','따라가기',`
      <div class="menu-list option-list">
        <button id="follow-all" aria-pressed="${active(-1)}">${icon('follow')}함께 보기${icon('tick')}</button>
        ${trial.setup.bodies.map((b,i)=>`<button id="follow-${b.id}" aria-pressed="${active(i)}">${mark(b)}${b.name}<small>${mass(b.kg)}</small>${icon('tick')}</button>`).join('')}
      </div>`)
    button('follow-all').onclick=()=>{this.dialog.close();this.command('follow')}
    for(const b of trial.setup.bodies)button('follow-'+b.id).onclick=()=>{this.dialog.close();this.follow(b)}
  }
  private picker(){
    const selected=Array.from(this.trial.setup.bodies)
    this.open('picker','낙하할 물체',`
      <p class="intro">1개에서 4개까지 고르세요. 고른 순서대로 색이 정해집니다.</p>
      <div id="specimens">${objects.map(b=>`<button id="pick-${b.id}">${mark(b)}<span class="badge"></span>
        <strong>${b.name}</strong><small>${mass(b.kg)}<span>${b.id==='feather'||b.id==='paper'?'길이 ':'Ø '}${b.diameter>=1?b.diameter+' m':Number((100*b.diameter).toFixed(1))+' cm'}</span></small></button>`).join('')}</div>
      <div class="quick"><span>비교 실험</span>
        <button id="pairSize">같은 지름</button><button id="impactSet">충돌 비교</button><button id="originals">기본 조합</button>
      </div>
      <div class="applyline"><span id="count" role="status"></span><button class="solid" id="apply">물체 적용</button></div>`)
    const refresh=()=>{
      for(const body of objects){
        const i=selected.indexOf(body),b=button('pick-'+body.id)
        pressed(b,i>=0)
        b.style.setProperty('--ink',i>=0?colours[i]:'#aeb9b6')
        const badge=b.querySelector('.badge')!
        badge.textContent=i<0?'':String(i+1)
        b.disabled=i<0&&selected.length>=4
      }
      button('apply').disabled=!selected.length
      put(byId('count'),selected.length===0?'물체를 골라 주세요':selected.length+'개 선택'+(selected.length>=4?' · 최대 4개':''))
    }
    objects.forEach(body=>button('pick-'+body.id).onclick=()=>{
      const i=selected.indexOf(body)
      if(i>=0)selected.splice(i,1)
      else if(selected.length<4)selected.push(body)
      refresh()
    })
    const set=(...ids:number[])=>{selected.splice(0,selected.length,...ids.map(i=>objects[i]));refresh()}
    button('pairSize').onclick=()=>set(0,1)
    button('impactSet').onclick=()=>set(0,1,7)
    button('originals').onclick=()=>set(0,1,2)
    button('apply').onclick=()=>{
      const old=this.trial.setup.bodies
      if(selected.length!==old.length||selected.some((b,i)=>b!==old[i]))this.change({bodies:selected})
      this.dialog.close()
      if(!this.introducedStone&&this.rig.subject<0&&selected.some(b=>b.id==='marble')){
        message('대리석 공을 누르면 충돌을 가까이서 볼 수 있어요')
        this.introducedStone=true
      }
    }
    refresh()
  }
  private settings(){
    let {height,g}=this.trial.setup
    this.open('settings','낙하 조건',`
      <h3>출발 높이</h3>
      <div class="heights">${heights.map((h,i)=>`<button id="level-${i}"><small>${positions[i]}</small><strong>${h} m</strong></button>`).join('')}</div>
      <h3>중력 가속도</h3>
      <div class="gravities">${gravities.map((p,i)=>`<button id="gravity-${i}"><strong>${p.name}</strong><small>${p.g.toFixed(2)} m/s²</small></button>`).join('')}</div>
      <p class="tip">중력만 바뀝니다. ‘공기 중’을 고르면 어느 중력에서든 공기 밀도는 1.225 kg/m³로 같습니다.</p>
      <div class="applyline"><span>조건을 바꾸면 처음으로 돌아갑니다.</span><button class="solid" id="apply">조건 적용</button></div>`)
    const refresh=()=>{
      heights.forEach((h,i)=>pressed(button('level-'+i),height===h))
      gravities.forEach((p,i)=>pressed(button('gravity-'+i),g===p.g))
    }
    heights.forEach((h,i)=>button('level-'+i).onclick=()=>{height=h;refresh()})
    gravities.forEach((p,i)=>button('gravity-'+i).onclick=()=>{g=p.g;refresh()})
    button('apply').onclick=()=>{
      const old=this.trial.setup
      if(old.height!==height||old.g!==g)this.change({height,g})
      this.dialog.close()
    }
    refresh()
  }
  private rate(){
    this.open('rate','재생 속도',`<p class="intro">천천히 관찰해도 측정 시간은 달라지지 않습니다.</p>
      <div class="rates">${speeds.map((s,i)=>`<button id="rate-${i}" aria-pressed="${s===this.trial.speed}">${s}×</button>`).join('')}</div>`)
    speeds.forEach((s,i)=>button('rate-'+i).onclick=()=>{this.trial.speed=s;this.dialog.close();this.sync()})
  }
  private graph(){
    const {trial}=this
    const {setup,run}=trial
    let probe=trial.measured
    this.open('graph',trial.landed?'낙하 결과':'낙하 예측',`
      <p class="intro">${setup.height} m &nbsp; · &nbsp; ${setup.air?'공기 중':'진공'} &nbsp; · &nbsp; g = ${setup.g} m/s²<br>처음 바닥에 닿을 때까지 측정합니다.</p>
      <div class="choice quantities">${quantities.map((q,i)=>`<button id="q-${i}">${q}</button>`).join('')}</div>
      <div id="plot"></div>
      <div id="probe"><input type="range" min="0" max="${run.duration}" step="any" aria-label="그래프에서 시간 선택" id="cursor"><output id="seconds" for="cursor"></output></div>
      <table class="measurements"><thead><tr><th>물체</th><th id="quantity"></th><th>낙하 시간</th><th>충돌 직전<br>속력 · 에너지</th></tr></thead>
      <tbody>${run.tracks.map((t,i)=>`<tr><td><b style="--ink:${colours[i]}" class="spot"></b>${t.body.name}</td><td id="v-${i}"></td><td class="arrival"><button id="arrival-${i}" title="이 순간에 비교" aria-label="${t.body.name}의 착지 시각 ${t.duration.toFixed(3)}초에서 비교">${t.duration.toFixed(3)} s</button></td><td>${t.impact.toFixed(2)} m/s<small id="energy-${i}">${energy(t)}</small></td></tr>`).join('')}</tbody></table>
      <p class="tip">${setup.air&&run.tracks.length>1?'표에서 낙하 시간을 누르면 그 순간의 값을 비교할 수 있습니다. ':''}${setup.air?'진공이라면 모든 물체가 '+run.vacuum.toFixed(3)+'초에 닿습니다.':
      '진공에서는 모든 물체의 가속도가 같습니다. '+(run.tracks.length>1?'여러 색이 한 선 위에 겹칩니다. ':'')+'낙하 시간은 √(2h/g)입니다.'}</p>
      <div class="applyline">
        <button id="csv">${icon('save')} CSV 저장</button><button id="jump" class="solid">이 시각으로 이동</button></div>`)
    const input=byId<HTMLInputElement>('cursor')
    const draw=(q:number)=>{
      quantities.forEach((_,i)=>pressed(button('q-'+i),i===q))
      const data=chart(trial,q)
      byId('plot').innerHTML=data.html
      put(byId('quantity'),quantities[q])
      const inspect=(t:number)=>{
        probe=cursorTime(t,run)
        const {lines,readings}=data.at(probe)
        progress(input,probe,run.duration)
        put(byId('seconds'),probe.toFixed(3)+' s')
        byId('probes').innerHTML=lines
        readings.forEach((v,i)=>{
          put(byId('v-'+i),v)
          pressed(button('arrival-'+i),probe===run.tracks[i].duration)
        })
      }
      inspect(probe)
      // Use each exact contact time. A rounded label alone can represent
      // a time just after landing, when velocity has already gone to zero.
      run.tracks.forEach((track,i)=>button('arrival-'+i).onclick=()=>inspect(track.duration))
      input.oninput=()=>inspect(input.valueAsNumber)
      const plot=byId('chart')
      const move=(e:PointerEvent)=>{
        const box=plot.getBoundingClientRect()
        inspect(run.duration*((e.clientX-box.left)/box.width*532-45)/465)
      }
      plot.onpointerdown=e=>{plot.setPointerCapture(e.pointerId);move(e)}
      plot.onpointermove=e=>{if(plot.hasPointerCapture(e.pointerId))move(e)}
    }
    quantities.forEach((_,i)=>button('q-'+i).onclick=()=>draw(i))
    draw(0)
    button('csv').onclick=()=>download(new Blob([csv(trial)],{type:'text/csv;charset=utf-8'}),'pisa-'+(setup.air?'air':'vacuum')+'.csv')
    button('jump').onclick=()=>{trial.seek(probe);this.dialog.close();this.sync()}
  }
  private guide(){
    this.open('guide','실험 안내',`
      <section class="notes">
      <h3>어느 쪽이 먼저 닿을까요?</h3>
      <p>지름 24 cm인 쇠공과 나무공, 깃털을 같은 높이에서 놓아 보세요. 진공에서 한 번, 공기 중에서 한 번 해 보면 차이가 보입니다.</p>
      <h3>어떤 공이 돌바닥을 깨뜨릴까요?</h3>
      <p>연필을 누르고 ‘충돌 비교’를 고르면 지름 2 m인 대리석 공이 함께 떨어집니다. 전경에서 물체 이름을 눌러 가까이 따라가 보세요. 그래프에서 충돌 직전의 운동 에너지(½mv²)를 비교할 수 있습니다.</p>
      <p>충돌할 때 잃은 에너지와 짧은 접촉 동안 지면에 가한 압력이 충분히 크면 금이 가고 돌조각이 튑니다. 균열은 가상 석판을 이용한 예시입니다. 시간을 되돌리면 깨지기 전의 모습도 볼 수 있습니다.</p>
      <h3>위에서 볼까요, 아래에서 볼까요?</h3>
      <p>2를 누르면 종루 난간에서 내려다봅니다. 4를 누르면 광장에 선 사람의 눈높이 1.65 m에서 올려다봅니다. 처음에는 시선이 낙하를 따라갑니다. 화면을 끌면 직접 둘러볼 수 있어요. V로 두 시점을 번갈아 보세요.</p>
      <h3>광장에서 걷기</h3>
      <p>지상에서 발자국을 끌거나 WASD로 이동하세요. 땅을 한 번 누르면 그쪽으로 걷습니다. 다른 손으로 화면을 끌어 걷는 중에도 주위를 둘러볼 수 있어요. 다시 ‘지상’을 누르면 처음 위치와 시선으로 돌아옵니다.</p>
      <h3>가까이서 관찰하기</h3>
      <p>목록의 깃털을 누르거나 F를 눌러 보세요. 종루와 지상에서는 지금 서 있는 곳에서 망원으로, 전경에서는 바로 곁에서 따라갑니다. 다시 누르면 풀립니다. 공기 중에서 깃털만 한동안 떠 있으면 기본 시점이 천천히 확대됩니다. 직접 시점을 움직이거나 기기에서 동작 줄이기를 켜면 자동 확대를 멈춥니다.</p>
      <p>연필을 누르면 조합을 바꿀 수 있습니다. 더보기(⋯)의 ‘따라가기’에서 ‘함께 보기’를 고르면 모두 한 화면에 들어옵니다. ‘낙하 가이드’ 스위치로 확대 표시, 경로, 잔상, 착지 원을 한 번에 켜거나 항목 이름을 눌러 하나씩 고를 수 있습니다.</p>
      <h3>착지하고 나면</h3>
      <p>진공에서도 충격은 바닥에 전달됩니다. 소리를 전달할 공기가 없으므로, 이 실험에서는 바닥 센서가 감지할 만한 진동을 짧은 저음으로 바꿔 들려줍니다. 공기 중에서는 바람 소리와 재질마다 다른 충돌음도 들을 수 있습니다.</p>
      <p>공은 재질에 따라 튀고 구르며, 깃털과 종이는 바닥에 닿은 모서리부터 가라앉습니다. 물체마다 처음 닿은 시간과 충돌 직전 속력이 남습니다. 마지막 물체가 닿으면 초시계가 멈추고 시간 막대는 모두 멈출 때까지 움직입니다. 막대를 끌어 반동을 다시 볼 수 있습니다. 그래프에서 쇠공의 낙하 시간을 누르면 쇠공이 바닥에 닿을 때 다른 물체가 어디에 있는지 비교할 수 있습니다.</p>
      <dl>
      <dt>회전 · 확대</dt><dd>드래그나 방향키 · 휠 또는 두 손가락</dd>
      <dt>지상 이동</dt><dd>WASD · Shift로 빠르게 · 두 손가락 이동</dd>
      <dt>깃털 추적 · 해제</dt><dd>F · Esc로 해제</dd>
      <dt>카메라</dt><dd>1–5로 전환 · 같은 시점으로 복원</dd>
      <dt>재생 · 처음으로</dt><dd>Space · R</dd>
      <dt>낙하 가이드</dt><dd>G로 전체 켜기 · 끄기</dd>
      <dt>배경음악</dt><dd>B로 켜기 · 끄기, 더보기에서 곡과 음량 선택</dd>
      <dt>효과음 · 아침 햇살</dt><dd>M · L</dd>
      <dt>도구 숨김 · 안내</dt><dd>H · I</dd></dl>
      <p>준비 상태에서 도구를 숨기면 장치가 사라져 광장만 둘러볼 수 있습니다. 더보기에서 ‘사진 저장’을 선택하면 현재 구도를 PNG로 저장합니다.</p>
      <h3>무엇을 계산하나요?</h3>
      <p>모든 물체는 정지 상태에서 출발합니다. 물체 바닥에서 지면까지의 거리를 사용하며 처음 닿는 순간에 측정을 마칩니다. 진공에서는 a = g, 공기 중에서는 아래 방향을 양으로 두고 a = g − ρCᴅAv²/(2m)을 풉니다. 공기 밀도 ρ, 항력 계수 Cᴅ, 유효 단면적 A는 일정하다고 가정합니다. 바람과 부력은 생략했습니다.</p>
      <details><summary>물체별 계산값</summary><table><thead><tr><th>물체</th><th>질량</th><th>A (cm²)</th><th>Cᴅ</th></tr></thead>
      <tbody>${objects.map(b=>`<tr><td>${b.name}</td><td>${mass(b.kg)}</td><td>${(b.area*1e4).toFixed(2)}</td><td>${b.cd}</td></tr>`).join('')}</tbody></table>
      <p>교실 실험을 위한 예시 값입니다. 깃털과 종이의 흔들림은 낙하 거리에 맞춰 표현합니다. 수직 항력은 평균 자세로 계산합니다. 반동에는 돌바닥 위 재질별 반발과 마찰의 예시값을 씁니다. 그래프와 CSV는 물체마다 첫 착지까지 기록합니다.</p></details>
      <h3>피사 대성당 광장</h3>
      <p>피사의 사탑 일화에서 착안한 가상 실험입니다. 갈릴레이가 이곳에서 직접 시연했는지는 확실하지 않습니다. 약 3.97° 기울어진 종탑과 광장은 사진과 치수를 바탕으로 재구성했습니다. 낙하 장치는 실험을 위해 덧붙였습니다.</p>
      <footer>Galileo’s Drop · Wonderworks<br>© 2026 AIB Inc. · www.aib.vote · GNU GPL v3</footer></section>`)
  }
}
