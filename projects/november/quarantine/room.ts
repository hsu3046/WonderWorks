// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The finishes of the building. Every surface takes its picture from where it stands in the
// room and not from the box it belongs to, and wide patterns decide where paint, plaster and
// brick show. So nothing is stretched, and no patch comes back a few steps further on.
import * as T from 'three';
import { random } from '../shared/studio';
import { puddles } from './ground';
import brickUrl from './finishes/brick.webp?url';
import brickReliefUrl from './finishes/brick-relief.webp?url';
import concreteUrl from './finishes/concrete.webp?url';
import concreteReliefUrl from './finishes/concrete-relief.webp?url';
import floorUrl from './finishes/floor.webp?url';
import floorReliefUrl from './finishes/floor-relief.webp?url';
import paintUrl from './finishes/paint.webp?url';
import paintReliefUrl from './finishes/paint-relief.webp?url';
import rustUrl from './finishes/rust.webp?url';
import rustReliefUrl from './finishes/rust-relief.webp?url';

const pictures = {
  paint: paintUrl,
  brick: brickUrl,
  concrete: concreteUrl,
  floor: floorUrl,
  rust: rustUrl,
};
// Red and green hold the slope of the surface, blue its roughness.
const reliefs = {
  paintRelief: paintReliefUrl,
  brickRelief: brickReliefUrl,
  concreteRelief: concreteReliefUrl,
  floorRelief: floorReliefUrl,
  rustRelief: rustReliefUrl,
};
/** How far the patterns of the two long walls are apart. */
const cornerShift = 7.3;
type Map = keyof typeof pictures | keyof typeof reliefs | 'cloud';
export type Finish = 'wall' | 'slab' | 'floor' | 'metal' | 'rubble';

