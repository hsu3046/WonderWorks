// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { asset } from './assets.ts';

// Cell boundaries in scene centimetres. Keep both sampling and authoring
// on this same grid, including the walls temporarily hidden by inspection.
export const lattice = { origin: [-186, -78, -96], width: 112, height: 77, depth: 94, pitch: 4 };
export async function daylight(signal: AbortSignal) {
  const { width, height, depth } = lattice;
  const res = await fetch(asset('materials/daylight.bin'), { signal });
  if (!res.ok) throw Error('daylight.bin HTTP ' + res.status);
  const field = new Uint8Array(await res.arrayBuffer());
  if (field.byteLength !== width * height * depth * 2) throw Error('Incomplete room lighting');
  const map = new T.Data3DTexture(field, width, height, depth);
  map.format = T.RGFormat;
  map.minFilter = map.magFilter = T.LinearFilter;
  map.needsUpdate = true;
  return map;
}

// Project the opening (including the depth of its painted muntins) along
// the sun vector. The angular size of the sun widens the shadow on the
// opposite wall. Walking outside the cutaway cannot turn off the shadows.
export const sunSlope = [0.61, 0.385] as const;
const windowLight = /* glsl */ `
  uniform highp sampler3D workshopLight;
  uniform sampler2D leaves;
  float sunWindow(vec3 p) {
    float run = max(0.,p.x+178.);
    vec2 hit = p.zy + run*vec2(${sunSlope[1]}, ${sunSlope[0]});
    float pen = .12 + run*.006;
    float bars = abs(mod(hit.x + 89. + 30.125,60.25) - 30.125)-2.25;
    float gap = min(min(hit.x+82.,264.-hit.x),min(hit.y-6.,212.-hit.y));
    gap = min(gap, min(abs(hit.y-59.),abs(hit.y-124.))-2.);
    gap = min(gap, abs(hit.y-186.24)-6.36);
    gap = min(gap,bars);
    float transmission = smoothstep(-pen,pen,gap);
    // The garden's soft foliage breaks the sun into pools. Read a fixed
    // world-size footprint, independent of the eye or the display density.
    vec2 uv = vec2(.5) + (hit - vec2(91.5,110.)) / vec2(-364.,214.);
    float green = textureLod(leaves,clamp(uv,.01,.99),3.6).g;
    float canopy = mix(.55,1.,smoothstep(.20,.73,green));
    float curtain = smoothstep(190.,201.,hit.x) * smoothstep(-161.,-150.,p.x);
    return mix(1.,transmission*canopy*(1.-.92*curtain),smoothstep(1.,10.,run));
  }
`;

