// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three'
import {Halation} from './skyline/halation'
import type {Camera} from './camera'
import type {Lighting} from './light'
import type {Drop} from './art/drop'

// The polished ball should show the Tuscan roofscape at release and the
// grass at impact. Capture the STATIC scene from three heights once per sun.
export class Reflections {
  private cameras=[.21,23,55.91].map(height=>{
    const target=new T.WebGLCubeRenderTarget(128,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
    const camera=new T.CubeCamera(.087,3250,target)
    camera.position.set(5.03,height,20.82)
    return camera
  })
  capture(renderer:T.WebGLRenderer,scene:T.Scene,lights:Lighting,drop:Drop){
    const old=drop.root.visible
    const pixels=lights.fields.pixels.value
    try{
      pixels.set(128,128)
      drop.root.visible=false
      for(const camera of this.cameras)camera.update(renderer,scene)
    }finally{
      drop.root.visible=old
      renderer.getDrawingBufferSize(pixels)
    }
  }
  assign(drop:Drop,lights:Lighting){
    for(const model of drop.bodies){
      const u=model.material.uniforms
      u.direction.value=lights.fields.sun.value
      u.warmth=lights.fields.amber
      if(model.name==='steel'||model.name==='marble'){
        u.captured.value=true
        u.plazaLow.value=this.cameras[0].renderTarget.texture
        u.plazaMid.value=this.cameras[1].renderTarget.texture
        u.plazaHigh.value=this.cameras[2].renderTarget.texture
      }
    }
  }
  dispose(){for(const camera of this.cameras)camera.renderTarget.dispose()}
}

const aperture=`
  varying vec2 uvScene;
  uniform sampler2D view,depthMap;
  uniform float focus,zNear,zFar,opening;
  uniform vec2 resolution;
  float distanceAt(vec2 p){
    return (zNear*zFar)/(zFar-texture2D(depthMap,p).x*(zFar-zNear));
  }
  float diameter(float z){
    return min(1.14,abs(1.-focus/z))*opening;
  }
  void main(){
    vec3 c=texture2D(view,uvScene).rgb;
    float z=distanceAt(uvScene);
    float coc=diameter(z);
    if(coc<.47){gl_FragColor=vec4(c,1.);return;}
    vec3 radiance=c*c;
    float weight=1.;
    vec2 dir=vec2(1.,0.);
    mat2 spin=mat2(-.73736888,.67549029,-.67549029,-.73736888);
    for(int i=0;i<24;i++){
      dir=spin*dir;
      float radius=sqrt((float(i)+.5)/24.)*coc;
      vec2 q=uvScene+dir*radius/resolution;
      float sampleZ=distanceAt(q);
      float allow=sampleZ<z?smoothstep(radius-.67,radius+.81,diameter(sampleZ)):1.;
      vec3 lit=texture2D(view,q).rgb;
      radiance+=lit*lit*allow;
      weight+=allow;
    }
    gl_FragColor=vec4(mix(c,sqrt(radiance/weight),smoothstep(.45,1.86,coc)),1.);
  }`

// Keep far detail in the architecture views. Only the very close tracking
// lens opens up. The circle of confusion follows the real scene depth.
export class Lens {
  private bloom=new Halation()
  private colour?:T.WebGLRenderTarget
  private pixels=new T.Vector2()
  private camera=new T.Camera()
  private shader=new T.ShaderMaterial({
    uniforms:{focus:{value:1},zNear:{value:.1},zFar:{value:100},opening:{value:0},
      view:{value:null},depthMap:{value:null},resolution:{value:this.pixels}},
    depthTest:false,depthWrite:false,
    vertexShader:`varying vec2 uvScene;
      void main(){uvScene=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:aperture,
  })
  private triangle=new T.Mesh(new T.BufferGeometry(),this.shader)
  constructor(){
    this.triangle.frustumCulled=false
    this.triangle.geometry.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3))
  }
  draw(r:T.WebGLRenderer,scene:T.Scene,rig:Camera,drop:Drop){
    const {lens,subject:focus}=rig
    const p=r.getDrawingBufferSize(this.pixels)
    const model=focus<0?undefined:drop.bodies[focus]
    const d=model?lens.position.distanceTo(model.position):100
    if(((d<5&&rig.view==='follow')||rig.optical>.45)&&p.x*p.y<8500000){
      const target=this.colour??=new T.WebGLRenderTarget(p.x,p.y,{
        samples:Math.min(4,r.capabilities.maxSamples),
        depthTexture:new T.DepthTexture(p.x,p.y,T.UnsignedIntType)
      })
      target.setSize(p.x,p.y)
      const u=this.shader.uniforms
      u.view.value=target.texture
      u.depthMap.value=target.depthTexture
      u.focus.value=d
      u.opening.value=Math.min(19,p.y*.0081)*(rig.optical
        ?T.MathUtils.smoothstep(rig.optical,.45,1)*(1-T.MathUtils.smoothstep(lens.fov,8,29))
        :1.-T.MathUtils.smoothstep(d,2.2,5))
      u.zNear.value=lens.near;u.zFar.value=lens.far
      try{r.setRenderTarget(target);r.render(scene,lens)}
      finally{r.setRenderTarget(null)}
      r.render(this.triangle,this.camera)
    }else r.render(scene,lens)
    this.bloom.draw(r,p)
  }
  dispose(){
    this.colour?.dispose()
    this.shader.dispose();this.triangle.geometry.dispose()
    this.bloom.dispose()
  }
}
