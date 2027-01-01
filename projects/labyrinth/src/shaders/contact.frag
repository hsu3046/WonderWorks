// SPDX-License-Identifier: GPL-3.0-only
varying vec2 st;
uniform vec2 clip, resolution, viewSize;
uniform sampler2D frame, depthMap;
vec3 positionAt(vec2 p) {
  float d = texture2D(depthMap,p).r;
  float z = clip.x*clip.y / (clip.y+d*(clip.x-clip.y));
  return vec3((p*2.-1.)*viewSize, -1.) * z;
}
void main() {
  vec2 px = 1./resolution;
  vec2 center = (floor(st*resolution)+.5)*px;
  vec3 p = positionAt(center);
  vec3 right = positionAt(center+vec2(px.x,0.))-p;
  vec3 left = p-positionAt(center-vec2(px.x,0.));
  vec3 above = positionAt(center+vec2(0.,px.y))-p;
  vec3 below = p-positionAt(center-vec2(0.,px.y));
  vec3 N = normalize(cross(abs(right.z)<abs(left.z)?right:left,abs(above.z)<abs(below.z)?above:below));
  float noise = fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
  float a = 6.283*noise;
  vec2 ray = vec2(cos(a),sin(a));
  float shadow = 0.;
  float radius = min(.28,.302/(-p.z*viewSize.y));
  for (int i=0;i<13;i++) {
    float f = (float(i)+noise+.5)/13.;
    vec2 point = center + ray*(.067+f*f*.94)*radius*vec2(resolution.y/resolution.x,1.);
    vec3 diff = positionAt(point)-p;
    float r2 = dot(diff,diff);
    float omega = max(.0,dot(N,diff)*inversesqrt(.00001+r2)-.073);
    shadow += omega * smoothstep(.0,.003,sqrt(r2)) * (1.-smoothstep(.008,.48,r2));
    ray = mat2(-.7374,.6755,-.6755,-.7374)*ray;
  }
  // Stone that has faded into the haze must not keep a dark outline.
  shadow *= 1.-smoothstep(9.,21.,-p.z);
  vec3 c = texture2D(frame,st).rgb;
  vec3 halo = max(c-vec3(.57),vec3(.0));
  gl_FragColor = vec4(halo, clamp(1.-shadow*.216,.18,1.));
}
