// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import guardUrl from './people/guard.glb?url';
import nurseUrl from './people/nurse.glb?url';
import patientUrl from './people/patient.glb?url';
import workerUrl from './people/worker.glb?url';
import doctorUrl from './people/doctor.glb?url';
import hazmatUrl from './people/hazmat.glb?url';
import houndUrl from './people/hound.glb?url';
import { detail, HAZMAT, DOCTOR, HOUND } from './wardrobe.ts';

// One file holds a close and a distant body, their
// pictures and the joints. A row of a data texture poses each figure on the GPU,
// so any number of people sharing a body still cost one draw call.
type Joint = [x: number, y: number, z: number];
export interface Rig {
  bones: string[];
  parent: Record<string, string | null>;
  head: Record<string, Joint>;
  tail: Record<string, Joint>;
  /** Middle of both eyes: x and height. */
  eyes: [[number, number], [number, number]];
  scale: number;
}
export interface Person {
  rig: Rig;
  near: { geometry: T.BufferGeometry; material: T.MeshStandardMaterial };
  far: { geometry: T.BufferGeometry; material: T.MeshStandardMaterial };
}

export const boneCount = 18;
/** Three texels per joint, one each for clothing, eyes and the impact in bind space. */
export const rowTexels = boneCount * 3 + 3;

/** Real heights for the positions, small numbers for the rest. The figures share these buffers for good. */
function unpack(source: T.BufferGeometry, { scale, bones }: Rig) {
  const out = new T.BufferGeometry();
  const copy = (from: string, to: string, into: T.BufferAttribute, size: number, factor = 1) => {
    const a = source.getAttribute(from);
    for (let i = 0; i < a.count; i++)
      for (let c = 0; c < size; c++) into.setComponent(i, c, a.getComponent(i, c) * factor);
    out.setAttribute(to, into);
  };
  const count = source.getAttribute('position').count,
    // Four bytes at a time, as graphics hardware likes it.
    bytes = (normalized: boolean) => new T.BufferAttribute(new Uint8Array(count * 4), 4, normalized);
  copy('position', 'position', new T.BufferAttribute(new Float32Array(count * 3), 3), 3, scale);
  copy('normal', 'normal', new T.BufferAttribute(new Int8Array(count * 4), 4, true), 3);
  copy('uv', 'uv', new T.BufferAttribute(new Uint16Array(count * 2), 2, true), 2);
  copy('skinIndex', 'skinIndex', bytes(false), 4);
  copy('skinWeight', 'skinWeight', bytes(true), 4);
  // Use a spare channel for the arm weights. A sleeve band must not continue across the chest.
  const cloth = bytes(true),
    arm = bones.map((name) => /^(arm|fore|hand)/.test(name)),
    joints = out.getAttribute('skinIndex'),
    weights = out.getAttribute('skinWeight');
  copy('_cloth', 'cloth', cloth, 1);
  for (let i = 0; i < count; i++) {
    let sleeve = 0;
    for (let j = 0; j < 4; j++)
      if (arm[joints.getComponent(i, j)]) sleeve += weights.getComponent(i, j);
    cloth.setY(i, Math.min(1, sleeve));
  }
  out.setIndex(source.getIndex());
  return out;
}

export async function loadCast(anisotropy: number): Promise<Person[]> {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  return Promise.all(
    [patientUrl, guardUrl, nurseUrl, workerUrl, doctorUrl, hazmatUrl, houndUrl].map(async (url) => {
      const { scene } = await loader.loadAsync(url).catch((cause: unknown) => {
        throw new Error('The people of the ward could not be loaded. Please try again.', { cause });
      });
      const rig = scene.userData as Rig;
      const body = (name: string) => {
        const mesh = scene.getObjectByName(name);
        if (!(mesh instanceof T.Mesh)) throw Error('Missing body: ' + name);
        const material = mesh.material as T.MeshStandardMaterial;
        if (material.map) material.map.anisotropy = anisotropy;
        return { geometry: unpack(mesh.geometry, rig), material };
      };
      if (rig.bones.length !== boneCount) throw Error('Unexpected skeleton');
      return { rig, near: body('near'), far: body('far') };
    }),
  );
}

