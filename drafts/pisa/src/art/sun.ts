// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import type {Lighting} from '../light.ts'

// The landing area is under the same canopy as the walkway. Sample its
// existing depth map for the moving meshes and the shadows that they cast.
export function inPiazza(lighting?:Lighting):{uniforms:Record<string,{value:unknown}>,glsl:string}{
  const field=lighting?.fields
  if(!field?.detailShade)return {uniforms:{},glsl:'float sunlightAt(vec3 p){return 1.;}'}
  return {
    uniforms:{detailShade:field.detailShade,detailMatrix:field.detailMatrix,detailParams:field.detailParams},
    glsl:`
      uniform highp sampler2DShadow detailShade;
      uniform mat4 detailMatrix;
      uniform vec3 detailParams;
      float sunlightAt(vec3 point){
        vec3 p=(detailMatrix*vec4(point,1.)).xyz*.5+.5;
        float edge=max(abs(p.x-.5),abs(p.y-.5));
        if(edge>.495)return 1.;
        p.z-=.00012;
        vec3 x=vec3(detailParams.y,0.,0.);
        vec3 y=x.yxz;
        float s=texture(detailShade,p)*2.+texture(detailShade,p-x)+texture(detailShade,p+x)
          +texture(detailShade,p+y)+texture(detailShade,p-y);
        return mix(s/6.,1.,smoothstep(.45,.495,edge));
      }
    `
  }
}
