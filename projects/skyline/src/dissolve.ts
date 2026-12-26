// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three'
import type {Desert} from './desert'

type Camera=T.PerspectiveCamera|T.OrthographicCamera
const seconds=2.25
const vertexShader=`
void main(){gl_Position=vec4(position.xy,0.,1.);}`
const fragmentShader=`
uniform sampler2D day,twilight,dark;
uniform vec3 weight;
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy);
  vec3 a=texelFetch(day,p,0).rgb,b=texelFetch(twilight,p,0).rgb,c=texelFetch(dark,p,0).rgb;
  // The inputs are exposed display images. A gentle perceptual blend avoids
  // a grey flash on a change that crosses several stops of exposure.
  vec3 v=weight.x*a+weight.y*b+weight.z*c;
  vec3 light=sqrt(weight.x*a*a+weight.y*b*b+weight.z*c*c);
  gl_FragColor=vec4(mix(v,light,.24),1.);
}`

// Keep the last displayed mixture when the user changes direction mid-fade.
// Reuse full-resolution captures while the viewpoint is still. A moving camera
// invalidates every contributing view together, so steelwork cannot double up.
export class Dissolve{
  private camera=new T.Camera()
  private material=new T.ShaderMaterial({
    vertexShader,fragmentShader,depthTest:false,depthWrite:false,
    uniforms:{day:{value:null},twilight:{value:null},dark:{value:null},weight:{value:new T.Vector3()}}
  })
  private triangle=new T.Mesh(new T.BufferGeometry(),this.material)
  private current=new T.Vector3()
  private from=new T.Vector3()
  private to=new T.Vector3()
  private size=new T.Vector2()
  private images=new Map<number,T.FramebufferTexture>()
  private view=new T.Matrix4()
  private projection=new T.Matrix4()
  private elapsed=seconds
  private clock=-1
  private valid=false
  private active=false
  private switching=false
  private supported=true
  private reduced=matchMedia('(prefers-reduced-motion: reduce)')
  constructor(){
    this.triangle.frustumCulled=false
    this.triangle.geometry.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3))
  }
  get moving(){return this.active}
  invalidate(){this.valid=false}
  // Distant viewpoint jumps get a brief blend. Capturing the last displayed
  // pose avoids flying through intervening buildings. Never interrupt a relight.
  changeView(r:T.WebGLRenderer,desert:Desert,c:Camera,time:number,target:number){
    if(!this.supported||this.reduced.matches||(this.active&&!this.switching))return
    r.getDrawingBufferSize(this.size)
    const {x:w,y:h}=this.size
    if(Math.max(w,h)>r.capabilities.maxTextureSize)return
    this.draw(r,desert,c,time,target,0)
    this.clear()
    const previous=this.texture(0,w,h)
    r.copyFramebufferToTexture(previous)
    this.from.set(1,0,0);this.to.set(0,1,0)
    this.active=this.switching=true
    this.elapsed=0
  }
  private texture(i:number,w:number,h:number){
    const img=new T.FramebufferTexture(w,h)
    img.format=T.RGBFormat
    img.internalFormat='RGB8'
    this.images.set(i,img)
    return img
  }
  begin(old:number,next:number){
    if(this.switching){this.active=this.switching=false;this.clear()}
    if(!this.supported||this.reduced.matches)return false
    if(!this.active)this.current.set(0,0,0).setComponent(old,1)
    this.from.copy(this.current)
    this.to.set(0,0,0).setComponent(next,1)
    this.elapsed=0
    this.active=true
    return true
  }
  draw(r:T.WebGLRenderer,desert:Desert,c:Camera,time:number,target:number,dt:number){
    if(!this.active){desert.draw(c,time);return}
    r.getDrawingBufferSize(this.size)
    const {x:w,y:h}=this.size
    this.elapsed+=dt
    const duration=this.switching?.36:seconds
    const previous=this.switching?this.images.get(0):null
    const resized=previous&&(previous.image.width!==w||previous.image.height!==h)
    if(resized||this.elapsed>=duration||this.reduced.matches||Math.max(w,h)>r.capabilities.maxTextureSize){
      this.finish(desert,target)
      desert.draw(c,time)
      return
    }
    const x=this.elapsed/duration
    this.current.lerpVectors(this.from,this.to,x*x*(3-2*x))
    c.updateMatrixWorld()
    const same=this.valid&&this.clock===time&&this.view.equals(c.matrixWorld)&&this.projection.equals(c.projectionMatrix)
    const moving=this.valid&&!same
    this.clock=time
    this.view.copy(c.matrixWorld);this.projection.copy(c.projectionMatrix)
    const layers:T.FramebufferTexture[]=[]
    // Render the destination last, so at rest its shadow cache is already live.
    if(previous)layers[0]=previous
    const last=this.switching?1:target
    for(const i of this.switching?[1]:[(target+1)%3,(target+2)%3,target]){
      if(!this.from.getComponent(i)&&i!==last)continue
      let img=this.images.get(i)
      if(!img||img.image.width!==w||img.image.height!==h){
        img?.dispose()
        img=this.texture(i,w,h)
      }else if(same){
        layers[i]=img
        continue
      }
      if(!this.switching)desert.climate(i,moving)
      desert.draw(c,time)
      r.copyFramebufferToTexture(img)
      if(!this.valid){
        const gl=r.getContext(),error=gl.getError()
        if(error!==gl.NO_ERROR){
          this.supported=false
          console.warn('그래픽 버퍼를 읽을 수 없어 시간대를 바로 바꿉니다.',error)
          this.finish(desert,target)
          desert.draw(c,time)
          return
        }
      }
      layers[i]=img
    }
    // An inactive frame cannot be reused after the viewpoint changes.
    if(!same)for(const [i,tex] of this.images)if(!layers[i]){tex.dispose();this.images.delete(i)}
    this.valid=true
    const u=this.material.uniforms
    u.day.value=layers[0]??layers[last]
    u.twilight.value=layers[1]??layers[last]
    u.dark.value=layers[2]??layers[last]
    u.weight.value.copy(this.current)
    const clear=r.autoClear
    try{
      r.autoClear=false
      r.render(this.triangle,this.camera)
    }finally{r.autoClear=clear}
  }
  finish(desert:Desert,index:number){
    this.active=this.switching=false
    this.clear()
    desert.climate(index)
    desert.releasePhases()
  }
  private clear(){
    this.valid=false
    for(const t of this.images.values())t.dispose()
    this.images.clear()
    const u=this.material.uniforms
    u.day.value=u.twilight.value=u.dark.value=null
  }
  dispose(){
    this.clear();this.triangle.geometry.dispose();this.material.dispose()
  }
}
