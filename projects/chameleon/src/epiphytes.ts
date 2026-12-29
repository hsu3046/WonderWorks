// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Object3D,
  SphereGeometry,
  Vector3,
} from 'three';
import type {BiomeConfig} from './biomes.ts';
import type {BranchData, SwayEntry} from './habitat.ts';

/** A gently twisted blade, its midrib and a few drops share this surface. */
function surface(u: number, t: number, seed: number, thick: boolean) {
  const env = Math.sin(t * Math.PI) ** 0.82;
  const width = 0.23 * env * (1.24 - 0.6 * t) * (1 + 0.032 * Math.sin(65 * t + seed + u));
  const curve = 0.22 * Math.sin(t * 3.7) - 0.18 * t * t;
  const pleat = (0.051 * Math.abs(u) - 0.085 * u * u) * env;
  return new Vector3(
    width * u + 0.024 * Math.sin(t * 5 + seed) * env,
    curve * (thick ? 0.32 : 1) +
      pleat +
      0.052 * u * Math.sin(t * 6 + seed) * env +
      0.007 * Math.sin(t * 57 - 6 * Math.abs(u)) * env * Math.abs(u),
    -t,
  );
}

function blade(seed: number, thick: boolean) {
  const xyz: number[] = [],
    uv: number[] = [],
    index: number[] = [];
  for (let i = 0; i <= 48; i++)
    for (let j = 0; j <= 12; j++) {
      const u = j / 6 - 1,
        t = i / 48;
      xyz.push(...surface(u, t, seed, thick).toArray());
      uv.push(u, t);
      if (i && j) {
        const n = i * 13 + j;
        index.push(n - 14, n - 13, n, n - 14, n, n - 1);
      }
    }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(xyz, 3));
  geo.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

function leafMaterial(color: Color, wet: boolean) {
  const mat = new MeshStandardMaterial({color, side: DoubleSide, roughness: wet ? 0.43 : 0.64});
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
      varying vec2 bladeUv;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
      bladeUv=uv;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
      varying vec2 bladeUv;
      float grainLeaf(vec2 p){
        vec3 q=fract(p.xyx*vec3(.1031,.11369,.13787));
        q+=dot(q,q.yzx+19.19);
        return fract((q.x+q.y)*q.z);
      }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
      float t=bladeUv.y, r=abs(bladeUv.x);
      float rib=1.-smoothstep(.005,.037,r);
      float vein=t*9.2-r*.68-r*r*.7+.08*sin(14.*t)+.18*sign(bladeUv.x);
      float lines=abs(fract(vein)-.5);
      float branch=(1.-smoothstep(.0,.054,lines))*(1.-r*.74);
      float small=abs(fract(6.*vein+r*5.+.12*sin(126.*t))-.5);
      float pore=grainLeaf(floor(bladeUv*vec2(170.,620.)));
      float fiber=(1.-smoothstep(.0,.13,small))*.08;
      float edge=smoothstep(.935,1.,r);
      diffuseColor.rgb*=.53+.58*t+.16*pore+.13*sin(vein*6.28)+fiber;
      diffuseColor.rgb+=vec3(.32,.33,.072)*(.58*rib+.19*branch+.12*edge);
      `,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
      float relief=(.8*rib+.34*branch+.1*pore+fiber);
      normal=normalize(normal+vec3(dFdx(relief),dFdy(relief),0.)*.68);
      `,
      )
      .replace(
        '#include <opaque_fragment>',
        `#include <opaque_fragment>
      // Light transmitted through the thin lamina is greener than reflected sky.
      outgoingLight+=diffuseColor.rgb*(.08+.14*t)*(1.-rib*.5);
      #include <opaque_fragment>`,
      );
  };
  return mat;
}