// Integrate before tone mapping. The sunlight, lamp, glass caustics and
// fireworks keep their own colour and shadowing; only the indirect term
// uses the two-channel field. The geometric normal prevents normal-map
// pores from resampling a light probe on the other side of thin paper.
const indirect = /* glsl */ `
  #include <lights_fragment_end>
  vec3 surfaceN = nonPerturbedNormal*mat3(viewMatrix);
  vec3 samplePlace = workshopPoint + surfaceN * ${(0.81 * lattice.pitch).toFixed(2)};
  vec3 cell = (samplePlace - vec3(${lattice.origin.map(v => v.toFixed(1)).join(',')})) /
    vec3(${[lattice.width, lattice.height, lattice.depth].map(v => (v * lattice.pitch).toFixed(1)).join(',')});
  vec2 field = texture(workshopLight,cell).rg;
  float ambient = field.g * 1.30;
  float openAir = smoothstep(.21,1.03,ambient);
  vec3 toWindow = normalize(vec3(-178.,141.,91.5) - workshopPoint);
  float fill = field.r * (.47 + 1.12 * max(0.,dot(toWindow,surfaceN)));
  vec3 bounced = mix(vec3(.34,.27,.24),vec3(1.06,1.01,.97),openAir);
  reflectedLight.indirectDiffuse *= bounced;
  reflectedLight.indirectSpecular *= mix(.54,1.02,openAir);
  #ifdef AIB_LEAF
    float backlit = max(0.,-dot(surfaceN,normalize(vec3(-1.,${sunSlope[0]},${sunSlope[1]}))));
    reflectedLight.indirectDiffuse += material.diffuseColor*vec3(.89,1.,.43)*
      backlit*(.11+.53*sunWindow(workshopPoint)+.42*fill);
  #endif
  #ifdef AIB_CURTAIN
    // Transmitted light stays broad, even on the crest of a sharp pleat.
    float behind = smoothstep(0.,23.,workshopPoint.y)*(1.-smoothstep(192.,213.,workshopPoint.y));
    totalEmissiveRadiance += diffuseColor.rgb * vec3(1.,.92,.74)*
      (.14 + behind * (.23+.73*abs(surfaceN.x)));
  #endif
  reflectedLight.indirectDiffuse += material.diffuseColor *
    (vec3(.28,.39,.54)*fill + vec3(.14,.068,.026)*max(ambient-.58,0.));
`;
// Like Bukchon Alley's masonry: RG stores tangent slopes, B stores
// relief. A finer, anisotropic sample reveals the open pores in the
// timber and sand in the plaster. All three bands follow the same UVs.
const relief = /* glsl */ `
  #if defined(AIB_RELIEF) && defined(USE_NORMALMAP_TANGENTSPACE)
    vec3 coarse = texture2D(normalMap,vNormalMapUv).rgb * 2. - 1.;
    #if AIB_RELIEF == 1
      vec3 pores = texture2D(normalMap,vNormalMapUv*vec2(4.87,7.63)+vec2(.323,.47)).rgb * 2. - 1.;
      // Raised fibres take a little more polish. Broad highlights on the
      // waxed flats are interrupted by the rough open grain.
      vec2 slope = coarse.xy*normalScale*.76 + pores.xy*.174;
      diffuseColor.rgb *= 1. + .085*coarse.z + .22*pores.z;
      roughnessFactor = clamp(.53 - .16*coarse.z - .13*pores.z, .33, .79);
    #else
      vec3 sand = texture2D(normalMap,vNormalMapUv*5.73+vec2(.45,.136)).rgb * 2. - 1.;
      float wash = texture2D(normalMap,vNormalMapUv*.337+vec2(.11,.49)).b-.5;
      vec2 slope = coarse.xy*normalScale*1.68 + sand.xy*.32;
      diffuseColor.rgb *= 1. + .31*wash + .073*coarse.z + .094*sand.z;
      roughnessFactor = clamp(.87-.075*coarse.z-.06*sand.z,.74,.99);
    #endif
    normal = normalize(tbn*vec3(slope,1.));
  #elif defined(AIB_VENEER) && defined(USE_NORMALMAP_TANGENTSPACE)
    vec3 timber = texture2D(normalMap,vNormalMapUv).xyz * 2.-1.;
    vec3 fibre = texture2D(normalMap,vNormalMapUv*vec2(4.7,7.2)+vec2(.19,.51)).xyz * 2.-1.;
    timber.xy = timber.xy*normalScale + .21*fibre.xy;
    normal = normalize(tbn*timber);
    roughnessFactor = clamp(roughnessFactor + .06*fibre.y,.34,.88);
  #else
    #include <normal_fragment_maps>
  #endif
`;
// Keep the trees behind the panes when the viewer strolls along the sill.
// Limit angular travel near grazing angles and prefilter the foliage.
const gardenView = /* glsl */ `
  #ifdef AIB_GARDEN
    vec3 sight = normalize(-vViewPosition*mat3(viewMatrix));
    vec2 pane = .5 + (vEmissiveMapUv-.5)*.81 + .09*vec2(-sight.z,sight.y);
    float haze = 1.-abs(sight.x);
    vec3 outside = textureLod(emissiveMap,pane,2.02+haze*1.2).rgb;
    totalEmissiveRadiance *= pow(outside,vec3(1.19))*(1.-.13*haze*haze);
  #else
    #include <emissivemap_fragment>
  #endif
`;
const info = 'getDirectionalLightInfo( directionalLight, directLight );';
const direct = T.ShaderChunk.lights_fragment_begin.replace(
  info,
  `${info}
  #if UNROLLED_LOOP_INDEX == 0
    directLight.color *= sunWindow(workshopPoint);
  #endif
`,
);

export function illuminate(scene: T.Scene, grid: T.Data3DTexture, garden: T.Texture) {
  const surfaces = new Set<T.MeshStandardMaterial>();
  scene.traverse(o => {
    if (o instanceof T.Mesh && o.material instanceof T.MeshStandardMaterial && !o.material.transparent)
      surfaces.add(o.material);
  });
  for (const m of surfaces) {
    m.onBeforeCompile = shader => {
      shader.uniforms.workshopLight = { value: grid };
      shader.uniforms.leaves = { value: garden };
      shader.fragmentShader =
        windowLight +
        shader.fragmentShader
          .replace('#include <normal_fragment_maps>', relief)
          .replace('#include <emissivemap_fragment>', gardenView)
          .replace(
            '#include <lights_fragment_begin>',
            'vec3 workshopPoint = cameraPosition - vViewPosition*mat3(viewMatrix);\n' + direct,
          )
          .replace('#include <lights_fragment_end>', indirect);
    };
  }
}
