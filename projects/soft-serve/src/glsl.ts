// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import type {Material, WebGLProgramParametersWithUniforms} from 'three';

export const NOISE = /* glsl */`
float hash31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
vec3 hash33(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
float noise3(vec3 x){
  vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
  return mix(mix(mix(hash31(i),hash31(i+vec3(1,0,0)),f.x),mix(hash31(i+vec3(0,1,0)),hash31(i+vec3(1,1,0)),f.x),f.y),
    mix(mix(hash31(i+vec3(0,0,1)),hash31(i+vec3(1,0,1)),f.x),mix(hash31(i+vec3(0,1,1)),hash31(i+vec3(1,1,1)),f.x),f.y),f.z);
}
float fbm3(vec3 p){return .53*noise3(p)+.27*noise3(p*2.07+7.1)+.14*noise3(p*4.21+3.7)+.06*noise3(p*8.3+1.9);}
`;

export type Shader = WebGLProgramParametersWithUniforms;

/** Replace a shader chunk, and fail loudly if Three.js renames it. */
export function swap(source: string, chunk: string, code: string): string {
  const mark = `#include <${chunk}>`;
  if (!source.includes(mark)) throw Error(`Missing shader chunk ${chunk}`);
  return source.replace(mark, () => code);
}

/** Edit a built-in material's shader. Materials with the same key share one program. */
export function extend<M extends Material>(material: M, key: string, edit: (shader: Shader) => void): M {
  material.onBeforeCompile = edit;
  material.customProgramCacheKey = () => key;
  return material;
}

/** Surface color, roughness and relief that follow the object's own coordinates. */
export function textured<M extends Material>(material: M, key: string, {pars = '', color = '', rough = '', bump = '', depth = .02}: {
  pars?: string; color?: string; rough?: string; bump?: string; depth?: number;
}): M {
  return extend(material, key, shader => {
    shader.vertexShader = swap('varying vec3 vP;\nvarying vec3 vON;\n' + shader.vertexShader, 'begin_vertex', `#include <begin_vertex>
      vP=position;vON=normal;`);
    let f = 'varying vec3 vP;\nvarying vec3 vON;\nuniform mat3 normalMatrix;\n' + shader.fragmentShader;
    f = swap(f, 'common', `#include <common>\n${NOISE}\n${pars}\n${bump ? `float relief(vec3 p){${bump}}` : ''}`);
    if (color) f = swap(f, 'color_fragment', `#include <color_fragment>\n{vec3 p=vP;vec3 c=diffuseColor.rgb;${color}\ndiffuseColor.rgb=c;}`);
    if (rough) f = swap(f, 'roughnessmap_fragment', `#include <roughnessmap_fragment>\n{vec3 p=vP;float r=roughnessFactor;${rough}\nroughnessFactor=r;}`);
    if (bump) f = swap(f, 'normal_fragment_maps', `#include <normal_fragment_maps>
      {float e=.004;float h=relief(vP);
      vec3 g=vec3(relief(vP+vec3(e,0,0))-h,relief(vP+vec3(0,e,0))-h,relief(vP+vec3(0,0,e))-h)/e;
      g-=vON*dot(g,vON);normal=normalize(normal-normalMatrix*g*${depth.toFixed(4)});}`);
    shader.fragmentShader = f;
  });
}
