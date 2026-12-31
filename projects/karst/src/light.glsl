// SPDX-License-Identifier: GPL-3.0-only
uniform sampler2D tSun, tNoise, tFocus, tPenumbra;
uniform vec3 uEye, uView, uAim;
uniform float uTime, uTorch;
const vec3 sunRay = vec3(-.3545, .9094, -.2183);
float lamp(vec3 r, float size) { return 1./(1.+dot(r,r)/(size*size)); }
float sat(float v) { return clamp(v,0.,1.); }
float sq(float v) { return v*v; }
float noise2(vec2 p) { return texture(tNoise,p/256.).x; }
vec3 sunUV(vec3 p) {
  vec2 uv = vec2(p.x+.39*p.y, -p.z-.24*p.y);
  if (p.z > -51.) return vec3((uv-vec2(2.,26.))/38.+.5,0.);
  if (p.z > -97.) return vec3((uv-vec2(9.5,70.))/26.+.5,1.);
  return vec3((uv-vec2(-8.,128.))/28.+.5,2.);
}
float sunDepth(vec3 st) {
  return texture(tSun,vec2(st.x,(st.y+st.z)/3.)).r;
}
float sunAt(vec3 p) {
  vec3 uv = sunUV(p);
  if (max(abs(uv.x-.5),abs(uv.y-.5))>.49) return 0.;
  float surface = p.z < -96. ? -16. : 0.;
  if(p.y<surface-.015){
    vec2 coord=vec2(uv.x,(uv.y+uv.z)/3.);
    return .59*textureLod(tPenumbra,coord,3.38).r;
  }
  // A small percentage-closer footprint keeps a hard stepped shadow out of
  // the close-up views near a wet cliff or moving leaf.
  vec3 base=vec3((floor(uv.xy*512.-.5)+.5)/512.,uv.z);
  vec3 o=vec3(1./512.,0.,0.);
  vec2 f=(uv.xy-base.xy)*512.;
  vec4 depths=vec4(sunDepth(base),sunDepth(base+o),sunDepth(base+o.yxz),sunDepth(base+o.xxy));
  vec4 vis=smoothstep(vec4(-.193),vec4(-.026),vec4(p.y)-depths);
  return mix(mix(vis.x,vis.y,f.x),mix(vis.z,vis.w,f.x),f.y);
}
vec3 opening(vec3 p) {
  if(p.z > -51.) return vec3(-5.4,20.,-32.);
  if(p.z > -97.) return vec3(1.1,23.,-75.6);
  return vec3(-15.6,16.,-133.);
}
float levelAt(vec3 p) { return p.z < -96. ? -16. : 0.; }
float cone(vec3 p, vec3 v) {
  float shape = dot(-v,uAim);
  float t = smoothstep(.72,.977,shape)*.19 + smoothstep(.924,.9997,shape)*.76 + .054;
  float nearField = .31+.69*smoothstep(.34,2.42,distance(p,uEye));
  return uTorch * t * nearField * lamp(p-uEye,4.95);
}
float flecks(vec2 uv) {
  vec2 wobble = texture(tNoise,(uv*.99+uTime*.41)/256.).xy-.5;
  vec2 q = uv*.151 + wobble*.027;
  float a = texture(tFocus,q+uTime*vec2(.008,.004)).r;
  float b = texture(tFocus,q.yx-uTime*vec2(.006,.0071)).r;
  return min(a,b)*1.13+.36*(a+b);
}
