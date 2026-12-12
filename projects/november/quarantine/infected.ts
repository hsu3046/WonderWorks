// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mesh, mix, random, smooth, tex } from '../shared/studio';

// Each moving joint owns one indexed surface. Bake its details and cavity colours
// once, then share the resulting buffers across waves.
type Section = [height: number, halfWidth: number, front: number, back?: number];
type Sculpt = (v: T.Vector3, color: T.Color, angle: number, row: number) => void;
class Part {
  private pieces: T.BufferGeometry[] = [];
  private add(g: T.BufferGeometry, color: number, sculpt?: Sculpt, sides = 0) {
    const pos = g.getAttribute('position'),
      colors = [],
      v = new T.Vector3(),
      c = new T.Color();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      c.setHex(color);
      if (sculpt) {
        sculpt(v, c, ((i % (sides + 1)) / sides - 0.5) * Math.PI * 2, Math.floor(i / (sides + 1)));
        pos.setXYZ(i, v.x, v.y, v.z);
      }
      colors.push(c.r, c.g, c.b);
    }
    g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    this.pieces.push(g);
    return g;
  }
  shape(color: number, rows: Section[], sides = 16, sculpt?: Sculpt) {
    const vertices = [],
      uv = [],
      index = [];
    for (const [j, [y, width, front, back = -front]] of rows.entries()) {
      for (let i = 0; i <= sides; i++) {
        const a = (i / sides - 0.5) * Math.PI * 2;
        vertices.push(width * Math.sin(a), y, (front + back + (front - back) * Math.cos(a)) / 2);
        uv.push(i / sides, 1 - j / (rows.length - 1));
        const k = j * (sides + 1) + i;
        if (j && i) index.push(k - sides - 2, k - 1, k, k - sides - 2, k, k - sides - 1);
      }
    }
    const g = new T.BufferGeometry();
    g.setIndex(index);
    g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    this.add(g, color, sculpt, sides).computeVertexNormals();
    return g;
  }
  oval(color: number, x: number, y: number, z: number, w: number, h: number, d: number, roll = 0, pitch = 0) {
    return this.add(new T.SphereGeometry(1, 12, 8), color)
      .scale(w, h, d)
      .rotateX(pitch)
      .rotateZ(roll)
      .translate(x, y, z);
  }
  finish() {
    return mergeGeometries(this.pieces);
  }
}

function weathering() {
  const rng = random(105);
  const map = tex(512, 512, (c) => {
    c.fillStyle = '#ece8df';
    c.fillRect(0, 0, 512, 512);
    // Broken capillaries, ingrained dirt and fine surface grain.
    for (let i = 0; i < 580; i++) {
      const x = 512 * rng(),
        y = 512 * rng(),
        r = 1 + 32 * rng() ** 3;
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, i % 3 ? '#3b241a72' : '#76211baf');
      g.addColorStop(1, '#44242100');
      c.fillStyle = g;
      c.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let i = 0; i < 190; i++) {
      let x = 512 * rng(),
        y = 512 * rng();
      c.beginPath();
      c.moveTo(x, y);
      for (let j = 0; j < 8; j++) c.lineTo((x += 8 * rng() - 4), (y += rng() * 5));
      c.strokeStyle = i % 3 ? '#4e251444' : '#372a2559';
      c.lineWidth = rng() * 1.5;
      c.stroke();
    }
    for (let i = 0; i < 39000; i++) {
      c.fillStyle = i % 3 ? '#37201b30' : '#ffffff72';
      c.fillRect(rng() * 512, rng() * 512, 1 + rng() ** 6 * 4, 1 + rng() ** 5 * 6);
    }
  });
  return new T.MeshStandardMaterial({
    map,
    vertexColors: true,
    roughness: 0.79,
    bumpMap: map,
    bumpScale: 0.012,
  });
}

