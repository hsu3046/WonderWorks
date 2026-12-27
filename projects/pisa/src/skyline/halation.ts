// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three'

// Scatter only the luminous parts of the resolved image. Reading the existing
// MSAA frame preserves the silhouette of the steelwork and the original exposure.
// A fixed-size 2x2 footprint also keeps single windows stable during a drag.
const vertexShader=`
varying vec2 screen;
void main(){
  screen=position.xy*.5+.5;
  gl_Position=vec4(position.xy,0.,1.);
}`
const isolate=`
uniform sampler2D frame;
vec3 light(ivec2 p){
  vec3 c=texelFetch(frame,min(p,textureSize(frame,0)-1),0).rgb;
  float peak=max(c.r,max(c.g,c.b));
  // A saturated red truss is a painted reflector. Only a genuinely luminous
  // source (window, lamp or moon) should leak into surrounding dark pixels.
  float luma=dot(c,vec3(.213,.715,.072));
  return c*c*smoothstep(.604,.978,.91*luma+.09*peak);
}
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy)*2;
  // Store square root energy, to keep weak contributions in an 8-bit target.
  vec3 f=(light(p)+light(p+ivec2(1,0))+light(p+ivec2(0,1))+light(p+ivec2(1)))*.25;
  gl_FragColor=vec4(sqrt(f),1.);
}`
// Overlapping taps suppress stair steps and narrow peaks on the coarser levels.
const spread=`
varying vec2 screen;
uniform sampler2D frame;
vec3 energy(vec2 p){
  vec3 c=texture2D(frame,p).rgb;
  return c*c;
}
void main(){
  vec2 u=1./vec2(textureSize(frame,0));
  vec2 a=vec2(u.x,u.y)*.96,b=vec2(-a.x,a.y);
  vec3 q=.2*energy(screen);
  q+=.134*(energy(screen+a)+energy(screen-a)+energy(screen+b)+energy(screen-b));
  q+=.066*(energy(screen+a+b)+energy(screen-a-b)+energy(screen+a-b)+energy(screen-a+b));
  gl_FragColor=vec4(sqrt(q),1.);
}`
const resolve=`
varying vec2 screen;
uniform sampler2D frame,nearby,midway,distant;
uniform vec3 profile;
vec3 blur(sampler2D map,vec2 uv){
  vec2 d=vec2(.817)/vec2(textureSize(map,0));
  vec2 t=vec2(d.x,-d.y);
  return .25*(texture2D(map,uv+d).rgb+texture2D(map,uv-d).rgb+
              texture2D(map,uv+t).rgb+texture2D(map,uv-t).rgb);
}
void main(){
  vec3 raw=texelFetch(frame,ivec2(gl_FragCoord.xy),0).rgb;
  vec3 a=blur(nearby,screen),b=blur(midway,screen),c=blur(distant,screen);
  vec3 spill=a*a*profile.x+b*b*profile.y+c*c*profile.z;
  // The main renderer has already applied its display curve. Approximate
  // inverse transfer, combine in light, then return to that same curve.
  vec3 glow=sqrt(raw*raw+spill*(1.-raw*raw));
  // Daylight on limestone needs very little scatter. Hold the warmth of
  // highlights and give the cool shade a softer toe.
  vec3 lit=(glow-.436)*1.063+.436;
  lit=lit*vec3(1.012,1.003,.991)+vec3(.0,.003,.013)*(1.-glow);
  gl_FragColor=vec4(clamp(lit,.0,1.),1.);
}`
function stage(uniforms:Record<string,T.IUniform>,fragmentShader:string){
  return new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,depthWrite:false,depthTest:false})
}
export class Halation{
  private frame:T.FramebufferTexture|null=null
  private available=true
  private tested=false
  private levels=Array.from({length:4},()=>new T.WebGLRenderTarget(1,1,{depthBuffer:false,stencilBuffer:false}))
  private first=stage({frame:{value:null}},isolate)
  private blur=stage({frame:{value:null}},spread)
  private finish=stage({
    frame:{value:null},nearby:{value:this.levels[1].texture},midway:{value:this.levels[2].texture},
    distant:{value:this.levels[3].texture},profile:{value:new T.Vector3()}
  },resolve)
  private camera=new T.Camera()
  private triangle=new T.Mesh(new T.BufferGeometry(),this.first)
  constructor(){
    this.triangle.frustumCulled=false
    this.triangle.geometry.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3))
  }
  draw(r:T.WebGLRenderer,{x:w,y:h}:T.Vector2){
    if(!this.available||r.getRenderTarget()||Math.max(w,h)>r.capabilities.maxTextureSize||Math.min(w,h)<16)return
    if(!this.frame||this.frame.image.width!==w||this.frame.image.height!==h){
      this.frame?.dispose()
      this.frame=new T.FramebufferTexture(w,h)
      // The canvas is opaque. Copying three channels to an RGBA8 target
      // is not a valid WebGL2 copy on an RGB drawing buffer.
      this.frame.format=T.RGBFormat
      this.frame.internalFormat='RGB8'
      for(const [i,t] of this.levels.entries()){
        const stride=2**(i+1)
        t.setSize(Math.ceil(w/stride),Math.ceil(h/stride))
      }
      const k=T.MathUtils.smoothstep(h,530,1830)
      this.finish.uniforms.profile.value.set(.032-.009*k,.015,.008+.003*k)
      this.first.uniforms.frame.value=this.finish.uniforms.frame.value=this.frame
    }
    const clear=r.autoClear
    try{
      r.copyFramebufferToTexture(this.frame)
      if(!this.tested){
        this.tested=true
        const gl=r.getContext(),error=gl.getError()
        if(error!==gl.NO_ERROR){
          this.available=false
          console.warn('이 기기에서는 빛 번짐 효과를 생략합니다.',error)
          return
        }
      }
      r.autoClear=false
      for(let i=0;i<this.levels.length;i++){
        if(i)this.blur.uniforms.frame.value=this.levels[i-1].texture
        this.triangle.material=i?this.blur:this.first
        r.setRenderTarget(this.levels[i])
        r.render(this.triangle,this.camera)
      }
      r.setRenderTarget(null)
      this.triangle.material=this.finish
      r.render(this.triangle,this.camera)
    }finally{
      r.setRenderTarget(null)
      r.autoClear=clear
    }
  }
  dispose(){
    this.frame?.dispose()
    for(const t of this.levels)t.dispose()
    this.triangle.geometry.dispose()
    this.first.dispose();this.blur.dispose();this.finish.dispose()
  }
}
