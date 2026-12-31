// SPDX-License-Identifier: GPL-3.0-only
attribute vec4 pigment;
attribute vec4 l0, l1, l2, l3;
varying vec4 vPigment, vLights[4];
varying vec3 vNormal, vPoint;
varying vec2 vUv;

void main() {
  vec4 point = instanceMatrix * vec4(position,1.);
  vPoint = point.xyz;
  vNormal = mat3(instanceMatrix) * (dot(normal,normal)>.0001?normal:vec3(0.,1.,0.));
  vPigment = pigment;
  vUv = uv;
  #if defined(FLOOR)
    vUv = vec2(point.x, -point.z) / 5.3;
  #endif
  vLights[0] = l0;
  vLights[1] = l1;
  vLights[2] = l2;
  vLights[3] = l3;
  gl_Position = projectionMatrix * viewMatrix * point;
}
