// SPDX-License-Identifier: GPL-3.0-only
import * as T from 'three'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
import {warm} from '../../shared/runtime/quality'
import {motes,bubbles,flow,rippleGLSL} from './current.ts'
import {Garden} from './garden'
import {ShoalShade} from './shade'
import {School,type Swimmer} from './stock'

const moods=[
  [0x102654,0x92dfff,0xf0faff],
  [0x073836,0x97ffe1,0xfff4cd],
  [0x44321d,0xf4cc80,0xffdec0],
  [0x0a1131,0x6587ef,0x9dc1ff],
]
const lens=`
varying vec2 v;
uniform sampler2D colorTex,depthTex;
uniform float clock,focus,aperture,aspect,intensity,overview;
uniform vec3 deep,light;
uniform vec2 pixel;
uniform vec3 eye;
uniform mat3 basis;
uniform float spread;
float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
float depth(vec2 p){return .1/(5.-texture2D(depthTex,p).r*4.98);}
// Apply the water absorption to each tap before blurring. Otherwise the
// rear wall cuts a hard silhouette out of out-of-focus plants.
vec3 sampleWater(vec2 uv,float z,vec3 bg){
  vec3 c=texture2D(colorTex,uv).rgb;
  // Measure water travelled from the front pane, independent of zoom.
  float d=max(0.,z-(eye.z-.36));
  float farWater=smoothstep(.23,.84,d);
  vec3 transmission=exp(-d*d*vec3(1.86,1.32,1.04));
  vec3 tint=mix(vec3(.96,1.,1.),vec3(.68,.87,1.),farWater);
  return mix(bg,c*tint,transmission)+c*step(4.85,z);
}
${rippleGLSL}
// Integrate the light scattered inside the tank. Stop at the first opaque
// surface, so a nearby fish occludes the light coming from behind it.
float shaft(vec3 ray,float end,float jitter){
  float entry=max(0.,(.43-eye.z)/ray.z);
  float path=max(0.,end-entry);
  float result=0.;
  const int steps=5;
  for(int i=0;i<steps;i++){
    vec3 p=eye+ray*(entry+path*(float(i)+jitter)/float(steps));
    vec2 uv=surface(p);
    float pool=exp(-dot(uv*vec2(1.95,1.7),uv*vec2(1.95,1.7)));
    float wave=caustic(uv*.48,clock);
    float poolEdge=sin(uv.x*16.+clock*.32+sin(uv.y*4.7+clock*.21));
    float scatter=.49+.48*wave+.28*poolEdge+.12*sin(uv.x*29.-clock*.24+poolEdge);
    result+=pool*scatter*mix(.18,1.,smoothstep(.06,.91,p.y));
  }
  return result*path/float(steps);
}
void main(){
  float z=depth(v);
  vec2 q=(v-.5)*vec2(aspect,1.);
  vec3 ray=basis*vec3(q*spread,-1.);
  float rear=(-.53-eye.z)/ray.z;
  float waterTop=ray.y>.001 && eye.y<.92?(.92-eye.y)/ray.y:rear;
  float end=min(rear,waterTop);
  vec3 back=eye+ray*end;
  float glow=exp(-dot((back.xy-vec2(-.12,.87))*vec2(1.33,1.65),
                      (back.xy-vec2(-.12,.87))*vec2(1.33,1.65)));
  vec3 bg=deep*(.18+.79*glow);
  if(back.y>.897){
    float shimmer=caustic(back.xz*vec2(.53,.79),clock);
    bg+=light*smoothstep(.897,.92,back.y)*(.017+.024*shimmer);
  }
  float haze=shaft(ray,min(end,z),.25+.5*hash(gl_FragCoord.xy));
  vec3 col=sampleWater(v,z,bg);
  float blur=aperture*smoothstep(.022,.38,abs(focus-z));
  // Keep the near glass crisp. Soften the rear layer slightly in the wide
  // shot while preserving the stronger, tracked focus in close-ups.
  float farBlur=overview*smoothstep(.15,.53,z-eye.z);
  if(farBlur>.08 && z<4.85 && blur<.24){
    vec2 r=pixel*farBlur;
    vec3 sum=col*2.;
    float weight=2.;
    for(int i=0;i<6;i++){
      vec2 uv=v+r;
      float d=depth(uv);
      float w=smoothstep(-.17,-.04,d-z);
      sum+=sampleWater(uv,d,bg)*w;
      weight+=w;
      r=mat2(.5,.866,-.866,.5)*r;
    }
    col=sum/weight;
  }
  if(blur>.6){
    vec2 dir=vec2(cos(hash(gl_FragCoord.xy)*6.28),sin(hash(gl_FragCoord.xy)*6.28));
    float sum=1.;
    int taps=blur<6.?12:20;
    for(int i=1;i<=taps;i++){
      dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
      vec2 uv=v+pixel*dir*(sqrt(float(i)/float(taps))*blur);
      float d=depth(uv);
      float w=smoothstep(.012,.06,abs(d-focus));
      col+=sampleWater(uv,d,bg)*w;
      sum+=w;
    }
    col/=sum;
  }

  col*=1.-.32*smoothstep(.25,.54,abs(v.x-.5))-.27*smoothstep(.3,.52,.5-v.y);
  col+=light*(haze*.116);
  col*=intensity*(1.-.73*dot(v-.5,v-.5));
  col=pow(max(col,vec3(.0)),vec3(1.09));
  gl_FragColor=vec4(col,1.);
  #include <colorspace_fragment>
  gl_FragColor.rgb+=(hash(gl_FragCoord.xy)-.5)*.013;
}`

