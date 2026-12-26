// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {BackSide, HalfFloatType, Mesh, OrthographicCamera, PlaneGeometry, RepeatWrapping, Scene,
  ShaderMaterial, SphereGeometry, WebGLRenderTarget,type WebGLRenderer} from 'three';
import {air} from './light';
import type {Uniforms} from './model';

// Wind, folds and pigment depend on azimuth and layer only. Evaluate
// each once per angular sample, shared by every pixel at that bearing,
// including the reflection. Elevation and the night stars stay full size.
const sheet=air+/* glsl */`
uniform float uSamples;
void main(){
  float az=(gl_FragCoord.x/uSamples-.5)*6.283185307;
  // Two sheets of light at different depths. A circular domain keeps both
  // the colour and the velocity continuous when the hiker looks due south.
  float farVeil=step(10.,gl_FragCoord.y);
  float z=mix(gl_FragCoord.y*.1,(gl_FragCoord.y-10.)*.25,farVeil);
  float t=uTime*.113;
  float s=az+farVeil*1.23;
  float twist=sin(s*3.-t*.82+1.6)*.093+.048*sin(6.*s+t*.63);
  float arc=s+twist+z*(.037*sin(s*3.+1.-t*.42)+.041*sin(s*2.-1.));
  vec2 flow=vec2(cos(arc),sin(arc));
  float wave=.082*sin(4.*arc-2.59-t*.68)+.071*sin(6.*arc-2.74+t*.46);
  float curl=.026*sin(11.*arc+t*.84+2.7*sin(arc*3.-t*.58)-.63);
  float lift=windNoise(flow*4.6+vec2(t*.53,5.-t*.41));
  float spread=.33+.144*lift+.04*sin(4.*s+t*.43);
  float h=.551+wave+curl+.088*(lift-.5)+z*spread+.104*farVeil;
  // Bands of fine rays drift along the fold. Their shared slow impulse is
  // carried upwards through successive rows instead of flickering in place.
  float a=arc+.011*sin(7.*arc+t*.7)+.008*sin(3.*s-t*.7);
  vec2 fan=vec2(cos(a),sin(a));
  float filament=windNoise(137.*fan+vec2(.31*t,.37*t));
  float drape=windNoise(44.*fan+vec2(6.+t*.43,-t*.33));
  float pulse=windNoise(10.*flow+vec2(t*.96,2.6-t*.82+z*1.73));
  float ray=.51+.38*drape+.33*filament+.12*pulse;
  float strength=.40+.57*windNoise(flow*3.7+vec2(1.74-t*.62,2.+t*.52))+.12*pulse;
  vec3 green=mix(vec3(.042,.73,.49),vec3(.035,.42,.56),.62*lift);
  vec3 pigment=mix(green,vec3(.29,.093,.55),smoothstep(.13,.83,z+.25*(pulse-.5)+.23*farVeil));
  float density=exp(-z*3.2)*strength*ray*mix(1.,.42,farVeil);
  gl_FragColor=vec4(pigment*density,h);
}`;

