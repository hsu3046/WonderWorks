// SPDX-License-Identifier: GPL-3.0-only
in vec3 vPoint;
in vec4 vMirror;
uniform sampler2D tReflection;
uniform float uStrength;
out vec4 frag;
void main(){
  vec3 p=vPoint;
  vec2 q=p.xz+vec2(0.,p.x*.31);
  vec2 drift=uTime*vec2(.13,.077);
  vec2 wave=texture(tNoise,(q*3.-drift)/256.).xy-.5;
  wave+=(texture(tNoise,(q*13.+drift*3.)/256.).gb-.5)*.44;
  vec3 n=normalize(vec3(wave.x*.022,1.,wave.y*.025));
  vec3 v=normalize(uEye-p);
  float f=.04+.96*pow(1.-sat(dot(v,n)),4.);
  float sun=sunAt(p);
  vec2 uv=.5+.5*vMirror.xy/vMirror.w+wave*.017;
  float inside=smoothstep(0.,.11,min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y)));
  vec3 mirror=texture(tReflection,clamp(uv,0.,1.)).rgb;
  float gloss=pow(sat(dot(sunRay,reflect(-v,n))),360.)*sun;
  float lamp=cone(p,v);
  vec3 bed=vec3(.026,.193,.181)*(.76+1.14*sun+.91*lamp+.96*flecks(q));
  vec3 c=mix(bed,mirror,(.23+.77*f)*inside)+vec3(2.9,2.31,1.83)*gloss;
  frag=vec4(c,(.72+.26*f)*uStrength);
}