function skull(skin: number, kind: number, detail: 'near' | 'far' | 'rest' = 'near') {
  const p = new Part(),
    rng = random(139 + kind);
  const cavity = 0x261618,
    bruise = 0x674441,
    hair = kind === 1 ? 0x302c29 : kind === 4 ? 0x756e62 : 0x231f1b;
  const socket = new T.Color(0x39262a),
    stain = new T.Color(0x612a25);
  const scalp = new T.Color(hair),
    lips = new T.Color(0x421b16),
    black = new T.Color(0x100708);
  const openness = [0.013, 0.018, 0.023, 0.016, 0.011, 0.021][kind]!;
  const snarl = (x: number) => -0.078 + Math.sin(x * 54) * 0.004 + ((kind % 3) - 1) * 0.002;
  const rows: Section[] = [
    [0.156, 0.002, 0.006, -0.014],
    [0.151, 0.043, 0.052, -0.07],
    [0.132, 0.077, 0.078, -0.1],
    [0.106, 0.094, 0.092, -0.117],
    [0.079, 0.1, 0.1, -0.122],
    [0.058, 0.101, 0.101, -0.124],
    [0.045, 0.1, 0.105, -0.122],
    [0.036, 0.099, 0.109, -0.12],
    [0.026, 0.098, 0.103, -0.118],
    [0.016, 0.097, 0.099, -0.115],
    [0.006, 0.098, 0.1, -0.11],
    [-0.006, 0.098, 0.102, -0.104],
    [-0.017, 0.094, 0.099, -0.098],
    [-0.028, 0.087, 0.097, -0.089],
    [-0.04, 0.081, 0.098, -0.076],
    [-0.052, 0.078, 0.104, -0.062],
    [-0.063, 0.077, 0.104, -0.047],
    [-0.076, 0.073, 0.095, -0.035],
    [-0.092, 0.069, 0.09, -0.023],
    [-0.108, 0.063, 0.095, -0.006],
    [-0.123, 0.045, 0.099, 0.009],
    [-0.136, 0.033, 0.094, 0.031],
    [-0.143, 0.017, 0.082, 0.043],
    [-0.144, 0.001, 0.066, 0.06],
  ];
  // Subdivide along the profile so the lips, temples and sockets are part of
  // the continuous facial surface, including when seen from the side.
  const profile: Section[] = [];
  for (const [i, row] of rows.entries()) {
    const next = rows[i + 1];
    profile.push(row);
    if (next)
      for (const f of [0.33, 0.67]) {
        profile.push([
          T.MathUtils.lerp(row[0], next[0], f),
          T.MathUtils.lerp(row[1], next[1], f),
          T.MathUtils.lerp(row[2], next[2], f),
          T.MathUtils.lerp(row[3]!, next[3]!, f),
        ]);
      }
  }
  p.shape(
    skin,
    detail === 'near' ? profile : rows,
    detail === 'near' ? 88 : detail === 'rest' ? 40 : 20,
    (v, c, a) => {
      const x = Math.abs(v.x),
        y = v.y;
      const hairline =
        0.009 +
        Math.cos(a) * 0.09 +
        0.015 * Math.sin(6 * a) +
        0.016 * rng() +
        [0.05, 0.005, 0.039, -0.012, 0.016, 0.06][kind]!;
      if (kind !== 0 && y > hairline) {
        const density = smooth(0, 0.026, y - hairline);
        c.lerp(scalp, 0.73 + density * 0.25);
        v.multiplyScalar(1 + density * (0.024 + rng() * 0.04));
        v.z -= 0.004 * density;
      }
      if (Math.cos(a) < 0) return;
      const area = (cx: number, cy: number, w: number, h: number) =>
        Math.exp(-(((x - cx) / w) ** 2 + ((y - cy) / h) ** 2));
      const eyes = area(0.041, 0.011, 0.031, 0.021),
        cheek = area(0.063, -0.018, 0.026, 0.017),
        hollow = area(0.064, -0.048, 0.026, 0.025),
        brow = area(0.037, 0.031 + x * 0.17, 0.036, 0.01);
      const crease = area(0.021 - (y + 0.031) * 0.56, -0.044, 0.005, 0.023);
      const lip = Math.hypot(x / 0.041, (y - snarl(v.x)) / openness);
      const nose = area(0, -0.016, 0.014, 0.042),
        tip = area(0, -0.026, 0.014, 0.013),
        wing = area(0.014, -0.029, 0.007, 0.007);
      v.z +=
        -0.025 * eyes +
        0.012 * cheek -
        0.019 * hollow +
        0.011 * brow -
        0.006 * crease +
        0.024 * nose +
        0.014 * tip +
        0.012 * wing +
        0.003 * Math.sin(y * 375 + x * 73) * area(0.034, 0.072, 0.048, 0.023);
      v.z += 0.006 * area(0, -0.068, 0.044, 0.042) + 0.009 * area(0, -0.119, 0.03, 0.02);
      v.z -= 0.031 * (1 - smooth(0.69, 1.09, lip));
      v.y += 0.002 * Math.sin(a * 2);
      c.lerp(socket, Math.min(1, eyes * 1.8 + hollow * 0.68 + 0.58 * crease + 0.44 * brow));
      c.lerp(
        stain,
        0.39 * wing + 0.85 * area(0.033, -0.09, 0.032, 0.051) + 0.65 * area(0.044, 0.087, 0.022, 0.03),
      );
      c.lerp(lips, 1 - smooth(1.01, 1.36, lip));
      c.lerp(black, 1 - smooth(0.81, 1.05, lip));
      c.multiplyScalar(0.76 + rng() * 0.34);
      v.z += 0.0014 * (rng() - 0.5);
    },
  );
  for (const s of [-1, 1]) {
    if (detail === 'far') continue;
    p.oval(skin, s * 0.097, -0.013, -0.003, 0.016, 0.037, 0.022, s * -0.17);
    p.oval(bruise, s * 0.104, -0.013, 0.009, 0.009, 0.022, 0.012);
    p.oval(cavity, s * 0.041, 0.011, 0.069, 0.022, 0.01, 0.009, s * 0.15);
    p.oval(0xb5b3a0, s * 0.04, 0.01, 0.076, 0.011, 0.005, 0.007, s * 0.17);
    p.oval(0x736d5b, s * 0.04, 0.01, 0.083, 0.004, 0.004, 0.0014);
    p.oval(0xf2ead3, s * 0.04 - 0.002, 0.011, 0.084, 0.0018, 0.0018, 0.001);
    p.oval(cavity, s * 0.01, -0.034, 0.113, 0.004, 0.0025, 0.003);
  }
  if (detail !== 'near') return p.finish();
  for (let j = -4; j <= 4; j++) {
    const x = j * 0.008;
    for (const s of [-1, 1]) {
      if (rng() < 0.26 || (s < 0 && kind === 0)) continue;
      const y = snarl(x) + s * (openness - 0.005 - j * j * 0.00022);
      const z = (s > 0 ? 0.092 : 0.08) - j * j * 0.00045;
      const length = 0.003 + rng() * 0.004;
      p.shape(
        rng() > 0.32 ? 0x99846d : 0x655446,
        [
          [length, 0.003, 0.003],
          [0, 0.0039, 0.0038],
          [-length, 0.0036, 0.003],
          [-length - 0.001, 0.001, 0.001],
        ],
        8,
      ).translate(x, y, z);
    }
  }
  return p.finish();
}

