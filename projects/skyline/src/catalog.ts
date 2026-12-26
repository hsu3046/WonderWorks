// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {atlas,find,metres,presets,sceneOrder,type Landmark} from './atlas'
import {get,icon,pad} from './icons'
import {asset} from './files'
import type {World} from './world'
import assets from '../tools/models.json'

const safe=(str:string)=>str.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const link=(url:string,text:string)=>'<a href="'+safe(url)+'" target="_blank" rel="noopener noreferrer">'+safe(text)+icon('external')+'</a>'
const plate=(id:string)=>'<img src="'+asset('plates/'+id+'.png')+'" alt="" width="40" height="60" decoding="async">'
const shelf=get<HTMLDialogElement>('shelf'),guide=get<HTMLDialogElement>('guide')
const apply=get<HTMLButtonElement>('apply'),list=get('models-list'),sets=get('sets-list')
const ccby='https://creativecommons.org/licenses/by/4.0/'
const instructions=`
  <h3>사막 위의 건축 도감</h3>
  <p>건축물 스무 곳을 같은 지면에 세웠습니다. 건물을 누르면 한 곳을 자세히 볼 수 있습니다. 높이 비교를 켜면 눈금과 이름표가 나타납니다. 건축물 선택에서 비교할 대상을 바꾸거나 추천 장면을 골라 보세요.</p>
  <h4>어디부터 재나요?</h4>
  <p>지면에서 안테나와 첨탑을 포함한 최고점까지 잽니다. 조각상은 받침대를 포함하며, 산과 언덕의 고도는 제외합니다. 건축 높이와 최고점이 다른 건물은 두 높이를 구분해 표시합니다.</p>
  <p>높이 비교는 정면 직교 투영으로 원근을 없앱니다. 건물 간격은 화면에 맞게 바뀝니다. 두 곳을 고르고 높이 비교를 켠 다음 높이 차이를 누르면 두 꼭대기를 같은 배율로 확대합니다. 다시 누르면 두 건물 전체가 보입니다. 높이 차이는 원자료의 표시값을 기준으로 계산합니다.</p>
  <h4>눈높이에서 걷기</h4>
  <p>눈높이를 누르면 모래 위 1.65m 높이에서 봅니다. 드래그로 주위를 둘러보고, 휠이나 두 손가락 벌리기로 앞뒤로 이동하세요. 두 손가락을 함께 움직이거나 Shift를 누르고 드래그하면 옆으로도 이동합니다. W, A, S, D 키를 길게 누르면 걸음이 빨라집니다. 이동 범위는 건물과 광장 바깥입니다.</p>
  <p>아래 건물 이름을 누르면 다른 건물 앞으로 이동할 수 있습니다. 꼭대기 버튼을 누르면 같은 자리에서 위를 올려다봅니다. 눈높이를 다시 누르거나 Esc를 누르면 이전 화면으로 돌아갑니다.</p>
  <h4>밤하늘 둘러보기</h4>
  <p>달 아이콘을 눌러 밤으로 바꾸세요. 왼쪽 하늘에 나란히 빛나는 별 세 개가 오리온의 허리띠입니다. 화면을 돌리며 하늘의 다른 부분도 살펴보세요.</p>
  <h4>시점 조작</h4>
  <dl class="keys">
   <dt>회전</dt><dd>드래그 · 방향키</dd>
   <dt>화면 이동</dt><dd>두 손가락 · Shift + 드래그 · 우클릭 드래그</dd>
   <dt>확대와 축소</dt><dd>휠 · 두 손가락 벌리기 · + / −</dd>
   <dt>시점 초기화</dt><dd>두 번 누르기 · R</dd>
   <dt>자동 회전과 정지</dt><dd>Space</dd>
   <dt>눈높이</dt><dd>G · 이동 W A S D · 꼭대기 T</dd>
   <dt>높이 비교</dt><dd>C</dd>
   <dt>비교 중 이름표</dt><dd>L</dd>
   <dt>별자리 선 보기 · 밤</dt><dd>S · 눈높이에서는 Shift + S</dd>
   <dt>화면 정리</dt><dd>H</dd>
   <dt>선택 목록</dt><dd>B</dd>
   <dt>이전과 다음</dt><dd>[ / ]</dd>
   <dt>돌아가기</dt><dd>Esc</dd>
  </dl>
  <p>높이 비교 중에는 드래그로 화면을 이동합니다. 자동 회전을 누르면 자유 시점으로 돌아갑니다. 카메라 버튼은 조작 도구를 제외한 장면을 PNG로 저장합니다.</p>
  <button class="text-link" id="save-frame">현재 장면 저장 ${icon('camera')}</button>`
