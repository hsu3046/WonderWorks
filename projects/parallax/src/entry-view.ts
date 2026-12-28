// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import type {EarthEntry} from './entry.ts';

// Composite in the final camera pass. The incoming flow splits around the
// nose and rolls back along both sides, with a hot contact layer inside a
// broader plume. Texture coordinates travel with the gas, not the clock rate.
const vertexShader=`
varying vec2 screen;
void main(){
  screen=position.xy*.5+.5;
  gl_Position=vec4(position.xy,0.,1.);
}`;
const fragmentShader=`
varying vec2 screen;
uniform sampler2D grain,windowView;
uniform float flux,travel,clockTime,incidence,aspect;
uniform vec3 velocity;
vec4 turbulent(vec2 p){
  vec2 ip=floor(p),f=fract(p);
  return textureLod(grain,(ip+f*f*(3.-2.*f)+.5)/512.,0.);
}
vec3 swirl(vec2 p){
  vec3 a=turbulent(p).rgb;
  vec3 b=turbulent(p*2.13+a.yx).gbr;
  vec3 c=turbulent(p*4.36+a.xz-b.yz).brg;
  vec3 d=turbulent(p*9.21+b.yz).rgb;
  return (.51*a+.26*b+.15*c+.08*d)-.5;
}
float square(float a){return a*a;}
// Blend advected noise fields through the stagnation region. A step
// change in phase at the dividing streamline would leave a visible seam.
vec3 vortex(vec2 p,float w){
  if(w<=.0)return swirl(p+vec2(71.3,13.9));
  vec3 r=swirl(p);
  if(w>=1.)return r;
  return mix(swirl(p+vec2(71.3,13.9)),r,w);
}
// Incandescent flecks shed from the leading edge. Filament lengths follow
// the flow. Smooth the fine transverse profile over the pixel footprint.
float streaks(vec2 uv,float seed){
  vec2 p=uv*vec2(2.5,62.);
  float span=max(.026,fwidth(p.y)*.56);
  vec4 cell=turbulent(floor(p)+seed);
  vec2 d=fract(p)-vec2(.5,.18+.64*cell.y);
  float core=exp(-square(d.y/span))*.035/span;
  float trail=exp(-abs(d.x)*mix(10.,43.,cell.x)*(d.x>0.?2.8:.62));
  return core*trail*smoothstep(.78,.98,cell.z);
}
void main(){
  vec2 q=screen*2.-1.;
  vec2 shift=velocity.xy*vec2(.64/max(1.,aspect),.45);
  vec2 p=q-shift;
  p.y+=.038*sin(clockTime*1.31+p.x*2.1)+.07*p.x;
  float t=travel;
  float x=sqrt(p.x*p.x+.003);
  float leftRight=smoothstep(-.19,.16,p.x);
  float pulse=.056*sin(3.83*t+p.x*3.9+p.y*1.47)+.066*sin(5.01*p.x-2.72*t);
  float side=smoothstep(-.95,.05,p.y);
  float a=mix(x,1.37+p.y,side)+.16*x;
  float width=length(vec2(p.x,max(.0,.14-p.y)*.83))-.14*max(p.y,0.)+pulse*.84;
  float facing=1.-smoothstep(-.9,.92,p.y);
  float branch=1.-leftRight;
  vec2 stream=vec2(a-1.33*t,width);
  float roll=sin(7.*a-6.1*t+branch*3.)*.039;
  vec3 eddy=vortex(stream*vec2(1.64,4.1)+vec2(.0,.46*clockTime),leftRight);
  float bend=roll+eddy.x*.36+eddy.z*.16;
  vec2 jet=stream+vec2(.15*eddy.y+.18*branch,.52*bend);
  vec3 lick=vortex(jet*vec2(3.6,16.)-vec2(.48*t,clockTime*.45),leftRight);
  vec4 fine=turbulent(jet*vec2(9.,107.)+lick.yz*2.8);
  float noise=eddy.x+.58*lick.y+.11*(fine.x-.5);
  float view=clamp(.63-.41*velocity.z,.46,1.);
  float e=flux*view;
  float shape=width+.74*bend+.075*lick.z+.013*fine.y;
  float boundary=1.182-.252*e-.053*incidence;
  float front=shape-boundary;
  float rise=smoothstep(-.34,.15,front+noise*.21);
  float sheath=exp(-abs(front)*11.)*(.46+1.2*facing);
  float crest=exp(-abs(front+.04*lick.y)*42.);
  float veil=.33*exp(-abs(width-boundary)*3.1);
  float turbulence=max(.02,.48+noise+.43*lick.x+.17*fine.y);
  float fire=rise*(.02+2.47*turbulence*turbulence)+sheath*turbulence*(1.8+2.6*lick.z);
  fire*=.25+.75*exp(-max(0.,front-.075)*9.);
  float filaments=crest*(.52+2.1*eddy.y+lick.z)+
    rise*max(.0,fine.x+.76*lick.x-.56)*turbulence;
  float hot=e*e*(.58+1.12*facing);
  float luminous=hot*(veil+fire+max(.0,filaments));
  float embers=streaks(vec2(a-2.71*t+branch,width+roll*.25),.15)
    +streaks(vec2((a-2.03*t)*.76+branch,width-.037*p.y),16.45);
  float sparks=embers*hot*smoothstep(.37,.86,width)*6.;
  float bloom=hot*(.017+.76*veil+.27*rise+sheath*.21);
  float clear=smoothstep(.29,.83,width);
  vec2 distortion=(eddy.yz+.56*lick.xy)*e*(.005*clear+.018*rise);
  vec3 background=texture2D(windowView,screen+distortion).rgb;
  // Input from the planetary shaders is already display RGB. Integrate
  // extinction and emission once in linear light and then encode once.
  vec3 scene=pow(max(vec3(0.),background),vec3(2.2));
  scene*=exp(-vec3(.57,.94,1.32)*(bloom+.39*luminous));
  vec3 glow=vec3(1.41,.015,.009)*bloom+vec3(2.39,.21,.018)*luminous;
  glow+=vec3(2.1,1.06,.62)*max(0.,luminous-1.17)*(.42+.79*e);
  glow+=vec3(5.4,2.8,.86)*sparks;
  vec3 outLight=1.-(1.-scene)*exp(-glow);
  gl_FragColor=vec4(pow(max(vec3(.0),outLight),vec3(1./2.2)),1.);
}`;