/** Small plants attach to the wood, with a bare walking strip along the crown. */
export function dressBoughs(
  root: Group,
  branches: BranchData[],
  biome: BiomeConfig,
  rng: () => number,
  sways: SwayEntry[],
  disposables: {dispose: () => void}[],
) {
  const dry = biome.id === 'desert',
    wet = biome.ambientHumidity > 0.6;
  const blades = [0.8, 3.2, 4.8].map((s) => blade(s, dry));
  const leafMats = [
    new Color(biome.leafPrimary),
    new Color(biome.leafSecondary),
    new Color(biome.leafSecondary).lerp(new Color(0xc2b335), wet ? 0.23 : 0.1),
  ].map((c) => leafMaterial(c, wet));
  const bead = new SphereGeometry(1, 12, 9);
  const water = new MeshPhysicalMaterial({
    color: 0xd3eed8,
    roughness: 0.07,
    clearcoat: 1,
    clearcoatRoughness: 0.03,
    envMapIntensity: 2.2,
    transparent: true,
    opacity: 0.49,
    depthWrite: false,
  });
  disposables.push(...blades, ...leafMats, bead, water);
  const pose = new Object3D();
  const up = new Vector3(0, 1, 0);
  const xyz: number[] = [],
    colors: number[] = [],
    idx: number[] = [];
  const dark = new Color(biome.mossColor).multiplyScalar(0.36);
  const light = new Color(dry ? 0xe7bb76 : wet ? 0xb2c748 : 0xd4ab54);

  for (const b of branches) {
    const stations = b.id === 0 ? [0.2, 0.281, 0.302, 0.547, 0.739, 0.81, 0.94] : [0.072, 0.21, 0.39, 0.56, 0.74, 0.89];
    for (const t of stations) {
      const origin = b.curve.getPointAt(t);
      const nearFace = b.id === 0 && t === 0.547;
      const number = dry ? 7 : nearFace ? 4 : 5;
      for (let i = 0; i < number; i++) {
        const slot = i % 3;
        const leaf = new Mesh(blades[slot]!, leafMats[Math.floor(rng() * 3)]!);
        leaf.receiveShadow = true;
        leaf.castShadow = true;
        const angle = i * 2.4 + t * 23;
        const length = nearFace ? 0.15 + 0.14 * rng() : dry ? 0.13 + 0.12 * rng() : 0.23 + 0.33 * rng();
        const pitch = nearFace ? -1.15 - rng() * 0.46 : dry ? 0.42 + rng() : -0.82 + 1.97 * rng();
        leaf.position.copy(origin);
        leaf.rotation.set(pitch, angle, rng() * 0.86 - 0.43, 'YXZ');
        leaf.scale.set(length * (dry ? 0.62 : 0.87 + 0.36 * rng()), length, length);
        root.add(leaf);
        sways.push({object: leaf, baseRx: pitch, baseRz: leaf.rotation.z, phase: angle, amp: dry ? 0.01 : 0.098});
        if (wet && b.id === 0 && i % 2 === 0) {
          const dew = new InstancedMesh(bead, water, 13);
          for (let k = 0; k < dew.count; k++) {
            const r = 0.0025 + 0.013 * rng() ** 3;
            pose.position.copy(surface(rng() * 1.8 - 0.9, 0.24 + 0.66 * rng(), [0.8, 3.2, 4.8][slot]!, dry));
            pose.position.y += r * 0.43;
            pose.scale.set(r, r * 0.68, r);
            pose.updateMatrix();
            dew.setMatrixAt(k, pose.matrix);
          }
          leaf.add(dew);
          disposables.push(dew);
        }
      }
    }
    // Dense patches of short sporophytes and lichen interrupt the otherwise
    // smooth cylindrical silhouette. All strands form a single draw call.
    const patches = b.id === 0 ? 89 : 27;
    for (let patch = 0; patch < patches; patch++) {
      const centre = rng();
      const azimuth = rng() * Math.PI * 2;
      for (let k = 0; k < (dry ? 18 : 87); k++) {
        const a = azimuth + (rng() - 0.5) * 1.82;
        const t = centre + (0.02 * rng() - 0.01);
        if (t <= 0 || t >= 1 || (Math.cos(a) > 0.77 && t > 0.18 && t < 0.76)) continue;
        const dir = b.curve.getTangentAt(t);
        const n = up.clone().projectOnPlane(dir).normalize().applyAxisAngle(dir, a);
        const side = new Vector3().crossVectors(dir, n);
        const base = b.curve.getPointAt(t).addScaledVector(n, b.radiusAt(t) * 0.97);
        const len = (dry ? 0.005 : 0.009) + rng() ** 2 * (dry ? 0.003 : 0.014);
        const width = 0.0008 + rng() * 0.0025;
        const tip = base
          .clone()
          .addScaledVector(n, len)
          .addScaledVector(dir, len * (rng() - 0.5))
          .addScaledVector(up, 0.003);
        const col = dark.clone().lerp(light, rng() ** 1.2 * (0.69 + 0.23 * Math.cos(a)));
        const mid = base.clone().lerp(tip, 0.7);
        const offset = xyz.length / 3;
        xyz.push(
          ...base.toArray(),
          ...mid.clone().addScaledVector(side, width).toArray(),
          ...tip.toArray(),
          ...mid.addScaledVector(dir, width).toArray(),
        );
        colors.push(
          ...dark.toArray(),
          ...col.toArray(),
          ...col.clone().multiplyScalar(1.52).toArray(),
          ...col.toArray(),
        );
        idx.push(offset, offset + 1, offset + 2, offset, offset + 2, offset + 3);
      }
    }
  }
  const moss = new BufferGeometry();
  moss.setAttribute('position', new Float32BufferAttribute(xyz, 3));
  moss.setAttribute('color', new Float32BufferAttribute(colors, 3));
  moss.setIndex(idx);
  moss.computeVertexNormals();
  const velvet = new MeshStandardMaterial({side: DoubleSide, vertexColors: true, roughness: 0.88});
  const tuft = new Mesh(moss, velvet);
  tuft.receiveShadow = true;
  root.add(tuft);
  disposables.push(moss, velvet);
}
