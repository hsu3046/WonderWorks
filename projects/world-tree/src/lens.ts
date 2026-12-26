// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Like Bukchon Alley, keep linear highlights until the final pass. The glow of luminous
// pollen has three footprints. Mist is evaluated in space against the moon depth plate.
import {DepthTexture,HalfFloatType,Matrix4,Mesh,NearestFilter,OrthographicCamera,PlaneGeometry,
  ShaderMaterial,UnsignedIntType,Vector2,Vector3,WebGLRenderTarget,type PerspectiveCamera,
  type Scene,type WebGLRenderer} from 'three';
import {samplesFor,warm} from '../runtime/quality';
import {air,type Light} from './light';
import type {Uniforms} from './model';

const vertexShader='varying vec2 uv0; void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}';
const scatters=air+/* glsl */`
uniform sampler2D imageZ;
uniform mat4 world;
uniform vec3 eye;
varying vec2 uv0;
void main(){
  float z=texture2D(imageZ,uv0).x;
  vec4 pos=world*vec4(uv0*2.-1.,z*2.-1.,1.);
  vec3 line=pos.xyz/pos.w-eye;
  float dist=min(length(line),296.);
  vec3 dir=normalize(line);
  float graze=pow(max(0.,dot(dir,uMoon)),7.);
  float start=windHash(gl_FragCoord.xy);
  vec3 haze=vec3(0.);
  for(int i=0;i<12;i++){
    float t=(float(i)+start)/12.;
    vec3 p=eye+dir*dist*t;
    vec3 q=(uLight*vec4(p,1.)).xyz*.5+.5;
    float h=exp(-max(0.,p.y-3.)*.18);
    float seen=step(q.z-.0008,texture2D(uShadow,q.xy).r);
    float value=mix(.2,seen,1.-smoothstep(.4,.5,max(abs(q.x-.5),abs(q.y-.5))));
    float fog=windNoise(p.xz*.045-uWindTravel*.005+vec2(7.,p.y*.12));
    haze+=silver*(.021+.114*graze)*value*(.21+fog)*exp(-.012*max(p.y,0.));
    haze+=h*fog*fog*(.38+.72*value)*vec3(.27,.58,.78);
    float fire=exp(-.004*sq(length(p.xz)-radiusAt(p.y))-.00025*sq(p.y-44.));
    haze+=fire*gold*.37*fog;
  }
  gl_FragColor=vec4(haze*(dist/4400.),1.);
}`;

const prefilter=/* glsl */`
uniform sampler2D source;uniform vec2 texel;uniform bool threshold;
varying vec2 uv0;
void main(){
  vec2 d=texel*.7, e=vec2(-d.x,d.y);
  vec3 c=texture2D(source,uv0).rgb*.25+
    (texture2D(source,uv0+d).rgb+texture2D(source,uv0-d).rgb+
    texture2D(source,uv0+e).rgb+texture2D(source,uv0-e).rgb)*.1875;
  float peak=max(c.r,max(c.g,c.b));
  if(threshold)c*=smoothstep(.39,1.25,peak);
  gl_FragColor=vec4(c,1.);
}`;
const diffuse=/* glsl */`
uniform sampler2D source;uniform vec2 delta;
varying vec2 uv0;
void main(){
  vec3 c=texture2D(source,uv0).rgb*.227027;
  c+=(texture2D(source,uv0+delta*1.3846154).rgb+texture2D(source,uv0-delta*1.3846154).rgb)*.316216;
  c+=(texture2D(source,uv0+delta*3.2307692).rgb+texture2D(source,uv0-delta*3.2307692).rgb)*.070270;
  gl_FragColor=vec4(c,1.);
}`;
const develop=/* glsl */`
uniform sampler2D plate,fine,medium,wide,airlight,imageZ;
uniform vec2 focus;
uniform int taps;
uniform mat4 inverseLens;
float atDepth(vec2 p){
  float d=texture2D(imageZ,p).r*2.-1.;
  return 1./(inverseLens[2].w*d+inverseLens[3].w);
}
// A golden-angle disc on the far side of the focus plane. Reject nearer samples so
// the edge of a carved leaf stays sharp against the out-of-focus glow behind it.
vec3 bokeh(vec2 p) {
  vec3 c=texture2D(plate,p).rgb;
  if(focus.y<.005)return c;
  float d=atDepth(p);
  float radius=clamp(1.-focus.x/d,0.,1.)*focus.y;
  if(radius<.077)return c;
  // The star lens has a disc of only two pixels. A macro photograph
  // still gets the entire aperture when there are larger discs to fill.
  int count=min(taps,radius<.28?9:radius<.51?17:32);
  vec2 pixel=1./vec2(textureSize(plate,0));
  // Scramble the sampling angle in screen space. A bright firefly then fills its
  // defocus disc rather than resolving into a rosette of individual aperture taps.
  float angle=fract(dot(gl_FragCoord.xy,vec2(.75487766,.56984029)))*6.2831853;
  vec2 offset=vec2(cos(angle),sin(angle));
  float weight=1.;
  for(int i=0;i<count;i++){
    offset=mat2(-.737369,.67549,-.67549,-.737369)*offset;
    vec2 sampleAt=p+offset*sqrt(float(i)+.5)*radius*pixel*(9.334/sqrt(float(count)));
    float w=smoothstep(.94,1.15,atDepth(sampleAt)/focus.x);
    vec3 a=texture2D(plate,sampleAt).rgb;
    w*=1.+min(2.,max(a.r,max(a.g,a.b))*3.);
    c+=a*w;weight+=w;
  }
  return c/weight;
}
varying vec2 uv0;
float grain(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
void main(){
  vec2 st=uv0;
  vec3 base=bokeh(st);
  vec3 halo=texture2D(fine,st).rgb*.24+texture2D(medium,st).rgb*.46+texture2D(wide,st).rgb*.76;
  vec3 light=texture2D(airlight,st).rgb;
  vec3 rgb=(base+halo+light)*1.02;
  float r=dot(st-.5,st-.5);
  rgb*=1.-smoothstep(.065,.56,r)*.41;
  // A continuous shoulder keeps detail in the ice and preserves amber in the hottest lights.
  vec3 x=max(vec3(0.),rgb-.003);
  vec3 c=clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);
  c=pow(c,vec3(.45));
  c=mix(vec3(dot(c,vec3(.25,.6,.15))),c,1.06);
  c+=vec3(.012,.023,.052)*exp(-5.*c);
  c+=(grain(gl_FragCoord.xy)-.5)*.013;
  gl_FragColor=vec4(c,1.);
}`;

