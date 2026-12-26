// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {WebGLRenderer,TextureLoader} from 'three'
import {compile} from '../runtime/quality'
import {atlas,presets,startScene} from './atlas'
import {Desert} from './desert'
import {distanceData} from './distance'
import {Dissolve} from './dissolve'
import {surfaces} from './finishes'
import {skyAssets} from './heavens'
import {Rig} from './camera'
import {asset} from './files'
import {Model} from './landmark'

type Hooks={
  loading:(message:string,progress:number)=>void
  ready:()=>void
  failed:(message:string,again:()=>void)=>void
  change:()=>void
  draw:()=>void
}
export class World {
  readonly rig=new Rig()
  private desert:Desert|null=null
  private renderer:WebGLRenderer
  private aborter=new AbortController()
  private cache=new Map<string,Promise<Model>>()
  private indices:Uint8Array|null=null
  private registered=0
  private streetBack:{focus:Model|null;detail:number|null;compare:boolean;peaks:boolean}|null=null
  private sequence=0
  private pending=0
  private previous=0
  private dissolve=new Dissolve()
  private phase=0
  private renderScale=1
  private cost=1/60
  private dropped=0
  private observer:ResizeObserver
  private away=false
  private closed=false
  private failedShader=false
  private compiled=false
  private selection:Model[]=[]
  visible:Model[]=[]
  focus:Model|null=null
  ids:string[]=[]
  sceneIndex=startScene
  playing=false
  peaks=false
  phaseIndex=1
  constellations=false
  busy=true
  freeze=false
  target:number|null=null
  width=0
  height=0

