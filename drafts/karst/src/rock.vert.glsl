// SPDX-License-Identifier: GPL-3.0-only
in vec4 color;
out vec3 vPoint, vNormal;
out vec4 vLight;
void main(){
  vec4 w = modelMatrix * vec4(position,1.);
  vPoint = w.xyz;
  vNormal = normal;
  vLight = color;
  gl_Position = projectionMatrix * viewMatrix * w;
}
