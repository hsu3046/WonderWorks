// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import guardUrl from './people/guard.glb?url';
import nurseUrl from './people/nurse.glb?url';
import patientUrl from './people/patient.glb?url';
import workerUrl from './people/worker.glb?url';

// The four people of the ward. One file holds a close and a distant body, their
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
/** Three texels per joint, one for the clothes and one for the eyes. */
export const rowTexels = boneCount * 3 + 2;

/** Real heights for the positions, small numbers for the rest. The figures share these buffers for good. */
function unpack(source: T.BufferGeometry, scale: number) {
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
  copy('_cloth', 'cloth', bytes(true), 1);
  out.setIndex(source.getIndex());
  return out;
}

export async function loadCast(anisotropy: number): Promise<Person[]> {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  return Promise.all(
    [patientUrl, guardUrl, nurseUrl, workerUrl].map(async (url) => {
      const { scene } = await loader.loadAsync(url).catch((cause: unknown) => {
        throw new Error('The people of the ward could not be loaded. Please try again.', { cause });
      });
      const rig = scene.userData as Rig;
      const body = (name: string) => {
        const mesh = scene.getObjectByName(name);
        if (!(mesh instanceof T.Mesh)) throw Error('Missing body: ' + name);
        const material = mesh.material as T.MeshStandardMaterial;
        if (material.map) material.map.anisotropy = anisotropy;
        return { geometry: unpack(mesh.geometry, rig.scale), material };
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
) {
  const eyes = { value: new T.Vector4(...rig.eyes[0], ...rig.eyes[1]) };
  material.customProgramCacheKey = () => (close ? 'infected-near' : 'infected-far');
  material.onBeforeCompile = (shader) => {
    shader.uniforms.boneRows = rows;
    shader.uniforms.eyes = eyes;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute float slot, cloth;
        attribute vec4 skinIndex, skinWeight;
        uniform highp sampler2D boneRows;
        varying vec3 dye, restPoint;
        varying vec2 soil;
        flat varying vec2 gaze;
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
        dye = wear.rgb;
        vec3 place = position * vec3(5.2, 4.1, 5.2) + look.z * 37.;
        soil = vec2((blotch(place) * .65 + blotch(place * 3.1) * .35) * wear.a, cloth);
        restPoint = position;
        gaze = look.xy;
        vec3 objectNormal = vec4(normal, 0.) * posed;`,
      )
      .replace('#include <begin_vertex>', 'vec3 transformed = vec4(position, 1.) * posed;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec4 eyes;
        varying vec3 dye, restPoint;
        varying vec2 soil;
        flat varying vec2 gaze;`,
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        float dirt = smoothstep(.34, .62, soil.x);
        // The corridor lamps are warm; the skin should stay ashen under them.
        diffuseColor.rgb *= mix(vec3(.89, .97, 1.17), dye, soil.y) * mix(vec3(1.), vec3(.42, .34, .26), dirt * (.3 + .6 * soil.y));
        float wetEye = 0.;
        ${
          close
            ? `if (restPoint.z > .05 && restPoint.y > 1.6) {
          vec2 centre = restPoint.x < (eyes.x + eyes.z) * .5 ? eyes.xy : eyes.zw;
          float inside = 1. - smoothstep(.75, 1., length((restPoint.xy - centre) / vec2(.0165, .0105)));
          // Lids and lashes are dark; only the pale ball carries the clouded iris.
          wetEye = inside * smoothstep(.045, .13, dot(diffuseColor.rgb, vec3(.3, .59, .11)));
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
        float roughnessFactor = mix(mix(mix(.92, .56, pale), .9, soil.y), .16, wetEye);`,
      )
      .replace(
        '#include <metalnessmap_fragment>',
        `// The mouth cavity is painted almost black; as a "metal" of that colour it reflects nothing either.
        float metalnessFactor = step(1.535, restPoint.y) * (1. - smoothstep(.002, .007, dot(diffuseColor.rgb, vec3(.3, .59, .11))));`,
      );
  };
}