  constructor(readonly canvas:HTMLCanvasElement,private ui:Hooks){
    const context=canvas.getContext('webgl2',{antialias:true,alpha:false,powerPreference:'high-performance'})
    if(!context)throw Error('이 기기에서는 WebGL 2를 사용할 수 없습니다.')
    this.renderer=new WebGLRenderer({canvas,context,antialias:true})
    this.renderer.debug.onShaderError=(gl,_program,vert,frag)=>{
      this.failedShader=true
      console.error(gl.getShaderInfoLog(vert),gl.getShaderInfoLog(frag))
    }
    this.observer=new ResizeObserver(()=>this.resize())
    this.observer.observe(canvas)
    this.resize()
    const opts={signal:this.aborter.signal}
    document.addEventListener('visibilitychange',this.wake,opts)
    window.addEventListener('pageshow',()=>{this.away=false;this.wake()},opts)
    window.addEventListener('pagehide',e=>{this.away=true;if(!e.persisted)this.dispose()},opts)
    canvas.addEventListener('webglcontextlost',e=>{
      e.preventDefault()
      this.busy=true
      this.ui.failed('그래픽 연결이 끊겼습니다.',()=>location.reload())
    },opts)
    canvas.addEventListener('webglcontextrestored',()=>location.reload(),opts)
  }
  async start(){
    const params=new URLSearchParams(location.search)
    const index=Number(params.get('scene')||startScene)
    const selected=presets[index]?index:startScene
    this.phaseIndex=['0','1','2'].includes(params.get('light')??'')?Number(params.get('light')):1
    this.rig.surveyMode=params.get('view')==='compare'
    try{
      this.ui.loading('모래와 하늘을 준비하는 중',.04)
      const [sand,tiles,sky,indices]=await Promise.all([new TextureLoader().loadAsync(asset('sand.jpg')),surfaces(),skyAssets(),distanceData()])
      if(this.closed){sand.dispose();Object.values(tiles).forEach(t=>t.dispose());sky.dispose();return}
      this.indices=indices
      this.desert=new Desert(this.renderer,sand,tiles,sky)
      this.rig.street.floor=(x,z)=>this.desert!.surfaceAt(x,z)
      this.constellations=params.get('stars')==='1'
      this.desert.heavens.show(this.constellations)
      this.desert.climate(this.phaseIndex)
      await this.select(presets[selected].ids,selected,params.get('focus')??'',params.get('view')==='street')
    }catch(e){
      console.error(e)
      this.ui.failed('사막 장면을 준비할 수 없습니다.',()=>location.reload())
    }
  }
  private resolution(){
    const max=matchMedia('(pointer:coarse)').matches?2100000:3950000
    const quality=Math.min(Math.max(1.34,devicePixelRatio),2,Math.sqrt(max/(this.width*this.height)))
    this.renderer.setDrawingBufferSize(this.width,this.height,quality*this.renderScale)
  }
  private resize(){
    const w=Math.max(1,this.canvas.clientWidth),h=Math.max(1,this.canvas.clientHeight)
    if(w===this.width&&h===this.height)return
    this.width=w;this.height=h;this.rig.resize(w,h)
    this.resolution()
    // Preserve a named observation height (including zero) across rotation.
    if(this.visible.length)this.layout(true,this.playing?null:this.target)
  }
  private fetchModel(id:string){
    const record=atlas.find(a=>a.id===id)!
    if(!this.cache.has(id)){
      const model=new Model(record,this.desert!)
      this.cache.set(id,model.load(this.aborter.signal).then(ready=>{
        if(!this.closed&&this.indices){
          this.desert!.distances.register(ready,this.indices)
          if(++this.registered===atlas.length)this.indices=null
        }
        return ready
      }).catch(e=>{
        model.dispose()
        this.cache.delete(id)
        throw e
      }))
    }
    return this.cache.get(id)!
  }
  async select(ids:string[],index=-1,single='',street=this.rig.street.active){
    if(!this.desert||this.closed)return
    if(this.dissolve.moving)this.dissolve.finish(this.desert,this.phaseIndex)
    const list=atlas.filter(item=>ids.includes(item.id)).map(b=>b.id)
    if(!list.length)return
    this.exitPeaks()
    this.busy=true;this.playing=false
    const token=++this.sequence
    const initial=this.selection.length===0
    let loaded=0,tail=0
    this.ui.loading('건축물 불러오는 중',.08)
    const models:Model[]=[]
    const worker=async()=>{
      while(tail<list.length&&token===this.sequence&&!this.closed){
        const i=tail++
        const model=await this.fetchModel(list[i])
        if(this.closed||token!==this.sequence)return
        models[i]=model
        loaded++
        this.ui.loading(model.meta.name+'  ·  '+loaded+' / '+list.length,.08+.77*loaded/list.length)
      }
    }
    try{
      await Promise.all(Array.from({length:Math.min(3,list.length)},worker))
      if(this.closed||token!==this.sequence)return
      const last=this.rig.street.stop
      this.rig.street.leave();this.streetBack=null
      this.selection=models;this.ids=list;this.sceneIndex=index
      this.focus=models.find(b=>b.meta.id===single)??(list.length===1?models[0]:null)
      this.target=null
      if(street){
        const stop=this.focus??models.find(m=>m===last)??models.find(m=>m.meta.id==='lotte')??models[0]
        this.beginStreet(stop,true)
      }else this.layout(true)
      if(!this.compiled){
        this.ui.loading('빛과 그림자를 계산하는 중',.91)
        await compile(this.renderer,this.desert.scene,this.rig.current)
        if(this.closed||token!==this.sequence)return
        this.compiled=true
      }
      this.busy=false
      this.rig.advance(0,false)
      this.desert.draw(this.rig.current,this.phase)
      if(this.failedShader)throw Error('WebGL shader')
      this.ui.draw()
      this.ui.ready()
      if(this.rig.moving||this.dissolve.moving)this.wake()
    }catch(e){
      if(this.closed||token!==this.sequence)return
      this.sequence++
      console.error(e)
      this.busy=true
      this.ui.failed(this.failedShader?'이 기기의 그래픽 처리에 문제가 있습니다.':'건축물 파일을 열 수 없습니다. 연결을 확인해 주세요.',
        ()=>{if(initial||this.failedShader)location.reload();else void this.select(list,index,single,street)})
    }
  }
  private layout(instant:boolean,detail:number|null=null){
    this.dissolve.invalidate()
    const d=this.desert!
    for(const b of this.visible)b.group.removeFromParent()
    this.visible=this.focus?[this.focus]:this.selection
    for(const b of this.visible)d.scene.add(b.group)
    const before=this.rig.street.stop?.origin.value
    const {feet,center,width,height}=this.rig.arrange(this.selection,this.focus,instant,this.peaks)
    if(before!==undefined)this.rig.street.rearrange(this.visible,before)
    d.distances.place(this.visible)
    d.layout(feet,center,width,height)
    this.target=this.focus?detail:null
    if(this.target!==null)this.rig.detail(this.target,instant)
    this.rig.advance(0,false)
    this.ui.change();this.wake()
  }
  private beginStreet(stop:Model,arrange=false){
    this.streetBack={focus:this.focus,detail:this.target,compare:this.rig.surveyMode,peaks:this.peaks}
    const mustArrange=arrange||!!this.focus||this.rig.surveyMode
    this.focus=null;this.target=null;this.peaks=false
    this.playing=false;this.rig.surveyMode=false
    if(mustArrange)this.layout(true)
    this.visit(stop)
  }
  private fadeView(){
    if(this.desert&&!this.busy&&!this.freeze)
      this.dissolve.changeView(this.renderer,this.desert,this.rig.current,this.phase,this.phaseIndex)
  }
  private visit(model:Model){
    if(this.rig.street.active)this.fadeView()
    this.playing=false
    this.rig.street.start(this.selection,model)
    this.ui.change();this.wake()
  }
  toggleStreet(){
    if(this.busy||!this.selection.length)return
    this.fadeView()
    const back=this.streetBack
    if(!back){
      const first=this.focus??this.selection.find(m=>m.meta.id==='lotte')??this.selection[0]
      this.beginStreet(first)
      return
    }
    this.playing=false
    this.rig.street.leave();this.streetBack=null
    this.focus=back.focus;this.rig.surveyMode=back.compare;this.peaks=back.peaks
    if(this.focus||back.compare)this.layout(true,back.detail)
    else{this.ui.change();this.wake()}
  }
  gaze(){
    if(this.busy||!this.rig.street.active)return
    this.playing=false
    this.rig.street.aim()
    this.ui.change();this.wake()
  }
  inspect(id:string|null){
    if(this.busy)return
    const item=this.selection.find(b=>b.meta.id===id)??null
    if(this.rig.street.active){
      if(item===this.rig.street.stop)this.gaze()
      else if(item)this.visit(item)
      return
    }
    if(item===this.focus)return
    this.exitPeaks()
    this.focus=item;this.playing=false
    this.layout(false)
  }
  step(direction:number){
    if(this.busy)return
    const here=this.rig.street.stop
    if(here){
      const count=this.selection.length
      this.visit(this.selection[(this.selection.indexOf(here)+direction+count)%count])
    }else if(this.focus&&this.selection.length>1){
      const count=this.selection.length
      const i=(this.selection.indexOf(this.focus)+direction+count)%count
      this.inspect(this.selection[i].meta.id)
    }else{
      const i=this.sceneIndex<0?(direction>0?0:presets.length-1):(this.sceneIndex+direction+presets.length)%presets.length
      void this.select(presets[i].ids,i)
    }
  }
  // A pair can fill the frame at its tips without distorting the metre scale.
  exitPeaks(){
    this.peaks=false
  }
  compareTips(){
    if(this.busy||!this.rig.surveyMode||this.visible.length!==2)return
    this.playing=false
    if(this.peaks)this.exitPeaks()
    else{
      this.peaks=true
    }
    this.layout(true)
  }
  compare(){
    if(this.busy)return
    this.playing=false
    this.peaks=false
    this.rig.street.leave();this.streetBack=null
    this.rig.surveyMode=!this.rig.surveyMode
    this.layout(true)
  }
  chart(){
    if(this.phaseIndex!==2||!this.desert||this.busy)return
    this.constellations=!this.constellations
    this.desert.heavens.show(this.constellations)
    this.dissolve.invalidate()
    this.ui.change();this.wake()
  }
  light(index:number){
    if(this.phaseIndex===index||!this.desert||![0,1,2].includes(index))return
    const old=this.phaseIndex
    this.phaseIndex=index
    // The deterministic capture tools and reduced-motion clients request cuts.
    if(this.busy||this.freeze||!this.dissolve.begin(old,index))this.dissolve.finish(this.desert,index)
    this.ui.change();this.wake()
  }
  play(on:boolean){
    if(this.busy)return
    if(on&&this.rig.surveyMode){this.peaks=false;this.rig.surveyMode=false;this.layout(true)}
    this.playing=on
    if(on)this.rig.street.release()
    this.ui.change();this.wake()
  }
  manual(gazeChanged=false){
    if(gazeChanged||this.playing||this.target!==null){this.playing=false;this.target=null;this.ui.change()}
    this.wake()
  }
  home(h:number|null=null){
    if(this.busy)return
    if(this.rig.street.active){
      this.fadeView()
      this.playing=false
      this.rig.street.reset()
      this.ui.change();this.wake()
      return
    }
    if(this.peaks){this.compareTips();return}
    this.target=h;this.playing=false
    if(h===null)this.rig.reset()
    else this.rig.detail(h)
    this.ui.change();this.wake()
  }
  wake=()=>{
    if(this.closed||this.busy||this.freeze||this.away||document.hidden)return
    if(!this.pending)this.pending=requestAnimationFrame(this.frame)
  }
  private frame=(now:number)=>{
    this.pending=0
    if(!this.desert||this.closed||this.busy||this.freeze||this.away||document.hidden){this.previous=0;return}
    const raw=this.previous?(now-this.previous)*.001:1/60
    this.previous=now
    const dt=Math.min(.085,raw)
    if(this.playing)this.phase+=dt
    const live=this.playing||this.rig.inFlight
    if(live&&raw>0&&raw<.21){
      this.cost=.91*this.cost+.09*raw
      if(++this.dropped>=38){
        this.dropped=0
        const next=Math.max(.58,Math.min(1,this.renderScale+(this.cost>.031?-.115:this.cost<.019?.06:0)))
        if(Math.abs(next-this.renderScale)>.01){this.renderScale=next;this.resolution()}
      }
    }else if(!live&&this.renderScale<1){
      this.renderScale=1;this.dropped=0;this.resolution()
    }
    this.rig.advance(dt,this.playing)
    this.dissolve.draw(this.renderer,this.desert,this.rig.current,this.phase,this.phaseIndex,dt)
    this.ui.draw()
    // Do not step the resolution up and down for individual mouse events.
    if(live||this.rig.moving||this.dissolve.moving)this.wake()
    else this.previous=0
  }
  capture(){
    if(!this.desert||this.closed||this.busy)return
    this.dissolve.draw(this.renderer,this.desert,this.rig.current,this.phase,this.phaseIndex,0)
    this.canvas.toBlob(blob=>{
      if(!blob)return
      const a=document.createElement('a')
      a.href=URL.createObjectURL(blob)
      a.download='Worlds-Tallest-Structures-'+(this.rig.street.stop?this.rig.street.stop.meta.id+'-street':this.focus?.meta.id??this.ids.join('-'))+'.png'
      a.click()
      setTimeout(()=>URL.revokeObjectURL(a.href),12000)
    },'image/png')
  }
  dispose(){
    if(this.closed)return
    this.closed=true
    this.observer.disconnect()
    this.aborter.abort();cancelAnimationFrame(this.pending)
    for(const p of this.cache.values())void p.then(m=>m.dispose(),()=>undefined)
    this.cache.clear();this.indices=null
    this.dissolve.dispose()
    this.desert?.dispose()
    this.renderer.dispose()
  }
}


