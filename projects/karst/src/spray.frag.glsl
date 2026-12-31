// SPDX-License-Identifier: GPL-3.0-only
in vec2 vUv;
in float vAlpha,vCloud;
in vec3 vPoint;
out vec4 frag;
uniform sampler2D tOpaque;
uniform float uSeparate;
void main() {
  if(uSeparate>.5 && gl_FragCoord.z>texelFetch(tOpaque,ivec2(gl_FragCoord.xy),0).x) discard;
  float circle=sat(1.-dot(vUv,vUv)*4.);
  float f=texture(tNoise,(vUv*4.+vPoint.xz-uTime*.34)/256.).r;
  float a=circle*circle*vAlpha*mix(1.,.28+1.07*f,vCloud);
  float above=vPoint.y-levelAt(vPoint);
  a*=smoothstep(-.04,.09,above)*smoothstep(.14,.85,distance(vPoint,uEye));
  if(a<.001) discard;
  float s=sunAt(vPoint)*.58;
  frag=vec4(mix(vec3(.74,.87,.91),vec3(.27,.40,.44),vCloud)*(1.+s),a);
}
