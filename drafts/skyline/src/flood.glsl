// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
#ifdef PROJECTORS
uniform highp sampler2D lampRows,obstructions;
float blocked(ivec2 texel,float depth,float width){
  vec2 sampleZ=texelFetch(obstructions,texel,0).rg;
  float blocker=dot(sampleZ,vec2(65280.,255.)/65535.);
  return smoothstep(-width*.28,width,depth-blocker);
}
float transmission(float index,vec2 uv,float z,float slope,float cosine,float footprint){
  const float tile=192.;
  float penumbra=max(.00057,2.*z*slope/tile);
  vec2 cell=vec2(mod(index,10.),floor(index*.1));
  vec2 p=tile*cell+clamp((uv*.5+.5)*tile,1.,tile-1.)-.5;
  ivec2 t=ivec2(floor(p));
  vec2 f=fract(p);
  float d=z-(.00033+penumbra*(.38+.88*(1.-cosine)));
  float a=mix(blocked(t,d,penumbra),blocked(t+ivec2(1,0),d,penumbra),f.x);
  float b=mix(blocked(t+ivec2(0,1),d,penumbra),blocked(t+ivec2(1),d,penumbra),f.x);
  // Leave some reflected light in the recesses between steel members.
  return 1.-mix(a,b,f.y)*mix(.821,.62,footprint);
}
// Lamp output is in scene-linear light. The inverse-square shoulder keeps
// the truss directly above a lamp bright without bleaching an entire deck.
vec3 projectedLight(vec3 point,vec3 N,vec3 eye,vec3 albedo,float rough,float occ){
  int row=clamp(int(point.y*.5),0,319);
  int count=int(texelFetch(lampRows,ivec2(0,row),0).x);
  vec3 key=vec3(0.),bounce=vec3(0.);
  float footprint=smoothstep(.092,1.65,length(fwidth(point)));
  vec3 pigment=pow(max(.016*vec3(1.),albedo),vec3(.51));
  vec3 paintResponse=.276+pigment*.85;
  for(int j=0;j<80;j++){
    if(j>=count)break;
    vec4 lamp=texelFetch(lampRows,ivec2(1+j*3,row),0);
    vec4 axis=texelFetch(lampRows,ivec2(2+j*3,row),0);
    vec3 delta=point-lamp.xyz;
    float depth=dot(delta,axis.xyz);
    float z=depth*lamp.w;
    if(depth<=.43||z>1.)continue;
    vec3 u=normalize(vec3(axis.y,-axis.x,0.)),v=cross(u,axis.xyz);
    vec2 uv=vec2(dot(delta,u),dot(delta,v))/(axis.w*depth);
    float radius=dot(uv,uv);
    vec4 band=texelFetch(lampRows,ivec2(3+j*3,row),0);
    vec2 offset=uv*axis.w*z;
    // Light scattered from neighbouring struts and the floor of the deck.
    // Its spatial falloff is wider than the unoccluded core of each beam.
    float fall=1.-smoothstep(.59,1.,z);
    float skirt=dot(offset,offset)/(.0096+z*z*axis.w*axis.w);
    bounce+=band.rgb*fall*exp2(-1.17*skirt)*(.032+.042*sat(-N.y));
    if(radius>=1.)continue;
    vec3 wi=-normalize(delta);
    float nl=sat(dot(N,wi));
    float pass=transmission(band.w,uv,z,axis.w,nl,footprint);
    float beam=(1.-smoothstep(.06,1.,radius))*(1.-smoothstep(.72,1.,z));
    float attenuation=.377/(.274+dot(delta,delta)*lamp.w*lamp.w);
    vec3 halfway=normalize(wi+eye);
    float spec=pow(sat(dot(halfway,N)),mix(36.,9.,rough));
    vec3 body=paintResponse*(.096+1.124*nl)+vec3(.33*spec*nl);
    key+=band.rgb*(pass*beam*attenuation)*body;
  }
  vec3 sky=vec3(.029,.036,.069)*(.43+.39*sat(N.y)+.41*sat(dot(N,vec3(-.65,.41,.635))));
  vec3 bounced=paintResponse*vec3(.044,.037,.022)*(1.-smoothstep(4.,64.,point.y));
  vec3 diffuse=paintResponse*(sky+min(vec3(.163),bounce)*.79)+bounced;
  vec3 lit=(diffuse+key*.96)*(.48+.52*occ);
  return displayColor(lit);
}
#endif
