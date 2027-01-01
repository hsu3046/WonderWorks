// SPDX-License-Identifier: GPL-3.0-only
// Poly Haven Fern 02, Palm Bark and Mossy Rock, CC0. See SOURCE_NOTICE.md.
import { bank, channel, halfWidth } from './river.ts';
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import fernIndices from './fern-indices.json';
import { file } from './files';
import { islands, sandClearance } from './layout';
import { measures, specimens, tripods } from './specimens';

const V = T.Vector3;
const tau = Math.PI * 2;
const up = new V(0, 1, 0);
const fixtures = [...tripods, ...measures, ...specimens.map((s) => s.label)];
function leafMaterial(map?: T.Texture, normalMap?: T.Texture) {
  const material = new T.MeshPhongMaterial({
    map: map ?? null,
    normalMap: normalMap ?? null,
    normalScale: new T.Vector2(0.43, 0.43),
    alphaTest: map ? 0.39 : 0,
    vertexColors: true,
    side: T.DoubleSide,
    shininess: 16,
    specular: 0x252915,
  });
  // Leaf tissue transmits some light. Wrap illumination around the bent
  // fronds rather than letting the downward normals go black.
  material.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <normal_fragment_maps>',
        `
      #include <normal_fragment_maps>
      vec3 skyDir = mat3(viewMatrix)*vec3(0.,1.,0.);
      normal = normalize(normal + skyDir * (.34 + .98 * max(0., -dot(normal, skyDir))));
    `,
      )
      .replace(
        '#include <opaque_fragment>',
        `
      outgoingLight += diffuseColor.rgb * vec3(.096,.146,.065);
      #include <opaque_fragment>
    `,
      );
  };
  return material;
}

// An arching rosette of folded blades. The fern uses the photographed atlas.
// The cycad has individual tapered pinnae rising on both sides of a rib.
function crown(cycad: boolean, distant = false) {
  const pos: number[] = [],
    uv: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  const color = new T.Color();
  function vertex(v: T.Vector3, lum: number, u = 0, t = 0) {
    pos.push(v.x, v.y, v.z);
    colors.push(color.r * lum, color.g * lum, color.b * lum);
    uv.push(u, t);
  }
  const quad = (i: number, n: number) => indices.push(i, i + 1, i + n, i + n, i + 1, i + n + 1);
  const count = 26;
  const atlas = [
    [0.096, 0.228, 0.956, 0.105],
    [0.305, 0.472, 0.76, 0.018],
    [0.709, 0.882, 0.91, 0.118],
  ];
  for (let j = 0; j < count; j++) {
    const theta = j * 2.39996 + 0.18 * Math.cos(6.7 * j),
      level = j / count;
    const outward = new V(Math.sin(theta), 0, Math.cos(theta));
    const cross = new V(-outward.z, 0, outward.x);
    const span = (1.07 - 0.67 * level ** 3) * (0.923 + 0.083 * Math.sin(3.79 * j));
    const lift = -0.61 + level * 1.73 + 0.143 * Math.cos(1.187 * j);
    const arch = (1 - level) * (cycad ? 0.36 : 0.44);
    const [u0, u1, base, tip] = atlas[j % 3];
    function stem(t: number) {
      return outward
        .clone()
        .multiplyScalar(0.015 + span * t)
        .addScaledVector(cross, 0.134 * t * t * Math.cos(j * 3.34))
        .addScaledVector(up, lift * t + arch * Math.sin(Math.PI * t));
    }
    // Use the photographed pinnate fronds on simplified crowns too. A solid
    // untextured blade is conspicuous when silhouetted against the sky.
    color.setHex(cycad && !distant ? (j % 3 === 0 ? 0x708448 : 0x546f3e) : 0xffffff);
    if (cycad && distant) color.setHex(j % 3 === 0 ? 0xdbdfb5 : 0xbfd6aa);
    if (level < 0.19) color.multiply(new T.Color(0xcc9d54));
    const segments = distant ? 4 : cycad ? 24 : 14;
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const centre = stem(t);
      const half = cycad
        ? distant
          ? 0.134 * (1 - 0.34 * level)
          : 0.008 * (1 - 0.87 * t)
        : 0.146 * (1 - 0.46 * level);
      const idx = pos.length / 3;
      for (const side of [-1, 0, 1]) {
        const pt = centre.clone().addScaledVector(cross, side * half);
        pt.y += half * (0.26 * Math.abs(side) + side * 0.4 * Math.sin(theta + 3 * t));
        vertex(
          pt,
          (0.43 + 0.61 * t + 0.2 * level) * (side === 0 && cycad ? 1.85 : 1),
          u0 + ((u1 - u0) * (1 + side)) / 2,
          base + (tip - base) * t,
        );
      }
      if (i > 0) {
        quad(idx - 3, 3);
        quad(idx - 2, 3);
      }
    }
    if (!cycad || distant) continue;
    for (let k = 0; k < 24; k++)
      for (const side of [-1, 1]) {
        const t = 0.13 + 0.035 * k + 0.004 * side;
        const len =
          (0.154 + 0.022 * Math.sin(1.28 * k + j)) *
          (0.36 + 0.64 * Math.sin(Math.PI * t) ** 0.7) *
          (1 - 0.4 * level);
        const start = stem(t);
        const dir = stem(t + 0.085)
          .sub(start)
          .multiplyScalar(0.88)
          .addScaledVector(cross, side * len);
        const idx = pos.length / 3;
        const lum = (0.42 + 0.32 * level + 0.6 * t) * (0.91 + 0.09 * Math.sin(k + j));
        for (const v of [0, 0.52, 1]) {
          const mid = start.clone().addScaledVector(dir, v);
          mid.y += len * (v * 0.28 + 0.11 * Math.sin(v * Math.PI));
          const half = v === 1 ? 0.00085 : v === 0 ? 0.012 : 0.018;
          vertex(mid.clone().addScaledVector(outward, -half), lum * (0.77 + 0.42 * v));
          vertex(
            mid
              .clone()
              .addScaledVector(outward, half)
              .addScaledVector(up, side * 0.004),
            lum * (1.01 + 0.52 * v),
          );
        }
        quad(idx, 2);
        quad(idx + 2, 2);
      }
  }
  const geo = new T.BufferGeometry();
  geo.setIndex(indices);
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  return geo;
}

