// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Procedural 3D botanical dioramas combining curved perchable branches with Blender-sculpted
// botanical & geological meshes (`public/flora.glb`: fenestrated monstera, sword ferns,
// 7-lobed Japanese maples, Fibonacci succulent rosettes, multi-part orchids, moss cushions,
// and strata-cut rocks).
import {
  AdditiveBlending,
  BackSide,
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  PlaneGeometry,
  Vector2,
  InstancedMesh,
  DoubleSide,
  Group,
  Mesh,
  MathUtils,
  MeshStandardMaterial,
  Object3D,
  Points,
  PointLight,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import type {BiomeConfig, CamouflageSignature} from './biomes.ts';
import {dressBoughs} from './epiphytes.ts';
import type {TextureBundle} from './textures.ts';

export interface FloraKit {
  readonly rockA: BufferGeometry;
  readonly rockB: BufferGeometry;
  readonly monstera: BufferGeometry;
  readonly fern: BufferGeometry;
  readonly maple: BufferGeometry;
  readonly succulent: BufferGeometry;
  readonly orchidPetals: BufferGeometry;
  readonly orchidLip: BufferGeometry | null;
  readonly moss: BufferGeometry;
  readonly dispose: () => void;
}

export interface BranchData {
  readonly id: number;
  readonly curve: CatmullRomCurve3;
  readonly baseRadius: number;
  readonly tipRadius: number;
  radiusAt(t: number): number;
}

export interface PerchSpot {
  readonly id: number;
  readonly branch: BranchData;
  readonly t: number;
  readonly direction: 1 | -1;
  readonly position: Vector3;
  readonly tangent: Vector3;
  readonly up: Vector3;
  readonly radius: number;
  readonly signature: CamouflageSignature;
  readonly difficultyBias: number;
}

export interface SwayEntry {
  readonly object: Object3D;
  readonly baseRx: number;
  readonly baseRz: number;
  readonly phase: number;
  readonly amp: number;
}

export interface HabitatInstance {
  readonly root: Group;
  readonly contacts: Vector3[];
  readonly branches: readonly BranchData[];
  readonly perches: readonly PerchSpot[];
  readonly shuffleCover: () => void;
  readonly frameSubject: (eye: Vector3, center: Vector3, observe: boolean) => void;
  readonly update: (time: number, dt: number, windScale: number) => void;
  readonly dispose: () => void;
}

/** Load the Blender 5.2 sculpted botanical & rock asset kit (`public/flora.glb`). */
export async function loadFloraKit(url = './flora.glb'): Promise<FloraKit> {
  const gltf = await new GLTFLoader().loadAsync(url);
  const allGeos = new Set<BufferGeometry>();

  // GLTFLoader turns single-primitive nodes into Mesh, and multi-primitive nodes (like OrchidStem)
  // into a Group containing child Meshes — so inspect each named node's subtree cleanly.
  const extractGeos = (nodeName: string): BufferGeometry[] => {
    const node = gltf.scene.getObjectByName(nodeName);
    if (!node) throw Error(`Missing sculpted flora node "${nodeName}" in ${url}`);
    const geos: BufferGeometry[] = [];
    node.traverse((child) => {
      if (child instanceof Mesh && child.geometry instanceof BufferGeometry) {
        geos.push(child.geometry);
        allGeos.add(child.geometry);
      }
    });
    if (!geos.length) throw Error(`No mesh geometry under flora node "${nodeName}" in ${url}`);
    return geos;
  };

  const orchidGeos = extractGeos('OrchidStem');
  const kit: FloraKit = {
    rockA: extractGeos('RockStrataA')[0]!,
    rockB: extractGeos('RockStrataB')[0]!,
    monstera: extractGeos('MonsteraLeaf')[0]!,
    fern: extractGeos('FernFrond')[0]!,
    maple: extractGeos('MapleTwig')[0]!,
    succulent: extractGeos('SucculentRosette')[0]!,
    orchidPetals: orchidGeos[0]!,
    orchidLip: orchidGeos[1] ?? null,
    moss: extractGeos('MossCushion')[0]!,
    dispose() {
      for (const g of allGeos) g.dispose();
    },
  };
  return kit;
}

function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Create a tapered organic branch mesh along a CatmullRomCurve3 with bark knots & fluting. */
function buildTaperedBranchGeometry(
  curve: CatmullRomCurve3,
  baseRadius: number,
  tipRadius: number,
  tubularSegments: number,
  radialSegments: number,
  rng: () => number,
): BufferGeometry {
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const vertexCount = (tubularSegments + 1) * (radialSegments + 1);
  const positions = new Float32Array(vertexCount * 3);
  const normals = new Float32Array(vertexCount * 3);
  const uvs = new Float32Array(vertexCount * 2);
  const indices: number[] = [];

  const P = new Vector3();
  const N = new Vector3();
  const v = new Vector3();
  const knotPhase = rng() * Math.PI * 2;
  const size = baseRadius < 0.07 ? 0.37 : 0.88;
  const length = curve.getLength();
  const wraps = Math.max(1, Math.round((Math.PI * (baseRadius + tipRadius)) / size));

  let ptr = 0;
  let uvPtr = 0;
  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    curve.getPointAt(t, P);
    const normal = frames.normals[i]!;
    const binormal = frames.binormals[i]!;
    const baseR = baseRadius + (tipRadius - baseRadius) * Math.pow(t, 0.88);
    const knot = 1 + 0.038 * Math.sin(t * 27 + knotPhase) + 0.019 * Math.sin(41 * t);

    for (let j = 0; j <= radialSegments; j++) {
      const u = j / radialSegments;
      const angle = u * Math.PI * 2;
      const sin = Math.sin(angle);
      const cos = -Math.cos(angle);
      const flute =
        1 +
        0.037 * Math.sin(angle * 3 + t * 9) +
        0.02 * Math.cos(angle * 5 - t * 6) +
        0.011 * Math.cos(angle * 9 - t * 16);
      const r = baseR * knot * flute;

      N.set(
        cos * normal.x + sin * binormal.x,
        cos * normal.y + sin * binormal.y,
        cos * normal.z + sin * binormal.z,
      ).normalize();

      v.copy(P).addScaledVector(N, r);
      positions[ptr] = v.x;
      positions[ptr + 1] = v.y;
      positions[ptr + 2] = v.z;
      normals[ptr] = N.x;
      normals[ptr + 1] = N.y;
      normals[ptr + 2] = N.z;
      ptr += 3;

      uvs[uvPtr] = u * wraps;
      uvs[uvPtr + 1] = (t * length) / size;
      uvPtr += 2;
    }
  }

  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = (radialSegments + 1) * i + j;
      const b = (radialSegments + 1) * (i + 1) + j;
      const c = (radialSegments + 1) * (i + 1) + (j + 1);
      const d = (radialSegments + 1) * i + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(positions, 3));
  geo.setAttribute('normal', new BufferAttribute(normals, 3));
  geo.setAttribute('uv', new BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Construct the full 3D habitat for a biome using Blender-sculpted rocks, foliage, and blossoms. */
export function buildHabitat(biome: BiomeConfig, textures: TextureBundle, flora: FloraKit, random = Math.random): HabitatInstance {
  const root = new Group();
  const rng = seeded(
    biome.id === 'rainforest' ? 104729 : biome.id === 'autumn' ? 209713 : biome.id === 'desert' ? 314159 : 419431,
  );
  const sways: SwayEntry[] = [];
  const disposables: Array<{dispose: () => void}> = [];

  const desert = biome.id === 'desert';
  const night = biome.id === 'conservatory';
  const autumn = biome.id === 'autumn';
  const skyGeo = new SphereGeometry(48, 64, 36);
  const skyMat = new ShaderMaterial({
    side: BackSide,
    depthWrite: false,
    uniforms: {
      panorama: {value: textures.skies[biome.id]},
      tint: {
        value: night
          ? new Color(0.028, 0.082, 0.164)
          : desert
            ? new Color(1.07, 0.89, 0.76)
            : autumn
              ? new Color(0.85, 0.59, 0.42)
              : new Color(0.47, 0.69, 0.56),
      },
      elevation: {value: desert ? 0.01 : 0.052},
    },
    vertexShader: `
      varying vec2 skyUv;
      void main() {
        skyUv=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 skyUv;
      uniform sampler2D panorama;
      uniform vec3 tint;
      uniform float elevation;
      void main() {
        vec2 p=vec2(skyUv.x,skyUv.y+elevation*sin(skyUv.y*3.14159));
        vec3 rgb=textureLod(panorama,p,.75).rgb;
        gl_FragColor=vec4((rgb+rgb*rgb*.9)*tint,1.);
      }`,
  });
  const dome = new Mesh(skyGeo, skyMat);
  dome.rotation.y = desert ? -1.17 : 0.68;
  root.add(dome);
  disposables.push(skyGeo, skyMat);

  const material = (options: ConstructorParameters<typeof MeshStandardMaterial>[0]) => {
    const m = new MeshStandardMaterial(options);
    disposables.push(m);
    return m;
  };
  const barkMat = material({
    map: textures.barkColor,
    normalMap: textures.barkNormal,
    normalScale: new Vector2(0.78, 0.78),
    color: desert ? 0xffe4ba : autumn ? 0xe5d6c1 : night ? 0xb2c7cf : 0xd1caad,
    roughness: night ? 0.61 : 0.84,
  });
  const contacts = Array.from({length: 4}, () => new Vector3());
  barkMat.onBeforeCompile = (shader) => {
    shader.uniforms.wrist = {value: contacts};
    shader.uniforms.humidity = {value: biome.ambientHumidity};
    shader.uniforms.mossTint = {value: new Color(autumn ? 0xb39f47 : 0x718f31)};
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
      varying vec3 woodPos;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
      vec4 woodPoint=vec4(position,1.);
      #ifdef USE_INSTANCING
        woodPoint=instanceMatrix*woodPoint;
      #endif
      woodPos=(modelMatrix*woodPoint).xyz;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
      uniform vec3 wrist[4];
      uniform float humidity;
      uniform vec3 mossTint;
      varying vec3 woodPos;`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
      vec3 zone=woodPos*vec3(18.,25.,21.);
      float wet=sin(zone.x+.6*sin(zone.z))+sin(1.74*zone.y+zone.z)+.75*sin(.41*zone.x-zone.y);
      float grain=texture2D(map,vMapUv*2.61).r;
      float lichen=smoothstep(1.05,2.82,wet+5.2*(grain-.14))*smoothstep(.2,.8,humidity);
      diffuseColor.rgb=mix(diffuseColor.rgb,mossTint*(.28+2.5*grain),.83*lichen);
      `,
      )
      .replace(
        '#include <opaque_fragment>',
        `#include <opaque_fragment>
      float nearestGrip=1.;
      for(int i=0;i<4;i++) nearestGrip=min(nearestGrip,distance(woodPos,wrist[i]));
      outgoingLight*=mix(.28,1.,smoothstep(.022,.080,nearestGrip));
      #include <opaque_fragment>`,
      );
  };
  const rockMat = material({
    map: textures.rockColor,
    normalMap: textures.rockNormal,
    color: desert ? 0xe18759 : night ? 0x626b7e : 0x777668,
    roughness: 0.86,
  });
  const groundMat = material({
    map: desert ? textures.rockColor : textures.groundColor,
    normalMap: desert ? textures.rockNormal : textures.groundNormal,
    color: desert ? 0xef9664 : autumn ? 0xd9a67d : 0x70885e,
    roughness: 0.96,
  });
  const leaf = (color: number) => material({color, roughness: desert ? 0.76 : 0.54, side: DoubleSide});
  const leafMatA = leaf(biome.leafPrimary),
    leafMatB = leaf(biome.leafSecondary);
  for (const mat of [leafMatA, leafMatB]) {
    mat.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
        varying vec3 bladePoint;
        varying vec2 bladeUV;`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
        bladePoint=position;
        bladeUV=uv;`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
        varying vec3 bladePoint;
        varying vec2 bladeUV;`,
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
        float u = abs(bladeUV.x-.5)*2.;
        float midrib = 1.-smoothstep(.004,.028,u);
        float leafT = bladeUV.y + .08*sin(bladePoint.x*12.);
        float v = 11.*leafT - 2.8*u - u*u;
        float thin = (1.-smoothstep(.01,.082,abs(fract(v)-.5)))*(1.-u);
        float pulp = sin(270.*bladePoint.z+15.*u+sin(50.*leafT)+bladePoint.x*35.);
        float patina = .13*sin(leafT*26.+u*7.)+.08*sin(80.*bladePoint.z+2.*u);
        diffuseColor.rgb *= .56 + .42*leafT + patina + .038*pulp;
        diffuseColor.rgb += vec3(.19,.21,.057) * (.38*midrib+.18*thin);
        `,
        )
        .replace(
          '#include <opaque_fragment>',
          `#include <opaque_fragment>
        outgoingLight += diffuseColor.rgb * (.12+.17*leafT);
        `,
        );
    };
  }
  const petalMatA = leaf(biome.accentFlora),
    petalMatB = leaf(biome.accentFloraAlt);
  const lipMat = leaf(0xffcb5d);
  const mossMat = material({color: biome.mossColor, map: textures.groundColor, normalMap: textures.groundNormal});
  const terrain = new PlaneGeometry(46, 46, 112, 112);
  terrain.rotateX(-Math.PI / 2);
  const pos = terrain.getAttribute('position'),
    uv = terrain.getAttribute('uv');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      z = pos.getZ(i);
    const r = Math.hypot(x, z);
    pos.setY(
      i,
      -1.76 - 0.18 * Math.sin(x * 1.3 + z * 0.7) + 0.09 * Math.cos(z * 2.2 - x * 0.3) - Math.max(0, r - 5) * 0.15,
    );
    uv.setXY(i, x * 0.48, z * 0.48);
  }
  terrain.computeVertexNormals();
  const ground = new Mesh(terrain, groundMat);
  ground.receiveShadow = true;
  root.add(ground);
  disposables.push(terrain);

  // Reuse the same geometry and material for each species.
  const batch = (geo: BufferGeometry, mat: MeshStandardMaterial, count: number) => {
    const group = new InstancedMesh(geo, mat, count);
    group.receiveShadow = true;
    root.add(group);
    disposables.push(group);
    return group;
  };
  const scatter = (
    geo: BufferGeometry,
    mat: MeshStandardMaterial,
    n: number,
    place: (pose: Object3D, i: number) => void,
  ) => {
    const group = batch(geo, mat, n),
      pose = new Object3D();
    for (let i = 0; i < n; i++) {
      place(pose, i);
      pose.updateMatrix();
      group.setMatrixAt(i, pose.matrix);
    }
  };
  scatter(flora.rockA, rockMat, desert ? 107 : 48, (pose, i) => {
    const a = i * 2.4,
      d = 1.8 + 7 * rng(),
      size = (desert ? 1.8 : 0.9) * (0.4 + rng());
    pose.position.set(Math.cos(a) * d, -1.83 - 0.09 * size, Math.sin(a) * d);
    pose.scale.set(size, size * (0.52 + rng() * 0.75), size);
    pose.rotation.set(0.5 * rng(), 6.28 * rng(), 0.25 * rng());
  });
  if (desert)
    scatter(flora.rockB, rockMat, 55, (pose, i) => {
      const a = 2.4 * i,
        d = 10 + rng() * 7,
        w = 3 + rng() * 5;
      pose.position.set(Math.cos(a) * d, -3, Math.sin(a) * d);
      pose.scale.set(w, 3.9 + 5 * rng() + 3.4 * Math.cos(a * 4), w);
      pose.rotation.set(0.08 * rng(), 6 * rng(), 0.15 * rng());
    });
  for (const mat of [leafMatA, leafMatB]) {
    scatter(desert ? flora.succulent : autumn ? flora.maple : flora.fern, mat, desert ? 63 : 220, (pose, i) => {
      const a = i * 2.4,
        d = 0.4 + 5.3 * rng();
      pose.position.set(Math.cos(a) * d, -1.8, Math.sin(a) * d);
      pose.scale.setScalar((0.48 + rng() * 1.28) * (desert ? 1 : 1.14));
      pose.rotation.set(0.25 + 0.7 * rng(), 6.28 * rng(), rng() - 0.5, 'YXZ');
    });
  }

  // Conservatory wrought-iron arches & warm hanging glasshouse lanterns
  const lanternLights: PointLight[] = [];
  if (biome.id === 'conservatory') {
    const ironMat = new MeshStandardMaterial({color: 0x1e2833, roughness: 0.42, metalness: 0.8});
    const bulbMat = new MeshStandardMaterial({
      color: 0xffe6a6,
      emissive: 0xffb347,
      emissiveIntensity: 2.3,
      roughness: 0.2,
    });
    disposables.push(ironMat, bulbMat);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      const archCurve = new CatmullRomCurve3([
        new Vector3(Math.cos(a) * 5.6, -2.0, Math.sin(a) * 5.6),
        new Vector3(Math.cos(a) * 5.3, 1.5, Math.sin(a) * 5.3),
        new Vector3(Math.cos(a) * 3.1, 4.4, Math.sin(a) * 3.1),
        new Vector3(0, 5.4, 0),
      ]);
      const archGeo = buildTaperedBranchGeometry(archCurve, 0.055, 0.04, 18, 6, rng);
      root.add(new Mesh(archGeo, ironMat));
      disposables.push(archGeo);
    }
    const lanternPositions: Array<[number, number, number]> = [
      [2.6, 2.1, -1.8],
      [-2.5, 1.7, 2.1],
    ];
    for (const [lx, ly, lz] of lanternPositions) {
      const bulbGeo = new SphereGeometry(0.11, 14, 12);
      const bulb = new Mesh(bulbGeo, bulbMat);
      bulb.position.set(lx, ly, lz);
      root.add(bulb);
      disposables.push(bulbGeo);
      const light = new PointLight(0xffb45c, 4.6, 9.5, 1.6);
      light.position.set(lx, ly, lz);
      root.add(light);
      lanternLights.push(light);
    }
  }

  type Point = [number, number, number];
  function wood(points: Point[], base: number, tip: number, segments = 28, sides = 12) {
    const curve = new CatmullRomCurve3(
      points.map((p) => new Vector3(...p)),
      false,
      'centripetal',
    );
    const geo = buildTaperedBranchGeometry(curve, base, tip, segments, sides, rng);
    const mesh = new Mesh(geo, barkMat);
    mesh.castShadow = mesh.receiveShadow = true;
    root.add(mesh);
    disposables.push(geo);
    return curve;
  }

  // Joined, tapering limbs at several depths. Keep a clear section on each
  // for the body, the hanging coil and travel between neighbouring perches.
  const branches: BranchData[] = [];
  const perches: PerchSpot[] = [];
  function bough(points: Point[], start: number, end: number, surface: number) {
    const baseRadius = 0.047,
      tipRadius = 0.031;
    // Vary the bends when entering a habitat, keeping trunk joints and the opening portrait fixed.
    if (branches.length) {
      for (const point of points.slice(1, -1)) {
        point[1] += (random() - 0.5) * 0.48;
        point[2] += (random() - 0.5) * 0.56;
      }
    }
    const curve = wood(points, baseRadius, tipRadius, 104, 24);
    const branch: BranchData = {
      id: branches.length,
      curve,
      baseRadius,
      tipRadius,
      radiusAt: (t) => baseRadius + (tipRadius - baseRadius) * Math.pow(t, 0.88),
    };
    branches.push(branch);
    for (const [t, index] of [
      [start, surface],
      [end, (surface + 1) % 3],
    ]) {
      const position = curve.getPointAt(t),
        tangent = curve.getTangentAt(t);
      const up = new Vector3(0, 1, 0).projectOnPlane(tangent).normalize();
      perches.push({
        id: perches.length,
        branch,
        t,
        position,
        tangent,
        up,
        radius: branch.radiusAt(t),
        direction: 1,
        signature: biome.surfaces[index]!,
        difficultyBias: 0.5,
      });
    }
  }
  wood(
    [
      [2.7, -2.3, 1.1],
      [2.51, -0.68, 0.94],
      [2.28, 0.29, 1.07],
      [2.69, 1.68, 0.32],
      [2.3, 4, -0.1],
      [3, 7, -1],
    ],
    0.38,
    0.096,
    56,
    18,
  );
  wood(
    [
      [-2.5, -2.4, -1.56],
      [-2.43, -0.63, -1.21],
      [-2.75, 0.28, -0.82],
      [-2.52, 1.32, -0.63],
      [-3, 3.64, -0.94],
      [-2.4, 7, -1.4],
    ],
    0.36,
    0.115,
    52,
    18,
  );
  wood(
    [
      [-2.75, 0.28, -0.82],
      [-2.6, 0.72, 0.34],
      [-2.77, 0.88, 1.3],
      [-3.44, 0.97, 2.66],
    ],
    0.17,
    0.03,
  );
  bough(
    [
      [2.28, 0.29, 1.07],
      [1.35, 0.17, 1.08],
      [0.52, 0.24, 1.22],
      [-0.42, 0.37, 1.23],
      [-1.54, 0.56, 1.1],
      [-2.77, 0.88, 1.3],
    ],
    0.445,
    0.595,
    1,
  );
  bough(
    [
      [-2.52, 1.32, -0.63],
      [-1.49, 1.26, -0.31],
      [0.04, 1.43, -0.14],
      [1.45, 1.55, -0.04],
      [2.69, 1.68, 0.32],
    ],
    0.26,
    0.415,
    0,
  );
  bough(
    [
      [2.51, -0.68, 0.94],
      [1.55, -0.57, 0.13],
      [0.65, -0.55, -0.15],
      [-1.07, -0.73, -0.94],
      [-2.43, -0.63, -1.21],
    ],
    0.32,
    0.485,
    2,
  );
  bough(
    [
      [-2.75, 0.28, -0.82],
      [-1.45, 0.24, -1.5],
      [0.4, 0.49, -1.71],
      [1.8, 0.76, -1.55],
      [2.69, 1.68, 0.32],
    ],
    0.475,
    0.62,
    1,
  );
  bough(
    [
      [-2.6, 0.72, 0.34],
      [-2.07, -0.12, 0.84],
      [-1.65, -0.48, 1.34],
      [-0.67, -0.97, 1.86],
      [0.27, -1.98, 2.09],
    ],
    0.41,
    0.575,
    0,
  );

  function plant(
    geo: BufferGeometry,
    mat: MeshStandardMaterial,
    pt: Vector3,
    az: number,
    pitch: number,
    scale: number,
  ) {
    const item = new Mesh(geo, mat);
    item.position.copy(pt);
    item.scale.setScalar(scale);
    item.rotation.set(pitch, az, (rng() - 0.5) * 0.6, 'YXZ');
    item.castShadow = item.receiveShadow = true;
    root.add(item);
    sways.push({object: item, baseRx: pitch, baseRz: item.rotation.z, phase: rng() * 6.28, amp: 0.037 + rng() * 0.046});
    return item;
  }
  for (const b of branches) {
    const first = perches[2 * b.id]!,
      last = perches[2 * b.id + 1]!;
    for (let i = 0; i < 13; i++) {
      const t = (i + 0.4 + rng() * 0.23) / 13;
      const anchor = b.curve.getPointAt(t);
      const inPath = t > first.t - 0.135 && t < last.t + 0.14;
      if (inPath) continue;
      const az = (i % 2 === 0 ? Math.PI : 0) + rng() * 1.6 - 0.8;
      const len = 0.26 + rng() * 0.46;
      const tip = anchor.clone().add(new Vector3(-len * Math.sin(az), rng() * 0.51 - 0.22, -len * Math.cos(az)));
      const mid = anchor.clone().lerp(tip, 0.57);
      mid.y += 0.065;
      wood([anchor.toArray(), mid.toArray(), tip.toArray()], 0.019, 0.003, 10, 6);
      if (desert) {
        plant(flora.succulent, i % 2 === 0 ? leafMatA : leafMatB, anchor, az, 0.32, 0.49 + rng() * 0.45);
        continue;
      }
      for (let j = 0; j < 3; j++) {
        plant(
          autumn ? flora.maple : j === 1 ? flora.monstera : flora.fern,
          rng() > 0.54 ? leafMatA : leafMatB,
          j === 2 ? mid : tip,
          az + (j - 1) * 1.2,
          rng() * 0.95 - 0.33,
          0.41 + rng() * 0.51,
        );
      }
      if (!autumn && i % 4 === 0) {
        const flower = plant(flora.orchidPetals, rng() > 0.55 ? petalMatA : petalMatB, tip, az, 0.7, 0.68);
        if (flora.orchidLip) flower.add(new Mesh(flora.orchidLip, lipMat));
      }
      plant(flora.moss, mossMat, anchor, az, 0, 0.34);
    }
  }
  if (!desert) {
    const distant = seeded(942);
    const crowns: Vector3[] = [];
    for (let i = 0; i < 16; i++) {
      const az = i * 2.4,
        r = 13 + distant() * 4.7;
      const x = Math.sin(az) * r,
        z = Math.cos(az) * r;
      const fork = new Vector3(x + distant() - 0.5, 1.3 + distant() * 2.4, z + distant() - 0.5);
      wood([[x, -5, z], [x + 0.14, 0, z], fork.toArray(), [x - 0.83, 7, z + 1]], 0.18 + distant() * 0.21, 0.065, 14, 8);
      for (let j = 0; j < 3; j++) {
        const end = fork.clone().add(new Vector3(4 * distant() - 2, 2.7 * distant() - 1, 3 * distant() - 1.5));
        wood([fork.toArray(), end.toArray()], 0.09, 0.012, 6, 5);
        crowns.push(end);
      }
    }
    for (const mat of [leafMatA, leafMatB])
      scatter(autumn ? flora.maple : flora.monstera, mat, 144, (pose, i) => {
        pose.position.copy(crowns[i % crowns.length]!);
        pose.rotation.set(distant() * 1.3 - 0.55, distant() * 6.28, distant() - 0.5, 'YXZ');
        pose.scale.setScalar(1.1 + distant() * 2.2);
      });
  }

  dressBoughs(root, branches, biome, rng, sways, disposables);

  // Grow side shoots between the main boughs without moving the walking surface.
  // Only the instance transforms change between rounds.
  const shoot = new CatmullRomCurve3([
    new Vector3(), new Vector3(0.35, 0.025, 0.06), new Vector3(0.67, 0.15, -0.04), new Vector3(1, 0.17, 0),
  ]);
  const twig = buildTaperedBranchGeometry(shoot, 0.024, 0.004, 16, 8, rng);
  disposables.push(twig);
  const slots = 3;
  const count = branches.length * slots;
  const stems = batch(twig, barkMat, count);
  const fans = batch(desert ? flora.succulent : autumn ? flora.maple : flora.fern, leafMatA, count * 2);
  const tips = batch(desert ? flora.succulent : autumn ? flora.maple : flora.monstera, leafMatB, count);
  const cover = [stems, fans, tips];
  for (const group of cover) {
    group.visible = false;
    group.castShadow = true;
  }
  function shuffleCover() {
    const stem = new Object3D(), frond = new Object3D();
    for (const branch of branches) {
      const side = random() < 0.5 ? 0 : Math.PI;
      for (let slot = 0; slot < slots; slot++) {
        const i = branch.id * slots + slot;
        const t = 0.12 + (slot + 0.1 + random() * 0.8) * 0.76 / slots;
        branch.curve.getPointAt(t, stem.position);
        const yaw = side + slot * Math.PI + (random() - 0.5) * 1.9;
        const elevation = stem.position.y > 1 ? -0.95 + random() * 0.68 : 0.19 + random() * 0.74;
        stem.rotation.set(0, yaw, elevation, 'YXZ');
        stem.scale.setScalar(0.78 + random() * 0.66);
        stem.updateMatrix();
        stems.setMatrixAt(i, stem.matrix);
        for (let j = 0; j < 3; j++) {
          shoot.getPointAt(j === 2 ? 1 : 0.36 + j * 0.32 + random() * 0.12, frond.position);
          frond.position.applyMatrix4(stem.matrix);
          frond.rotation.set(random() * 0.95 - 0.35, yaw + j * 2.4, random() * 0.7 - 0.35, 'YXZ');
          frond.scale.setScalar((0.44 + random() * 0.43) * (desert ? 0.72 : 1));
          frond.updateMatrix();
          if (j === 2) tips.setMatrixAt(i, frond.matrix);
          else fans.setMatrixAt(i * 2 + j, frond.matrix);
        }
      }
    }
    for (const group of cover) {
      group.instanceMatrix.needsUpdate = true;
      // The planner raycasts these bounds before rendering the first frame.
      group.computeBoundingSphere();
    }
  }

  // Use the extent of each complete frond. Close to the lens, a single
  // broad leaf can otherwise fill the picture as the visitor orbits.
  const foliage = sways.map(({object}) => {
    const mesh = object as Mesh;
    if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
    const sphere = mesh.geometry.boundingSphere!;
    return {object, center: sphere.center.clone().multiply(object.scale), radius: sphere.radius * object.scale.x};
  });
  const sight = new Vector3(),
    relative = new Vector3();
  function frameSubject(eye: Vector3, center: Vector3, observe: boolean) {
    for (const group of cover) group.visible = !observe;
    sight.subVectors(center, eye);
    const length = sight.length();
    sight.normalize();
    for (const leaf of foliage) {
      const {object, radius} = leaf;
      if (!observe || radius < 0.045) {
        object.visible = true;
        continue;
      }
      relative.copy(leaf.center).applyQuaternion(object.quaternion).add(object.position).sub(eye);
      const along = relative.dot(sight);
      const lateral = relative.addScaledVector(sight, -along).lengthSq();
      const slack = object.visible ? 0 : 0.045;
      const channel = 0.4 * MathUtils.clamp(along / length, 0.25, 1) + radius * 0.82 + slack;
      const inFront = along < length + Math.min(0.15, radius * 0.34) - 0.098 + slack;
      object.visible = !(inFront && along > -radius && lateral < channel * channel);
    }
  }

  // 7. Floating Atmospheric Motes / Pollen / Fireflies
  const moteCount = biome.particleGlow ? 72 : 110;
  const motePos = new Float32Array(moteCount * 3);
  const motePhase = new Float32Array(moteCount);
  const moteSize = new Float32Array(moteCount);
  for (let i = 0; i < moteCount; i++) {
    const a = rng() * Math.PI * 2;
    const rad = 0.4 + rng() * 4.2;
    motePos[i * 3] = Math.cos(a) * rad;
    motePos[i * 3 + 1] = -1.2 + rng() * 3.8;
    motePos[i * 3 + 2] = Math.sin(a) * rad;
    motePhase[i] = rng() * Math.PI * 2;
    moteSize[i] = biome.particleGlow ? 3 + rng() * 5 : 1 + rng() * 2;
  }
  const moteGeo = new BufferGeometry();
  moteGeo.setAttribute('position', new BufferAttribute(motePos, 3));
  moteGeo.setAttribute('aPhase', new BufferAttribute(motePhase, 1));
  moteGeo.setAttribute('aSize', new BufferAttribute(moteSize, 1));

  const moteUniforms = {
    uTime: {value: 0},
    uColor: {value: new Color(biome.particleColor)},
    uGlow: {value: biome.particleGlow ? 1.0 : 0.45},
  };
  const moteMat = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: moteUniforms,
    vertexShader: `
      attribute float aPhase;
      attribute float aSize;
      uniform float uTime;
      varying float vAlpha;
      void main() {
        vec3 p = position;
        p.x += sin(uTime * 0.45 + aPhase) * 0.24;
        p.y += cos(uTime * 0.35 + aPhase * 1.7) * 0.18;
        p.z += sin(uTime * 0.38 + aPhase * 2.3) * 0.24;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = aSize * (3.5 / max(1.0, -mv.z));
        vAlpha = 0.24 + 0.21 * sin(uTime * 1.4 + aPhase * 3.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uGlow;
      varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        float soft = 1.0 - smoothstep(0.06, 0.5, d);
        gl_FragColor = vec4(uColor * (1.0 + uGlow * 0.7), soft * vAlpha * (0.35 + uGlow * 0.45));
      }
    `,
  });
  root.add(new Points(moteGeo, moteMat));
  disposables.push(moteGeo, moteMat);

  return {
    root,
    shuffleCover,
    frameSubject,
    contacts,
    branches,
    perches,

    update(time: number, _dt: number, windScale: number) {
      const gust = (0.65 + 0.35 * Math.sin(time * 0.63) + 0.2 * Math.sin(time * 1.41)) * biome.windStrength * windScale;
      for (const s of sways) {
        s.object.rotation.x = s.baseRx + Math.sin(time * 1.35 + s.phase) * s.amp * gust;
        s.object.rotation.z = s.baseRz + Math.cos(time * 1.05 + s.phase * 1.3) * s.amp * 0.75 * gust;
      }
      moteUniforms.uTime.value = time;
      for (let i = 0; i < lanternLights.length; i++) {
        lanternLights[i]!.intensity = 4.2 + Math.sin(time * 3.1 + i * 2.4) * 0.38;
      }
    },
    dispose() {
      for (const d of disposables) d.dispose();
    },
  };
}
