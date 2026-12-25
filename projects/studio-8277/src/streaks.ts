// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';

const vertexShader = `
  attribute vec3 head;
  attribute vec3 tail;
  attribute vec4 tint;
  uniform vec2 screen;
  uniform float thickness;
  varying vec4 vTint;
  varying vec2 along;
  void main(){
    vec4 a=projectionMatrix*modelViewMatrix*vec4(head,1.);
    vec4 b=projectionMatrix*modelViewMatrix*vec4(tail,1.);
    // Work in pixels so slow specks stay round and fast ones stay evenly thick.
    vec2 run=(a.xy/a.w-b.xy/b.w)*screen*.5;
    float size=length(run);
    vec2 dir=size>.01?run/size:vec2(1.,0.);
    vec2 side=vec2(-dir.y,dir.x);
    vec4 at=mix(b,a,position.x);
    vec2 push=(dir*(position.x*2.-1.)+side*position.y)*thickness*.5;
    at.xy+=push*2./screen*at.w;
    vTint=tint;
    along=position.xy;
    gl_Position=at;
  }
`;
const fragmentShader = `
  varying vec4 vTint;
  varying vec2 along;
  void main(){
    float edge=1.-along.y*along.y;
    float fade=along.x*along.x;
    gl_FragColor=vec4(vTint.rgb,vTint.a*edge*fade);
    #include <colorspace_fragment>
  }
`;

/** Ribbons between pairs of points. `ends` holds head and tail, `tint` a linear colour with its strength. */
export function streaks(ends: Float32Array, tint: Float32Array) {
  const geometry = new T.InstancedBufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  const pairs = new T.InstancedInterleavedBuffer(ends, 6).setUsage(T.DynamicDrawUsage),
    colour = new T.InstancedBufferAttribute(tint, 4).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('head', new T.InterleavedBufferAttribute(pairs, 3, 0));
  geometry.setAttribute('tail', new T.InterleavedBufferAttribute(pairs, 3, 3));
  geometry.setAttribute('tint', colour);
  geometry.instanceCount = tint.length / 4;
  const material = new T.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: { screen: { value: new T.Vector2(1, 1) }, thickness: { value: 2 } },
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
  });
  const mesh = new T.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  mesh.onBeforeRender = (renderer, _scene, camera) => {
    const screen: T.Vector2 = renderer.getDrawingBufferSize(material.uniforms.screen.value);
    // Three and a half centimetres wide in the model, within what reads on any screen.
    const metre = (screen.y * camera.projectionMatrix.elements[5]) / 2,
      ratio = renderer.getPixelRatio();
    material.uniforms.thickness.value = T.MathUtils.clamp(metre * 0.035, 1.4 * ratio, 3 * ratio);
    material.uniformsNeedUpdate = true;
  };
  return {
    mesh,
    update() {
      pairs.needsUpdate = colour.needsUpdate = true;
    },
  };
}
