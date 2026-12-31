// SPDX-License-Identifier: GPL-3.0-only
in vec4 habit;
out vec3 vPoint,vNormal;
out vec2 vUv;
out float vPale;
void main(){
  vec3 p = position;
  float along=sat(.5-p.x/.13);
  float phase=(along/.95-uTime*(2.72-.36*habit.y)+habit.x)*6.2831853;
  float envelope=.02-.08*along+.16*along*along;
  #ifdef LOACH
    phase+=along*2.65+1.2*sin(uTime+habit.x);
    envelope=.024+.072*along*along;
  #endif
  p.z+=.123*envelope*sin(phase+habit.w*1.72)*(1.+.71*habit.w);
  p.y+=.00096*sin(phase*.5);
  vUv=uv;
  vPale=habit.z;
  p*=1.-smoothstep(17.,24.,distance(instanceMatrix[3].xyz,uEye));
  vec4 world=instanceMatrix*vec4(p,1.);
  vNormal=normalize(mat3(instanceMatrix)*normal);
  vPoint=world.xyz;
  gl_Position=projectionMatrix*viewMatrix*world;
}