export class Water {
  renderer=new T.WebGLRenderer({antialias:false,powerPreference:'high-performance'})
  scene=new T.Scene()
  camera=new T.PerspectiveCamera(34,1,.02,5)
  garden=new Garden()
  school=new School()
  target=new T.WebGLRenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1),samples:4,colorSpace:T.SRGBColorSpace})
  uniforms={
    colorTex:{value:this.target.texture},depthTex:{value:this.target.depthTexture},
    clock:{value:0},overview:{value:0},focus:{value:1.4},aperture:{value:0},aspect:{value:1},intensity:{value:1.18},
    deep:{value:new T.Color()},light:{value:new T.Color()},pixel:{value:new T.Vector2()},
    eye:{value:this.camera.position},basis:{value:new T.Matrix3()},spread:{value:1},
  }
  pass=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms:this.uniforms, depthTest:false,depthWrite:false,fragmentShader:lens,
    vertexShader:'varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
  }))
  flat=new T.OrthographicCamera()
  private shoal:ShoalShade
  sun=new T.DirectionalLight(0xf0faff,2.16)
  rim=new T.DirectionalLight(0xb1ddff,1.33)
  focus?:Swimmer
  editing=false
  zoom=1
  pan=new T.Vector2()
  look=new T.Vector3(0,.36,0)
  viewing=new T.Vector3()
  paused=matchMedia('(prefers-reduced-motion: reduce)').matches
  speed=1
  mood=0
  particles=motes(this.uniforms.clock)
  bubbles=bubbles(this.uniforms.clock)
  flow=flow
  constructor(){
    const {renderer,scene,sun,rim}=this
    renderer.shadowMap.enabled=true
    renderer.shadowMap.type=T.PCFShadowMap
    renderer.shadowMap.autoUpdate=false
    renderer.shadowMap.needsUpdate=true
    const pmrem=new T.PMREMGenerator(renderer)
    const room=new RoomEnvironment()
    scene.environment=pmrem.fromScene(room,.05).texture
    scene.environmentIntensity=.38
    room.dispose()
    pmrem.dispose()
    sun.position.set(-.48,1.7,.59)
    sun.castShadow=true
    Object.assign(sun.shadow.camera,{left:-1.18,right:1.18,top:1.1,bottom:-1.1,near:.15,far:4})
    sun.shadow.mapSize.set(2048,2048)
    sun.shadow.normalBias=.0015
    sun.shadow.bias=-.0003
    sun.shadow.radius=4
    this.shoal=new ShoalShade(sun)
    rim.position.set(.34,.53,-.38)
    this.setMood(0)
    scene.add(this.garden.group,this.school.group,this.particles,this.bubbles,sun,rim,new T.HemisphereLight(0xdcefff,0x605877,.63))
    document.body.prepend(renderer.domElement)
    this.resize()
  }
  resize(){
    const w=innerWidth,h=innerHeight
    if(!w || !h)return
    // Bound multisampled colour/depth and the full-screen water pass together.
    const ratio=Math.min(devicePixelRatio,1.65,Math.sqrt(1750000/(w*h)))
    if(this.target.width===Math.floor(w*ratio) && this.target.height===Math.floor(h*ratio)
      && this.camera.aspect===w/h && this.renderer.getPixelRatio()===ratio)return
    this.renderer.setDrawingBufferSize(w,h,ratio)
    const {width,height}=this.renderer.domElement
    this.target.setSize(width,height)
    this.bubbles.material.uniforms.screenHeight.value=height
    this.uniforms.pixel.value.set(1/width,1/height)
    this.camera.aspect=this.uniforms.aspect.value=w/h
  }
  setMood(n:number){
    this.mood=n
    const [deep,light,sun]=moods[n]
    this.uniforms.deep.value.setHex(deep)
    this.uniforms.light.value.setHex(light)
    this.sun.color.setHex(sun)
    this.rim.color.setHex(light)
  }
  reset(){
    this.focus=undefined
    this.zoom=1
    this.pan.set(0,0)
  }
  prepare(){return warm(this.renderer,this.scene,this.camera,this.target)}
  render(dt:number,snap=false){
    const {camera,school,garden,renderer,uniforms,focus}=this
    const elapsed=this.paused?0:dt*this.speed
    if(elapsed || snap)school.step(elapsed,garden.floor)
    uniforms.clock.value=school.time
    garden.update(school.time)
    const a=camera.aspect
    const normal=Math.max(.69,Math.min(1.04,1.51/a))
    const height=focus?Math.max(.165,focus.fish.length*2.45/Math.min(a,1)) : normal/this.zoom
    const center=this.viewing
    if(focus)center.copy(focus.point)
    else if(this.editing)center.set(this.pan.x,-.052,0)
    else center.set(this.pan.x-(a<.8 ? .145 : 0),.385+this.pan.y,0)
    const lerp=snap?1:1-Math.exp(-dt*4.8)
    this.look.lerp(center,focus ? (snap?1:1-Math.exp(-dt*7)) : lerp)
    const elevation=this.editing ? .84 : .13
    camera.position.set(this.look.x*.8,T.MathUtils.lerp(camera.position.y,this.look.y+elevation,lerp),T.MathUtils.lerp(camera.position.z,this.editing ? 1.43 : 1.24,lerp))
    camera.lookAt(this.look)
    const distance=camera.position.distanceTo(this.look)
    // Allow a tracked fish to grow in frame as it approaches the glass.
    const framing=focus ? distance*.34+.66*1.24 : distance
    camera.fov=T.MathUtils.lerp(camera.fov,360/Math.PI*Math.atan(height*.5/framing),lerp)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    uniforms.basis.value.setFromMatrix4(camera.matrixWorld)
    uniforms.spread.value=2*Math.tan(camera.fov*Math.PI/360)
    school.updateDetail(focus,innerHeight/uniforms.spread.value,camera.matrixWorldInverse,distance)
    uniforms.focus.value=distance
    uniforms.overview.value=T.MathUtils.lerp(uniforms.overview.value,
      focus || this.editing ? 0 : this.target.height*.0021,lerp)
    uniforms.aperture.value=T.MathUtils.lerp(uniforms.aperture.value,
      (focus?1:Math.min(.22,(this.zoom-1)*.095))*this.target.height*.014,lerp)
    this.shoal.update(renderer,school.members)
    renderer.setRenderTarget(this.target)
    renderer.render(this.scene,camera)
    renderer.setRenderTarget(null)
    renderer.render(this.pass,this.flat)
  }
}
