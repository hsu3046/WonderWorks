// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {BufferAttribute, BufferGeometry, GLSL3, Mesh, ShaderMaterial, type IUniform} from 'three';
import {lightGLSL} from './light';

/** One triangle behind everything: the sky, thin cloud and the sun itself. */
export function sky(uniforms: Record<string, IUniform>): Mesh {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 1, 3, -1, 1, -1, 3, 1]), 3));
  const mesh = new Mesh(geometry, new ShaderMaterial({
    glslVersion: GLSL3, uniforms, depthWrite: false,
    vertexShader: 'out vec3 vWay;void main(){vec4 p=inverse(projectionMatrix*viewMatrix)*vec4(position.xy,1.,1.);vWay=p.xyz/p.w-cameraPosition;gl_Position=vec4(position.xy,1.,1.);}',
    fragmentShader: lightGLSL + /* glsl */`
    in vec3 vWay;out vec4 result;
    void main(){
      vec3 d=normalize(vWay),c=skyAt(d);
      float up=max(d.y,0.),near=max(dot(d,uSunDir),0.);
      if(d.y>.01){
        float cover=veil(d.xz/(d.y+.12)*1.1)*smoothstep(.02,.22,d.y);
        // Cloud is lit from below at dawn and glows round the sun.
        c=mix(c,mix(uSkySide,uSkyUp,.3)*1.12+uSun*(.10+.35*pow(near,6.)+.9*pow(near,60.)),cover*.72);
      }
      c+=uSun*24.*smoothstep(.99989,.99996,near);
      result=vec4(c,1.);
    }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 9;
  return mesh;
}
