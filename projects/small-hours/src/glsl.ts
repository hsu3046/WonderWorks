// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Small shader pieces that several surfaces share.
import type {IUniform, Material} from 'three';

export const noiseGlsl = /* glsl */`
float hash21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float hash31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float noise2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x),mix(hash21(i+vec2(0,1)),hash21(i+vec2(1,1)),f.x),f.y);}
float noise3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(mix(hash31(i),hash31(i+vec3(1,0,0)),f.x),mix(hash31(i+vec3(0,1,0)),hash31(i+vec3(1,1,0)),f.x),f.y),
    mix(mix(hash31(i+vec3(0,0,1)),hash31(i+vec3(1,0,1)),f.x),mix(hash31(i+vec3(0,1,1)),hash31(i+vec3(1,1,1)),f.x),f.y),f.z);}
`;

/** Shared by everything that lies on the counter: what the car keeps from the light of the room. */
export const contact = {car: {value: [0, 0, 1, 0] as [number, number, number, number]}, carY: {value: 0}};
export const contactGlsl = /* glsl */`
uniform vec4 car; uniform float carY;
float underCar(vec3 p){
  vec2 d=p.xz-car.xy; vec2 q=abs(vec2(d.x*car.z+d.y*car.w,-d.x*car.w+d.y*car.z))-vec2(1.75,.62);
  float far=length(max(q,0.))+max(0.,carY-p.y)*.7;
  return 1.-.86*exp(-far*far*1.5)*smoothstep(-1.2,.0,carY-p.y+.6);
}
`;

type Swap = readonly [include: string, code: string];
/** Put code in front of, or with `=` in place of, a Three.js shader chunk. */
export function patch(material: Material, key: string, uniforms: Record<string, IUniform>, vertex: readonly Swap[], fragment: readonly Swap[]) {
  const apply = (source: string, swaps: readonly Swap[]) => {
    for (const [name, code] of swaps) {
      const own = name.startsWith('='), chunk = `#include <${own ? name.slice(1) : name}>`;
      if (!source.includes(chunk)) throw new Error('Missing shader chunk ' + name);
      source = source.replace(chunk, () => own ? code : chunk + '\n' + code);
    }
    return source;
  };
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = apply(shader.vertexShader, vertex);
    shader.fragmentShader = apply(shader.fragmentShader, fragment);
  };
  material.customProgramCacheKey = () => key;
}
