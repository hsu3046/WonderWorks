// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { samplesFor, warm } from '../runtime/quality';

// A faint spread of the lit water across dark edges, and across the thick acrylic.
// The scene shaders already evaluate colour in display space.
const screen=/* glsl */`
varying vec2 vUv;
void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}
`;
const diffuse=/* glsl */`
uniform sampler2D frame;
uniform vec2 width;
varying vec2 vUv;
void main(){
  vec3 light=texture2D(frame,vUv).rgb*.227027;
  light+=texture2D(frame,vUv+width*1.384615).rgb*.316216;
  light+=texture2D(frame,vUv-width*1.384615).rgb*.316216;
  light+=texture2D(frame,vUv+width*3.230769).rgb*.070270;
  light+=texture2D(frame,vUv-width*3.230769).rgb*.070270;
  gl_FragColor=vec4(light,1.);
}`;
const glass=/* glsl */`
uniform sampler2D frame;
uniform sampler2D spread;
uniform vec2 pixel;
varying vec2 vUv;
void main(){
  vec2 q=vUv-.5;
  float radial=dot(q,q);
  vec2 p=.5+q*(.996+radial*.008);
  vec2 fringe=pixel*q*radial*3.3;
  vec3 c=texture2D(frame,p).rgb;
  vec3 a=texture2D(frame,p+pixel*vec2(.6,.6)).rgb;
  vec3 b=texture2D(frame,p+pixel*vec2(-.6,.6)).rgb;
  vec3 d=texture2D(frame,p+pixel*vec2(.6,-.6)).rgb;
  vec3 e=texture2D(frame,p-pixel*vec2(.6,.6)).rgb;
  c=mix(c,(a+b+d+e)*.25,.28+.46*radial);
  c.r=mix(c.r,texture2D(frame,p-fringe).r,.55);
  c.b=mix(c.b,texture2D(frame,p+fringe).b,.58);
  vec3 g=texture2D(spread,p).rgb;
  float bright=dot(g,vec3(.12,.63,.25));
  c+=max(g-.24,vec3(0.))*smoothstep(.21,.82,bright)*.27;
  c=mix(c,g,.039);
  c*=vec3(.965,1.04,1.074);
  c+=vec3(.063,.045,.033)*smoothstep(.52,.92,bright);
  c=pow(max(vec3(.0),c),vec3(1.09,1.066,1.026));
  c*=1.-.72*radial;
  c+=.012*(fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5);
  gl_FragColor=vec4(c,1.);
}`;

export function optics(renderer:T.WebGLRenderer,scene:T.Scene,camera:T.PerspectiveCamera) {
  const params={depthBuffer:false,minFilter:T.LinearFilter,magFilter:T.LinearFilter};
  const first=new T.WebGLRenderTarget(1,1,{samples:innerWidth>650?samplesFor(renderer,'RGBA8'):0});
  const x=new T.WebGLRenderTarget(1,1,params), y=new T.WebGLRenderTarget(1,1,params);
  const pixel=new T.Vector2(),stepX=new T.Vector2(),stepY=new T.Vector2();
  const plane=new T.PlaneGeometry(2,2);
  const quad=new T.Scene(), eye=new T.OrthographicCamera(-1,1,1,-1,0,2);
  const pass=(source:T.Texture,width:T.Vector2,fragmentShader:string)=>{
    const material=new T.ShaderMaterial({vertexShader:screen,fragmentShader,depthTest:false,depthWrite:false,
      uniforms:{frame:{value:source},width:{value:width},pixel:{value:pixel},spread:{value:y.texture}}});
    return material;
  };
  const horizontal=pass(first.texture,stepX,diffuse), vertical=pass(x.texture,stepY,diffuse);
  const finish=pass(first.texture,pixel,glass);
  const mesh=new T.Mesh(plane,horizontal);
  mesh.frustumCulled=false;
  quad.add(mesh);
  renderer.info.autoReset=false;
  function draw(){
    renderer.info.reset();
    renderer.setRenderTarget(first);
    renderer.render(scene,camera);
    mesh.material=horizontal;renderer.setRenderTarget(x);renderer.render(quad,eye);
    mesh.material=vertical;renderer.setRenderTarget(y);renderer.render(quad,eye);
    mesh.material=finish;renderer.setRenderTarget(null);renderer.render(quad,eye);
  }
  return {
    resize(width:number,height:number) {
      const w=Math.max(1,Math.floor(width)),h=Math.max(1,Math.floor(height));
      const lowW=Math.ceil(w/4),lowH=Math.ceil(h/4);
      first.setSize(w,h);x.setSize(lowW,lowH);y.setSize(lowW,lowH);
      pixel.set(1/w,1/h);
      stepX.set(1.65/lowW,0); stepY.set(0,1.65/lowH);
    },
    async prepare(){await warm(renderer,scene,camera,first);draw()},
    draw,
    dispose() {
      for(const target of [first,x,y])target.dispose();
      for(const material of [horizontal,vertical,finish])material.dispose();
      plane.dispose();
    }
  };
}
