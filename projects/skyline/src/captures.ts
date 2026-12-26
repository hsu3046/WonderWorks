// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Two cached passes. The height field places contact shade under every entrance,
// the paired elevations supply the shapes seen in the next curtain wall.
import * as T from 'three'

const heightVertex=`
  varying float height;
  void main(){
    vec4 world=modelMatrix*vec4(position,1.);
    height=world.y;
    gl_Position=projectionMatrix*viewMatrix*world;
  }`
const heightFragment=`
  varying float height;
  void main(){gl_FragColor=vec4(sqrt(clamp(height/64.,0.,1.)),0.,0.,1.);}`

export class Captures{
  private camera=new T.OrthographicCamera()
  private heights=new T.ShaderMaterial({
    side:T.DoubleSide,vertexShader:heightVertex,fragmentShader:heightFragment
  })
  private ground:T.WebGLRenderTarget
  private glow:T.DataTexture|null=null
  private facades:T.WebGLRenderTarget
  private groups:T.Group[]=[]
  private dirty=true
  private stale=true
  private layoutKey=''
  uniforms={
    lightFalloff:{value:null as T.Texture|null},
    siteMap:{value:null as T.Texture|null},siteTransform:{value:new T.Vector4()},siteScale:{value:0},
    faces:{value:null as T.Texture|null},probe:{value:0},
    feet:{value:Array.from({length:20},()=>new T.Vector4())},count:{value:0}
  }
  constructor(private renderer:T.WebGLRenderer,touch:boolean){
    const limit=renderer.capabilities.maxTextureSize
    const side=Math.min(limit,touch?3072:6144)
    this.ground=new T.WebGLRenderTarget(side,Math.round(side/8),{format:T.RedFormat})
    const cell=touch?96:176
    this.facades=new T.WebGLRenderTarget(10*cell,Math.min(limit,touch?1280:2304))
  }
  place(scene:T.Scene,feet:[number,number,number][],x:number,width:number){
    const u=this.uniforms
    this.groups=scene.children.filter((g):g is T.Group=>g instanceof T.Group)
    u.count.value=feet.length
    const key=this.groups.map(b=>b.name+'/'+b.position.x).join('|')
    if(key===this.layoutKey)return false
    this.layoutKey=key
    feet.forEach(([cx,w,d],i)=>{
      const group=this.groups[i]
      u.feet.value[i].set(cx,w,d,group.userData.height)
      for(const part of group.children){
        if(part instanceof T.Mesh)part.material.uniforms.slot.value=i
      }
    })
    const w=width+32,h=Math.max(32,...feet.map(a=>a[2]))+24
    u.siteTransform.value.set(1/w,-1/h,.5-x/w,.5)
    u.siteScale.value=Math.max(w/this.ground.width,h/this.ground.height)
    this.dirty=this.stale=true
    return true
  }
  // Project the actual lobby/footpath luminaires onto metres in plan view.
  // A single-channel map avoids evaluating hundreds of lights per fragment.
  private lampMap(){
    const tr=this.uniforms.siteTransform.value
    const w=Math.min(this.renderer.capabilities.maxTextureSize,Math.max(148,Math.ceil(1.65/tr.x)))
    const h=Math.min(768,Math.max(112,Math.ceil(-1.65/tr.y)))
    const bytes=new Uint8Array(w*h),p=new T.Vector3()
    for(const group of this.groups){
      group.updateMatrixWorld(true)
      const lamps=group.userData.lights as number[][]
      for(const [x,y,z,r] of lamps){
        p.set(x,y,z).applyMatrix4(group.matrixWorld)
        const cx=(p.x*tr.x+tr.z)*w-.5,cy=(p.z*tr.y+tr.w)*h-.5
        const radius=Math.min(43,r*1.64+1.9)
        const rx=w*tr.x*radius,ry=-h*tr.y*radius
        const lumen=Math.max(.27,1.02-.51*p.y/radius)
        for(let j=Math.max(0,Math.floor(cy-ry));j<=Math.min(h-1,cy+ry);j++){
          const v=((j-cy)/ry)**2
          for(let k=Math.max(0,Math.floor(cx-rx));k<=Math.min(w-1,cx+rx);k++){
            const d=v+((k-cx)/rx)**2
            if(d>1)continue
            const a=j*w+k
            bytes[a]+=Math.round((255-bytes[a])*Math.min(.94,lumen*(1-d)**2/(1+d*6.42)))
          }
        }
      }
    }
    this.glow?.dispose()
    const tex=new T.DataTexture(bytes,w,h,T.RedFormat)
    tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter
    tex.generateMipmaps=true;tex.needsUpdate=true
    this.uniforms.lightFalloff.value=this.glow=tex
  }
  // Only the facade elevations depend on the phase. Share the height field
  // and lamp positions between both sides of a moving-camera dissolve.
  exchangeFaces(target?:T.WebGLRenderTarget){
    const old=this.facades
    this.facades=target??new T.WebGLRenderTarget(old.width,old.height)
    this.uniforms.faces.value=target&&this.groups.length>1?target.texture:null
    this.stale=!target
    return old
  }
  relight(){this.stale=true}
  update(scene:T.Scene){
    if(!this.stale&&!this.dirty)return
    const r=this.renderer,c=this.camera,u=this.uniforms
    const old=r.getRenderTarget(),clear=r.getClearColor(new T.Color()),alpha=r.getClearAlpha()
    const auto=r.autoClear,previous=scene.overrideMaterial
    try{
      r.autoClear=false
      r.setClearColor(0x000000,0)
      if(this.dirty){
        this.lampMap()
        // High roofs are clipped away. A mapped low canopy may cast a contact
        // shadow but a spire hundreds of metres above does not darken the ground.
        const tr=u.siteTransform.value
        const x=(.5-tr.z)/tr.x
        c.left=-.5/tr.x;c.right=-c.left;c.bottom=.5/tr.y;c.top=-c.bottom
        c.near=.02;c.far=65
        c.position.set(x,64,0);c.up.set(0,0,-1);c.lookAt(x,0,0)
        c.updateProjectionMatrix()
        scene.overrideMaterial=this.heights
        r.setRenderTarget(this.ground);r.clear()
        r.render(scene,c)
        scene.overrideMaterial=previous
        u.siteMap.value=this.ground.texture
      }
      u.faces.value=null
      if(this.groups.length>1){
        const target=this.facades,tw=target.width/10,th=target.height/4
        target.viewport.set(0,0,target.width,target.height)
        r.setRenderTarget(target);r.clear()
        u.probe.value=1
        c.up.set(0,1,0);c.near=1;c.far=1800
        for(const [k,b] of this.groups.entries()){
          const {x,z,w:h}=u.feet.value[k]
          c.left=-z*.52;c.right=-c.left;c.top=h*.51;c.bottom=-c.top
          c.updateProjectionMatrix()
          for(let face=0;face<2;face++){
            target.viewport.set(k%10*tw,(Math.floor(k/10)+face*2)*th,tw,th)
            r.setRenderTarget(target)
            c.position.set(x+(face===0?-820:820),h*.5,0)
            c.lookAt(x,h*.5,0)
            r.render(b,c)
          }
        }
        u.faces.value=target.texture
      }
      this.dirty=this.stale=false
    }finally{
      u.probe.value=0
      r.setRenderTarget(old)
      r.setClearColor(clear,alpha)
      r.autoClear=auto
      scene.overrideMaterial=previous
    }
  }
  dispose(){this.glow?.dispose();this.ground.dispose();this.facades.dispose();this.heights.dispose()}
}

