// SPDX-License-Identifier: GPL-3.0-only © 2026 AIB Inc.
import * as T from 'three';

// Mid-grey and gain for the packed photos in their original (encoded) range.
// Use just the lightness so the stone, lacquer and silk retain their own pigments.
const source = {
  stone: [.431, 3.6],
  pine: [.135, 6.5],
  weave: [.538, 1.25]
};

// Horizontal and vertical repeats per metre, colour contrast, relief (m),
// roughness. The clay's final polish is set together with its hall reflection.
const finishes = [
  // Carvings bring their own relief and shade.
  ['Granite · carved','stone', .62, .62,  .34, .0015,.86],
  ['Granite',        'stone', .32, .32,  .94, .005, .82],
  ['Boundary wall',  'stone', .38, .24,  .92, .004, .89],
  // Trodden earth, now seen from eye level.
  ['Mountain face',  'stone', .47, .47,  .46, .006, .95],
  ['Burnished clay', 'stone', .65, .65,  .63, .001, .46],
  ['Reduction-fired','stone', .74, .74,  .58, .002, .68],
  ['Pine ·',         'pine',  .68, .22, 1.12, .001, .59],
  ['Dancheong',      'pine',  .68, .22,  .46, .0005,.61],
  ['Changho',        'pine',  1.8, 1.2,  .38, .0003,.85],
  ['Danryeong',      'weave', 2,   2,   1.08, .0007,.91],
  ['Samo',           'weave', 3.6, 3.6, 1.17, .0004,.94],
  ['Civil badge',    'weave', 3,   3,    .74, .0004,.76],
  ['Military badge', 'weave', 3,   3,    .74, .0004,.76],
  ['Skin, hair',     'stone', 4,   4,    .35, .0001,.76]
];

const varyings = `
  varying vec3 localPoint;
  varying vec3 localAxis;
`;

const grain = `
  uniform sampler2D grainMap;
  uniform vec2 grainRange;
  uniform vec2 grainRepeat;
  uniform float grainContrast;
  uniform float grainDepth;

  // Blend the three box projections across rounded shoulders and columns.
  float sampleGrain(vec3 p, vec3 axis) {
    vec3 w = axis * axis;
    w *= w;
    w /= max(dot(w, vec3(1.)), 1.e-6);
    vec3 texel = texture2D(grainMap, p.yz).rgb * w.x
               + texture2D(grainMap, p.xz).rgb * w.y
               + texture2D(grainMap, p.xy).rgb * w.z;
    return (dot(texel, vec3(.299,.587,.114)) - grainRange.x) * grainRange.y;
  }
`;

const finish = `
  vec3 p = localPoint * grainRepeat.xxy;
  #ifdef PAVING
    // Each slab has one pigment across all its faces (studio.flush). Offset
    // the grain at the joints without allocating another vertex attribute.
    p += fract(vColor.rgb * vec3(37., 63., 91.));
  #endif
  float fleck = sampleGrain(p, localAxis);
  #ifdef MASONRY
    // Break up the repeating mineral veins with finer, offset stippling.
    fleck = .76 * fleck + .54 * sampleGrain(p * 3.71 + .23, localAxis);
  #endif
  fleck = clamp(fleck, -.52, .65);
  diffuseColor.rgb *= 1. + grainContrast * fleck;
  roughnessFactor = clamp(roughnessFactor - .29 * fleck, .25, 1.);

  #ifdef BOUNDARY
    // Rain and soil darken the plaster close to the foot of the pond wall.
    float damp = 1. - smoothstep(.91, 1.86, localPoint.z + .45 * fleck);
    diffuseColor.rgb *= mix(vec3(1.), vec3(.61,.64,.58), damp);
  #endif
  // Surface gradient of the filtered height in view space. One lookup set
  // drives colour, roughness and relief, even on meshes with no UVs.
  vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition);
  vec3 a = cross(dy, normal), b = cross(normal, dx);
  float det = dot(dx, a);
  vec3 slope = (dFdx(fleck) * a + dFdy(fleck) * b) * sign(det) / max(abs(det), 1.e-9);
  normal = normalize(normal - slope * grainDepth);
`;

export function detailSurface(mat, name, maps) {
  const spec = finishes.find(([prefix]) => name.startsWith(prefix));
  if (!spec) return;
  const [prefix, key, across, up, contrast, depth, roughness] = spec;
  mat.roughness = roughness;
  mat.metalness = 0;
  mat.defines = {...mat.defines};
  if (prefix === 'Granite' || prefix === 'Boundary wall') mat.defines.MASONRY = 1;
  if (prefix === 'Granite' || prefix === 'Burnished clay') mat.defines.PAVING = 1;
  if (prefix === 'Boundary wall') mat.defines.BOUNDARY = 1;
  const base = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, renderer) => {
    base.call(mat, shader, renderer);
    Object.assign(shader.uniforms, {
      grainMap: {value: maps[key]},
      grainRange: {value: new T.Vector2(...source[key])},
      grainRepeat: {value: new T.Vector2(across, up)},
      grainContrast: {value: contrast},
      grainDepth: {value: depth}
    });
    // Object space keeps the weave attached through the bow and crossing.
    shader.vertexShader = varyings + shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nlocalPoint = position; localAxis = normal;');
    shader.fragmentShader = varyings + grain + shader.fragmentShader.replace(
      '#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + finish);
  };
}

// A frontal portrait loses texel density at the temples. Blend into a side
// projection of the same sitter's cheek, keeping the ears and hairline shaded
// by their vertex colours. Each portrait occupies a 512 px square in the atlas.
export function portraitSurface(mat) {
  mat.onBeforeCompile = shader => {
    const point = 'varying vec3 portraitPoint;\n';
    shader.vertexShader = point + shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nportraitPoint = position;');
    shader.fragmentShader = point + shader.fragmentShader.replace('#include <map_fragment>', `
      vec3 mm = portraitPoint * 1000.;
      vec2 grid = vec2(3., 2.);
      vec2 tile = floor(vMapUv * grid);
      vec2 cheek = vec2(146., 269.) + vec2(59.-mm.y, 109.-mm.z) * .96;
      cheek = clamp(cheek, vec2(115.,224.), vec2(180.,321.));
      float blend = smoothstep(49., 66., abs(mm.x)) * smoothstep(14., 32., mm.y)
                  * (1.-smoothstep(39., 87., mm.y));
      vec3 front = texture2D(map, vMapUv).rgb;
      vec3 side = texture2D(map, (tile + cheek / 512.) / grid).rgb;
      diffuseColor.rgb *= mix(front, side, blend);
    `);
  };
}
