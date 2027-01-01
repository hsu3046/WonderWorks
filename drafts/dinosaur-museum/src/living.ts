// SPDX-License-Identifier: GPL-3.0-only
import * as T from 'three';
import dimensions from './proportions.json' with { type: 'json' };
import { file } from './files.ts';

const V = T.Vector3,
  tau = Math.PI * 2,
  { lerp, smoothstep: smooth } = T.MathUtils;
type Vec = T.Vector3;
type Bone = T.Object3D;
type Tie = Bone | [Bone, Bone, number];
type Ring = [Vec, number, number, Tie];
const pigment: Record<string, number[]> = {
  rex: [0x926744, 0x29261e, 0xd8b787, 0xbc5a2f],
  trike: [0x657266, 0x273e38, 0xb8ad83, 0xca663b],
  brachio: [0x98846a, 0x544837, 0xd4bf92, 0xc16a37],
  diplo: [0x74867a, 0x364f47, 0xd5bc89, 0xc88042],
  raptor: [0x596c73, 0x182732, 0xd5caaa, 0xc56f39],
  allo: [0x807b4d, 0x373324, 0xcbb597, 0xc55c31],
  stego: [0x717347, 0x283932, 0xcdb786, 0xb65431],
  spino: [0x637372, 0x213a42, 0xc9be9e, 0xcb603a],
  pachy: [0x9d7442, 0x43432c, 0xdac998, 0xe9c98d],
  anky: [0x705947, 0x372b29, 0xb8a176, 0x987b53],
  para: [0xb18b4e, 0x523829, 0xe3c997, 0xbc4830],
  carno: [0x9f543b, 0x432f2a, 0xc09b74, 0xad4b2e],
  pteranodon: [0x89634c, 0x342b28, 0xdec595, 0xcf733a],
  galli: [0xb58a54, 0x5c3f32, 0xe6d6af, 0xe89d41],
  dilo: [0x546955, 0x1c3933, 0xc4b688, 0xdf503b],
  styra: [0x866548, 0x48302b, 0xd0b789, 0x91392c],
  compy: [0x87914f, 0x354326, 0xdacc88, 0xdd9544],
};