let shared: ReturnType<typeof loadFlora> | undefined;
export function flora() {
  return (shared ??= loadFlora());
}
async function loadFlora() {
  const loader = new T.TextureLoader();
  const load = (name: string) => loader.loadAsync(file('terrain/' + name + '.webp'));
  const [glb, leaf, normals, bark, barkNormals, moss] = await Promise.all([
    new GLTFLoader().loadAsync(file('models/ferns.glb')),
    load('fern'),
    load('fern-relief'),
    load('bark'),
    load('bark-relief'),
    load('moss'),
  ]);
  for (const tex of [bark, leaf, moss]) tex.colorSpace = T.SRGBColorSpace;
  for (const tex of [leaf, normals]) {
    tex.flipY = false;
    tex.anisotropy = 4;
  }
  for (const tex of [bark, barkNormals, moss]) tex.wrapS = tex.wrapT = T.RepeatWrapping;
  return {
    moss,
    plant(scene: T.Scene, rocks: T.Mesh[][], outdoor = false, sites = islands) {
      let state = 917;
      const seed = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
      const range = (a: number, b: number) => a + (b - a) * seed();
      const pose = new T.Object3D();
      const batches: (() => void)[] = [];
      const plants: ((p: T.Vector3) => void)[] = [];
      function batch(geom: T.BufferGeometry, mat: T.Material, name: string, middle = geom, far = middle) {
        // Allocate from the final planting list. Group by gallery so hidden beds
        // are culled together, including their shadow passes.
        const groups = new Map<number, { matrix: T.Matrix4; color: T.Color }[]>();
        batches.push(() => {
          for (const items of groups.values()) {
            const mesh = new T.InstancedMesh(geom, mat, items.length);
            mesh.name = name;
            mesh.receiveShadow = true;
            mesh.castShadow = geom !== roll && geom !== rush;
            items.forEach(({ matrix, color }, i) => {
              mesh.setMatrixAt(i, matrix);
              mesh.setColorAt(i, color);
            });
            mesh.computeBoundingSphere();
            const small = geom === roll || geom === rush;
            const cycad = name === 'Cycad';
            // Never exchange a low fern for a tree crown. Each tier keeps
            // the authored roots, UVs and outline. Stagger neighbouring beds
            // and add a dead band so a walking camera cannot thrash a tier.
            const sphere = mesh.boundingSphere!;
            const offset = Math.abs((sphere.center.x * 1.21 + sphere.center.z * 0.62) % 3);
            const first = (cycad ? 18 : 10) + offset,
              second = 32 + 2 * offset;
            let tier = 0;
            plants.push((view) => {
              const d = sphere.distanceToPoint(view);
              mesh.visible = !small || d < 16;
              mesh.castShadow = !small && d < (outdoor ? 29 : 34);
              if (small || geom === middle) return;
              if (d > second) tier = 2;
              else if (d < first - 2) tier = 0;
              else if (d > first && d < second - 3) tier = 1;
              mesh.geometry = tier === 0 ? geom : tier === 1 ? middle : far;
              if (cycad) mesh.material = tier === 0 ? mat : green;
            });
            scene.add(mesh);
          }
        });
        return (
          at: T.Vector3,
          x: number,
          y: number,
          z: number,
          yaw: number,
          tint: T.Color | number,
          lean = 0,
        ) => {
          pose.position.copy(at);
          pose.rotation.set(0, yaw, lean, 'YXZ');
          pose.scale.set(x, y, z);
          pose.updateMatrix();
          const cell = Math.floor((at.z + 96) / 28) * 16 + Math.floor((at.x + 96) / 28);
          if (!groups.has(cell)) groups.set(cell, []);
          groups.get(cell)!.push({ matrix: pose.matrix.clone(), color: new T.Color(tint) });
        };
      }
      const green = leafMaterial(leaf, normals);
      green.alphaTest = 0.29;
      green.alphaToCoverage = true;
      const undergrowth = glb.scene.children.map((node, index) => {
        const geom = (node as T.Mesh).geometry;
        const positions = geom.attributes.position,
          colors = [];
        geom.computeBoundingBox();
        const h = geom.boundingBox!.max.y;
        for (let i = 0; i < positions.count; i++) {
          const y = positions.getY(i);
          const lit = 0.44 + 0.88 * T.MathUtils.smoothstep(y, -0.025, h * 0.85);
          colors.push(lit, lit, lit);
        }
        geom.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
        const [middle, far] = fernIndices[index].map((indices) => {
          const tier = new T.BufferGeometry();
          for (const [key, attr] of Object.entries(geom.attributes)) tier.setAttribute(key, attr);
          tier.setIndex(indices);
          return tier;
        });
        return batch(geom, green, node.name, middle, far);
      });
      const canopy = batch(crown(false), green, 'Tree fern', crown(false, true));
      const cycad = batch(crown(true), leafMaterial(), 'Cycad', crown(true, true));
      const wood = new T.MeshPhongMaterial({
        map: bark,
        normalMap: barkNormals,
        shininess: 4,
        specular: 0x17130c,
      });
      const trunk = new T.CylinderGeometry(0.092, 0.132, 1, 10, 12);
      const pos = trunk.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i) + 0.5,
          r = 1 + 0.1 * Math.sin(42 * y) + 0.36 * y ** 6 + 0.32 * (1 - y) ** 9;
        pos.setXYZ(i, r * pos.getX(i), y - 0.5, r * pos.getZ(i));
        trunk.attributes.uv.setY(i, trunk.attributes.uv.getY(i) * 3);
      }
      trunk.computeVertexNormals();
      const shaft = batch(trunk, wood, 'Fibrous stems');
      const ray = new T.Raycaster();
      function surface(at: T.Vector3, index: number) {
        ray.set(new V(at.x, 10, at.z), new V(0, -1, 0));
        const hit = ray.intersectObjects(rocks[index], false)[0];
        at.y = (hit?.point.y ?? 0) - 0.025;
        return at;
      }
      // Spiral young fronds and articulated green stalks rising through the mature leaves.
      const points: T.Vector3[] = [];
      for (let i = 0; i <= 12; i++) {
        const t = i / 12;
        points.push(new V(0.049 * t * t, 0.78 * t, 0));
      }
      for (let j = 1; j <= 26; j++) {
        const a = j * 0.34,
          r = 0.121 - 0.01 * a;
        points.push(new V(0.17 - r * Math.cos(a), 0.78 + r * Math.sin(a), 0));
      }
      const roll = new T.TubeGeometry(new T.CatmullRomCurve3(points), 26, 0.0125, 4, false);
      // Tiny shoots recede individually into their roots. Once hidden
      // the whole cluster can be culled with no visible change.
      function shoot(mat: T.Material, base: number) {
        mat.customProgramCacheKey = () => 'shoot' + base;
        mat.onBeforeCompile = (shader) => {
          shader.vertexShader = shader.vertexShader.replace(
            '#include <begin_vertex>',
            `
            #include <begin_vertex>
            float growth=1.-smoothstep(7.,16.,distance(instanceMatrix[3].xyz,cameraPosition));
            transformed=mix(vec3(0.,${base.toFixed(1)},0.),transformed,growth);
          `,
          );
        };
        return mat;
      }
      const young = batch(roll, shoot(new T.MeshLambertMaterial(), 0), 'Unfurling fern tips');
      const rush = new T.CylinderGeometry(0.018, 0.026, 1, 7, 20);
      const rings = [];
      for (let j = 0; j < rush.attributes.position.count; j++) {
        const y = rush.attributes.position.getY(j) + 0.5;
        const v = Math.round(y * 20) % 4 === 0 ? 0.48 : 0.97;
        rings.push(v, v, v * 0.88);
      }
      rush.setAttribute('color', new T.Float32BufferAttribute(rings, 3));
      const stalk = batch(
        rush,
        shoot(new T.MeshPhongMaterial({ vertexColors: true, shininess: 5 }), -0.5),
        'Jointed stems',
      );
      const tint = () => new T.Color().setRGB(range(0.81, 1.17), range(0.95, 1.21), range(0.65, 1.22));
      function shrub(at: T.Vector3, r: number, tall: boolean) {
        const k = Math.floor(range(0, 4));
        const scale = r * (k >= 2 ? 3.15 : 2.04);
        undergrowth[k](at, scale, scale * (tall ? 1.48 : range(0.81, 1.17)), scale, range(0, tau), tint());
      }
      function tree(at: T.Vector3, height: number, size: number, fan: boolean) {
        const turn = range(0, tau),
          lean = range(-0.095, 0.095);
        const axis = up.clone().applyEuler(new T.Euler(0, turn, lean, 'YXZ'));
        const w = (fan ? 1.05 : 1.46) * (0.76 + 0.085 * height);
        shaft(at.clone().addScaledVector(axis, height / 2), w, height, w, turn, 0xf3d7b0, lean);
        const head = at.clone().addScaledVector(axis, height - 0.052);
        (fan ? canopy : cycad)(head, size, size * range(0.77, 1.02), size, turn, tint(), lean);
        if (outdoor && height > 1.8) {
          // Shorter old fronds droop just below the crown.
          canopy(
            head.clone().addScaledVector(axis, -0.15),
            size * 0.64,
            size * 0.39,
            size * 0.64,
            turn + 1.44,
            0xa38650,
            lean,
          );
        }
        if (fan) shrub(head, 0.49 * size, true);
        if (fan)
          for (let i = 0; i < 3; i++)
            young(head, 0.36, 0.32 * size, 0.48, turn + 2.4 * i, 0xa99f54, 0.36 * i - 0.35);
      }
      function room(p: T.Vector3) {
        if (outdoor) return bank(p.x, p.z) > 0.23;
        return (
          sandClearance(p.x, p.z, 3) > 0.38 && fixtures.every(([x, z]) => Math.hypot(x - p.x, z - p.z) > 1.6)
        );
      }
      for (const [index, [x, z, r, h]] of sites.entries()) {
        const around = (a: number, f: number, y = 0) =>
          new V(x + Math.sin(a) * r * f, y, z + Math.cos(a) * r * f);
        // Keep taller stems on the rock side of the walkable boundary.
        const heading = index === 0 ? -0.74 : range(0, tau);
        for (let j = 0; j < (r > 3 ? 3 : 2); j++) {
          const a = heading + j * 2.64;
          const at = around(a, 0.818, -0.05);
          if (room(at))
            tree(
              at,
              j === 0 ? h * 0.95 + 0.64 : range(0.97, 1.66),
              j === 0 ? Math.min(2.36, 1.18 + r * 0.205) : range(0.96, 1.43),
              j === 0,
            );
        }
        for (let j = 0; j < 15; j++) {
          const a = j * 2.4;
          const at = around(a, range(0.925, 1.04), -0.028);
          if (!room(at)) continue;
          const r0 = Math.min(range(0.52, 0.95), outdoor ? 1.2 : sandClearance(at.x, at.z, 1.2) * 0.88);
          surface(at, index);
          shrub(at, r0, j % 4 === 2);
          if (j % 4 === 2) {
            for (let k = 0; k < 3; k++) {
              const l = r0 * range(0.71, 1.32);
              young(at, l, l, l, range(0, tau), k === 0 ? 0x9cac4f : 0xb69a55, range(-0.49, 0.49));
            }
          }
          if (j % 5 === 0) {
            for (let k = 0; k < 8; k++) {
              const az = k * 2.41,
                tilt = range(0.02, 0.37),
                h = range(0.43, 1.08) * r0;
              const centre = at.clone().addScaledVector(new V(Math.cos(az), 0, Math.sin(az)), 0.07);
              const axis = up.clone().applyEuler(new T.Euler(0, az, tilt, 'YXZ'));
              stalk(
                centre.addScaledVector(axis, h * 0.5),
                0.57,
                h,
                0.57,
                az,
                k % 2 ? 0x748b39 : 0x97a44d,
                tilt,
              );
            }
          }
          if (j % 2 === 1) {
            const low = around(a + 0.145, 1.14, -0.018);
            if (room(low)) shrub(surface(low, index), range(0.33, 0.55), false);
          }
        }
        // Small colonies spill from joints in the sediment.
        for (let j = 0; j < 8; j++) {
          const a = j * 2.37 + index;
          const layer = (j % 3) + 1;
          const at = around(a, 0.93 - 0.113 * layer);
          at.x += Math.sin(layer * 3.7) * 0.125 * r;
          at.z += 0.14 * r * Math.cos(layer * 1.8);
          surface(at, index);
          if (at.y < h * 0.98 && at.y > 0.1) shrub(at, range(0.47, 0.86), j % 2 === 1);
        }
      }
      if (outdoor) {
        for (let i = 0; i < 157; i++) {
          const side = i % 2 ? 1 : -1;
          const z = i < 104 ? range(-84, 84) : side * range(86, 91);
          const x =
            i < 40
              ? channel(z) + side * (halfWidth(z) + range(0.75, 3))
              : i < 104
                ? side * range(66, 71)
                : range(-65, 65);
          if (bank(x, z) < 0.36) continue;
          const at = new V(x, -0.05, z);
          if (i % 3 === 0 && (i >= 40 || x < -35.8)) {
            tree(at, range(2.1, 6.12), range(1.8, 3.32), i % 2 === 0);
            const foot = at.clone();
            for (let j = 0; j < 3; j++) {
              foot.set(x + Math.sin(2.4 * j) * 0.65, -0.02, z + Math.cos(2.4 * j) * 0.65);
              shrub(foot, range(0.6, 1.26), j === 0);
            }
          }
          shrub(at, range(0.54, 1.42), true);
        }
      } else
        for (const side of [-1, 1])
          for (let i = 0; i < 32; i++) {
            const at = new V(side * range(35.56, 36.28), -0.05, -54 + 3.45 * i + range(-0.9, 0.9));
            if (i % 2 === 0) tree(at, range(1.6, 4.25), range(1.36, 2.32), i % 4 === 0);
            shrub(at, range(0.85, 1.7), true);
            if (i % 3 === 0) shrub(at.clone().add(new V(-0.41 * side, 0.04, 1.06)), 0.68, false);
          }
      for (const build of batches) build();
      return (camera: T.Camera) => {
        for (const select of plants) select(camera.position);
      };
    },
  };
}
