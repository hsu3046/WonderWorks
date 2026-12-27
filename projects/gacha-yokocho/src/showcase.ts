// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three'
import { capsule } from './cabinets'
import { catalog } from './catalog'
import { shellColors,chars,logo } from './graphics'
import { miniature,pose } from './miniatures'
import { Sculpt,draw,ink,pi,dispose } from './sculpt'
import type { Stage } from './stage'
import { slide } from './tour'
import { clamp } from './layout'
import { ToyParts } from './features'
import { silhouette } from './framing'
import type { Cue } from './sound'

export type Prize={index:number,v:number,color:number}
export class Showcase{
  private camera=new T.PerspectiveCamera(31,1,.05,40)
  private scene=new T.Scene()
  private source=new T.WebGLRenderTarget(200,150,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
  private fit?:ReturnType<typeof silhouette>
  private factor=1
  private stage:Stage
  private shell=capsule(.943)
  private toy=new T.Group()
  private parts:ToyParts|null=null
  private ray=new T.Raycaster()
  private lamp=new T.DirectionalLight('#ffe4c7',1.945)
  private aura=new T.Mesh(new T.PlaneGeometry(4.35,4.35),new T.MeshBasicMaterial({
    map:ink(draw(256,256,c=>{
      const g=c.createRadialGradient(128,128,0,128,128,128)
      g.addColorStop(0,'#ffffffee');g.addColorStop(.37,'#ffe19668');g.addColorStop(1,'#ffd86600')
      c.fillStyle=g;c.fillRect(0,0,256,256)
    })),depthWrite:false,transparent:true,blending:T.AdditiveBlending}))
  private brochure=new T.Group()
  private curtain=new T.ShaderMaterial({
    uniforms:{picture:{value:this.source.texture},brightness:{value:1}},
    vertexShader:`varying vec2 vUv;
    void main(){ vUv=uv;gl_Position=vec4(position.xy, .9999,1.); }`,
    fragmentShader:`
    varying vec2 vUv;
    uniform sampler2D picture;
    uniform float brightness;
    void main(){
      vec3 p=vec3(0.);
      for(int i=0;i<16;i++){
        float a=2.4*float(i);
        vec2 uv=vUv+.0076*sqrt(float(i))*vec2(cos(a),sin(a));
        p+=textureLod(picture,uv,2.32).rgb;
      }
      p/=16.;
      float rim=smoothstep(.05,.77,length(vUv-.5));
      p=mix(vec3(.012,.027,.047),p,.38-.3*rim);
      gl_FragColor=vec4(p*brightness,1.);
      #include <colorspace_fragment>
    }`,depthWrite:false,depthTest:false
  })
  private angle=0
  private tilt=0
  private baseX=0
  private baseY=0
  private zoom=1
  private lit=false
  private t=0
  private still=0
  private sceneLight=new T.DirectionalLight('#bcd6ff',1.562)
  private mode:'closed'|'opening'|'item'='closed'
  prize:Prize|null=null
  constructor(stage:Stage){
    this.stage=stage
    this.scene.environment=stage.env.texture;this.scene.environmentIntensity=.772
    this.lamp.position.set(-2,4,4);this.sceneLight.position.set(3,2,-2)
    const back=new T.Mesh(new T.PlaneGeometry(2,2),this.curtain)
    back.renderOrder=-100;back.frustumCulled=false
    this.aura.position.z=-1.7;this.aura.visible=false
    this.scene.add(back,this.aura,this.lamp,this.sceneLight,this.shell.halves,this.brochure)
    const folded=new Sculpt()
    const paper=new T.MeshStandardMaterial({map:ink(draw(512,512,c=>{
      c.fillStyle='#f7f4ed';c.fillRect(0,0,512,512)
      logo(c,256,173,109)
      chars(c,'カプセル横丁',256,358,60,432,'#1b344c')
      chars(c,'MINI BOOK',256,447,38,418,'#d54438')
    })),side:T.DoubleSide})
    folded.add(new T.CylinderGeometry(.627,.627,.797,36,1,true,-1.041,2.082),paper,[0,0,.031])
    folded.block('#fff8e1',[0,.036,-.216],[.76,.837,.133],.045)
    this.brochure.add(folded.finish(false))
  }
  show(prize:Prize,closed:boolean){
    this.hide()
    this.prize=prize
    this.mode=closed?'closed':'item'
    this.t=this.angle=this.tilt=this.still=0;this.zoom=1;this.lit=false
    const id=catalog[prize.index].id
    ;[this.baseX,this.baseY]=pose(id,prize.v)
    this.shell.paint.color.set(shellColors[prize.color])
    this.toy=miniature(prize.index,prize.v)
    this.parts=new ToyParts(this.toy,id,prize.v)
    this.fit=silhouette(this.toy)
    this.scene.add(this.toy);this.toy.visible=!closed
    this.capture()
  }
  get active(){return !!this.parts?.active}
  get closed(){return this.mode==='closed'}
  get opening(){return this.mode==='opening'}
  get control(){
    return this.prize&&catalog[this.prize.index].light?(this.lit?'조명 끄기':'조명 켜기'):this.parts?.label??''
  }
  get judge(){return !!this.parts?.judge}
  hit(x:number,y:number){
    this.ray.setFromCamera(new T.Vector2(x/innerWidth*2-1,1-y/innerHeight*2),this.camera)
    const hit=this.ray.intersectObject(this.toy,true).find(i=>i.object.visible&&i.object.parent?.visible)
    return !hit?null:hit.object.parent?.name==='wrong'?'wrong':'main'
  }
  open(){this.mode='opening';this.t=0;this.angle=this.tilt=0;this.zoom=1}
  toggle(wrong=false):Cue|null{
    if(!this.prize||!this.parts||this.mode!=='item')return null
    this.still=0
    const cue=this.parts.trigger(wrong)
    const {id,light}=catalog[this.prize.index]
    if(!light)return cue
    this.lit=!this.lit
    this.toy.traverse(m=>{
      if(m instanceof T.Mesh&&m.material instanceof T.MeshStandardMaterial){
        const mat=m.material
        if(id==='cone'&&m.parent?.name!=='cream')return
        mat.emissive.copy(mat.color)
        mat.emissiveIntensity=this.lit?1.03:0
      }
    })
    return 'ratchet'
  }
  hide(){
    if(!this.prize)return
    this.scene.remove(this.toy);dispose(this.toy);this.prize=null;this.parts=null
  }
  capture(){
    const {renderer,scene,camera}=this.stage
    this.source.setSize(Math.max(64,Math.round(innerWidth*.22)),Math.max(64,Math.round(innerHeight*.22)))
    renderer.setRenderTarget(this.source);renderer.render(scene,camera);renderer.setRenderTarget(null)
  }
  frame(top:number,bottom:number){
    const w=innerWidth,h=innerHeight,f=h*.5/Math.tan(this.camera.fov*pi/360)
    const margin=Math.min(38,Math.max(14,.035*h)),width=Math.max(120,w-2*margin),height=Math.max(120,bottom-top-2*margin)
    const distance=this.fit?.(width,height,f,this.baseX)??6
    const sphere=Math.max(6.09,Math.hypot(1.98*f/Math.min(width,height),1))
    this.factor=sphere/distance
    this.camera.position.z=sphere
    this.camera.setViewOffset(w,h,0,(h-top-bottom)/2,w,h)
  }
  rotate(x:number,y:number){
    this.angle+=x;this.tilt=clamp(this.tilt+y,-pi*.63,pi*.63)
    this.still=0
  }
  enlarge(factor:number){this.zoom=clamp(this.zoom*factor,.66,1.49)}
  // A photo uses the same lighting as a live frame without ticking the toy.
  redraw(){
    const {renderer}=this.stage
    const {toneMapping,toneMappingExposure}=renderer
    try{
      renderer.toneMapping=T.NeutralToneMapping
      renderer.toneMappingExposure=1.05
      renderer.render(this.scene,this.camera)
    }finally{
      renderer.toneMapping=toneMapping
      renderer.toneMappingExposure=toneMappingExposure
    }
  }
  draw(dt:number,reduced:boolean){
    const {halves,upper,lower}=this.shell
    this.still+=dt;this.t+=dt
    const reveal=this.mode==='opening'?(reduced?1:this.t/1.24):this.closed?0:1
    const snap=slide(.125,.474,reveal),eject=slide(.253,.916,reveal)
    const show=slide(.172,.821,reveal),intro=reduced||!this.closed?1:slide(0,.386,this.t)
    if(!reduced&&this.still>2.2&&this.mode==='item')this.angle+=dt*.193*slide(2.2,3.3,this.still)
    const wobble=Math.sin(this.t*2.28)*(reduced?0:1)
    halves.visible=reveal<.895;this.brochure.visible=halves.visible
    halves.scale.setScalar(this.zoom*(.15+.85*intro))
    const twitch=Math.sin(reveal*35)*.056*slide(0,.074,reveal)*(1-snap)
    halves.rotation.set((.11+this.tilt)*(1-snap),this.angle*(1-snap),-.194+twitch)
    halves.position.y=wobble*.034-.824*(1-intro)
    upper.position.set(-.565*snap-2.2*eject,1.093*snap+1.93*eject,-eject)
    lower.position.set(.428*snap+1.618*eject,-.868*snap-2.872*eject,-eject)
    upper.rotation.z=1.383*snap+2.029*eject;lower.rotation.z=.763*snap+1.498*eject
    this.brochure.position.copy(halves.position);this.brochure.rotation.copy(halves.rotation)
    this.brochure.position.y-=snap*1.333
    this.brochure.scale.setScalar(halves.scale.x*(1-slide(.211,.456,reveal)))
    this.brochure.visible=reveal<.457
    this.toy.visible=reveal>.101
    this.parts?.update(dt,reduced)
    this.toy.scale.setScalar(this.factor*this.zoom*(this.parts?.scale??1)*(.374+.626*show+.094*Math.sin(show*pi)))
    this.toy.rotation.set(this.baseX+this.tilt*show,this.baseY+this.angle*show+(1-show)*-2.051,0)
    this.toy.position.y=this.factor*this.zoom*(this.parts?.lift??0)+.026*wobble+.29*Math.sin(show*pi)
    this.aura.visible=this.lit
    this.curtain.uniforms.brightness.value=this.lit?.117:1
    this.lamp.intensity=this.lit?.333:1.945
    this.scene.environmentIntensity=this.lit?.154:.772
    this.redraw()
    if(this.opening&&reveal>=1){
      this.mode='item';this.still=0;return true
    }
    return false
  }
}