function pattern(kind: number) {
  const skin = [0xb7ac96, 0xaca092, 0xb9b29c, 0x847769, 0xb2a489, 0x91897e][kind]!,
    cloth = [0x697778, 0x8f8271, 0x654744, 0x374d5f, 0x998459, 0x3d4941][kind]!,
    denim = [0x393933, 0x424951, 0x363530, 0x484339, 0x353a42, 0x514845][kind]!;
  const torso = new Part(),
    arm = new Part(),
    forearm = new Part(),
    thigh = new Part(),
    calf = new Part();
  const rng = random(458 + kind),
    dark = new T.Color(0x231816),
    rust = new T.Color(0x592821);
  torso.oval(denim, 0, 0.02, 0, 0.192, 0.144, 0.131);
  torso.shape(skin, [
    [0.705, 0.069, 0.112, -0.032],
    [0.603, 0.08, 0.094, -0.073],
    [0.499, 0.115, 0.117, -0.1],
  ]);
  torso.shape(
    cloth,
    [
      [0.609, 0.086, 0.091, -0.087],
      [0.587, 0.147, 0.122, -0.106],
      [0.557, 0.214, 0.135, -0.128],
      [0.521, 0.252, 0.154, -0.14],
      [0.472, 0.243, 0.153, -0.146],
      [0.396, 0.213, 0.15, -0.137],
      [0.364, 0.2, 0.134, -0.129],
      [0.322, 0.195, 0.144, -0.123],
      [0.28, 0.18, 0.124, -0.116],
      [0.226, 0.176, 0.132, -0.114],
      [0.19, 0.181, 0.122, -0.122],
      [0.164, 0.191, 0.136, -0.125],
      [0.132, 0.188, 0.115, -0.12],
      [0.097, 0.199, 0.146, -0.138],
      [0.053, 0.204, 0.139, -0.141],
      [0.02, 0.209, 0.154, -0.15],
      [-0.021, 0.207, 0.143, -0.151],
    ],
    48,
    (v, c, a, j) => {
      const crease = Math.sin(a * 10 + j * 0.38) * Math.sin(a * 5 + j * 0.1);
      v.z += crease * 0.015;
      v.y += 0.013 * Math.sin(a * 3 + j * 0.5) - (j >= 15 ? rng() ** 3 * 0.098 : 0);
      if (kind === 3 && (j === 4 || j === 6)) c.setHex(0x989b98);
      if (kind === 4 && Math.abs(a) < 0.13) c.setHex(0x39362c);
      if (kind === 5 && Math.abs(a) < 0.43 && j < 5) c.setHex(skin);
      c.multiplyScalar(0.83 + crease * 0.21 + rng() * 0.21);
      c.lerp(dark, j === 0 || j === 12 ? 0.53 : j === 6 || j === 10 ? 0.29 : 0.04);
      if ((Math.abs(a - 0.31) < rng() * 0.84 && j < 9) || (j > 13 && rng() < 0.4)) c.lerp(rust, 0.76);
    },
  );
  for (const s of [-1, 1]) {
    torso.oval(0x353331, s * 0.061, 0.553, 0.097, 0.032, 0.09, 0.015, -s * 0.56, -0.46);
    torso.oval(cloth, s * 0.069, 0.548, 0.103, 0.031, 0.077, 0.016, -s * 0.66, -0.44);
  }
  arm.shape(
    cloth,
    [
      [0.073, 0.002, 0.002],
      [0.06, 0.063, 0.066],
      [0.019, 0.095, 0.098],
      [-0.062, 0.091, 0.091],
      [-0.132, 0.082, 0.084],
      [-0.145, 0.089, 0.09],
      [-0.18, 0.078, 0.08],
      [-0.21, 0.081, 0.086],
    ],
    24,
    (v, c, a, j) => {
      v.y += 0.013 * Math.cos(a * 3) - (j === 7 ? rng() * 0.068 : 0);
      if (kind === 3 && j === 3) c.setHex(0x989b98);
      if (j === 5 || j === 7) c.multiplyScalar(0.57);
    },
  );
  arm.shape(skin, [
    [-0.132, 0.072, 0.07],
    [-0.242, 0.054, 0.058],
    [-0.305, 0.045, 0.047],
    [-0.337, 0.012, 0.014],
  ]);
  forearm.shape(
    skin,
    [
      [0.039, 0.009, 0.006],
      [0.009, 0.049, 0.051],
      [-0.065, 0.064, 0.066],
      [-0.119, 0.056, 0.058],
      [-0.227, 0.035, 0.036],
      [-0.261, 0.036, 0.034],
      [-0.284, 0.041, 0.028],
      [-0.331, 0.044, 0.023],
      [-0.349, 0.025, 0.016],
    ],
    16,
    (_v, c, a, j) => {
      if (Math.sin(a * 4 + j * 0.8) > 0.7) c.lerp(rust, 0.41);
    },
  );
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 0.02,
      length = 0.035 - Math.abs(i - 1) * 0.005;
    forearm.oval(skin, x, -0.349, 0.002, 0.01, length, 0.011, x * 6, 0.24);
    forearm.oval(0x8d7765, x * 1.29, -0.343 - length * 1.29, -0.015, 0.008, 0.023, 0.009, x * 5, 0.68);
  }
  forearm.oval(skin, -0.044, -0.301, -0.013, 0.015, 0.039, 0.016, -0.52, 0.29);
  thigh.shape(denim, [
    [0.099, 0.02, 0.021],
    [0.04, 0.101, 0.111],
    [-0.084, 0.104, 0.107],
    [-0.21, 0.092, 0.099],
    [-0.291, 0.077, 0.086],
    [-0.308, 0.085, 0.089],
    [-0.35, 0.072, 0.076],
    [-0.405, 0.077, 0.08],
    [-0.441, 0.032, 0.04],
  ]);
  calf.shape(
    denim,
    [
      [0.048, 0.043, 0.044],
      [0, 0.073, 0.074],
      [-0.09, 0.077, 0.065, -0.091],
      [-0.19, 0.062, 0.056, -0.076],
      [-0.24, 0.067, 0.065],
      [-0.269, 0.056, 0.062],
      [-0.29, 0.071, 0.068],
      [-0.334, 0.064, 0.061],
    ],
    16,
    (v, c, a, j) => {
      v.y += 0.012 * Math.sin(a * 3 + j);
      if (j === 5) c.multiplyScalar(0.52);
    },
  );
  calf.shape(0x2a2521, [
    [-0.28, 0.052, 0.066],
    [-0.36, 0.063, 0.093, -0.078],
    [-0.388, 0.073, 0.19, -0.082],
    [-0.429, 0.075, 0.204, -0.084],
    [-0.449, 0.068, 0.2, -0.08],
    [-0.45, 0.001, 0.001],
  ]);
  return {
    head: skull(skin, kind),
    far: skull(skin, kind, 'far'),
    resting: skull(skin, kind, 'rest'),
    torso: torso.finish(),
    arm: arm.finish(),
    forearm: forearm.finish(),
    thigh: thigh.finish(),
    calf: calf.finish(),
  };
}