const credits=`
  <h3>모형과 기록</h3>
  <p>각 모델은 공개된 높이에 맞춰 조정했습니다. 외벽과 구조 부재는 일부 추정했습니다. 광장과 저층부는 실제 출입구와 평면을 참고해 사막 장면에 맞게 재구성했습니다. 건물 배치와 밤 조명도 이 작품을 위해 연출했습니다. 설계나 구조 검증에 쓰는 측량 데이터와는 정밀도가 다릅니다.</p>
  <p>공개 3D 모델 14개는 ${link('https://huggingface.co/datasets/allenai/objaverse','Objaverse 1.0')}을 통해 확보했습니다. 아래 원작자들의 모델은 ${link(ccby,'CC BY 4.0')}에 따라 축 설정, 형태와 크기 보정, 재질 변경, 배경 분리와 압축 등을 거쳤습니다. CN 타워 원작자 표기에는 Canada를 포함합니다.</p>
  <p>메카 시계탑은 Tripo MCP에서 생성해 공식 자료로 보정했습니다. 나머지 다섯 곳은 구조 자료와 사진을 바탕으로 직접 모델링했습니다.</p>
  <div class="source-list">${atlas.map(b=>{
    const record=assets.find(a=>a.id===b.id)
    return '<article><b>'+b.name+'</b><div>'+b.method+'</div>'+link(b.ref,'제원과 기록')+(record?link(record.url,record.author+' · 원본 3D'):'')+'</article>'
  }).join('')}</div>
  <p>대피라미드의 203개 석층은 ${link('https://www.cheops-pyramide.ch/khufu-pyramid/stonecourses-pyramid.html','플린더스 페트리의 층별 두께 기록')}을 반영했습니다. 돌의 경계와 마모, 북쪽 입구의 세부 형태는 추정해 복원했습니다.</p>
  <p>별 5,044개와 별자리 88개의 선은 ${link('https://github.com/ofrohn/d3-celestial/tree/master/data','Olaf Frohn의 d3-celestial')}에 수록된 별 목록과 연결선을 사용했습니다. ${link('https://svs.gsfc.nasa.gov/4851/','은하수')}와 ${link('https://svs.gsfc.nasa.gov/4720/','달 표면')}은 NASA의 지도를 사용했습니다. 별은 북위 25.2도에서 본 한 시점에 고정했고 초승달의 크기와 위치는 구도에 맞췄습니다.</p>
  <p>Poly Haven의 표면 자료를 사용했습니다. Charlotte Baglioni의 ${link('https://polyhaven.com/a/sand_03','Sand 03')}, ${link('https://polyhaven.com/a/granite_tile','Granite Tile')}, ${link('https://polyhaven.com/a/concrete_pavement_02','Concrete Pavement 02')}와 Rob Tuytel의 ${link('https://polyhaven.com/a/concrete','Concrete')}, ${link('https://polyhaven.com/a/sandstone_blocks_08','Sandstone Blocks 08')}입니다.</p>
  <p>금속과 유리에는 ambientCG의 ${link('https://ambientcg.com/view?id=Metal011','Metal 011')}, Surface Imperfections ${link('https://ambientcg.com/view?id=SurfaceImperfections001','001')}과 ${link('https://ambientcg.com/view?id=SurfaceImperfections010','010')}을 썼습니다. 두 자료실 모두 CC0으로 제공합니다.</p>
  <p>데이터베이스는 ${link('https://opendatacommons.org/licenses/by/1-0/','ODC-By 1.0')}으로 공개된 Objaverse 1.0에서 발췌했습니다. 프로그램 코드는 ${link('https://www.gnu.org/licenses/gpl-3.0.html','GNU GPL v3')}를 따릅니다. 외부 모델과 라이브러리에는 각 제공자의 조건이 적용됩니다.</p>
  <p>© 2026 ${link('https://www.aib.vote','AIB Inc.')}</p>`