export function darkroom(renderer:WebGLRenderer,scene:Scene,camera:PerspectiveCamera,light:Light) {
  const frame=new WebGLRenderTarget(1,1,{type:HalfFloatType,depthTexture:new DepthTexture(1,1,UnsignedIntType)});
  const samples=samplesFor(renderer,'RGBA16F');
  const small=()=>new WebGLRenderTarget(1,1,{type:HalfFloatType,depthBuffer:false});
  const mist=small(), lenses=[2,4,10].map(scale=>({scale,a:small(),b:small()}));
  const world={value:new Matrix4()},eye={value:new Vector3()};
  const quad=new PlaneGeometry(2,2), ortho=new OrthographicCamera(-1,1,1,-1,0,1);
  const pass=(fragmentShader:string,uniforms:Uniforms)=>{
    const mat=new ShaderMaterial({uniforms,vertexShader,fragmentShader,depthTest:false,depthWrite:false});
    const mesh=new Mesh(quad,mat);
    mesh.frustumCulled=false;
    return mesh;
  };
  const atmosphere=pass(scatters,{...light.uniforms,imageZ:{value:frame.depthTexture},world,eye});
  const source={value:frame.texture}, delta={value:new Vector2()}, texel={value:new Vector2()}, threshold={value:false};
  const shrink=pass(prefilter,{source,texel,threshold});
  const blur=pass(diffuse,{source,delta});
  const focus={value:new Vector2(10,0)};
  const taps={value:32};
  const print=pass(develop,{focus,taps,imageZ:{value:frame.depthTexture},inverseLens:{value:camera.projectionMatrixInverse},plate:{value:frame.texture},fine:{value:lenses[0].a.texture},medium:{value:lenses[1].a.texture},
    wide:{value:lenses[2].a.texture},airlight:{value:mist.texture}});
  function draw(mesh:typeof blur,target:WebGLRenderTarget|null) {
    renderer.setRenderTarget(target);renderer.render(mesh,ortho);
  }
  function resize(scale:number){
    const {x,y}=renderer.getDrawingBufferSize(light.pixels.value);
    const compact=innerWidth<=680,lightweight=scale<.82;
    taps.value=lightweight?12:compact||scale<.95?20:32;
    const aa=!compact&&!lightweight&&samples>0?Math.min(4,samples):0;
    if(aa!==frame.samples)frame.dispose();
    frame.samples=aa;
    frame.setSize(x,y);
    if(frame.depthTexture){frame.depthTexture.minFilter=NearestFilter;frame.depthTexture.magFilter=NearestFilter;}
    const divisor=lightweight?4:3;
    mist.setSize(Math.ceil(x/divisor),Math.ceil(y/divisor));
    for(const {a,b,scale} of lenses)for(const t of [a,b])t.setSize(Math.ceil(x/scale),Math.ceil(y/scale));
  }
  function render(){
    renderer.setRenderTarget(frame);
    renderer.render(scene,camera);
    world.value.multiplyMatrices(camera.matrixWorld,camera.projectionMatrixInverse);
    eye.value.copy(camera.position);
    draw(atmosphere,mist);
    let prev=frame;
    for(const {a,b} of lenses) {
      source.value=prev.texture;texel.value.set(1/prev.width,1/prev.height);threshold.value=prev===frame;
      draw(shrink,a);
      source.value=a.texture;delta.value.set(1/a.width,0);draw(blur,b);
      source.value=b.texture;delta.value.set(0,1/a.height);draw(blur,a);
      prev=a;
    }
    draw(print,null);
  }
  return {resize,render,focus:focus.value,
    prepare:()=>warm(renderer,scene,camera,frame),
    dispose(){
      for(const target of [frame,mist,...lenses.flatMap(l=>[l.a,l.b])])target.dispose();
      for(const mesh of [atmosphere,blur,shrink,print])mesh.material.dispose();
      quad.dispose();
    }};
}