export function infectedFactory() {
  const fabric = weathering(),
    patterns = [0, 1, 2, 3, 4, 5].map(pattern);
  const shadow = new T.MeshBasicMaterial({
    transparent: true,
    depthWrite: false,
    map: tex(64, 64, (c) => {
      const gradient = c.createRadialGradient(32, 32, 0, 32, 32, 32);
      gradient.addColorStop(0, '#120c08bc');
      gradient.addColorStop(1, '#120c0800');
      c.fillStyle = gradient;
      c.fillRect(0, 0, 64, 64);
    }),
  });
  const plane = new T.PlaneGeometry(1.15, 0.85);
  return (id: number, x: number, z: number) => {
    const kind = Math.abs(Math.trunc(id)) % patterns.length,
      g = patterns[kind]!;
    const model = new T.Group();
    model.position.set(x, 0, z);
    const height = [1.03, 0.97, 1, 0.93, 1.08, 1.01][kind]!;
    const build = [0.95, 0.86, 1, 1.09, 0.93, 1.04][kind]!;
    model.scale.set(build, height, 1);
    const lean = Math.sin(id * 43.7),
      tempo = 1 + 0.12 * Math.sin(id * 5.1);
    const spread = Math.cos(id * 1.42);
    const contactShadow = mesh(model, plane, shadow, 0, 0.019, 0);
    contactShadow.rotation.x = -Math.PI / 2;
    const hips = new T.Group();
    hips.rotation.order = 'YXZ';
    contactShadow.rotation.order = 'YXZ';
    model.add(hips);
    const torso = mesh(hips, g.torso, fabric),
      head = mesh(torso, g.head, fabric, 0, 0.711, 0.061);
    head.scale.set((0.93 + 0.065 * lean) / build, 1 - 0.04 * lean, 0.96);
    const limbs = [-1, 1].map((side) => {
      const arm = mesh(torso, g.arm, fabric, side * 0.229, 0.487, 0);
      const lower = mesh(arm, g.forearm, fabric, 0, -0.3, 0);
      lower.scale.x = side;
      const thigh = mesh(hips, g.thigh, fabric, side * 0.101, 0, 0);
      const calf = mesh(thigh, g.calf, fabric, 0, -0.391, 0);
      // Bend one knee on landing while keeping the heel on the floor.
      const bend = 0.05 + 0.35 * Math.max(0, side * spread);
      const knee = 0.08 + bend + Math.asin((0.075 + 0.391 * Math.sin(0.08 + bend)) / 0.36);
      return { side, arm, lower, thigh, calf, bend, knee };
    });
    let reaction = 0,
      time = id * 1.78,
      stride = time;
    function pose(dt: number, speed: number, distance: number, fall = 0, yaw = 0) {
      // Hysteresis avoids toggling fine facial geometry at the cutoff.
      if (fall >= 0.72) head.geometry = g.resting;
      else if (distance > 6) head.geometry = g.far;
      else if (distance < 5) head.geometry = g.head;
      const proximity = T.MathUtils.clamp(2 - distance, 0, 1);
      const settle = smooth(0.34, 0.76, fall);
      time += dt * (1 - settle);
      stride += dt * tempo * (4.4 + speed * 1.9) * (1 - settle);
      contactShadow.rotation.y = yaw * settle;
      contactShadow.scale.y = 1 + settle * 1.24;
      const gait = Math.sin(stride),
        sway = Math.cos(stride),
        hand = kind % 2 ? -1 : 1;
      const stagger = reaction * reaction * (1 - 0.89 * reaction ** 19);
      const slump = smooth(0.04, 0.65, fall),
        drop = smooth(0.12, 0.62, fall);
      reaction = Math.max(0, reaction - dt * 3.2);
      hips.position.set(0.032 * sway, mix(0.813 - 0.032 * gait * gait, 0.158, drop), -0.082 * stagger);
      hips.rotation.set(-1.65 * drop, yaw * slump, 0.042 * sway + 0.11 * hand * slump);
      torso.rotation.set(
        0.14 + lean * 0.075 * (1 - drop) + 0.055 * Math.sin(stride * 2) - 0.27 * stagger - 0.056 * settle,
        0.16 * sway + hand * 0.31 * stagger,
        0.084 * gait + 0.04 * hand - 0.16 * hand * stagger,
      );
      head.rotation.set(
        -0.13 + 0.085 * Math.cos(stride * 2.1) - 0.29 * stagger,
        0.12 * Math.sin(time * 3) - 0.12 * sway + settle * lean * 0.72,
        hand * 0.14 + 0.09 * Math.sin(time * 5.3) + 0.16 * hand * stagger,
      );
      for (const { side, arm, lower, thigh, calf, bend, knee } of limbs) {
        const reach = side === hand ? 0.37 + lean * 0.22 : 0;
        arm.rotation.set(
          mix(-0.5 - reach + 0.33 * side * gait - 0.51 * proximity + 0.52 * stagger, 0.12, settle),
          -0.1 * side,
          side *
            (0.29 +
              0.16 * sway +
              0.46 * stagger +
              (0.64 + side * spread * 0.61 + (side === hand && kind === 4 ? 0.79 : 0)) * settle),
        );
        lower.rotation.x = mix(-0.61 + 0.25 * Math.sin(stride + side) - 0.2 * proximity, -0.11, settle);
        lower.rotation.z = -side * 0.34;
        thigh.rotation.set(mix(-0.17 - 0.42 * gait * side, -bend, slump), 0, side * (0.083 + 0.17 * slump));
        calf.rotation.x = mix(0.25 + 0.47 * Math.max(0, side * sway), knee, slump);
      }
    }
    pose(0, 0, 10);
    return {
      model,
      hp: 2,
      pose,
      flinch: () => {
        reaction = 1;
      },
      impact: (out: T.Vector3) => torso.localToWorld(out.set(0, 0.49, 0.17)),
    };
  };
}