export class Catalog{
  private draft=new Set<string>()
  private stops=false
  private populated=false
  constructor(private w:World){
    for(const dialog of [shelf,guide]){
      dialog.querySelector('button.close')!.addEventListener('click',()=>dialog.close())
      dialog.onclick=e=>{if(e.target===dialog)dialog.close()}
      dialog.onclose=()=>{w.freeze=false;w.wake()}
    }
    get('select').onclick=()=>this.open()
    get('help').onclick=()=>this.help()
    get('models-tab').onclick=()=>this.tab(false)
    get('sets-tab').onclick=()=>this.tab(true)
    get('select-all').onclick=()=>{this.draft=new Set(atlas.map(b=>b.id));this.sync()}
    get('clear').onclick=()=>{this.draft.clear();this.sync()}
    apply.onclick=()=>{
      if(!this.draft.size)return
      shelf.close()
      const chosen=atlas.filter(b=>this.draft.has(b.id)).map(b=>b.id)
      const match=presets.findIndex(p=>p.ids.join()===chosen.join())
      void w.select(chosen,match)
    }
  }
  get active(){return shelf.open||guide.open}
  private populate(){
    if(this.populated)return
    this.populated=true
    list.innerHTML=atlas.map((b,i)=>
      '<button class="place" data-model="'+b.id+'"><small>'+pad(i+1)+'</small>'+plate(b.id)+
      '<span><b>'+b.name+'</b><small>'+b.city+' · '+b.country+'</small></span><span class="metres">'+metres(b.height)+'<small> m</small></span><i>'+icon('check')+'</i></button>'
    ).join('')
    list.querySelectorAll<HTMLButtonElement>('button').forEach(el=>el.onclick=()=>{
      const id=el.dataset.model!
      if(this.stops){
        shelf.close()
        this.w.freeze=false
        if(this.w.rig.street.stop?.meta.id===id)this.w.home()
        else this.w.inspect(id)
        return
      }
      if(this.draft.has(id))this.draft.delete(id)
      else this.draft.add(id)
      this.sync()
    })
    sets.innerHTML=sceneOrder.map((i,rank)=>{
      const p=presets[i]
      const summary=p.ids.length>6?'건축물 20곳 전체':p.ids.map(id=>find(id).name).join(' · ')
      return '<button class="set" data-index="'+i+'"><small>'+pad(rank+1)+'</small><span><b>'+p.title+'</b><small>'+summary+'</small></span><span class="chart" aria-hidden="true">'+p.ids.map(id=>'<i style="height:'+Math.max(6,find(id).height/8.298)+'%"></i>').join('')+'</span>'+icon('next')+'</button>'
    }).join('')
    sets.querySelectorAll<HTMLButtonElement>('button').forEach(el=>el.onclick=()=>{
      const i=Number(el.dataset.index)
      shelf.close()
      void this.w.select(presets[i].ids,i)
    })
  }
  private sync(){
    list.querySelectorAll('button').forEach(el=>el.setAttribute('aria-pressed',String(this.draft.has(el.dataset.model!))))
    sets.querySelectorAll('button').forEach(el=>el.setAttribute('aria-current',String(Number(el.dataset.index)===this.w.sceneIndex)))
    const n=this.draft.size
    apply.textContent=n===0?'건축물을 선택하세요':n===1?'한 곳 자세히 보기':n+'곳 함께 보기'
    apply.disabled=n===0
  }
  private tab(scene:boolean){
    list.hidden=scene;sets.hidden=!scene
    get('model-actions').hidden=scene;get('shelf-foot').hidden=scene
    get('models-tab').setAttribute('aria-pressed',String(!scene))
    get('sets-tab').setAttribute('aria-pressed',String(scene))
  }
  open(scene=false,stops=false){
    if(this.w.busy||this.active)return
    this.w.rig.street.release()
    this.populate();this.tab(scene)
    this.stops=stops
    const stop=this.w.rig.street.stop
    get('shelf-title').textContent=stops?'눈높이 위치 선택':'건축 도감'
    shelf.querySelector<HTMLElement>('.tabs')!.hidden=stops
    if(stops){get('model-actions').hidden=true;get('shelf-foot').hidden=true}
    for(const el of list.querySelectorAll<HTMLButtonElement>('[data-model]'))
      el.hidden=stops&&!this.w.ids.includes(el.dataset.model!)
    this.draft=new Set(stops&&stop?[stop.meta.id]:this.w.ids);this.sync()
    this.w.freeze=true;shelf.showModal()
    const visible=scene?sets:list
    visible.scrollTop=0
    if(stops)list.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'center'})
  }
  help(b?:Landmark){
    if(this.w.busy||this.active)return
    this.w.rig.street.release()
    this.w.freeze=true
    get('guide-title').textContent=b?b.name:'사용법과 출처'
    get('help-text').innerHTML=b?this.entry(b):instructions+credits
    if(!b)get('save-frame').onclick=()=>this.w.capture()
    get('help-text').querySelectorAll<HTMLButtonElement>('button[data-detail]').forEach(el=>{
      el.onclick=()=>{guide.close();this.w.home(Number(el.dataset.detail))}
    })
    guide.showModal()
    get('help-text').scrollTop=0
  }
  private entry(b:Landmark){
    const file=assets.find(a=>a.id===b.id)
    const links=file?'<p>'+link(file.url,file.name+' · '+file.author)+' · '+link(ccby,'CC BY 4.0')+'</p>':''
    return `<div class="record">${plate(b.id)}
    <div><p>${b.en}</p><h3>${metres(b.height)} m</h3><p>${b.city} · ${b.country}</p></div></div>
    <p>${b.detail}</p>
    <h4>높이별로 보기</h4>
    <div class="record-levels">${([[b.height,'최고점'],...b.levels.slice().reverse(),[0,'지면']] as [number,string][]).map(([h,caption])=>
       '<button data-detail="'+h+'"><span>'+caption+'</span> '+metres(h)+' m '+icon('next')+'</button>').join('')}</div>
    <h4>제작 자료</h4><p>${b.method}</p><p>${link(b.ref,'제원과 기록 보기')}</p>${links}
    <p>안테나와 받침대를 포함한 최고점을 기준으로 배치했습니다. 외관과 세부 구조는 공개 자료의 범위에서 복원했습니다.</p>`
  }
}
