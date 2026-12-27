// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// An isolated proof of the in-game models. No wallet or game state is loaded.
import * as T from 'three'
import {loadKitten,kitten} from '../src/kitten'
import {Sculpt,studio,draw,ink} from '../src/sculpt'
import {catalog} from '../src/catalog'

const canvas=document.querySelector<HTMLCanvasElement>('#stage')!
const status=document.getElementById('status')!
const names=catalog.find(p=>p.id==='cat')!.items
const toggle=document.getElementById('toggle')!
const clamp=T.MathUtils.clamp

async function setup(){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true})
  await loadKitten(document.getElementById('ww-tabby.glb')?undefined:'../tabby.glb')
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(27,1,.05,35)
  const env=studio(renderer)
  scene.environment=env.texture
  scene.environmentIntensity=.69
  renderer.toneMapping=T.NeutralToneMapping
  renderer.toneMappingExposure=1.05
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  const key=new T.DirectionalLight('#fff4e4',1.97)
  key.position.set(-3.4,6.7,4.3);key.castShadow=true
  key.shadow.mapSize.set(1024,1024)
  Object.assign(key.shadow.camera,{left:-2,right:2,top:2,bottom:-2,near:4,far:13})
  key.shadow.normalBias=.008
  key.shadow.bias=-.00029
  key.shadow.radius=5
  const fill=new T.DirectionalLight('#e6f2ff',1.14)
  fill.position.set(3,3,-3)
  const shadow=new T.Mesh(new T.PlaneGeometry(16,16),new T.ShadowMaterial({color:0x6d3724,opacity:.16}))
  shadow.rotation.x=-Math.PI/2;shadow.receiveShadow=true
  const foot=new T.Mesh(new T.PlaneGeometry(2.72,2.03),new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:ink(draw(256,256,ctx=>{
    ctx.filter='blur(11px)';ctx.fillStyle='#68381e66';ctx.fillRect(53,51,150,157)
  }))}))
  foot.rotation.x=-Math.PI/2
  const base=new T.Group()
  base.add(foot)
  scene.add(key,fill,shadow,base)
  const turns=names.map((name,v)=>{
    const s=new Sculpt()
    if(!kitten(s,v))throw Error('Missing sculpt')
    const model=s.finish()
    model.traverse(o=>{if(o instanceof T.Mesh)o.castShadow=o.receiveShadow=true})
    const bottom=new T.Box3().setFromObject(model).min.y
    const button=document.createElement('button'),stamp=document.createElement('canvas')
    stamp.width=stamp.height=168;button.append(stamp)
    button.title=name
    button.setAttribute('aria-label',name)
    button.onclick=()=>choose(v)
    document.querySelector('nav')!.append(button)
    return {model,bottom,button,stamp}
  })
  let yaw=-.316,tilt=.183,zoom=1,which=2,spin=false,previous=0,queued=false
  const hands=new Map<number,T.Vector2>()
  function render(){
    const {model,bottom}=turns[which]
    model.rotation.y=base.rotation.y=yaw
    shadow.position.y=bottom-.002
    base.position.set(0,bottom+.001,.1)
    const dist=6.24/Math.min(1,camera.aspect)/zoom
    camera.position.set(0,dist*Math.sin(tilt),dist*Math.cos(tilt));camera.lookAt(0,0,0)
    renderer.render(scene,camera)
  }
  function update(){
    if(queued||document.hidden)return
    queued=true
    requestAnimationFrame(t=>{
      queued=false
      if(spin&&previous)yaw+=Math.min(.055,(t-previous)*.001)*.53
      previous=t;render()
      if(spin)update()
    })
  }
  function choose(index:number){
    which=index
    turns.forEach(({model,button},i)=>{
      if(i===index)scene.add(model)
      else scene.remove(model)
      button.setAttribute('aria-pressed',String(index===i))
    })
    document.getElementById('title')!.textContent=names[index]
    document.getElementById('num')!.textContent='No. 0'+(index+1)
    update()
  }
  function resize(){
    const w=Math.max(1,canvas.clientWidth),h=Math.max(1,canvas.clientHeight)
    const ratio=Math.min(2.25,Math.max(1.35,devicePixelRatio),Math.sqrt(3200000/(w*h)))
    renderer.setSize(Math.ceil(w*ratio),Math.ceil(h*ratio),false)
    camera.aspect=w/h;camera.updateProjectionMatrix()
    update()
  }
  function auto(next:boolean){
    spin=next;previous=0;toggle.setAttribute('aria-pressed',String(spin));update()
  }
  function reset(){yaw=-.316;tilt=.183;zoom=1;auto(false)}
  function drag(dx:number,dy:number){
    auto(false);yaw+=dx*.009;tilt=clamp(tilt+dy*.008,.012,1.444)
  }
  function enlarge(ratio:number){zoom=clamp(zoom*ratio,.74,1.77);update()}
  canvas.onwheel=e=>{e.preventDefault();enlarge(Math.exp(-e.deltaY*(e.deltaMode===0?.0016:e.deltaMode===1?.026:.38)))}
  canvas.onpointerdown=e=>{
    if(e.button!==0||hands.size>=2)return
    canvas.setPointerCapture(e.pointerId);auto(false)
    hands.set(e.pointerId,new T.Vector2(e.clientX,e.clientY))
  }
  canvas.onpointermove=e=>{
    const p=hands.get(e.pointerId)
    if(!p)return
    const next=new T.Vector2(e.clientX,e.clientY)
    const other=[...hands.values()].find(v=>v!==p)
    if(other){
      const before=p.distanceTo(other)
      if(before>6)enlarge(next.distanceTo(other)/before)
    }else drag(next.x-p.x,next.y-p.y)
    p.copy(next)
  }
  canvas.onlostpointercapture=canvas.onpointercancel=canvas.onpointerup=e=>{hands.delete(e.pointerId)}
  canvas.ondblclick=reset
  document.getElementById('reset')!.onclick=reset
  toggle.onclick=()=>auto(!spin)
  window.onkeydown=e=>{
    if(e.ctrlKey||e.metaKey||e.altKey)return
    if(/^[1-5]$/.test(e.key))choose(Number(e.key)-1)
    else if(e.key==='Home')reset()
    else if(e.key==='ArrowLeft'||e.key==='ArrowRight')drag(e.key==='ArrowLeft'?-24:24,0)
    else if(e.key==='ArrowUp'||e.key==='ArrowDown')drag(0,e.key==='ArrowUp'?21:-21)
    else if(['-','+','='].includes(e.key))enlarge(e.key==='-'?1/1.09:1.09)
    else return
    e.preventDefault()
  }
  renderer.setSize(168,168,false)
  for(const [i,{stamp,model}] of turns.entries()){
    which=i;scene.add(model);render()
    stamp.getContext('2d')!.drawImage(canvas,0,0)
    scene.remove(model)
  }
  new ResizeObserver(resize).observe(canvas)
  document.onvisibilitychange=()=>{previous=0;update()}
  choose(2);resize();render();status.hidden=true;document.documentElement.dataset.ready='true'
}
setup().catch(error=>{
  console.error(error)
  status.textContent='3D 모형을 열 수 없습니다. WebGL 2를 지원하는 브라우저에서 열어 주세요.'
  document.getElementById('tools')!.hidden=true
})
