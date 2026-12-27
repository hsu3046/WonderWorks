uniform float clock;
uniform float mood;
uniform sampler2D spectrum;
uniform sampler2D froth;
varying vec3 vTrace;
varying float vRange;
void main(){
  float p=abs(vTrace.y),s=vTrace.x,t=clock;
  vec2 uv=vec2(.112*s-.171*t,.695*p-.261*t);
  vec3 eddy=texture2D(spectrum,uv).rgb-.5;
  vec2 warp=vec2(eddy.r*.119,eddy.b*.136);
  vec2 st=vec2(s*.39-t*.23,p*1.65-t*.68);
  float wind=texture2D(spectrum,st+warp).b;
  float broken=texture2D(froth,st*vec2(.67,.98)+warp).r;
  float foam=texture2D(froth,st*vec2(2.17,1.89)+warp).r;
  float strands=texture2D(froth,vec2(s*.831,p*.418-t*.56)+warp*.52).r;
  float mass=smoothstep(.12,.73,wind+eddy.b*.68+.46-p*.87);
  float alpha=mass*(.12+.8*broken+.43*foam+.63*strands);
  // Nearby spindrift is made of discrete droplets. A soft plume takes
  // over in the distance as individual glints fall below one pixel.
  alpha*=vTrace.z*smoothstep(.0,.17,p)*(1.-smoothstep(.23,.93,p))*smoothstep(3.6,17.,vRange);
  vec3 c=mix(vec3(.58,.871,.896),vec3(1.,1.,1.),min(1.,wind*.61+foam+broken*.65+p));
  c=mix(c,vec3(1.),.62);
  gl_FragColor=vec4(c*mix(vec3(1.),vec3(1.,.84,.66),mood),alpha);
}
