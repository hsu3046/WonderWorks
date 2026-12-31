// SPDX-License-Identifier: GPL-3.0-only
uniform sampler2D tPoses;
in vec4 habit;
out vec3 vPoint;
void main(){
  float phase = fract(uTime*(2.39+.43*habit.y+4.43*habit.z)+habit.x)*32.;
  int i = int(phase);
  vec3 a = texelFetch(tPoses,ivec2(gl_VertexID,i),0).xyz;
  vec3 b = texelFetch(tPoses,ivec2(gl_VertexID,(i+1)%32),0).xyz;
  vec3 p = mix(a,b,fract(phase));
  p*=1.-smoothstep(41.,53.,distance(instanceMatrix[3].xyz,uEye));
  vec4 world = instanceMatrix*vec4(p,1.);
  vPoint=world.xyz;
  gl_Position=projectionMatrix*viewMatrix*world;
}