const sky = air + /* glsl */`
uniform sampler2D tAurora;
varying vec3 direction;
uniform sampler2D tMoon;
float fbm(vec2 p){
  mat2 warp=mat2(1.61,-1.24,1.24,1.61);
  float n=0., a=.53;
  for(int i=0;i<5;i++){n+=a*windNoise(p);p=warp*p+31.7;a*=.49;}
  return n;
}
// Thin folds of ionised air. Successive samples are further up the same curtain.
// A moving coordinate along the folds gives neighbouring shafts a shared rhythm.
vec3 aurora(vec2 uv){
  float s=uv.x/6.283185307+.5;
  vec3 sum=vec3(0.);
  for(int i=0;i<14;i++){
    vec4 row=texture2D(tAurora,vec2(s,(float(i)+.5)/14.));
    // Overlapping Gaussian profiles give a feathered lower edge, without
    // the fourteen crease lines left by an absolute-value falloff.
    float h=uv.y-row.a;
    float width=i<10?15.9-.63*float(i):8.2;
    float n=h*width;
    sum+=row.rgb*(exp(-n*n)+.15*exp(-.205*n*n));
  }
  return sum*.354*(1.-smoothstep(1.24,1.51,uv.y));
}
float stars(vec2 uv,float seed){
  vec2 id=floor(uv)+seed, f=fract(uv)-.5;
  float lum=windHash(id);
  vec2 offset=vec2(windHash(id+31.9),windHash(id+2.5))-.5;
  f-=.76*offset;
  float fire=pow(lum,25.);
  return step(.887,lum)*(.16+1.24*fire)*exp(-dot(f,f)*mix(390.,74.,fire))*(.78+.21*sin(uTime*2.+fire*66.));
}
void main(){
  vec3 d=normalize(direction);
  float y=clamp(d.y,0.,1.), t=uTime*.012;
  float glow=max(dot(d,uMoon),0.);
  vec3 c=mix(vec3(.003,.008,.031),vec3(.067,.157,.28),exp(-y*4.7));
  // A normalized float can overshoot one by an ulp at the zenith. A single
  // non-finite highlight would contaminate every tap of the three halo levels.
  float az=dot(d.xz,d.xz)<1e-10?0.:atan(d.x,-d.z);
  vec2 uv=vec2(az,asin(clamp(d.y,-1.,1.)));
  float smoke=fbm(d.xz*3.7+vec2(t,11.+d.y*3.4));
  c+=vec3(.024,.018,.074)*smoothstep(.31,.81,smoke);
  if(d.y>.1){
    c+=aurora(uv)*smoothstep(.12,.4,y);
    // Concentric coordinates stay continuous at the pole as well as the seam.
    vec2 starField=d.xz/(1.+y);
    float points=stars(starField*107.,8.)+stars(starField*183.,20.)*.42;
    c+=vec3(.81,.94,1.)*points*smoothstep(.15,.56,y);
  }
  // Equirectangular lunar map from Moonlit River. A lightly shadowed limb preserves its relief.
  vec3 right=normalize(cross(uMoon,vec3(0,1,0)));
  vec3 top=cross(right,uMoon);
  vec2 q=vec2(dot(d,right),dot(d,top))/.043;
  float r=length(q);
  c+=vec3(.038,.089,.14)*pow(glow,25.)+vec3(.11,.16,.19)*pow(glow,248.);
  if(r<1.018&&glow>.95){
    vec3 n=vec3(q,sqrt(max(.0,1.-r*r)));
    vec2 face=vec2(atan(n.x,n.z)/6.2831853+.5,asin(clamp(n.y,-1.,1.))/3.14159265+.5);
    vec3 rock=texture2D(tMoon,face).rgb;
    vec3 light=(rock*1.96+.16)*vec3(1.,1.03,1.04)*(.55+.65*max(0.,dot(n,normalize(vec3(-.36,.25,.94)))));
    c=mix(c,light,1.-smoothstep(.989,1.012,r));
  }
  vec2 deck=d.xz/(y+.19)*1.55+vec2(t,.19*t);
  float cloud=smoothstep(.37,.79,fbm(deck)+.063*fbm(deck*3.7));
  c=mix(c,vec3(.093,.157,.24)+vec3(.075,.18,.28)*pow(glow,29.),cloud*(.15+.46*exp(-y*5.4)));
  c=mix(vec3(.061,.12,.179),c,smoothstep(-.045,.15,d.y));
  gl_FragColor=vec4(c,1.);
}`;

export function night(scene:Scene,uniforms:Uniforms,maxTextureSize:number) {
  const width=Math.min(4096,maxTextureSize);
  const lut=new WebGLRenderTarget(width,14,{type:HalfFloatType,depthBuffer:false});
  lut.texture.wrapS=RepeatWrapping;
  const lens=new OrthographicCamera(-1,1,1,-1,0,1);
  const ribbon=new Mesh(new PlaneGeometry(2,2),new ShaderMaterial({uniforms:{...uniforms,uSamples:{value:width}},
    vertexShader:'void main(){gl_Position=vec4(position,1.);}',fragmentShader:sheet,
    depthTest:false,depthWrite:false}));
  ribbon.frustumCulled=false;
  const mat=new ShaderMaterial({uniforms:{...uniforms,tAurora:{value:lut.texture}},side:BackSide, depthWrite:false,
    vertexShader:`varying vec3 direction;
      void main(){direction=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}`,
    fragmentShader:sky,
  });
  const stars=new Mesh(new SphereGeometry(50,32,20),mat);
  stars.renderOrder=9; stars.frustumCulled=false;
  stars.name='Auroral curtain · winter moon';
  scene.add(stars);
  return {
    update(renderer:WebGLRenderer){
      const previous=renderer.getRenderTarget();
      renderer.setRenderTarget(lut);
      renderer.render(ribbon,lens);
      renderer.setRenderTarget(previous);
    },
    dispose(){ribbon.geometry.dispose();ribbon.material.dispose();lut.dispose()},
  };
}
