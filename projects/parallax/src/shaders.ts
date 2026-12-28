// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Inputs and final display values use the maps' encoded sRGB levels.
export const vertex=`
varying vec3 p;
varying vec2 tex;
#ifdef ORBITAL_SHELL
uniform float terrainCover;
#endif
void main(){
  p=position;
  tex=uv;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  #ifdef ORBITAL_SHELL
  // While both levels are visible, put the orbital surface behind the
  // terrain depth band (<111) but in front of distant planets. Preserve
  // perspective, face order and the depth of nearby spacecraft.
  if(terrainCover>0.){
    float w=gl_Position.w;
    gl_Position.z=w*(1.-.1/(121.+.1*max(0.,w)));
  }
  #endif
}`;
export const orbitalVertex='#define ORBITAL_SHELL\n'+vertex;

export const fragment=`
varying vec3 p;
varying vec2 tex;
uniform sampler2D albedo,cloud,night,relief,rings;
uniform vec3 light,eye,eclipser;
uniform float ratio,shadowSize,solarSize,drift;
uniform int kind;
const float pi=3.14159265;
vec2 coord(vec3 n){
  return vec2(.5+atan(-n.z,n.x)/(2.*pi),.5+asin(clamp(n.y,-1.,1.))/pi);
}
float eclipse(vec3 pt,vec3 l){
  if(shadowSize==0.)return 1.;
  vec3 d=eclipser-pt;
  if(dot(d,l)<0.)return 1.;
  float pen=length(d)*solarSize;
  float size=min(1.,shadowSize/pen);
  return 1.-size*size*(1.-smoothstep(abs(shadowSize-pen),shadowSize+pen,length(cross(d,l))));
}
void main(){
  vec3 n=normalize(p), q=n*vec3(1.,ratio,1.);
  vec3 N=normalize(n/vec3(1.,ratio,1.)), v=normalize(eye-q);
  float mu=max(0.,dot(N,v));
  float limb=1.-mu;
  vec3 base=texture2D(albedo,tex).rgb;
  if(kind==10){
    float grain=base.g*.68+base.r*.32;
    vec3 sun=mix(vec3(1.,.29,.035),vec3(1.,.97,.75),clamp(grain*1.6-.32,0.,1.));
    gl_FragColor=vec4(sun*(.73+.33*sqrt(mu)),1.);return;
  }
  float d=dot(N,light), shade=eclipse(q,light);
  vec3 col;
  if(kind==399){
    // Intersect the line of sight with the cloud shell 8 km above the surface.
    float h=.00126;
    float t=sqrt(mu*mu+2.*h)-mu;
    vec2 cUV=coord(normalize(n+v*t))+vec2(drift,0.);
    vec2 sUV=coord(normalize(n+light*(h/max(.13,d))))+vec2(drift,0.);
    vec2 dx=dFdx(tex),dy=dFdy(tex);
    float clouds=textureGrad(cloud,cUV,dx,dy).r;
    float shadows=textureGrad(cloud,sUV,dx,dy).r;
    // Reintroduce small cloud filaments only inside mapped cloud banks.
    float nearView=1.-smoothstep(1.08,1.75,length(eye));
    vec2 local=cUV*vec2(19.,13.);
    // Mirror the nonpolar belt so neighboring tiles meet at identical texels.
    vec2 uv1=vec2(local.x,.19+.62*abs(fract(local.y)*2.-1.));
    vec2 uv2=vec2(local.y*3.,.22+.56*abs(fract(local.x*3.)*2.-1.));
    float micro=textureGrad(cloud,uv1,dx*19.,dy*16.).r;
    float fine=textureGrad(cloud,uv2,dx.yx*45.,dy.yx*65.).r;
    float detail=(micro-.28)*.72+(fine-.28)*.31;
    clouds=clamp(clouds+nearView*detail*4.*clouds*(1.-clouds),0.,1.);
    float ocean=smoothstep(.035,.145,base.b-base.r)*smoothstep(.01,.055,base.b-base.g);
    vec3 ground=mix(base*vec3(1.04,1.06,1.07),base*vec3(.19,.46,.75),ocean);
    vec3 halfv=normalize(v+light);
    float glint=pow(max(dot(N,halfv),0.),105.)*.52+pow(max(dot(N,halfv),0.),1200.)*.34;
    ground+=ocean*glint*vec3(1.,.91,.79);
    ground*=1.-.57*shadows;
    float a=clamp(clouds*1.4,0.,1.);
    vec3 day=mix(ground,vec3(1.,.995,.99),a)*1.13;
    float sun=smoothstep(-.105,.22,d)*pow(max(.06,d),.31)*sqrt(shade);
    vec3 extinction=mix(vec3(1.,.46,.25),vec3(1.),smoothstep(-.06,.14,d));
    vec3 city=texture2D(night,tex).rgb;
    city=pow(city,vec3(.82))*vec3(1.45,1.04,.63)*(1.-a*.78);
    col=day*extinction*sun+city*(1.-smoothstep(-.19,.03,d));
    col+=vec3(.005,.012,.024)*(1.+clouds);
    float scatter=smoothstep(-.24,.24,d)*sqrt(shade);
    col=mix(col,vec3(.23,.57,1.)*scatter,.33*pow(limb,2.));
    col+=vec3(.12,.31,.63)*(.10+.70*pow(limb,3.))*scatter;
    col=mix(col,col*vec3(.70,.82,.98)+vec3(.055,.099,.16),nearView*scatter*pow(limb,1.6));
    col+=vec3(.30,.65,1.)*pow(limb,7.)*scatter;
    col+=vec3(1.,.35,.08)*exp(-pow(abs(d+.045)*16.,2.))*.18*(.3+limb);
  }else{
    if(kind==301){
      vec2 du=vec2(1./4096.,0.),dv=vec2(0.,1./2048.);
      vec3 tangent=normalize(vec3(n.z,0.,-n.x));
      float dh=(texture2D(relief,tex+du).r-texture2D(relief,tex-du).r)/max(.12,length(n.xz));
      float dvh=texture2D(relief,tex+dv).r-texture2D(relief,tex-dv).r;
      vec3 normal=normalize(N-3.6*(tangent*dh+cross(N,tangent)*dvh));
      d=mix(d,dot(normal,light),smoothstep(-.10,.05,d));
      base=pow(base,vec3(1.65))*vec3(.99,1.,1.055);
    }
    if(kind==6 && light.y*q.y<0.){
      float radius=length(q-light*q.y/light.y);
      if(radius>1.11 && radius<2.32)shade*=1.-.88*texture2D(rings,vec2((radius-1.11)/1.21,.5)).a;
    }
    float sun=pow(max(0.,d),kind==301?.37:.46);
    if(kind==301)sun*=.76+.34*max(0.,dot(v,light));
    col=base*(.024+1.12*sun*sqrt(shade));
    if(kind==4 || kind==2 || (kind>=5 && kind<=8)){
      vec3 tint=kind==4?vec3(1.,.52,.25):(kind==2?vec3(1.,.84,.55):base);
      col+=tint*pow(limb,3.)*smoothstep(-.12,.36,d)*.35;
    }
  }
  gl_FragColor=vec4(col,1.);
}`;