export async function hideMaterial() {
  const hide = await new T.TextureLoader().loadAsync(file('terrain/scutes.png'));
  hide.wrapS = hide.wrapT = T.RepeatWrapping;
  hide.anisotropy = 4;
  const mat = new T.MeshPhongMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    shininess: 13,
    specular: 0x23201c,
  });
  mat.onBeforeCompile = (s) => {
    s.uniforms.hide = { value: hide };
    const vars = 'varying vec3 localSkin, localN; varying float detail;\n';
    s.vertexShader =
      vars +
      'attribute float grain;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      localSkin=position*abs(grain);localN=normal;detail=sign(grain);
    `,
      );
    s.fragmentShader =
      vars +
      'uniform sampler2D hide;\n' +
      s.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
      #include <color_fragment>
      vec3 axis=pow(abs(localN),vec3(4.));
      axis/=max(0.001,axis.x+axis.y+axis.z);
      vec3 hideSample=texture2D(hide,localSkin.yz).rgb*axis.x+texture2D(hide,localSkin.xz).rgb*axis.y+texture2D(hide,localSkin.xy).rgb*axis.z;
      vec3 hidePatch=texture2D(hide,vec2(localSkin.z*.17+localSkin.x*.09,localSkin.y*.21)).rgb;
      float skinH=dot(hideSample-0.5,vec3(.66,.29,.13));
      float mottle=1.12*skinH+.88*(hidePatch.b-.5)+.38*(hideSample.b-.5);
      diffuseColor.rgb*=1.+mottle*max(0.,detail);
    `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
      #include <normal_fragment_maps>
      vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
      vec3 a=cross(dy,normal),b=cross(normal,dx);
      float det=dot(dx,a);
      vec3 grad=sign(det)*(dFdx(skinH)*a+dFdy(skinH)*b);
      float magnify=1.-smoothstep(.008,.04,max(length(dFdx(localSkin)),length(dFdy(localSkin))));
      normal=normalize(normal-.009*max(0.,detail)*magnify*grad/max(1e-8,abs(det)));
    `,
        );
  };
  return { material: mat, hide };
}

// Match the skeleton's compressed mesh origins to the living skull pivots.
export function alignPivots(rig: T.Group, id: string) {
  if (id === 'pteranodon') return;
  const [, shoulder, span, y, z, size, width, depth] = (dimensions as Record<string, number[]>)[id];
  const head = rig.getObjectByName('head')!;
  const pivot = rig.localToWorld(new V(0, y, z));
  head.position.copy(head.parent!.worldToLocal(pivot));
  head.scale.setScalar(1);
  for (const side of [-1, 1]) {
    const arm = rig.getObjectByName(side < 0 ? 'armL' : 'armR');
    arm?.position.set(side * 0.613 * width, shoulder - 0.352 * depth, span - 0.14 * width);
  }
  rig.getObjectByName('jaw')?.position.set(0, -0.136 * size, 0.09 * size);
  rig.updateMatrixWorld(true);
}

// Build the coat in bind space. Every section follows the same pivots as the
// skeleton, including the ankle IK and all of the caudal vertebrae.
export function flesh(rig: T.Group, id: string, mat: T.Material, variant = 0) {
  rig.updateMatrixWorld(true);
  const inv = rig.matrixWorld.clone().invert();
  const node = (name: string) => rig.getObjectByName(name)!;
  const point = (o: Bone) => new V().setFromMatrixPosition(o.matrixWorld).applyMatrix4(inv);
  const body = node('body'),
    head = node('head'),
    neck = [0, 1, 2, 3].map((i) => node('neck' + i));
  const fly = id === 'pteranodon',
    long = id === 'brachio' || id === 'diplo',
    horned = id === 'trike' || id === 'styra';
  const [hip, shoulder, L, hy, hz, h, w, d] = (dimensions as Record<string, number[]>)[id] ?? [
    0, 0, 0.14, 0.216, 0.628, 1.08, 0.14, 0.24,
  ];
  const legs = body.userData.legs as Record<string, number[][]> | undefined;
  const four = !!legs?.frontL,
    feather = id === 'raptor' || id === 'galli' || id === 'compy';
  const [base, dark, cream, show] = pigment[id].map((n) => new T.Color(n));
  base.offsetHSL(variant * 0.012, variant * 0.016, variant * 0.014);
  const horn = new T.Color(0xdcc79e),
    nail = new T.Color(0x3b3027),
    black = new T.Color(0x130f0b);
  const colors: number[] = [],
    pos: number[] = [],
    grain: number[] = [],
    indices: number[] = [],
    ids: number[] = [],
    weights: number[] = [];
  const bones: Bone[] = [],
    names = new Map<Bone, number>();
  const num = (joint: Bone) => {
    if (!names.has(joint)) {
      names.set(joint, bones.length);
      bones.push(joint);
    }
    return names.get(joint)!;
  };
  const seed = variant * 1.7 + id.charCodeAt(1);
  const rate = 1 / Math.max(0.15, 1.32 * w);
  const tie = (a: Bone, b: Bone, t: number): Tie => [a, b, t];
  function vertex(p: Vec, j: Tie, c: T.Color, scale = rate) {
    pos.push(p.x, p.y, p.z);
    colors.push(c.r, c.g, c.b);
    grain.push(scale);
    if (Array.isArray(j)) {
      ids.push(num(j[0]), num(j[1]), 0, 0);
      weights.push(1 - j[2], j[2], 0, 0);
    } else {
      ids.push(num(j), 0, 0, 0);
      weights.push(1, 0, 0, 0);
    }
  }
  function link(first: number, n: number) {
    for (let i = 0; i < n; i++) {
      const a = first + i,
        b = first + ((i + 1) % n);
      indices.push(a, b, a + n, b, b + n, a + n);
    }
  }
  type Paint = (p: Vec, t: number, c: number, s: number) => T.Color;
  const mix = (a: T.Color, b: T.Color, f: number) => a.clone().lerp(b, f);
  const pattern: Paint = (p, _t, c, s) => {
    const u = p.z / w,
      y = p.y / w;
    const f =
      seed + u * 5.5 + 0.88 * Math.sin(u * 1.84) + 0.52 * Math.sin(y * 3.1) + 0.19 * Math.cos(u * 10 + y * 8);
    const stripe = smooth(Math.cos(f) + 0.24 * Math.sin(f * 2.4 + y * 3), -0.2, 0.78);
    const spot = 0.5 + 0.5 * Math.sin(6.6 * u + 1.8 * y) * Math.cos(5.3 * y + 2 * c);
    const v = long ? 0.35 * stripe + 0.42 * smooth(spot, 0.44, 0.95) : 0.78 * stripe + 0.08 * spot;
    const camouflage = (0.13 + 1.21 * v) * smooth(s + 0.22 * Math.sin(f * 2.3), -0.7, 0.66);
    const skin = mix(base, dark, Math.min(0.95, camouflage));
    skin.lerp(cream, 0.72 * (1 - smooth(s, -0.86, -0.24)));
    if (feather || id === 'para') skin.lerp(show, 0.68 * smooth(s, 0.58, 0.95) * smooth(u, 0, 3));
    return skin.multiplyScalar(0.93 + 0.065 * Math.cos(11 * u + 2.8 * y) + 0.045 * Math.sin(21 * u + 6 * y));
  };
  // A section has independent side and dorsal radii. Use a parallel reference
  // for successive rings, so the skin has no twisting seam at steep bends.
  function loft(rings: Ring[], paint: T.Color | Paint, n = 16, scale = rate, axis = new V(1, 0, 0)) {
    for (let i = 0; i < rings.length; i++) {
      const [p, width, height, j] = rings[i];
      const tangent = rings[Math.min(i + 1, rings.length - 1)][0]
        .clone()
        .sub(rings[Math.max(0, i - 1)][0])
        .normalize();
      if (rings === line) {
        const influence = long ? 0.36 : 0.45;
        tangent.lerp(new V(0, 0, 1), influence).normalize();
      }
      const up = new V().crossVectors(tangent, axis).normalize();
      const side = new V().crossVectors(up, tangent).normalize();
      const start = pos.length / 3;
      for (let k = 0; k < n; k++) {
        const c = Math.cos((tau * k) / n),
          s = Math.sin((tau * k) / n);
        const v = p
          .clone()
          .addScaledVector(side, c * width)
          .addScaledVector(up, s * height);
        vertex(v, j, typeof paint === 'function' ? paint(v, i / (rings.length - 1), c, s) : paint, scale);
      }
      if (i) link(start - n, n);
    }
  }
  function oval(p: Vec, x: number, y: number, z: number, j: Tie, col: T.Color, sub = 12, detail = rate) {
    const a: Ring[] = [];
    for (let i = 0; i <= sub * 0.67; i++) {
      const angle = Math.PI * (i / Math.floor(sub * 0.67) - 0.5);
      a.push([new V(p.x, p.y, p.z + Math.sin(angle) * z), x * Math.cos(angle), y * Math.cos(angle), j]);
    }
    loft(a, col, sub, detail);
  }
  function spike(start: Vec, end: Vec, r: number, j: Tie, col: T.Color, tip = nail, bow = new V(), flat = 1) {
    const path: Ring[] = [];
    for (let i = 0; i < 6; i++) {
      const t = i / 5;
      const at = start
        .clone()
        .lerp(end, t)
        .addScaledVector(bow, 4 * t * (1 - t));
      path.push([at, r * (1 - t) ** 0.78 * flat, r * (1 - t) ** 0.78, j]);
    }
    loft(
      path,
      (_p, t) => mix(col, tip, t * t),
      10,
      rate,
      Math.abs(start.x - end.x) > start.distanceTo(end) * 0.85 ? new V(0, 0, 1) : new V(1, 0, 0),
    );
  }
  const skull = new V(0, hy, hz);
  alignPivots(rig, id);
  const tail = fly ? [] : (node('tail') as T.SkinnedMesh).skeleton.bones;
  const line: Ring[] = [];
  if (fly) {
    line.push(
      [new V(0, -0.06, -0.54), 0.005, 0.005, body],
      [new V(0, -0.05, -0.33), 0.105, 0.12, body],
      [new V(0, -0.08, -0.1), 0.18, 0.18, body],
      [new V(0, -0.042, 0.072), 0.15, 0.144, body],
    );
  } else {
    const end = point(tail.at(-1)!).add(new V().fromArray(body.userData.tailEnd));
    line.push([end, 0, 0, tail.at(-1)!]);
    for (let i = tail.length - 1; i >= 0; i--) {
      const u = i / tail.length;
      const rad = w * (0.017 + (id === 'anky' ? 0.56 : 0.685) * (1 - u) ** (long ? 2.28 : 1.64));
      const p = point(tail[i]);
      p.y -= 0.105 * d * (1 - u) ** 3;
      const width = rad + w * (0.162 + 0.045 * Number(four)) * Math.exp(-u * 12);
      const height = rad * (id === 'spino' ? 1.48 : 1.05) + (0.49 * d - 0.59 * w) * Math.exp(-u * 8);
      line.push([p, width, height, i === 0 ? body : tie(tail[i - 1], tail[i], 0.48)]);
      if (id === 'anky' && i === tail.length - 2) {
        for (const side of [-1, 1]) {
          oval(
            p.clone().add(new V(0.17 * side, 0, -0.17)),
            0.278,
            0.234,
            0.46,
            tail[i],
            mix(base, dark, 0.49),
            18,
          );
          for (let k = 0; k < 3; k++)
            oval(
              p.clone().add(new V(0.13 * side, 0.194, -0.35 + k * 0.19)),
              0.16,
              0.091,
              0.15,
              tail[i],
              mix(base, show, 0.51),
              10,
            );
        }
      }
      if (id === 'stego' && (i === tail.length - 4 || i === tail.length - 7)) {
        for (const s of [-1, 1]) spike(p, p.clone().add(new V(s * 0.68, 0.31, -0.42)), 0.087, tail[i], horn);
      }
    }
    for (let i = 1; i <= 24; i++) {
      const u = i / 25,
        bulge = Math.sin(Math.PI * u);
      const y = lerp(hip, shoulder, u) - d * (0.115 + 0.105 * bulge);
      const rad = w * (lerp(four ? 0.91 : 0.842, 0.74, u) + 0.3 * bulge);
      const height = d * (0.49 + 0.181 * bulge) + 0.039 * w;
      line.push([new V(0, y, u * L), rad, height, body]);
    }
  }
  const knots = [...neck.map(point), skull];
  const curve = new T.CatmullRomCurve3(knots);
  const radius0 = fly ? 0.1 : w * (four ? 0.72 : 0.71);
  const radius1 = fly ? 0.078 : Math.min(h * 0.325, w * (long ? 0.25 : 0.49));
  for (let k = 0; k < 24; k++) {
    const u = k / 24,
      i = Math.floor(4 * u);
    const p = curve.getPoint(u);
    p.y -= lerp(d * 0.121, radius1 * 0.18, u);
    const r = lerp(radius1, radius0, (1 - u) ** (long ? 1.64 : 1.2));
    const j = i ? neck[i - 1] : body;
    line.push([p, r, r * (long ? 1.13 : 1.21), tie(j, neck[i], smooth(4 * u - i, 0, 0.88))]);
  }
  line.push(
    [skull, radius1, radius1 * 1.04, tie(neck[3], head, 0.7)],
    [skull.clone().add(new V(0, 0, 0.13 * h)), 0, 0, head],
  );
  // Round the hips and shoulders. Keep the dorsal profile smooth through
  // tight joins while preserving the underlying animation weights.
  for (let pass = 0; pass < 6; pass++) {
    const next = line.slice();
    for (let k = Math.max(1, tail.length - 8); k < line.length - 2; k++) {
      const [p, w, h, j] = line[k],
        a = line[k - 1],
        b = line[k + 1];
      const bias = a[0].distanceTo(p) / Math.max(1e-8, a[0].distanceTo(p) + b[0].distanceTo(p));
      const mean = a[0].clone().lerp(b[0], bias);
      next[k] = [
        p.clone().lerp(mean, 0.64),
        lerp(w, lerp(a[1], b[1], bias), 0.64),
        lerp(h, lerp(a[2], b[2], bias), 0.64),
        j,
      ];
    }
    line.splice(0, line.length, ...next);
  }
  loft(line, pattern, 32);
  if (id === 'stego' || id === 'spino') {
    const sail = id === 'spino';
    const mid = tail.length + 1;
    const plates: Ring[] = [];
    for (let k = mid - 18; k < mid + 31; k++) {
      const [p, , r, j] = line[k],
        u = (k - mid + 18) / 48;
      const q = p.clone().add(new V(0, 0.78 * r, 0));
      if (sail) {
        const h = (0.16 + 1.43 * Math.sin(Math.PI * u) ** 1.4) * 0.5;
        q.y += h;
        plates.push([q, 0.065, h + 0.15, j]);
      } else if (k % 3 === 0) {
        const size = 0.16 + 1.03 * Math.sin(Math.PI * u) ** 1.55;
        const s = k % 2 ? 1 : -1;
        const pt = (t: number) => q.clone().add(new V(s * (0.11 + 0.21 * t), t * size, -0.2 * size * t));
        loft(
          [
            [pt(0), 0.102, 0.22, j],
            [pt(0.4), 0.082, 0.32, j],
            [pt(0.72), 0.05, 0.214, j],
            [pt(1), 0, 0, j],
          ],
          (_p, t) => mix(dark, show, t),
          10,
        );
      }
    }
    if (sail) loft(plates, (p, _t, _c, s) => mix(dark, show, 0.45 + 0.32 * s + 0.17 * Math.cos(8 * p.z)), 12);
  }
  if (id === 'anky') {
    for (let i = 0; i < 12; i++) {
      const [p, r, y, j] = line[tail.length - 2 + 3 * i];
      for (let k = -4; k <= 4; k++) {
        const a = k * 0.38;
        const dir = new V(Math.sin(a), Math.cos(a), 0);
        const at = p.clone().add(new V(r * dir.x, y * dir.y, 0));
        oval(at, 0.17, 0.122, 0.187, j, mix(dark, show, 0.34 + 0.23 * Math.sin(i * 6.8 + k)), 10);
        if (Math.abs(k) === 4)
          spike(
            at,
            at
              .clone()
              .addScaledVector(dir, 0.455)
              .add(new V(0, 0, -0.21)),
            0.123,
            j,
            show,
          );
      }
    }
  }
  const legTone = (p: Vec, t: number, c: number, s: number) =>
    mix(base, dark, 0.18 + 0.16 * Math.sin((5 * p.z) / w + 3 * c + 3 * s) + 0.29 * t);
  for (const [key, positions] of Object.entries(legs ?? {})) {
    const [a, b, c, p] = positions.map((x) => new V().fromArray(x));
    const upper = node(key + 'UpperPivot'),
      shin = node(key + 'ShinPivot'),
      foot = node(key + 'FootPivot');
    const front = key.startsWith('front'),
      left = key.endsWith('L');
    const width = (front ? 0.359 : four ? 0.443 : 0.54) * w;
    const m = a.clone().lerp(b, 0.51);
    m.z += w * (front ? -0.11 : 0.098);
    const radius = p.y / 0.43;
    const wrist = radius * (four ? 1.14 : 0.83);
    const rows: Ring[] = [
      [a.clone().add(new V(-a.x * 0.48, 0.49 * w, 0)), 0.01, 0.01, body],
      [a.clone().add(new V(-a.x * 0.13, 0.28 * w, 0.013)), width * 0.73, width * 0.85, tie(body, upper, 0.1)],
      [a.clone().add(new V(-a.x * 0.07, 0.151 * w, 0)), width * 0.89, width * 1.09, tie(body, upper, 0.17)],
      [a.clone().lerp(b, 0.035), width * 0.96, width * 1.27, tie(body, upper, 0.33)],
      [a.clone().lerp(m, 0.52), width, width * 1.38, tie(body, upper, 0.8)],
      [m, width * 0.93, width * 1.22, upper],
      [m.clone().lerp(b, 0.68), width * 0.71, width * 0.88, upper],
      [b, width * 0.62, width * 0.69, tie(upper, shin, 0.5)],
      [b.clone().lerp(c, 0.19), width * 0.58, width * 0.82, shin],
      [b.clone().lerp(c, 0.38), width * 0.57, width * 0.86, shin],
      [b.clone().lerp(c, 0.66), wrist * 1.08, wrist * 1.24, shin],
      [b.clone().lerp(c, 0.88), wrist * 0.87, wrist * 0.91, shin],
      [c, wrist, wrist * 1.08, tie(shin, foot, 0.57)],
      [c.clone().lerp(p, 0.24), wrist * 0.94, wrist * 0.91, foot],
      [c.clone().lerp(p, 0.7), wrist * 1.09, wrist * 0.91, foot],
      [p.clone().add(new V(0, 0.5 * radius, 0)), wrist * 1.3, 0.91 * radius, foot],
      [p.clone().add(new V(0, -p.y + 0.012 * radius, 0.32 * radius)), wrist * 1.34, 0.65 * radius, foot],
    ];
    loft(rows, legTone, 20);
    const color = mix(base, dark, 0.5);
    oval(
      p.clone().add(new V(0, 0.4 * radius, 0)),
      radius * (four ? 1.64 : 1.37),
      0.825 * radius,
      1.38 * radius,
      foot,
      color,
    );
    for (let k = -1; k <= 1; k++) {
      const hook = id === 'raptor' && k === (left ? 1 : -1);
      const z = four ? 1.17 : 3.06 - 0.71 * Math.abs(k);
      const toe = (x: number, y: number, l: number) => p.clone().addScaledVector(new V(x, y, l), radius);
      const tip = toe(k * 1.53, hook ? 1.06 : 0.002, z);
      loft(
        [
          [toe(k * 0.6, 0.21, 0), 0.64 * radius, 0.6 * radius, foot],
          [toe(k * 1.13, hook ? 0.8 : 0.12, z * 0.6), 0.54 * radius, 0.51 * radius, foot],
          [tip, 0.38 * radius, 0.4 * radius, foot],
        ],
        color,
        10,
      );
      spike(
        tip,
        toe(k * 1.77, -0.39, z + (hook ? 1.2 : four ? 0.65 : 1.04)),
        (hook ? 0.45 : 0.36) * radius,
        foot,
        mix(nail, horn, four ? 0.55 : 0.21),
        nail,
        new V(0, radius * (hook ? 0.76 : 0.063), 0),
      );
    }
  }
  const at = (x: number, y: number, z: number) => skull.clone().addScaledVector(new V(x, y, z), h);
  const jaw = node('jaw') ?? head;
  const meat = ['rex', 'carno', 'allo', 'raptor', 'dilo', 'spino', 'compy'].includes(id);
  const broad = horned || id === 'anky';
  const slim = id === 'spino' || feather || fly;
  const hw = fly ? 0.116 : broad ? 0.319 : slim ? 0.18 : long ? 0.278 : 0.25;
  const hh = fly ? 0.128 : broad ? 0.31 : slim ? 0.172 : long ? 0.34 : id === 'rex' ? 0.286 : 0.257;
  const snout = fly ? 0.004 : slim ? 0.1 : horned ? 0.124 : meat ? 0.158 : 0.19;
  const tipY = fly ? -0.168 : horned ? -0.294 : long ? -0.227 : meat ? -0.115 : -0.136;
  const lip = (z: number) => tipY * z - 0.57 * hh;
  const face: Paint = (p, t, _c, s) => {
    const mask = smooth(s, -0.26, 0.52);
    const c = mix(base, dark, 0.093 + 0.41 * mask + 0.16 * Math.sin((20 * p.z) / h));
    if (t > 0.725 && !meat) c.lerp(nail, smooth(t, 0.72, 1));
    if (s < -0.35) c.lerp(cream, 0.36);
    return c;
  };
  const muzzle: Ring[] = [];
  for (const [z, bx, u] of [
    [-0.23, 0.04, 0.04],
    [-0.123, 0.78, 0.84],
    [0.012, 0.98, 1.14],
    [0.158, 1, 1.17],
    [0.286, 0.91, 1.08],
    [0.426, 0.74, 0.96],
    [0.563, 0.44, 0.86],
    [0.72, 0.18, 0.88],
    [0.865, 0.09, 0.83],
    [0.967, 0, 0.62],
    [1.014, 0, 0.25],
    [1.02, 0, 0],
  ]) {
    const rise = hh * u * (fly ? 1.2 * (1 - z) : slim && z > 0.47 ? 0.64 : horned && z > 0.45 ? 0.79 : 1);
    const width = (z < 0 ? hw * bx : lerp(snout, hw, bx)) * (z >= 1 ? 0.024 : 1);
    muzzle.push([at(0, lip(z) + rise * 0.86, z), width * h, rise * h, head]);
  }
  loft(muzzle, face, 24);
  const hinge = at(0, lip(0.12), 0.12);
  // A dark oral cavity and soft tissue close the gap under the teeth.
  if (meat) {
    const palate: Ring[] = [];
    for (const z of [0.03, 0.16, 0.26, 0.52, 0.73, 0.89, 0.958]) {
      const bx = lerp(hw * 0.8, snout * 0.93, smooth(z, 0.22, 0.83));
      palate.push([at(0, lip(z) + 0.039, z), bx * h, h * (z > 0.88 ? 0.031 : 0.068), head]);
    }
    loft(palate, new T.Color(0x461e1a), 18);
    for (const side of [-1, 1]) {
      const cheek = at(side * 0.67 * hw, -0.051, 0.196);
      oval(cheek, 0.254 * hw * h, 0.144 * h, 0.213 * h, head, base, 16);
    }
  }
  const lower: Ring[] = [];
  if (meat) {
    // Flexible mouth corner, dark soft tissue and a tongue attached to the mandible.
    oval(
      at(0, lip(0.43) - 0.018, 0.456),
      snout * 0.87 * h,
      0.047 * h,
      0.382 * h,
      jaw,
      new T.Color(0x9f5052),
      16,
    );
    for (const side of [-1, 1]) {
      for (let i = 0; i < 8; i++) {
        const u = i / 7,
          rows: Ring[] = [];
        for (let k = 0; k < 6; k++) {
          const t = k / 5,
            z = 0.115 + 0.31 * u - 0.044 * Math.sin(t * Math.PI);
          const point = at(side * (hw * 0.81 - u * 0.063), lip(z) + 0.064 - 0.138 * t, z);
          rows.push([point, 0.017 * h, 0.026 * h, tie(head, jaw, t)]);
        }
        loft(rows, mix(base, new T.Color(0x73342e), u), 6);
      }
    }
  }
  for (const [z, u] of [
    [-0.05, 0.06],
    [0.05, 0.97],
    [0.18, 1],
    [0.35, 0.94],
    [0.6, 0.81],
    [0.82, 0.76],
    [0.94, 0.57],
    [0.995, 0],
  ]) {
    const depth = hh * 0.447 * u * (slim ? 0.75 : 1);
    const joint = z < 0.18 ? tie(head, jaw, smooth(z, -0.05, 0.17)) : jaw;
    lower.push([
      at(0, lip(z) - depth * 0.68, z),
      h * lerp(hw * 0.93, snout, smooth(z, 0.21, 0.88)) * u,
      depth * h,
      joint,
    ]);
  }
  loft(
    lower,
    (_p, _t, _c, s) => mix(base, s > 0.8 ? new T.Color(0x552a29) : cream, s > 0.8 ? 0.88 : 0.46 - 0.39 * s),
    20,
  );
  if (meat) {
    for (const side of [-1, 1])
      for (let n = 0; n < 13; n++) {
        const z = 0.29 + n * 0.053;
        const x = side * lerp(hw * 0.75, snout * 0.77, smooth(z, 0.26, 0.8));
        const y = lip(z);
        const sz = h * (slim ? 0.056 : 0.084) * (0.83 + 0.2 * Math.sin(n * 4.1));
        spike(at(x, y + 0.061, z), at(x, y - sz / h, z - 0.015), 0.023 * h, head, horn, cream);
        if (n % 2 === 0)
          spike(
            at(x * 0.88, y - 0.026, z + 0.024),
            at(x * 0.88, y + 0.041, z + 0.018),
            0.016 * h,
            jaw,
            horn,
            cream,
          );
      }
    oval(hinge, 0.15 * h, 0.112 * h, 0.178 * h, head, new T.Color(0x542525));
  }
  if (horned) {
    // Flared parietal shield, raised bosses, scalloped edge and a hooked beak.
    const styra = id === 'styra';
    const shield = (a: number, t: number) => {
      const scallop = 1 + 0.029 * Math.sin(15 * a) * t;
      return at(
        0.614 * Math.sin(a) * t * scallop,
        0.219 + 0.561 * t * Math.cos(a) * scallop,
        -0.108 - 0.386 * t * Math.cos(a) + 0.064 * t * t,
      );
    };
    for (let i = 0; i <= 13; i++) {
      const t = i / 13,
        start = pos.length / 3;
      for (let k = 0; k < 64; k++) {
        const a = (tau * k) / 64;
        const pigment = mix(dark, show, 0.76 * smooth(t, 0.4, 0.85) * (0.63 + 0.37 * Math.cos(a * 13)));
        vertex(shield(a, t), head, pigment.lerp(cream, smooth(t, 0.89, 1) * 0.83));
      }
      if (i) link(start - 64, 64);
    }
    for (let i = -8; i <= 8; i++) {
      const a = i * 0.264;
      const reach = styra && i % 2 === 0 ? 0.67 : 0.11;
      spike(
        shield(a, 0.96),
        shield(a, 1 + reach).add(new V(0, 0, -h * reach * 0.58)),
        0.051 * h,
        head,
        cream,
        horn,
      );
    }
    for (const side of [-1, 1]) {
      const a = at(0.204 * side, 0.196, 0.274);
      oval(a, 0.104 * h, 0.119 * h, 0.14 * h, head, base);
      spike(
        a,
        at(0.33 * side, styra ? 0.36 : 0.6, styra ? 0.405 : 1.01),
        0.091 * h,
        head,
        mix(base, horn, 0.32),
        horn,
        new V(0, h * 0.061, 0),
      );
    }
    oval(at(0, -0.054, 0.723), 0.122 * h, 0.133 * h, 0.162 * h, head, base, 16);
    spike(
      at(0, -0.014, 0.715),
      at(0, styra ? 0.59 : 0.318, 0.958),
      h * 0.115,
      head,
      base,
      horn,
      new V(0, 0.026 * h, -0.032 * h),
    );
    spike(
      at(0, tipY - 0.09, 0.891),
      at(0, tipY - 0.34, 1.081),
      h * 0.13,
      head,
      dark,
      nail,
      new V(0, 0.049 * h, 0.04 * h),
    );
  }
  if (fly || id === 'para') {
    const q = at(0, 0.18, 0.11);
    spike(
      q,
      at(0, fly ? 0.396 : 0.688, fly ? -0.81 : -1.15),
      h * 0.163,
      head,
      show,
      dark,
      new V(0, 0.121 * h, 0),
      0.59,
    );
  }
  if (id === 'pachy') oval(at(0, 0.245, 0.16), 0.356 * h, 0.349 * h, 0.41 * h, head, show, 22);
  if (id === 'brachio') oval(at(0, 0.241, 0.343), 0.21 * h, 0.195 * h, 0.235 * h, head, base, 18);
  for (const side of [-1, 1]) {
    if (id === 'carno')
      spike(at(0.185 * side, 0.255, 0.21), at(0.41 * side, 0.56, 0.17), 0.097 * h, head, base, horn);
    if (id === 'dilo') oval(at(0.13 * side, 0.251, 0.42), 0.032 * h, 0.197 * h, 0.32 * h, head, show, 18);
    if (id === 'anky')
      spike(at(0.23 * side, 0.13, 0.092), at(0.53 * side, 0.236, -0.24), 0.127 * h, head, show, nail);
    if (id === 'rex' || id === 'allo') {
      const ridge = at(side * 0.195, 0.249, 0.231);
      oval(ridge, 0.071 * h, 0.066 * h, 0.17 * h, head, mix(dark, base, 0.64), 16);
      oval(at(side * 0.188, 0.054, 0.17), 0.108 * h, 0.162 * h, 0.151 * h, head, mix(dark, base, 0.71), 16);
    }
    const e = at(side * hw * 0.933, hh * 0.626, 0.238);
    const er = h * (fly ? 0.031 : long || feather ? 0.047 : 0.032);
    const eye = (x: number, y: number, z: number) => e.clone().addScaledVector(new V(side * x, y, z), er);
    oval(e, er * 1.35, er * 1.44, er * 1.81, head, dark);
    oval(eye(0.63, 0.046, 0.22), er * 0.9, er * 0.85, er * 0.946, head, new T.Color(0xc78029), 16, 0);
    oval(eye(1.26, 0.047, 0.35), er * 0.39, er * 0.674, er * 0.48, head, black, 14, 0);
    oval(eye(1.55, 0.33, 0.5), er * 0.1, er * 0.154, er * 0.153, head, new T.Color(0xfff7d1), 8, 0);
    oval(eye(0.07, 1.1, 0.31), er * 1.19, er * 0.65, er * 2.16, head, base);
    if (!fly)
      oval(
        at(side * snout * 0.926, lip(0.845) + hh * (slim ? 0.59 : 0.93), 0.857),
        0.03 * h,
        0.026 * h,
        0.054 * h,
        head,
        black,
      );
    if (four) continue;
    if (fly) {
      const wing = node(side < 0 ? 'wingL' : 'wingR'),
        finger = node(side < 0 ? 'fingerL' : 'fingerR');
      const points = [
        [0, -0.06, 0.14, -0.51],
        [0.19, 0.01, 0.14, -0.61],
        [0.57, 0.19, -0.03, -0.71],
        [1.08, 0.26, 0.32, -0.57],
        [1.66, 0.26, 0.38, -0.46],
        [2.1, 0.14, 0.23, -0.438],
        [2.6, 0.02, 0.06, -0.441],
        [3.02, -0.06, -0.17, -0.48],
        [3.34, -0.08, -0.5, -0.5],
      ];
      const membrane: Ring[] = [];
      for (const [x, y, z, rear] of points) {
        const j = x < 0.57 ? tie(body, wing, x / 0.57) : tie(wing, finger, smooth(x, 1.32, 2.4));
        membrane.push([new V(x * side, y, (z + rear) / 2), 0.5 * (z - rear), 0.044 * (1 - x / 3.34), j]);
      }
      loft(membrane, (_p, t, c) => mix(dark, show, (1 - t) * (0.54 + 0.41 * c)), 16, rate, new V(0, 0, 1));
      spike(new V(0.12 * side, 0, -0.28), new V(0.301 * side, -0.22, -1.01), 0.064, body, dark);
    } else {
      const arm = node(side < 0 ? 'armL' : 'armR');
      const length =
        w *
        (({ rex: 0.66, carno: 0.47, raptor: 1.96, compy: 1.91, galli: 2.56 } as Record<string, number>)[id] ??
          1.19);
      const scap = new V(0.613 * w * side, shoulder - 0.352 * d, L - 0.14 * w);

      const elbow = scap.clone().addScaledVector(new V(0.41 * side, -0.63, -0.18), length);
      const hand = elbow.clone().addScaledVector(new V(0.13 * side, -0.29, 0.55), length);
      const r = length * 0.144;
      loft(
        [
          [scap.clone().add(new V(-0.14 * side * w, 0.19 * w, -0.086 * w)), 0.012 * w, 0.012 * w, body],
          [scap, r * 1.84, r * 1.78, body],
          [scap.clone().lerp(elbow, 0.38), r * 1.54, r * 1.46, tie(body, arm, 0.56)],
          [elbow, r, r, arm],
          [elbow.clone().lerp(hand, 0.53), r * 0.72, r * 0.82, arm],
          [hand, r * 0.66, r * 0.64, arm],
        ],
        base,
        12,
      );
      for (let k = 0; k < (id === 'rex' ? 2 : 3); k++) {
        const tip = hand.clone().addScaledVector(new V((k - 1) * 0.132 * side, -0.19 - k * 0.05, 0.33), length);
        spike(hand, tip, r * 0.45, arm, base, dark);
        spike(
          tip.clone().lerp(hand, 0.2),
          tip.add(new V(0, -0.145 * length, 0.08 * length)),
          0.029 * length,
          arm,
          nail,
          black,
        );
      }
      if (feather)
        for (let i = 0; i < 19; i++) {
          const u = i / 19;
          const a = elbow.clone().lerp(hand, u);
          const l = (0.36 + 0.45 * u) * length;
          spike(
            a,
            a.clone().addScaledVector(new V(0.49 * side, -0.21, -0.81), l),
            length * 0.117,
            arm,
            mix(base, cream, u * 0.63),
            dark,
            new V(0, 0.043, 0).multiplyScalar(length),
            0.45,
          );
        }
    }
  }
  if (id === 'raptor') {
    for (let i = 0; i < 32; i++) {
      const j = tail[31 - (i % 12)],
        p = point(j);
      const s = i % 2 === 0 ? -1 : 1;
      spike(
        p,
        p.clone().add(new V(s * (0.04 + 0.032 * Math.sin(i * 1.3)), 0.003, -0.172)),
        0.019,
        j,
        dark,
        cream,
        new V(),
        0.89,
      );
    }
  }
  const g = new T.BufferGeometry();
  g.setIndex(indices);
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  g.setAttribute('grain', new T.Float32BufferAttribute(grain, 1));
  g.setAttribute('skinIndex', new T.Uint16BufferAttribute(ids, 4));
  g.setAttribute('skinWeight', new T.Float32BufferAttribute(weights, 4));
  g.computeVertexNormals();
  const mesh = new T.SkinnedMesh(g, mat);
  rig.updateMatrixWorld(true);
  const bind = bones.map((b) => inv.clone().multiply(b.matrixWorld).invert());
  mesh.bind(new T.Skeleton(bones as T.Bone[], bind), new T.Matrix4());
  mesh.name = 'Living ' + id;
  mesh.castShadow = true;
  mesh.receiveShadow = false;

  g.computeBoundingSphere();
  mesh.boundingSphere = g.boundingSphere!.clone();
  mesh.boundingSphere.radius *= id === 'anky' ? 2.2 : 1.65;
  rig.add(mesh);
  return mesh;
}