/** Pose from the bone rows; then soil, dye and eyes of this one person. */
export function dress(
  material: T.MeshStandardMaterial,
  rows: { value: T.DataTexture },
  rig: Rig,
  close: boolean,
  kind: number,
) {
  const eyes = { value: new T.Vector4(...rig.eyes[0], ...rig.eyes[1]) };
  material.customProgramCacheKey = () => (close ? 'infected-near' : 'infected-far');
  material.onBeforeCompile = (shader) => {
    shader.uniforms.boneRows = rows;
    shader.uniforms.eyes = eyes;
    shader.uniforms.kind = { value: kind };
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute float slot;
        attribute vec2 cloth;
        attribute vec4 skinIndex, skinWeight;
        uniform highp sampler2D boneRows;
        uniform int kind;
        varying vec3 restPoint, soil;
        flat varying vec4 dye;
        flat varying vec2 gaze;
        varying float injury;
        vec4 boneRow(int column) { return texelFetch(boneRows, ivec2(column, int(slot + .5)), 0); }
        mat3x4 joint(float index) {
          int column = int(index + .5) * 3;
          return mat3x4(boneRow(column), boneRow(column + 1), boneRow(column + 2));
        }
        float lattice(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
        float blotch(vec3 p) {
          vec3 a = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
          return mix(mix(mix(lattice(a), lattice(a + vec3(1,0,0)), f.x), mix(lattice(a + vec3(0,1,0)), lattice(a + vec3(1,1,0)), f.x), f.y),
            mix(mix(lattice(a + vec3(0,0,1)), lattice(a + vec3(1,0,1)), f.x), mix(lattice(a + vec3(0,1,1)), lattice(a + 1.), f.x), f.y), f.z);
        }`,
      )
      .replace(
        '#include <beginnormal_vertex>',
        `mat3x4 posed = joint(skinIndex.x) * skinWeight.x;
        if (skinWeight.y > 0.) posed += joint(skinIndex.y) * skinWeight.y;
        if (skinWeight.z > 0.) posed += joint(skinIndex.z) * skinWeight.z;
        if (skinWeight.w > 0.) posed += joint(skinIndex.w) * skinWeight.w;
        vec4 wear = boneRow(${boneCount * 3}), look = boneRow(${boneCount * 3 + 1});
        dye = vec4(wear.rgb, look.w);
        vec3 grain = kind == ${HOUND} ? vec3(48., 25., 39.) : vec3(5.2, 4.1, 5.2);
        vec3 place = position * grain + look.z * 37.;
        float flecks = blotch(place) * .65 + blotch(place * 3.1) * .35;
        soil = vec3(kind == ${HOUND} ? flecks : flecks * wear.a, cloth);
        restPoint = position;
        vec4 wound = boneRow(${boneCount * 3 + 2});
        vec3 torn = position;
        injury = 0.;
        if (wound.w != 0.) {
          vec3 delta = position - wound.xyz;
          float reach = length(delta) / abs(wound.w);
          if (reach < 1.5) {
            float chip = blotch(position * 82. + look.z);
            float edge = reach + .36 * (chip - .5);
            injury = 1. - smoothstep(.64, 1.27, edge);
            // Pull the broken surface inward with a jagged rim. Keep the mesh closed.
            if (wound.w < 0.) {
              float crush = 1. - smoothstep(.48, 1.1, edge);
              torn -= crush * (delta * .55 + vec3(0., .045, .052) * (.68 + chip * .65));
            }
          }
        }
        gaze = look.xy;
        vec3 objectNormal = vec4(normal, 0.) * posed;`,
      )
      .replace('#include <begin_vertex>', 'vec3 transformed = vec4(torn, 1.) * posed;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec4 eyes;
        uniform int kind;
        varying vec3 restPoint, soil;
        flat varying vec4 dye;
        flat varying vec2 gaze;
        varying float injury;
        // All trim is measured on the unposed body. Ease the edges over a pixel at a distance.
        float strip(float d, float halfWidth, float aa) {
          return 1. - smoothstep(halfWidth - aa, halfWidth + aa, abs(d));
        }`,
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        float dirt = smoothstep(.34, .62, soil.x), sleeve = smoothstep(.3, .7, soil.z);
        float lightness = dot(diffuseColor.rgb, vec3(.3, .59, .11));
        // Keep the original folds, tears and shading under the new colour. Leave the boots dark.
        float upper = max(sleeve, smoothstep(.86, 1.04, restPoint.y));
        vec3 tint = mix(mix(vec3(.55, .62, .72), dye.rgb, .48), dye.rgb, upper);
        vec3 fabric = mix(vec3(lightness), diffuseColor.rgb, .23) * tint;
        vec3 skin = diffuseColor.rgb * vec3(.89, .97, 1.17);
        // The baked masks soften at the collar and rolled cuffs. Keep dye off the exposed skin.
        float neck = smoothstep(1.41, 1.49, restPoint.y) * (1. - smoothstep(.048, .123, abs(restPoint.x)));
        float cuff = sleeve * (1. - smoothstep(1.11, 1.24, restPoint.y));
        float coverage = soil.y * (1. - max(neck, cuff)) * smoothstep(.12, .24, restPoint.y);
        vec3 clothColor = mix(skin, fabric, coverage);
        float aa = clamp(.52 * fwidth(restPoint.y), .001, .032);
        float worn = (1. - .42 * dirt) * (.54 + .46 * smoothstep(.005, .13, lightness));
        if (kind == 2) {
          // A bound neckline and welt pocket on the scrub top.
          float front = smoothstep(.03, .066, restPoint.z) * (1. - sleeve) * soil.y;
          float v = strip(restPoint.y - 1.366 - 1.19 * abs(restPoint.x), .008, aa)
                  * (1. - smoothstep(.076, .103, abs(restPoint.x)));
          vec2 welt = restPoint.xy - vec2(-.086, 1.258);
          float seam = strip(welt.y, .003, aa) * strip(welt.x, .043, aa);
          float pen = strip(welt.x + .023, .005, aa) * strip(welt.y - .015, .019, aa);
          clothColor = mix(clothColor, vec3(.023, .07, .12) * worn, pen * front);
          clothColor = mix(clothColor, vec3(.78, .84, .82) * worn, front * max(v, .48 * seam) * .74);
        } else if (kind == 3) {
          // Dark work trousers and a washed canvas overshirt.
          float pants = (1. - sleeve) * (1. - smoothstep(.892, .927, restPoint.y));
          clothColor = mix(clothColor, fabric * vec3(.46,.51,.58), pants * coverage);
        }
        if (dye.w == ${detail.badge}.) {
          // Clipped staff pass with a coloured header, a small portrait and a worn metal clip.
          vec2 card = mat2(.998, -.067, .067, .998) * (restPoint.xy - vec2(.084, 1.3));
          float front = smoothstep(.01, .055, restPoint.z) * (1. - sleeve) * soil.y;
          float pass = strip(card.x, .038, aa) * strip(card.y, .05, aa);
          vec3 paper = mix(vec3(.65, .64, .55), vec3(.04, .15, .17), smoothstep(.026-aa, .026+aa, card.y));
          vec2 portrait = card - vec2(-.015, .003);
          float photo = strip(portrait.x, .014, aa) * strip(portrait.y, .018, aa);
          float head = strip(length(portrait - vec2(0., .005)), .007, aa);
          float shoulders = strip(length(portrait - vec2(0., -.018)), .013, aa);
          float lines = strip(card.x - .015, .011, aa) * strip(abs(card.y - .005) - .006, .002, aa);
          paper *= 1. - .7 * max(photo * (.32 + .68 * max(head, shoulders)), lines);
          paper *= 1. - .6 * strip(card.x, .029, aa) * strip(card.y + .031, .003, aa);
          clothColor *= 1. - .6 * front * strip(card.x, .041, aa) * strip(card.y + .002, .054, aa);
          clothColor = mix(clothColor, paper * worn, pass * front);
          vec3 clip = vec3(.16, .15, .12) + .34 * strip(card.y - .058, .004, aa);
          clothColor = mix(clothColor, clip * worn, strip(card.x, .008, aa) * strip(card.y - .053, .015, aa) * front);
        } else if (dye.w == ${detail.band}. || dye.w == ${detail.wrist}.) {
          // A faded rescue armband or the patient's identification bracelet.
          bool wrist = dye.w == ${detail.wrist}.;
          float y = wrist ? restPoint.y - .38 * restPoint.x - .315 * restPoint.z - .857
                          : restPoint.y - .43 * restPoint.x - 1.15;
          float band = sleeve * step(0., restPoint.x) * strip(y, wrist ? .018 : .04, aa);
          vec3 ribbon = wrist ? vec3(.78, .74, .62) : vec3(.62, .083, .034);
          vec3 edge = wrist ? vec3(.045, .21, .24) : vec3(.87, .73, .49);
          clothColor = mix(clothColor, mix(ribbon, edge, strip(y, .008, aa)) * worn, band);
        }
        // Keep the baked shading of the new textures and the dark rubber
        // of the respirator, cuffs and boots. Dye only yellow protective fabric.
        float blood = 0.;
        if (kind == ${HAZMAT}) {
          float yellow = smoothstep(.13, .54, (min(diffuseColor.r, diffuseColor.g) - diffuseColor.b) / max(.04, lightness));
          clothColor = mix(diffuseColor.rgb, lightness * dye.rgb, yellow);
        } else if (kind == ${DOCTOR}) {
          clothColor = diffuseColor.rgb * mix(vec3(.91, .97, 1.04), dye.rgb, coverage);
        } else if (kind == ${HOUND}) {
          clothColor = diffuseColor.rgb * mix(dye.rgb, vec3(1.), smoothstep(.23, .58, lightness));
          // Stains follow the fur in bind space, including the moving lower jaw.
          dirt = 0.;
          vec3 p = restPoint;
          float jaw = length((p.yz - vec2(.811, .684)) / vec2(.055, .104));
          float bib = length((p.xy - vec2(-.029, .624)) / vec2(.058, .126));
          float throat = max(bib, abs(p.z - .419) / .132);
          float edge = min(jaw, throat) + 2.22 * (.52 - soil.x);
          blood = (1. - smoothstep(.55, 1.07, edge)) * (1. - smoothstep(.27, .61, lightness));
          vec3 stain = mix(vec3(.046, .008, .009), vec3(.17, .039, .016), soil.x) * (.72 + lightness);
          clothColor = mix(clothColor, stain, .79 * blood);
        }
        diffuseColor.rgb = clothColor * mix(vec3(1.), vec3(.42, .34, .26), dirt * (.3 + .6 * soil.y));
        if (injury > 0.) {
          // Bind-space mottling keeps the uneven, dried edge attached to the skin.
          vec3 grain = sin(restPoint * vec3(147., 206., 189.) + soil.x * 9.);
          float patchiness = dot(grain, vec3(.15, .12, .11)) + .34 * (soil.x - .5);
          float crust = smoothstep(.06, .72, injury + patchiness * .53);
          float rim = smoothstep(.08, .97, 1. - injury + patchiness);
          vec3 stain = mix(vec3(.037, .005, .007), vec3(.185, .042, .016), rim);
          diffuseColor.rgb = mix(diffuseColor.rgb, stain, crust);
          blood = max(blood, crust);
        }
        float wetEye = 0.;
        ${
          close
            ? `if (kind < ${HAZMAT} && restPoint.z > .05 && restPoint.y > 1.6) {
          vec2 centre = restPoint.x < (eyes.x + eyes.z) * .5 ? eyes.xy : eyes.zw;
          float inside = 1. - smoothstep(.75, 1., length((restPoint.xy - centre) / vec2(.0165, .0105)));
          // Lids and lashes are dark; only the pale ball carries the clouded iris.
          wetEye = inside * (1. - injury) * smoothstep(.045, .13, dot(diffuseColor.rgb, vec3(.3, .59, .11)));
          float r = length(restPoint.xy - centre - gaze);
          float iris = 1. - smoothstep(.0052, .0064, r), rim = iris * smoothstep(.0034, .0058, r);
          diffuseColor.rgb *= mix(vec3(1.), vec3(.66, .74, .76) * (1. - .34 * rim), wetEye * iris);
          diffuseColor.rgb *= 1. - wetEye * .5 * (1. - smoothstep(.0014, .0026, r));
        }`
            : ''
        }`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `// Hair and the open mouth must not shine like skin.
        float pale = smoothstep(.015, .07, dot(diffuseColor.rgb, vec3(.3, .59, .11)));
        float roughnessFactor = mix(mix(mix(.92, .56, pale), .9, soil.y), .16, wetEye);
        roughnessFactor = mix(roughnessFactor, .97, blood);`,
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        // Cap the camera torch's near-field glare so the muzzle retains its texture.
        #if NUM_SPOT_LIGHTS > 0
          if (kind == ${HOUND}) {
            float exposure = clamp(length(vViewPosition), .25, 1.);
            reflectedLight.directDiffuse *= exposure;
            reflectedLight.directSpecular *= exposure;
          }
        #endif`,
      )
      .replace(
        '#include <metalnessmap_fragment>',
        `// The mouth cavity is painted almost black; as a "metal" of that colour it reflects nothing either.
        float metalnessFactor = step(1.535, restPoint.y) * (1. - smoothstep(.002, .007, dot(diffuseColor.rgb, vec3(.3, .59, .11))));`,
      );
  };
}