export const air=`
varying vec3 p;
uniform vec3 eye,light,tint;
uniform float height,ratio,terrainCover;
void main(){
  vec3 e=eye/vec3(1.,ratio,1.);
  vec3 dir=normalize(p*(1.+height)-e);
  // Inside the shell an outward ray has its closest point at the eye.
  // Extending it backwards creates a second, inverted atmospheric limb.
  vec3 hit=dot(e,dir)>0.?e:cross(dir,cross(e,dir));
  float h=clamp((length(hit)-1.)/height,0.,1.);
  float d=dot(normalize(hit),light);
  vec3 c=mix(vec3(1.,.28,.06),tint,smoothstep(-.14,.1,d));
  c=mix(c,vec3(.87,.96,1.),.7*exp(-h*20.));
  gl_FragColor=vec4(c,exp(-h*6.5)*smoothstep(-.27,.22,d)*(1.-h)*(1.-terrainCover));
}`;

export const ringFragment=`
varying vec3 p;
uniform sampler2D rings;
uniform vec3 light;
uniform float ratio;
void main(){
  vec3 pt=vec3(p.x,0.,-p.y);
  vec3 ray=normalize(light/vec3(1.,ratio,1.));
  float shade=dot(pt,ray)<0.?smoothstep(.986,1.014,length(cross(pt,ray))):1.;
  vec4 c=texture2D(rings,vec2((length(p)-1.11)/1.21,.5));
  gl_FragColor=vec4(c.rgb*(.12+shade*1.28),min(1.,c.a*1.35));
}`;

export const starVertex=`
attribute float magnitude;
attribute float colorIndex;
varying vec3 rgb;
uniform float pixel;
uniform vec3 velocity;
uniform float beta;
void main(){
  float cosA=dot(position,velocity);
  float invG=sqrt(1.-beta*beta);
  vec3 apparent=(position-velocity*cosA)*invG+velocity*(beta+cosA);
  gl_Position=projectionMatrix*viewMatrix*vec4(normalize(apparent)*9000.,1.);
  float flux=pow(10.,-.19*(magnitude-3.));
  rgb=mix(vec3(.62,.78,1.),vec3(1.,.78,.55),smoothstep(-.1,1.6,colorIndex));
  rgb*=clamp(flux*1.6,.16,2.8)*max(.018,pow(invG,.85));
  gl_PointSize=(1.7+min(flux,3.)*1.8)*pixel;
}`;
export const starFragment=`
varying vec3 rgb;
void main(){
  vec2 a=gl_PointCoord-.5;
  float r=dot(a,a);
  gl_FragColor=vec4(rgb*(exp(-22.*r)+.07*exp(-7.*r)),1.);
}`;
export const galaxy=`
varying vec3 p;
uniform sampler2D sky;
uniform vec3 velocity;
uniform float beta;
void main(){
  vec3 dir=normalize(p);
  float ca=dot(dir,velocity);
  vec3 n=normalize((dir-ca*velocity)*sqrt(1.-beta*beta)+velocity*(ca-beta));
  vec2 uv=vec2(.5-atan(n.y,n.x)/6.2831853,.5+asin(n.z)/3.141593);
  vec3 dust=texture2D(sky,uv).rgb;
  gl_FragColor=vec4(pow(dust,vec3(1.46))*vec3(.42,.49,.61)+vec3(.004,.009,.021),1.);
}`;
