// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { travel } from './flight';

// One period in sun space. Reuse this depth map for every camera position.
// With a fixed solar elevation, moving by one repeat also changes light-space depth.
export function createShadowMap() {
  const height = travel * Math.sin(0.999);
  const sun = new T.OrthographicCamera(-12, 12, height / 2, -height / 2, 0, 80);
  sun.position.set(0, 50 * Math.sin(0.999), -50 * Math.cos(0.999));
  sun.lookAt(0, 0, 0);
  const target = new T.WebGLRenderTarget(1536, 1536, {
    depthTexture: new T.DepthTexture(1536, 1536),
  });
  return {
    depth: target.depthTexture!,
    bake(renderer: T.WebGLRenderer, woods: T.Group) {
      renderer.setRenderTarget(target);
      renderer.compile(woods, sun);
      renderer.render(woods, sun);
      renderer.setRenderTarget(null);
    },
  };
}

export const shadowGLSL = `
  uniform sampler2D shadows;
  uniform mat3 rotation;
  uniform vec3 origin;
  const float c=cos(.999), s=sin(.999);
  float sunlight(vec3 p) {
    float row=(c*p.y+s*p.z)/(27.*s)+.5;
    float z=p.z-27.*floor(row);
    float depth=50.-s*p.y+c*z;
    vec2 uv=vec2(p.x/24.+.5,fract(row));
    float occluder=texture2D(shadows,uv).x*80.;
    return smoothstep(-.15,.18,occluder-depth)*max(0.,1.-.017*p.x*p.x);
  }
`;
