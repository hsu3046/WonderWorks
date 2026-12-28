// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { mulberry32 } from './vendor/web';

export function mossOnBark(bark:T.MeshStandardMaterial) {
  const random = mulberry32(353);
  const field = new T.DataTexture(
    new Uint8Array(256*256*4).map(()=>Math.floor(random()*256)),256,256,
  );
  field.wrapS = field.wrapT = T.RepeatWrapping;
  field.magFilter = T.LinearFilter;
  field.minFilter = T.LinearMipmapLinearFilter;
  field.generateMipmaps = true;
  field.needsUpdate = true;
  bark.onBeforeCompile = shader => {
    shader.uniforms.mossField = {value:field};
    shader.vertexShader = `
      attribute float thickness;
      varying vec4 mossSite;
      varying float slope;
    ` + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      mossSite=vec4(position,thickness);
      slope=normal.y;
    `);
    shader.fragmentShader = `
      uniform sampler2D mossField;
      varying vec4 mossSite;
      varying float slope;
    ` + shader.fragmentShader.replace('#include <map_fragment>', `
      #include <map_fragment>
      // Keep the large patches continuous across the cylindrical bark UV seam.
      vec3 p=mossSite.xyz;
      vec2 bed=vec2(p.x+.64*p.z, p.y-.32*p.z);
      vec2 spread=bed*vec2(1.38,.74)/256.;
      vec4 large=texture2D(mossField,spread);
      vec4 tufts=texture2D(mossField,spread*5.4+large.rg*.009);
      vec4 tips=texture2D(mossField,(bed+tufts.gb*.045)*.16);
      vec4 fibre=texture2D(mossField,vMapUv*1.65);
      float crevice=1.-smoothstep(.025,.29,sampledDiffuseColor.g);
      float damp=large.r*.51+tufts.g*.27+tips.r*.15+fibre.a*.07
        + .11*crevice+.105*slope+.055*smoothstep(.7,1.6,mossSite.w);
      float moss=smoothstep(.596,.71,damp)*smoothstep(.13,.48,mossSite.w);
      float sunlit=clamp(.38*tips.g+.44*fibre.b+.36*tufts.g-.14,0.,1.);
      vec3 velvet=mix(vec3(.012,.022,.004),vec3(.20,.285,.042),sunlit*sunlit);
      diffuseColor.rgb=mix(diffuseColor.rgb,velvet*(.58+.63*tips.r),moss);
    `).replace('#include <normal_fragment_maps>', `
      #include <normal_fragment_maps>
      // Fine, irregular cushions soften the deeper bark furrows.
      vec3 tuftNormal=normalize(nonPerturbedNormal+mat3(viewMatrix)*(.43*(tips.rgb-.5)+.53*(fibre.rgb-.5)));
      normal=normalize(mix(normal,tuftNormal,moss*.83));
      roughnessFactor=mix(roughnessFactor,1.,moss);
    `);
  };
}
