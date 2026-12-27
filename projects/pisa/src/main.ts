// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three'
import {warm} from '../runtime/quality'
import {Camera} from './camera'
import {WalkMap} from './walk'
import {Lens,Reflections} from './lens'
import {exposed} from './occlusion'
import {gestures} from './controls'
import {Trial} from './physics'
import {Lighting,textures} from './light'
import {lean} from './placement'
import {hills} from './art/hills'
import {trees} from './art/trees'
import {banner} from './art/flag'
import {crowd} from './art/visitors'
import {district} from './art/city'
import {grounds} from './art/grounds'
import {tower} from './art/tower'
import {precinct} from './art/surroundings'
import {Drop} from './art/drop'
import {effects} from './audio'
import {Music} from './music'
import {Markers} from './markers'
import {asset} from './skyline/files'
import {download} from './measure'
import {Desk,byId,button,message,sheet} from './interface'

const canvas=byId<HTMLCanvasElement>('world')
const query=new URLSearchParams(location.search)
const scope=new AbortController()
let stop=()=>scope.abort()
const note=(msg:string)=>{byId('loadStep').textContent=msg}
const tick=()=>new Promise<void>(done=>requestAnimationFrame(()=>done()))
function recording(reason:string){
  if(!byId('recording').hidden)return
  stop()
  byId('loading').hidden=byId('stage').hidden=true
  if(sheet().open)sheet().close()
  byId('recording').hidden=false
  const film=byId<HTMLVideoElement>('film')
  const failure=byId('failure')
  failure.textContent=reason
  film.onerror=()=>{failure.textContent=reason+' 이 기기에서 영상도 재생할 수 없습니다.'}
  film.src=asset('pisa.mp4')
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
    void film.play().catch(()=>{film.controls=true})
  }
  button('retry').onclick=()=>{
    const url=new URL(location.href)
    if(url.searchParams.has('renderer')){url.searchParams.delete('renderer');location.replace(url.href)}
    else location.reload()
  }
  document.body.dataset.state='recording'
  document.body.dataset.wwMode='recording'
}

