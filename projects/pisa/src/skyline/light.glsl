// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// A common display-referred palette keeps distant geometry, sky and glass continuous.
uniform vec3 sun, horizon, zenith, sunColor;
uniform float night, amber, clockTime;
uniform vec2 pixels;
uniform sampler2D grain;
uniform highp sampler2DShadow shade,detailShade;
uniform mat4 detailMatrix;
uniform vec3 detailParams;
uniform vec4 detailWindow;
uniform float shadowScale,shadowRange;
uniform mat4 shadowMatrix;
uniform float shadowStep;
float sat(float x){return clamp(x,0.,1.);}
float noise(vec2 p){
  vec2 q=floor(p), t=fract(p); t=t*t*(3.-2.*t);
  return texture2D(grain,(q+t+.5)/256.).r;
}
float fbm(vec2 p){
  mat2 w=mat2(1.72,1.06,-1.06,1.72);
  float v=noise(p)*.5;
  p=w*p;v+=.25*noise(p);
  p=w*p;v+=.135*noise(p);
  p=w*p;v+=.075*noise(p);
  return v+.04*noise(w*p);
}
float dither(){
  return fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
}
vec3 air(vec3 dir) {
  float v=max(0.,dir.y);
  float sunDist=max(0.,1.-dot(dir,sun));
  float spread=exp2(-sunDist*4.);
  float grade=1.-exp(-pow(v*4.65,1.12));
  vec3 top=mix(zenith,zenith*vec3(1.06,1.,1.),spread);
  vec3 col=mix(horizon,top,grade);
  col+=vec3(.99,.59,.39)*spread*(.067+.093*amber)*exp(-v*2.4)*(1.-night);
  col+=sunColor*(.082*exp(-18.*sunDist)+.103*exp(-140.*sunDist));
  return col;
}
// Hardware bilinear PCF. Offsets follow the receiver plane, so a low sun can
// rake across the base of a tower without a metre-wide gap at its feet.
float filterShadow(highp sampler2DShadow depth,vec3 world,vec3 n,float radius,mat4 projection,vec3 params) {
  float scale=params.x,stepSize=params.y,range=params.z;
  float nl=dot(n,sun);
  if(nl<=.001)return 1.;
  vec4 sc=projection*vec4(world+n*scale*(.21+.54*(1.-nl)),1.);
  vec3 uv=sc.xyz*.5+.5;
  float e=max(abs(uv.x-.5),abs(uv.y-.5));
  if(e>=.5||uv.z<=0.||uv.z>1.)return 1.;
  vec2 slope=(mat3(projection)*n).xy*(.5*scale/stepSize)*range/max(.075,nl);
  float bias=(.14+.26*(1.-nl))*range*stepSize;
  vec2 a=vec2(.92388,.38268)*stepSize*radius;
  vec2 b=vec2(-a.y,a.x);
  vec3 p=vec3(uv.xy,uv.z-bias);
  vec3 x=vec3(a,dot(slope,a)),y=vec3(b,dot(slope,b));
  float light=texture(depth,p)*2.;
  light+=texture(depth,p+x)+texture(depth,p-x);
  light+=texture(depth,p+y)+texture(depth,p-y);
  light+=texture(depth,p+.52*(x+y))+texture(depth,p-.52*(x+y));
  light+=texture(depth,p+.52*(x-y))+texture(depth,p-.52*(x-y));
  return mix(.1*light,1.,smoothstep(.46,.5,e));
}
float shadow(vec3 world,vec3 n,float radius){
  n=dot(n,sun)<0.?-n:n;
  vec3 mainParams=vec3(shadowScale,shadowStep,shadowRange);
  if(detailParams.x>0.){
    vec3 samplePos=(detailMatrix*vec4(world,1.)).xyz;
    vec2 delta=abs(samplePos.xy-detailWindow.xy);
    float edge=max(delta.x,delta.y);
    if(edge<detailWindow.w&&abs(samplePos.z)<.99){
      float detail=filterShadow(detailShade,world,n,radius,detailMatrix,detailParams);
      if(edge<=detailWindow.z)return detail;
      float farLight=filterShadow(shade,world,n,radius,shadowMatrix,mainParams);
      return mix(detail,farLight,smoothstep(detailWindow.z,detailWindow.w,edge));
    }
  }
  return filterShadow(shade,world,n,radius,shadowMatrix,mainParams);
}
