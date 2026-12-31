// SPDX-License-Identifier: GPL-3.0-only
in vec2 tint;
out vec2 vUv;
out float vShade;
out vec3 vPoint,vNormal;
void main(){
  vec3 p = position;
  float bend = sin(p.x*1.8+uTime*.65+p.z) + .45*sin(p.z*.76+uTime);
  p.x += .023*tint.y*bend;
  p.z -= .008*tint.y*bend;
  vUv = uv;
  vShade = tint.x;
  vNormal = normal;
  vPoint = p;
  gl_Position = projectionMatrix*viewMatrix*vec4(p,1.);
}
