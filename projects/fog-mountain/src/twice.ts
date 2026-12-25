// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Grass and needles overlap many times over, and working out sunlight and fog for leaves that
// end up hidden is most of the cost of a frame. So everything is drawn twice: first only its
// distance, then its colour where that distance turned out to be the nearest.
import {EqualDepth, GLSL3, ShaderMaterial, type Material, type Mesh} from 'three';
import {CASTER} from './light';

/** Vertex shaders must promise the same position in both rounds, to the last bit. */
export const SAME = 'invariant gl_Position;\n';
const PLAIN = 'precision highp float;out vec4 result;void main(){result=vec4(1.);}';

/** The first round of a material. `cut` is the fragment shader for things with holes. */
export function depthOf(material: ShaderMaterial, cut = PLAIN): ShaderMaterial {
  material.depthFunc = EqualDepth;
  material.depthWrite = false;
  return new ShaderMaterial({glslVersion: GLSL3, uniforms: material.uniforms, side: material.side, vertexShader: material.vertexShader, fragmentShader: cut, colorWrite: false});
}
/** Join a mesh with its first round. `shadow` is the material that the sun sees. */
export function twice<T extends Mesh>(mesh: T, first: T, depth: Material, shadow: Material): T {
  first.material = depth;
  first.renderOrder = -1;
  first.matrixAutoUpdate = mesh.matrixAutoUpdate = false;
  mesh.userData.shadow = shadow;
  mesh.layers.enable(CASTER);
  mesh.add(first);
  return mesh;
}