export function entryView(scene:T.Scene,camera:T.PerspectiveCamera,grain:T.DataTexture){
  const size=new T.Vector2(),inverse=new T.Quaternion();
  const u={
    grain:{value:grain},windowView:{value:null as T.FramebufferTexture|null},
    flux:{value:0},travel:{value:0},clockTime:{value:0},incidence:{value:0},
    aspect:{value:1},velocity:{value:new T.Vector3()}
  };
  const plane=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms:u,vertexShader,fragmentShader,transparent:true,depthWrite:false,depthTest:false,blending:T.NoBlending
  }));
  plane.frustumCulled=false;plane.visible=false;plane.renderOrder=10;scene.add(plane);
  plane.onBeforeRender=renderer=>{
    renderer.getDrawingBufferSize(size);
    let frame=u.windowView.value;
    if(!frame||frame.image.width!==size.x||frame.image.height!==size.y){
      frame?.dispose();
      frame=new T.FramebufferTexture(size.x,size.y);
      frame.minFilter=frame.magFilter=T.LinearFilter;
      u.windowView.value=frame;
    }
    renderer.copyFramebufferToTexture(frame);
  };
  return (entry:EarthEntry|undefined,direction:T.Vector3)=>{
    plane.visible=!!entry&&entry.heat>.004;
    if(!plane.visible||!entry){
      // No framebuffer copy, allocation or fragment work outside reentry.
      if(u.windowView.value){u.windowView.value.dispose();u.windowView.value=null}
      return;
    }
    u.flux.value=entry.heat;
    u.travel.value=entry.flow;u.clockTime.value=entry.time;
    u.incidence.value=Math.min(1,Math.max(0,entry.angle/65));
    u.aspect.value=camera.aspect;
    u.velocity.value.copy(direction).applyQuaternion(inverse.copy(camera.quaternion).invert());
  };
}
