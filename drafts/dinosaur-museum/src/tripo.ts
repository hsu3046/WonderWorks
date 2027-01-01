// SPDX-License-Identifier: GPL-3.0-only
import * as T from 'three';

// A fitted export uses the exhibit joint names and positions in metres.
// Preserve authored colours, including the dark markings. Compress the
// baked lighting around the midtones in linear space before relighting.
export function plainsSkin(original: T.MeshStandardMaterial, id: string, hide?: T.Texture) {
  // Studio exports have already had directional lighting removed.
  // Restore contrast on these flatter scans while protecting the highlights on the rex.
  const rex = id === 'rex';
  const skin = original.clone();
  // Reuse the plains' seamless relief. The repeat distance is measured
  // in metres on the unposed animal, independent of camera and gait.
  const repeat = (
    {
      trike: 1.55,
      brachio: 2.36,
      stego: 1.48,
      anky: 1.28,
      styra: 1.18,
      diplo: 1.98,
      pachy: 0.71,
      carno: 1.31,
      allo: 1.36,
      dilo: 1.06,
      spino: 1.46,
      para: 1.34,
    } as Record<string, number>
  )[id];
  const relief = !!(hide && repeat);
  skin.customProgramCacheKey = () => (rex ? 'plains-rex' : relief ? 'plains-scutes' : 'plains-studio');
  if (skin.map) skin.map.anisotropy = 4;
  if (skin.normalMap) skin.normalMap.anisotropy = 4;
  skin.normalScale.multiplyScalar(rex ? 0.54 : 1.04);
  skin.roughness = 1;
  skin.onBeforeCompile = (shader) => {
    if (relief) {
      shader.uniforms.scutes = { value: hide };
      shader.uniforms.tileMetres = { value: repeat };
      shader.uniforms.skinProfile = { value: id === 'trike' || id === 'styra' ? 1 : id === 'stego' ? 2 : 0 };
      const vary = 'varying vec3 bindPoint, bindAxis;\n';
      shader.vertexShader =
        vary +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
        #include <begin_vertex>
        bindPoint=position;
        bindAxis=normal;
      `,
        );
      shader.fragmentShader =
        vary +
        'uniform sampler2D scutes; uniform float tileMetres, skinProfile;\n' +
        shader.fragmentShader.replace(
          '#include <normal_fragment_maps>',
          `
        #include <normal_fragment_maps>
        // Mip-filter the relief before it becomes finer than the pixel grid.
        vec3 local=bindPoint/tileMetres;
        vec3 w=bindAxis*bindAxis; w*=w;
        w/=max(.001,w.x+w.y+w.z);
        float mask=1.-smoothstep(6.,19.,length(vViewPosition)/tileMetres);
        if(skinProfile==1.) mask*=1.-smoothstep(2.88,3.24,local.z);
        if(skinProfile==2.) mask*=1.-smoothstep(2.1,2.5,local.y);
        vec3 dx=dFdx(local),dy=dFdy(local);
        float grain=1.-smoothstep(.006,.023,max(length(dx),length(dy)));
        vec3 sampleSkin=vec3(.5);
        if(mask*grain>.001){
           sampleSkin=textureGrad(scutes,local.zy,dx.zy,dy.zy).rgb*w.x+
             textureGrad(scutes,local.xz,dx.xz,dy.xz).rgb*w.y+
             textureGrad(scutes,local.xy,dx.xy,dy.xy).rgb*w.z;
        }
        float heightSkin = dot(sampleSkin-.5,vec3(.74,.18,.08));
        float fleck=dot(sampleSkin-.5,vec3(.75,.14,.48));
        diffuseColor.rgb*=1.+mask*grain*clamp(1.26*fleck,-.38,.32);
        vec3 du=dFdx(-vViewPosition),dv=dFdy(-vViewPosition);
        vec3 crossV=cross(dv,normal),crossU=cross(normal,du);
        float jac=dot(du,crossV);
        vec3 bump=sign(jac)*(crossV*dFdx(heightSkin)+crossU*dFdy(heightSkin));
        normal=normalize(normal-.0044*mask*grain*tileMetres*bump/max(1e-8,abs(jac)));
       `,
        );
    }
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <map_fragment>',
        `
        #ifdef USE_MAP
          // A small mip bias calms subpixel scale patterns during pans.
          diffuseColor *= texture2D(map, vMapUv, .28);
        #endif
        float albedo = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
        float adjust = pow((albedo + 0.004) / 0.16, ${rex ? '-0.245' : '0.23'});
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(albedo), ${rex ? '0.085' : '-0.036'}) * adjust;
      `,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `
        #include <roughnessmap_fragment>
        roughnessFactor = max(roughnessFactor, 0.76);
      `,
      )
      .replace(
        '#include <opaque_fragment>',
        `
        // Broad skylight lifts the shaded folds of the belly and neck.
        // Roll off sunlit scales without washing out the surrounding grass.
        float energy = dot(outgoingLight, vec3(0.2126, 0.7152, 0.0722));
        outgoingLight *= 1.0 - ${rex ? '0.17' : '0.066'} * smoothstep(0.095, 0.49, energy);
        outgoingLight += (${rex ? '0.009' : '0.0025'} * vec3(0.97, 1., 1.055) + diffuseColor.rgb * ${rex ? '0.079' : '0.016'})
            * (1. - smoothstep(0., 0.19, energy));
        #include <opaque_fragment>
      `,
      );
  };
  return skin;
}