/** Four independent cloud patterns that repeat seamlessly. Each value is as common as any other. */
function clouds(size = 256): T.DataTexture {
  const data = new Uint8Array(size * size * 4);
  [5, 7, 9, 6].forEach((cells, channel) => {
    const rng = random(771 + channel * 97),
      field = new Float32Array(size * size);
    for (let octave = 0, n = cells, part = 1; octave < 5; octave++, n *= 2, part *= 0.55) {
      const grid = Float32Array.from({ length: n * n }, () => rng());
      for (let y = 0; y < size; y++) {
        const v = (y / size) * n,
          y0 = Math.floor(v),
          b = v - y0,
          fy = b * b * (3 - 2 * b),
          top = y0 * n,
          bottom = ((y0 + 1) % n) * n;
        for (let x = 0; x < size; x++) {
          const u = (x / size) * n,
            x0 = Math.floor(u),
            x1 = (x0 + 1) % n,
            a = u - x0,
            fx = a * a * (3 - 2 * a),
            upper = grid[top + x0]! + (grid[top + x1]! - grid[top + x0]!) * fx,
            lower = grid[bottom + x0]! + (grid[bottom + x1]! - grid[bottom + x0]!) * fx,
            at = y * size + x;
          field[at] = field[at]! + (upper + (lower - upper) * fy) * part;
        }
      }
    }
    // Even out the values: count each step, then use how many lie below it.
    let low = Infinity,
      high = -Infinity;
    for (const v of field) {
      low = Math.min(low, v);
      high = Math.max(high, v);
    }
    const steps = 4096,
      below = new Uint32Array(steps + 1),
      step = (v: number) => Math.min(steps - 1, Math.floor(((v - low) / (high - low)) * steps));
    for (const v of field) below[step(v) + 1]!++;
    for (let i = 0; i < steps; i++) below[i + 1]! += below[i]!;
    field.forEach((v, at) => {
      data[at * 4 + channel] = Math.floor((below[step(v)]! / field.length) * 256);
    });
  });
  const texture = new T.DataTexture(data, size, size);
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.magFilter = T.LinearFilter;
  texture.minFilter = T.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

const shared = /* glsl */ `
  uniform sampler2D cloud;
  varying vec2 place;
  varying vec3 spot;
  varying vec3 along;
  varying vec3 upward;
  // Lay one relief over another, or lean it.
  vec3 facing(vec4 relief, float depth) {
    vec2 slope = relief.xy * 2. - 1.;
    return vec3(slope * depth, sqrt(max(.05, 1. - dot(slope, slope))));
  }
  // The slope of an edge that only exists as a pattern, in metres of height for each metre.
  vec2 edge(float height) {
    vec2 a = dFdx(place), b = dFdy(place);
    float d = a.x * b.y - a.y * b.x, hx = dFdx(height), hy = dFdy(height);
    vec2 slope = vec2(hx * b.y - hy * a.y, hy * a.x - hx * b.x) / (abs(d) < 1e-9 ? 1e-9 : d);
    return clamp(slope, -.7, .7);
  }
  // A torn edge, never narrower than the pixels that show it.
  float torn(float at, float value) {
    float spread = max(.004, fwidth(value) * .8);
    return smoothstep(at - spread, at + spread, value);
  }
`;

/** Each one sets `tint` (linear colour), `rough`, `metal` and `lean` (the normal on the surface). */
const recipes: Record<Finish, { maps: Map[]; code: string; head?: string }> = {
  wall: {
    maps: ['paint', 'paintRelief', 'brick', 'brickRelief', 'concrete', 'concreteRelief'],
    head: /* glsl */ `
      #ifdef TAG
        uniform sampler2D tag;
        uniform vec4 tagPlace;
      #endif`,
    code: /* glsl */ `
      vec4 wide = texture2D(cloud, place * .078 + .13), mid = texture2D(cloud, place * .31 + .41), small = texture2D(cloud, place * 1.35);
      float up = spot.y;
      vec2 dx = dFdx(place), dy = dFdy(place);
      vec4 paintR = vec4(.5, .5, .62, 1.), baseR = vec4(.5, .5, .9, 1.), brickR = baseR;
      vec3 coat = texture2D(paint, place / 1.8).rgb, base = texture2D(concrete, place / 1.9).rgb, bricks = vec3(0.);
      // How much this spot has suffered: more near the floor, where water stands, and under the ceiling.
      float harm = wide.r * .5 + mid.g * .33 + small.b * .17 + .12 * (1. - smoothstep(0., .8, up)) + .05 * smoothstep(3., 3.7, up)
        // The far ends stay paler, so that whoever comes from there stands out.
        - .11 * step(23.7, abs(spot.z));
      float flakes = harm + (coat.g - .36) * .2, lumps = harm + (base.g - .2) * .12;
      float bare = torn(.669, flakes), open = torn(.788, lumps);
      // Only look up what shows.
      if (bare < 1.) paintR = textureGrad(paintRelief, place / 1.8, dx / 1.8, dy / 1.8);
      if (bare > 0. && open < 1.) baseR = textureGrad(concreteRelief, place / 1.9, dx / 1.9, dy / 1.9);
      if (open > 0.) {
        vec2 size = vec2(.9, 1.05);
        bricks = textureGrad(brick, place / size, dx / size, dy / size).rgb;
        brickR = textureGrad(brickRelief, place / size, dx / size, dy / size);
      }
      // Hospital green to the height of a shoulder, a worn line, and pale above.
      float line = up + (mid.a - .5) * .006, above = smoothstep(1.305, 1.312, line), stripe = above * (1. - smoothstep(1.343, 1.35, line));
      coat *= mix(vec3(.5, .54, .515), vec3(1.16, 1.08, 1.), above);
      coat = mix(coat, vec3(.075, .09, .08), stripe * mix(.85, .25, smoothstep(.55, .8, small.r)));
      coat *= .86 + .28 * wide.b;
      #ifdef TAG
        vec2 on = (place - tagPlace.xy) / tagPlace.zw * .5 + .5;
        vec4 spray = texture2D(tag, clamp(on, 0., 1.));
        coat = mix(coat, spray.rgb * (.75 + .5 * coat.g), spray.a * (.94 - .4 * smoothstep(.62, .9, small.g)));
      #endif
      base = base * vec3(1.2, 1.17, 1.1) + .02;
      bricks = mix(vec3(dot(bricks, vec3(.33))), bricks, .72) * vec3(.95, .95, .97);
      vec3 tint = mix(mix(coat, base, bare), bricks, open);
      float rough = mix(mix(paintR.b, .93, bare), brickR.b, open), metal = 0.;
      vec3 lean = mix(mix(facing(paintR, 1.), facing(baseR, .8), bare), facing(brickR, 1.25), open);
      // The coat is a millimetre thick and the plaster under it more than a centimetre.
      float near = 1. - smoothstep(.002, .012, max(length(dx), length(dy)));
      lean.xy -= (edge(-bare * .0022) + edge(-open * .014)) * near;
      tint *= 1. - .62 * open * (1. - smoothstep(.792, .82, lumps));
      tint = mix(tint, vec3(.47, .44, .39), (1. - open) * smoothstep(.773, .784, lumps) * .65);
      // Rain found its way in: runs from above, a tide line, dirt from the floor and damp under the ceiling.
      vec4 streak = texture2D(cloud, vec2(place.x * 2.7, place.y * .06 + wide.g * .1));
      float drop = streak.a * .6 + streak.b * .4;
      float run = smoothstep(.6, .95, drop) * smoothstep(.35, .85, wide.g + (up - 2.4) * .16);
      tint *= mix(vec3(1.), vec3(.5, .46, .4), run * .8);
      float tide = wide.a * .68 + mid.r * .32, stain = smoothstep(.7, .715, tide);
      tint *= mix(vec3(1.), vec3(.8, .74, .64), stain * .7) * (1. - .3 * stain * (1. - smoothstep(.72, .765, tide)));
      float dirt = 1. - smoothstep(.02, .62, up + (mid.b - .5) * .55 + (small.a - .5) * .12), damp = smoothstep(3.05, 3.85, up + (mid.r - .5) * 1.1);
      tint *= mix(vec3(1.), vec3(.3, .28, .24), dirt * .86) * mix(vec3(1.), vec3(.46, .47, .47), damp * .8);
      rough = mix(rough, .97, dirt * .7);
      rough = mix(rough, .5, max(stain * .35, damp * .3));
      // Sand in the plaster, for whoever stands right in front of it.
      if (near > 0.) lean.xy += facing(textureGrad(concreteRelief, place * 2.9, dx * 2.9, dy * 2.9), .3).xy * near;`,
  },
  slab: {
    maps: ['concrete', 'concreteRelief', 'paint', 'paintRelief'],
    code: /* glsl */ `
      vec4 wide = texture2D(cloud, place * .09 + .27), mid = texture2D(cloud, place * .43), small = texture2D(cloud, place * 1.7);
      // The same picture twice, turned and larger the second time, hides its repeat.
      vec2 turned = mat2(.42, .907, -.907, .42) * place / 2.9 + .37;
      float other = smoothstep(.42, .58, wide.g * .7 + mid.r * .3);
      vec2 dx = dFdx(place) / 2.1, dy = dFdy(place) / 2.1, tx = dFdx(turned), ty = dFdy(turned);
      vec4 relief = vec4(0.);
      vec3 tint = vec3(0.);
      if (other < 1.) {
        relief = textureGrad(concreteRelief, place / 2.1, dx, dy) * (1. - other);
        tint = textureGrad(concrete, place / 2.1, dx, dy).rgb * (1. - other);
      }
      if (other > 0.) {
        relief += textureGrad(concreteRelief, turned, tx, ty) * other;
        tint += textureGrad(concrete, turned, tx, ty).rgb * other;
      }
      vec3 lean = facing(relief, .5);
      float rough = relief.b, metal = 0.;
      vec3 lime = texture2D(paint, place / 1.8).rgb;
      float wash = torn(.554, wide.r * .5 + mid.g * .33 + small.b * .17 + (lime.g - .36) * .2);
      tint = mix(tint * vec3(1.02, .98, .92), lime * vec3(.94, .9, .86), wash * .92);
      if (wash > 0.) lean = mix(lean, facing(textureGrad(paintRelief, place / 1.8, dFdx(place) / 1.8, dFdy(place) / 1.8), 1.), wash);
      rough = mix(rough, .86, wash);
      float near = 1. - smoothstep(.002, .012, max(length(dFdx(place)), length(dFdy(place))));
      lean.xy -= edge(wash * .0016) * near;
      float tide = wide.a * .66 + mid.b * .34, stain = smoothstep(.56, .58, tide);
      tint *= mix(vec3(1.), vec3(.62, .55, .46), stain * .7) * (1. - .42 * stain * (1. - smoothstep(.585, .65, tide)));
      // Along both walls the ceiling is dark with damp.
      float rim = smoothstep(1.55, 2.6, abs(spot.x) + (mid.a - .5) * 1.1) * step(3.3, spot.y);
      tint *= 1. - .6 * rim;
      rough = mix(rough, .55, stain * .4);`,
  },
  floor: {
    maps: ['floor', 'floorRelief', 'concrete', 'concreteRelief'],
    head: puddles,
    code: /* glsl */ `
      // Thirty-six tiles lie in the picture. Every place on the floor draws its own from them.
      vec2 at = place / .24, cell = floor(at), dx = dFdx(at) / 6., dy = dFdy(at) / 6.;
      float lot = grain(cell), lot2 = grain(cell + 17.3);
      vec2 inside = (floor(vec2(lot, lot2) * 6.) + clamp(at - cell, .004, .996)) / 6.;
      vec3 tint = textureGrad(floor_, inside, dx, dy).rgb;
      vec4 relief = textureGrad(floorRelief, inside, dx, dy);
      vec4 wide = texture2D(cloud, place * .1 + .61), mid = texture2D(cloud, place * .5 + .2), small = texture2D(cloud, place * 2.1);
      tint *= .8 + .32 * fract(lot * 7.7);
      vec3 lean = facing(relief, 1.);
      // Each tile sits a little out of level, so the light breaks from one to the next.
      lean.xy += (vec2(fract(lot * 13.1), fract(lot2 * 9.7)) - .5) * .045;
      float rough = relief.b, metal = 0.;
      // Whole groups of tiles have come away from their bed.
      float worn = wide.r * .55 + mid.g * .3 + small.b * .15 + (grain(cell + 5.1) - .5) * .16;
      float lost = smoothstep(.735, .742, worn);
      if (lost > 0.) {
        vec2 bx = dFdx(place) / 1.7, by = dFdy(place) / 1.7;
        tint = mix(tint, textureGrad(concrete, place / 1.7, bx, by).rgb * vec3(.8, .77, .7), lost);
        lean = mix(lean, facing(textureGrad(concreteRelief, place / 1.7, bx, by), 1.), lost);
      }
      rough = mix(rough, .95, lost);
      // Dirt trodden into the middle, and dust and grit drifted against the walls.
      float off = spot.x > 2.6 ? 2.5 - min(min(spot.x - 2.7, abs(7.4 - spot.x)), 1.6) : abs(spot.x);
      float side = smoothstep(1.35, 2.5, off + (mid.r - .5) * 1.);
      float dust = clamp(side * .9 + smoothstep(.5, .95, wide.b * .6 + small.g * .4) * .7, 0., 1.);
      float grit = texture2D(cloud, place * 7.3).r;
      tint = mix(tint, vec3(.2, .19, .17) * (.55 + .8 * grit), dust * .56);
      tint *= .74 + .3 * mid.a;
      rough = mix(rough, .96, dust * .85);
      lean.xy *= 1. - dust * .5;
      float wet = wetness(vec2(spot.x, -spot.z)), rim = smoothstep(.34, .46, wet);
      tint *= 1. - .5 * rim;
      rough = mix(rough, .16, rim * .8);`,
  },
  metal: {
    maps: ['rust', 'rustRelief'],
    code: /* glsl */ `
      vec4 wide = texture2D(cloud, place * .4 + .3), small = texture2D(cloud, place * 2.3);
      vec4 relief = texture2D(rustRelief, place / .62);
      vec3 tint = texture2D(rust, place / .62).rgb;
      vec3 lean = facing(relief, 1.);
      float rusty = smoothstep(.55, .85, relief.b), metal = .3 * (1. - rusty), rough = relief.b;
      // Water collects at the foot of a frame and rusts it first.
      float foot = smoothstep(.45, .9, wide.r * .6 + small.g * .4 + .35 * (1. - smoothstep(1.05, 1.5, spot.y)));
      // The picture is a third rust. Paint over most of it where the frame has kept dry.
      float kept = (1. - foot) * (1. - smoothstep(.4, .62, wide.g));
      vec3 enamel = vec3(.034, .042, .041) * (.75 + .5 * small.b);
      tint = mix(tint, enamel, kept * .86);
      rusty *= 1. - kept * .86;
      rough = mix(rough, .5, kept * .7);
      lean.xy *= 1. - kept * .55;
      tint = mix(tint, vec3(.09, .05, .032) * (.6 + .8 * small.r), foot * .7);
      tint = mix(vec3(dot(tint, vec3(.33))), tint, .68);
      metal = .3 * (1. - rusty) * (1. - foot);
      rough = mix(rough, .93, foot * .8);
      tint *= .62 + .5 * wide.b;`,
  },
  rubble: {
    maps: ['concrete', 'concreteRelief'],
    code: /* glsl */ `
      vec4 relief = texture2D(concreteRelief, place / .8);
      vec3 tint = texture2D(concrete, place / .8).rgb * 1.7 + .05, lean = facing(relief, 1.);
      float rough = .95, metal = 0.;`,
  },
};

/** A lump of rubble with broken faces, one metre across and `flat` metres high. */
export function crumb(rng: () => number, flat: number): T.BufferGeometry {
  const geometry = new T.IcosahedronGeometry(0.5, 1),
    at = geometry.getAttribute('position'),
    moved = new Map<string, number>();
  for (let i = 0; i < at.count; i++) {
    // Corners that meet move together.
    const key = [at.getX(i), at.getY(i), at.getZ(i)].map((v) => v.toFixed(3)).join();
    if (!moved.has(key)) moved.set(key, 0.62 + rng() * 0.62);
    const by = moved.get(key)!,
      y = at.getY(i) * by;
    at.setXYZ(i, at.getX(i) * by, Math.max(-0.3, Math.min(0.3, y)) * (flat / 0.6), at.getZ(i) * by);
  }
  geometry.computeVertexNormals();
  return geometry;
}

export interface Tag {
  picture: T.Texture;
  /** Middle and half the size, in metres along the wall and up. */
  place: [along: number, up: number, width: number, height: number];
}
interface Options {
  /** For things that move: the pattern goes with each copy instead of staying in the room. */
  own?: boolean;
  /** Writing on the wall on the right-hand side. */
  tag?: Tag;
  /** For pipes: the way round and the length, in metres. */
  round?: [around: number, long: number];
}

const sounds: Record<Finish, string> = {
  wall: 'plaster',
  slab: 'stone',
  floor: 'stone',
  metal: 'metal',
  rubble: 'stone',
};

export function finishes(renderer: T.WebGLRenderer, anisotropy: number) {
  const loader = new T.TextureLoader(),
    maps: Partial<Record<Map, T.Texture>> = { cloud: clouds() };
  const arrived = Promise.all(
    Object.entries({ ...pictures, ...reliefs }).map(async ([name, url]) => {
      let texture: T.Texture;
      try {
        texture = await loader.loadAsync(url);
      } catch {
        throw new Error('The corridor could not be loaded. Please try again.');
      }
      texture.wrapS = texture.wrapT = T.RepeatWrapping;
      // Slopes blur into each other far away. The colours need more there.
      texture.anisotropy = Math.min(name in pictures ? 4 : 2, anisotropy);
      if (name in pictures) texture.colorSpace = T.SRGBColorSpace;
      renderer.initTexture(texture);
      maps[name as Map] = texture;
    }),
  );

  /** The pictures are looked up when the surface is first drawn, which is after `arrived`. */
  function finish(kind: Finish, { tag, round, own }: Options = {}): T.MeshStandardMaterial {
    const { maps: used, code, head = '' } = recipes[kind],
      // Whoever asks the material whether it is metal gets an answer, although the shader decides.
      material = new T.MeshStandardMaterial({ metalness: kind === 'metal' ? 0.56 : 0 });
    material.userData.sound = sounds[kind];
    if (tag) material.defines = { ...material.defines, TAG: '' };
    if (round) material.defines = { ...material.defines, ROUND: '' };
    if (own) material.defines = { ...material.defines, OWN: '' };
    // `floor` is also a function of the shading language.
    const label = (name: Map) => (name === 'floor' ? 'floor_' : name);
    material.onBeforeCompile = (shader) => {
      for (const name of ['cloud', ...used] as Map[]) shader.uniforms[label(name)] = { value: maps[name] };
      if (tag) {
        shader.uniforms.tag = { value: tag.picture };
        shader.uniforms.tagPlace = {
          value: new T.Vector4(tag.place[0] - cornerShift, ...tag.place.slice(1)),
        };
      }
      if (round) shader.uniforms.unrolled = { value: new T.Vector2(...round) };
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          varying vec2 place;varying vec3 spot;varying vec3 along;varying vec3 upward;
          uniform vec2 unrolled;`,
        )
        .replace(
          '#include <project_vertex>',
          `#include <project_vertex>
          vec4 stands = vec4(transformed, 1.);
          vec3 faces = objectNormal;
          #ifdef USE_INSTANCING
            stands = instanceMatrix * stands;
            faces = mat3(instanceMatrix) * faces;
          #endif
          spot = (modelMatrix * stands).xyz;
          vec3 across, over;
          #ifdef ROUND
            across = mat3(modelMatrix) * normalize(cross(vec3(0., 1., 0.), objectNormal) + vec3(1e-5, 0., 0.));
            over = mat3(modelMatrix) * vec3(0., 1., 0.);
            place = uv * unrolled;
          #else
            #ifdef OWN
              faces = normalize(objectNormal);
              vec3 at = position;
            #else
              faces = normalize(mat3(modelMatrix) * faces);
              vec3 at = spot;
            #endif
            vec3 most = abs(faces);
            if (most.x > max(most.y, most.z)) { across = vec3(0., 0., -sign(faces.x)); over = vec3(0., 1., 0.); }
            else if (most.z > most.y) { across = vec3(sign(faces.z), 0., 0.); over = vec3(0., 1., 0.); }
            else { across = vec3(1., 0., 0.); over = vec3(0., 0., -sign(faces.y)); }
            // The two sides of the corridor must not mirror each other.
            place = vec2(dot(at, across) + faces.x * ${cornerShift.toFixed(2)}, dot(at, over));
            #ifdef OWN
              place += vec2(1.9, 3.1) * float(gl_InstanceID);
              across = mat3(instanceMatrix) * across;
              over = mat3(instanceMatrix) * over;
            #endif
          #endif
          along = mat3(viewMatrix) * across;
          upward = mat3(viewMatrix) * over;`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          ${used.map((name) => `uniform sampler2D ${label(name)};`).join('\n')}
          ${shared}${head}`,
        )
        .replace(
          '#include <map_fragment>',
          `${code}
          // The lamps cast no shadows. Behind a doorway or a gate it has to be darker all the same.
          float beyond = max(.46 * smoothstep(2.62, 3.7, spot.x) + .42 * smoothstep(7.45, 8., spot.x), .62 * smoothstep(23.98, 25., abs(spot.z)));
          diffuseColor.rgb *= max(tint, 0.) * (1. - beyond);`,
        )
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(rough, .08, 1.);')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metal;')
        .replace(
          '#include <normal_fragment_maps>',
          'normal = normalize(normalize(along) * lean.x + normalize(upward) * lean.y + normal * max(lean.z, .2));',
        );
    };
    material.customProgramCacheKey = () => 'finish-' + kind;
    return material;
  }
  return { finish, arrived, cloud: maps.cloud! };
}
