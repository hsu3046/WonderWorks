// SPDX-License-Identifier: GPL-3.0-only
import * as T from 'three';
import { file } from './files';
import { cachedLoad } from './loading';

// The moving mounts and the bones in the dig share one packed, linear data texture.
const tile = cachedLoad(async () => {
  const map = await new T.TextureLoader().loadAsync(file('terrain/fossil_surface.jpg'));
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.flipY = false; // Match the gradient directions baked by tools/fossil_surface.py.
  return map;
});

export async function fossilMaterial(buried = false) {
  const surface = await tile.load();
  const material = new T.MeshPhongMaterial({
    vertexColors: !buried,
    color: buried ? 0xffffff : 0xe9ceb1,
    specular: 0x19140f,
    shininess: 4,
  });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.boneTile = { value: surface };
    const varyings = 'varying vec3 bonePosition;\n#ifdef USE_SKINNING\nvarying mat3 jointFrame;\n#endif\n';
    shader.vertexShader =
      varyings +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        #ifdef USE_SKINNING
          // Meshopt folds the tail's uniform scale into the inverse bind.
          // Sample in bind space so pores stay on their own vertebra.
          bonePosition = position * length(boneMatX[0].xyz);
          jointFrame = mat3(skinMatrix) / length(skinMatrix[0].xyz);
        #elif defined(USE_INSTANCING)
          bonePosition = (instanceMatrix * vec4(position, 1.)).xyz;
        #else
          // Undo the uniform quantization scale. Keep the texture fixed to each joint.
          bonePosition = position * length(modelMatrix[0].xyz);
        #endif`,
      );
    shader.fragmentShader =
      (shader.skinning ? '#define USE_SKINNING\n' : '') +
      varyings +
      'uniform sampler2D boneTile; uniform mat3 normalMatrix;\n' +
      shader.fragmentShader
        .replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>
          // Project along the three local axes in metres. The steepest projection
          // fades out before it can smear the surface along the skull or horns.
          vec3 n = normalize(normal * normalMatrix);
          #ifdef USE_SKINNING
            n = n * jointFrame;
          #endif
          vec3 w = n*n;
          w = w*w*w;
          w /= dot(w, vec3(1.));
          vec3 p = bonePosition / 1.35;
          vec3 a = texture2D(boneTile, p.yz + vec2(.31,.73)).rgb;
          vec3 b = texture2D(boneTile, p.zx + vec2(.77,.52)).rgb;
          vec3 c = texture2D(boneTile, p.xy + vec2(.13,.24)).rgb;
          vec3 mineral = vec3(
            texture2D(boneTile, p.zy*.413).b,
            texture2D(boneTile, p.xz*.413).b,
            texture2D(boneTile, p.yx*.413).b);
          float pigment = dot(w, vec3(a.b, b.b, c.b)*.78 + mineral*.22);
          // Concentrate dark oxides in fissures. The intact surface is pale warm ochre.
          vec3 patina = vec3(.052, .028, .016) + vec3(.98, .98, 1.) *
            smoothstep(vec3(-.06, .02, .07), vec3(1.04, 1.08, 1.14), vec3(pigment));
          diffuseColor.rgb *= patina;
          totalEmissiveRadiance *= patina;

          // Recover a single surface gradient, then rotate it with the rigid bone.
          vec3 slope = vec3(0., a.rg-.5)*w.x + vec3(b.g-.5, 0., b.r-.5)*w.y
                     + vec3(c.rg-.5, 0.)*w.z;
          slope -= n*dot(n, slope);
          n += 2.65*slope;
          #ifdef USE_SKINNING
            n = jointFrame * n;
          #endif
          normal = normalize(normalMatrix * n);`,
        )
        .replace(
          '#include <opaque_fragment>',
          `// Amber light reflected by the soil and deck lighting.
          float under = max(0., -inverseTransformDirection(normal, viewMatrix).y);
          outgoingLight += diffuseColor.rgb * vec3(.25,.13,.053) * under;
          #include <opaque_fragment>`,
        );
  };
  return material;
}