// Freeze each joint at its final transform. Copies of the same surface share a
// draw call even across waves, and only the instance buffers grow with the count.
export function settledBodies(scene: T.Scene) {
  const batches = new Map<T.BufferGeometry, T.InstancedMesh>();
  const mirror = new T.Matrix4().makeScale(-1, 1, 1);
  const reflected = new Map<T.BufferGeometry, T.BufferGeometry>();
  function add(model: T.Group) {
    model.updateMatrixWorld(true);
    model.traverse((part) => {
      if (!(part instanceof T.Mesh)) return;
      let geometry: T.BufferGeometry = part.geometry,
        matrix = part.matrixWorld;
      // InstancedMesh does not support negative scales. Mirror the left hand
      // once and restore winding so its outside remains visible.
      if (matrix.determinant() < 0) {
        if (!reflected.has(geometry)) {
          const copy = geometry.clone().applyMatrix4(mirror);
          const indices = copy.getIndex()!;
          for (let i = 0; i < indices.count; i += 3) {
            const first = indices.getX(i);
            indices.setX(i, indices.getX(i + 2));
            indices.setX(i + 2, first);
          }
          reflected.set(geometry, copy);
        }
        geometry = reflected.get(geometry)!;
        matrix = matrix.clone().multiply(mirror);
      }
      let batch = batches.get(geometry);
      if (!batch || batch.count === batch.instanceMatrix.count) {
        const next = new T.InstancedMesh(geometry, part.material, batch ? batch.count * 2 : 16);
        next.count = batch?.count ?? 0;
        if (batch) {
          next.instanceMatrix.array.set(batch.instanceMatrix.array);
          scene.remove(batch);
          batch.dispose();
        }
        scene.add(next);
        batches.set(geometry, next);
        batch = next;
      }
      batch.setMatrixAt(batch.count++, matrix);
      batch.instanceMatrix.needsUpdate = true;
      batch.boundingSphere = null;
    });
    scene.remove(model);
  }
  function clear() {
    for (const batch of batches.values()) {
      scene.remove(batch);
      batch.dispose();
    }
    batches.clear();
  }
  return { add, clear };
}
