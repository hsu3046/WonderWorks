// SPDX-License-Identifier: GPL-3.0-only
varying vec2 st;
uniform sampler2D frame, lightMap;
uniform vec2 resolution;
uniform vec4 exitLight;
void main() {
  vec2 pixel = 1./resolution;
  vec3 c = texture2D(frame,st).rgb;
  vec4 s = texture2D(lightMap,st)*.24;
  s += texture2D(lightMap,st+pixel*vec2(2.,1.))*.19;
  s += texture2D(lightMap,st+pixel*vec2(-1.,2.))*.19;
  s += texture2D(lightMap,st+pixel*vec2(-2.,-1.))*.19;
  s += texture2D(lightMap,st+pixel*vec2(1.,-2.))*.19;
  vec3 glow = s.rgb;
  vec2 r = vec2(.921,.389);
  for (int i=0;i<8;i++) {
    glow += texture2D(lightMap,st+pixel*r*(6.+float(i)*1.27)).rgb*.125;
    r = mat2(.707,.707,-.707,.707)*r;
  }
  vec2 d = st*2.-1.;
  float vignette = 1. - smoothstep(.24,1.94,dot(d,d))* .61;
  float grain = fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))-.5;
  c *= mix(s.a * s.a,1.,.156+min(.81,glow.r*1.8));
  c += .194*glow;
  c = max(vec3(0.),c*.912*vec3(.975,.988,1.01)-.0029);
  c = pow(c,vec3(1.09))*vignette;
  // Keep flame and crystal cores bright as the corridors fall into shadow.
  float peak=max(c.r,max(c.g,c.b));
  c *= mix(.82,1.,max(exitLight.y,smoothstep(.19,.72,peak)));
  // Scatter the light from the opening itself, including off-axis approaches.
  c += exitLight.z * vec3(1.,.799,.498)*(.09+glow.r*.72+c.r*.33);
  gl_FragColor = vec4(c,1.);
  #include <colorspace_fragment>
  gl_FragColor.rgb *= 1.-.26*exitLight.w;
  gl_FragColor.rgb += grain*.016;
}