async function start(){
  if(query.get('renderer')==='recording')return recording('미리보기 영상을 재생합니다.')
  const context=canvas.getContext('webgl2',{antialias:true,alpha:false,powerPreference:'high-performance'})
  if(!context)return recording('실시간 실험을 하려면 WebGL 2를 지원하는 브라우저가 필요합니다.')
  if(typeof DecompressionStream!=='function')return recording('실시간 장면을 열려면 브라우저를 업데이트해 주세요.')
  const renderer=new T.WebGLRenderer({canvas,context,antialias:true})
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault();recording('그래픽 연결이 끊겼습니다. 3D로 다시 열어 주세요.')
  },{signal:scope.signal})
  let shaderError=false
  renderer.debug.onShaderError=(gl,_program,v,f)=>{shaderError=true;console.error(gl.getShaderInfoLog(v),gl.getShaderInfoLog(f))}
  const trial=new Trial(),rig=new Camera(trial)
  const scene=new T.Scene()
  const markers=new Markers(byId<HTMLCanvasElement>('markers'))
  const [maps]=await Promise.all([textures(),markers.load()])
  const lights=new Lighting(renderer,maps)
  note('종탑과 대성당을 세우고 있습니다')
  await tick()
  const campanile=new T.Mesh(tower(),lights.surface)
  campanile.rotation.x=lean
  const church=new T.Mesh(precinct(),lights.surface)
  const town=new T.Mesh(district(),lights.surface)
  await Promise.all([exposed(campanile.geometry,'tower'),exposed(church.geometry,'precinct'),exposed(town.geometry,'district')])
  const [paving,fixtures]=grounds(),people=crowd()
  scene.add(campanile,church,town,new T.Mesh(fixtures,lights.surface))
  const park=trees(lights)
  scene.add(park.wood,park.leaves,new T.Mesh(people,lights.surface))
  rig.walk.map=new WalkMap(paving,fixtures,people,church.geometry,town.geometry,park.wood.geometry)
  note('햇빛과 그늘을 계산하고 있습니다')
  await tick()
  if(scope.signal.aborted)return
  lights.bake(renderer,scene)
  // Flat paving and grass receive shadows. Exclude them from both sun
  // passes so filtering never compares a slab against its own depth.
  const floor=new T.Mesh(paving,lights.paving)
  scene.add(floor)
  const flag=banner()
  campanile.add(flag.mesh)
  const drop=new Drop(maps,lights)
  rig.models=drop.bodies
  drop.place(trial)
  const plain=hills(lights)
  scene.add(plain,lights.sky,drop.root)
  const lens=new Lens(),reflection=new Reflections()
  const music=new Music(byId<HTMLAudioElement>('score'),scope.signal)
  const audio=effects(button('sound'),()=>music.accent(),rig)
  // Start both channels inside the same user gesture. Let a mute or a
  // track selection handle its own channel without a momentary pre-play.
  const unlock=(control?:Element)=>{
    if(control?.id!=='music'&&!control?.closest('.programme'))music.unlock()
    if(control?.id!=='sound')audio.unlock()
  }
  document.addEventListener('click',event=>{
    if(!event.isTrusted||!(event.target instanceof Element))return
    const control=event.target.closest('button:enabled')
    if(control)unlock(control)
  },{capture:true,signal:scope.signal})
  const manual=import.meta.env.DEV&&query.has('studio')
  const coarse=matchMedia('(pointer:coarse)').matches
  const pixels=coarse?1750000:3500000
  const resize=()=>{
    const w=Math.max(1,canvas.clientWidth),h=Math.max(1,canvas.clientHeight)
    rig.resize(w,h)
    const desk=byId('desk').getBoundingClientRect(),views=byId('views').getBoundingClientRect()
    const top=byId('tools').getBoundingClientRect().bottom
    const compact=getComputedStyle(byId('desk')).getPropertyValue('--compact').trim()==='1'
    const below=compact&&h>=w
    rig.frame=views.width?{
      left:below?0:desk.right+6,
      top:below?top+8:Math.min(27,h*.022),
      // Reserve the scrubber row before the first release. The composition
      // must remain stable while the transport expands or collapses.
      bottom:views.top-(below?5:1)-(below&&trial.state==='ready'?36:0),
    }:{left:0,top:0,bottom:h}
    const k=manual?1:Math.min(coarse?2:1.48,Math.sqrt(pixels/(w*h)))
    if(renderer.getPixelRatio()!==k||canvas.width!==Math.floor(w*k)||canvas.height!==Math.floor(h*k))renderer.setDrawingBufferSize(w,h,k)
    renderer.getDrawingBufferSize(lights.fields.pixels.value)
    markers.resize(w,h,manual?1:Math.max(1.5,Math.min(2,devicePixelRatio)))
  }
  const render=()=>{
    drop.root.visible=!(rig.clean&&trial.state==='ready'&&rig.focus<0)
    lens.draw(renderer,scene,rig,drop)
    markers.draw(rig,drop,trial)
  }
  resize();rig.update(0)
  reflection.capture(renderer,scene,lights,drop)
  reflection.assign(drop,lights)
  await warm(renderer,scene,rig.lens)
  if(scope.signal.aborted)return
  if(shaderError)throw Error('그래픽 프로그램을 준비할 수 없습니다.')
  let held=false,last=0,id=0,idle=0,cancelInput=()=>{}
  const active=()=>!held&&!document.querySelector('#ww-guide[open]')&&!document.hidden&&!scope.signal.aborted&&!manual
  function wake(){
    if(!active())return
    clearTimeout(idle)
    if(!id){last=performance.now();id=requestAnimationFrame(draw)}
  }
  function hold(value:boolean){
    held=value
    if(value)cancelInput()
    clearTimeout(idle)
    cancelAnimationFrame(id);id=0
    if(!active())audio.update(trial,trial.time,false)
    else wake()
  }
  stop=()=>{scope.abort();hold(true)}
  const photo=()=>{
    const {width:w,height:h}=rig
    const prev=renderer.getPixelRatio()
    try{
      const scale=Math.min(3,Math.sqrt(7200000/w/h),renderer.capabilities.maxTextureSize/Math.max(w,h))
      renderer.setDrawingBufferSize(w,h,scale)
      renderer.getDrawingBufferSize(lights.fields.pixels.value)
      drop.root.visible=trial.state!=='ready'||rig.focus>=0
      lens.draw(renderer,scene,rig,drop)
      canvas.toBlob(blob=>{
        if(blob){download(blob,'Pisa-'+rig.view+'.png');message('장면을 PNG 파일로 저장했습니다.')}
        else message('장면을 저장하지 못했습니다.')
      },'image/png')
    }catch(err){console.error(err);message('장면을 저장하지 못했습니다.')}
    finally{
      renderer.setDrawingBufferSize(w,h,prev)
      renderer.getDrawingBufferSize(lights.fields.pixels.value)
      render()
      last=performance.now();wake()
    }
  }
  const desk=new Desk(trial,rig,{wake,hold,photo,music,guides:markers.guides,place:()=>{
    drop.place(trial)
    reflection.assign(drop,lights)
  }})
  button('light').onclick=()=>{
    const morning=!lights.fields.amber.value
    lights.sunlight(morning)
    // Shadow cameras must only include the permanent architecture and
    // greenery. Reproject the metal reflection after both cascades.
    const visible=drop.root.visible
    try{
      floor.visible=drop.root.visible=lights.sky.visible=plain.visible=flag.mesh.visible=false
      lights.bake(renderer,scene)
    }finally{
      drop.root.visible=visible
      floor.visible=lights.sky.visible=plain.visible=flag.mesh.visible=true
    }
    drop.place(trial)
    reflection.capture(renderer,scene,lights,drop)
    reflection.assign(drop,lights)
    button('light').setAttribute('aria-pressed',String(morning))
    message(morning?'아침 햇살':'한낮의 햇살')
    last=performance.now()
    wake()
  }
  function draw(now:number){
    id=0
    if(!active())return
    const elapsed=Math.max(0,(now-last)/1000),dt=Math.min(.1,elapsed)
    last=now
    const from=trial.time
    trial.advance(elapsed)
    if(!rig.reduced.matches&&trial.state!=='paused')flag.time.value+=dt
    drop.move(trial)
    rig.update(dt)
    render()
    desk.paint()
    audio.update(trial,from,trial.state!=='paused')
    if(rig.moving||trial.playing)id=requestAnimationFrame(draw)
    else if(!rig.reduced.matches&&trial.state==='ready'){
      // Keep the flag alive without repainting the entire plaza at 60 Hz.
      idle=window.setTimeout(()=>{if(active()&&!id)id=requestAnimationFrame(draw)},94)
    }
  }
  const options={signal:scope.signal}
  const pointer=new T.Vector2(),pickRay=new T.Raycaster()
  cancelInput=gestures(canvas,byId('walkPad'),rig,scope.signal,wake,code=>desk.command(code),unlock,(x,y)=>{
    if(rig.clean)return null
    let index=markers.hit(x,y)
    if(index<0){
      pointer.set(2*x/rig.width-1,1-2*y/rig.height)
      pickRay.setFromCamera(pointer,rig.lens)
      const hit=pickRay.intersectObjects(drop.bodies,false)[0]
      if(hit)index=drop.bodies.findIndex(mesh=>mesh===hit.object)
    }
    const body=trial.setup.bodies[index]
    if(!body&&rig.grounded){
      const ray=pickRay.ray
      const map=rig.walk.map
      if(map&&ray.direction.y<-.067){
        // Refine the intersection at the tapped paving height. The lawn
        // lies slightly below the stone and is often seen at a low angle.
        const k=-ray.origin.y/ray.direction.y
        const px=ray.origin.x+k*ray.direction.x,pz=ray.origin.z+k*ray.direction.z
        if(!map.open(px,pz))return null
        const distance=(map.elevation(px,pz)-ray.origin.y)/ray.direction.y
        const x=ray.origin.x+distance*ray.direction.x,z=ray.origin.z+distance*ray.direction.z
        if(map.open(x,z))return ()=>{rig.walkTo(x,z);wake()}
      }
    }
    return body?()=>desk.track(index):null
  })
  window.addEventListener('resize',()=>{resize();wake()},options)
  for(const event of ['visibilitychange','study-visibility'])document.addEventListener(event,()=>hold(sheet().open),options)
  window.addEventListener('pagehide',()=>hold(true),options)
  window.addEventListener('pageshow',()=>hold(sheet().open),options)
  rig.reduced.addEventListener('change',wake,options)
  // Direct links to either station keep the same trial on an in-page change.
  const enterView=()=>{
    if(location.hash==='#top'||location.hash==='#ground')desk.command(location.hash.slice(1))
  }
  window.addEventListener('hashchange',enterView,options)
  byId('instruments').hidden=false
  enterView()
  resize();rig.update(0);render()
  if(shaderError)throw Error('렌즈를 준비할 수 없습니다.')
  if(import.meta.env.DEV){
    // The recording tools set the simulated time directly, one frame per
    // sample. This hook is dropped entirely by the production build.
    Object.assign(window,{pisaStudio:{rig,trial,drop,flag,markers,renderer,scene,render,desk,resize,reflection,lights}})
  }
  byId('loading').hidden=true
  document.body.dataset.ready='true'
  wake()
}
void start().catch(e=>{
  console.error(e)
  recording('3D 자료를 열지 못했습니다. 파일을 확인한 뒤 다시 열어 주세요.')
})
