// SPDX-License-Identifier: MIT — © 2026 Adam Chernick. Adapted from 14-tension/garden.tsx.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { anchorPoint, mulberry32 } from './web';

const v = (p: [number, number, number]) => new THREE.Vector3(...p);

type Limb = {
  points: THREE.Vector3[];
  from: number;
  to: number;
  twigs: number;
  leaves: number;
};
// The tree: a trunk rising from far below and behind, heavy limbs spreading out round the edges of the view, and the
// branches the web hangs from growing out of those, each passing through the points its frame threads are tied to.
const LIMBS: Limb[] = [
  // The trunk.
  {
    points: [
      v([-3.4, -11, -2.9]),
      v([-3.1, -6, -2.5]),
      v([-2.9, -3, -2.3]),
      v([-2.8, 0, -2.4]),
      v([-3.0, 3, -2.6]),
      v([-3.4, 6.5, -3.1]),
    ],
    from: 0.6,
    to: 0.3,
    twigs: 4,
    leaves: 0,
  },
  // A low limb sweeping out under the web to the right.
  {
    points: [
      v([-2.85, -2.6, -2.3]),
      v([-1.5, -2.95, -1.6]),
      v([0.5, -3.05, -1.0]),
      v([2.6, -2.65, -0.5]),
      v([4.6, -2.0, -0.6]),
      v([6.8, -1.3, -1.3]),
    ],
    from: 0.3,
    to: 0.07,
    twigs: 6,
    leaves: 4,
  },
  // A high limb arching over it.
  {
    points: [
      v([-2.85, 1.2, -2.4]),
      v([-1.6, 2.35, -1.7]),
      v([0.5, 2.95, -1.2]),
      v([2.8, 3.15, -1.0]),
      v([5.0, 3.65, -1.4]),
      v([7.2, 4.5, -2.1]),
    ],
    from: 0.28,
    to: 0.06,
    twigs: 6,
    leaves: 4,
  },
  // Back and away to the left, up from the high one, and down from the low one.
  {
    points: [v([-3.0, -0.5, -2.45]), v([-4.6, 0.6, -3.5]), v([-6.8, 2.0, -5.2])],
    from: 0.24,
    to: 0.07,
    twigs: 4,
    leaves: 2,
  },
  {
    points: [v([1.5, 3.05, -1.1]), v([2.2, 4.7, -2.4]), v([3.0, 6.8, -4.2])],
    from: 0.15,
    to: 0.04,
    twigs: 3,
    leaves: 2,
  },
  {
    points: [v([2.6, -2.65, -0.5]), v([3.6, -4.6, -1.5]), v([4.6, -7.2, -3.2])],
    from: 0.14,
    to: 0.04,
    twigs: 3,
    leaves: 2,
  },
  // The branches the web is strung between, out of the limbs.
  {
    points: [
      v([-1.6, -2.9, -1.6]),
      v([-2.0, -1.8, -0.6]),
      v(anchorPoint(4)),
      v(anchorPoint(5)),
      v(anchorPoint(0)),
      v([0.7, 1.85, -0.2]),
      v([1.4, 2.95, -1.1]),
    ],
    from: 0.14,
    to: 0.09,
    twigs: 7,
    leaves: 4,
  },
  {
    points: [v([3.6, 3.3, -1.1]), v([2.4, 1.5, -0.35]), v(anchorPoint(1)), v([0.85, 1.12, 0.06])],
    from: 0.08,
    to: 0.012,
    twigs: 4,
    leaves: 3,
  },
  {
    points: [v([2.0, -2.8, -0.65]), v([1.5, -1.8, -0.2]), v(anchorPoint(2)), v([1.25, -0.25, 0.03])],
    from: 0.05,
    to: 0.009,
    twigs: 2,
    leaves: 2,
  },
  {
    points: [v([-0.4, -3.0, -1.2]), v([-0.5, -2.0, -0.3]), v(anchorPoint(3)), v([0.12, -0.92, 0.05])],
    from: 0.032,
    to: 0.006,
    twigs: 1,
    leaves: 1,
  },
];

// Smooth value noise in three dimensions, for shaping on the CPU.
function makeNoise(seed: number) {
  const random = mulberry32(seed);
  const table = new Float32Array(512).map(() => random() * 2 - 1);
  const hash = (x: number, y: number, z: number) =>
    table[(((x * 73856093) ^ (y * 19349663) ^ (z * 83492791)) >>> 0) & 511];
  const fade = (t: number) => t * t * (3 - 2 * t);
  const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
  return (x: number, y: number, z: number) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const zi = Math.floor(z);
    const u = fade(x - xi);
    const w = fade(y - yi);
    const t = fade(z - zi);
    const c = (dx: number, dy: number, dz: number) => hash(xi + dx, yi + dy, zi + dz);
    return lerp(
      lerp(lerp(c(0, 0, 0), c(1, 0, 0), u), lerp(c(0, 1, 0), c(1, 1, 0), u), w),
      lerp(lerp(c(0, 0, 1), c(1, 0, 1), u), lerp(c(0, 1, 1), c(1, 1, 1), u), w),
      t,
    );
  };
}

// How much bark one copy of the scan covers, in scene units, so its fissures are the right size on a twig.
const TILE = 0.46;

// A limb along a curve: thinning from one end to the other, swelling at knots and where twigs fork from it, and
// rounding off at its tip. Its bark is the scan, wrapped round a whole number of times so it meets itself with no seam,
// and pushed in by the scan's own heights in proportion to how thick the limb is there (aRadius).
function barkTube(
  curve: THREE.Curve<THREE.Vector3>,
  from: number,
  to: number,
  seed: number,
  swellings: number[],
  fine: number,
) {
  const noise = makeNoise(seed);
  const length = curve.getLength();
  const steps = Math.min(420, Math.max(24, Math.round((length / 0.01) * fine)));
  const sides = Math.max(
    10,
    Math.round((from > 0.2 ? 64 : from > 0.03 ? 40 : from > 0.012 ? 24 : 14) * fine),
  );
  const frames = curve.computeFrenetFrames(steps, false);
  const position: number[] = [];
  const normal: number[] = [];
  const radius: number[] = [];
  const uvs: number[] = [];
  const index: number[] = [];
  const n = new THREE.Vector3();
  // Turned a different way on each limb, so no two show the same stretch of bark.
  const offset = noise(seed, 1, 2) * 10;
  // Keep the same wrap count along each branch so the grain never shears at a knot.
  const around = Math.max(1, Math.round(Math.PI * (from + to) / TILE));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const at = curve.getPointAt(t);
    const s = t * length;
    let r = from + (to - from) * t ** 0.75;
    for (const k of swellings) r *= 1 + 0.35 * Math.exp(-((((t - k) * length) / (r * 2.5)) ** 2));
    r *= 1 + 0.07 * noise(s * 3, 0, seed);
    if (t > 0.985) r *= Math.sqrt(Math.max(0, (1 - t) / 0.015));

    for (let j = 0; j <= sides; j++) {
      const a = (j / sides) * Math.PI * 2;
      n.copy(frames.normals[i]).multiplyScalar(Math.cos(a)).addScaledVector(frames.binormals[i], Math.sin(a));
      const relief = noise(n.x * 9 + seed, n.y * 9 + s * 1.4, n.z * 9);
      const outer = r * (1 + .055 * relief + .018 * Math.sin(13*a + 3*s));
      position.push(at.x + n.x * outer, at.y + n.y * outer, at.z + n.z * outer);
      normal.push(n.x, n.y, n.z);
      radius.push(r);
      uvs.push((j / sides) * around, s / TILE + offset);
    }
  }
  for (let i = 0; i < steps; i++)
    for (let j = 0; j < sides; j++) {
      const a = i * (sides + 1) + j;
      const b = a + sides + 1;
      // Match outward bark normals so the near wall hides the inside of each branch.
      index.push(a, a + 1, b, b, a + 1, b + 1);
    }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('aRadius', new THREE.Float32BufferAttribute(radius, 1));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  return geometry;
}

// A bud at a twig's tip: a pointed cone of scales.
function budGeometry() {
  const g = new THREE.ConeGeometry(1, 3, 10, 4);
  g.translate(0, 1.5, 0);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) / 3;
    const swell = Math.sin(Math.PI * Math.min(1, y * 1.3)) * 0.6 + 0.4;
    p.setXYZ(i, p.getX(i) * swell, p.getY(i), p.getZ(i) * swell);
  }
  g.computeVertexNormals();
  return g;
}

// A leaf: a plane folded along its midrib and curled at the tip; its outline, teeth, veins and bites are in the shader.
function leafGeometry() {
  const geometry = new THREE.PlaneGeometry(1, 1, 18, 8);
  const p = geometry.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) + 0.5;
    const y = p.getY(i) * 0.9;
    p.setXYZ(i, x, y, Math.abs(y) * 0.28 - x * x * 0.16 + Math.sin(x * 9 + y * 3) * 0.008);
  }
  geometry.computeVertexNormals();
  return geometry;
}

export function grow(fine: number) {
  const random = mulberry32(31);
  const bark: THREE.BufferGeometry[] = [];
  const leafGeo = leafGeometry();
  const budGeo = budGeometry();
  const leaves: { at: THREE.Vector3; along: THREE.Vector3; size: number }[] = [];
  const tips: { at: THREE.Vector3; along: THREE.Vector3; r: number }[] = [];

  // How many times twigs fork again: twice on a big screen, once on a phone.
  const depth = fine < 0.75 ? 1 : 2;
  // A twig from a point, heading roughly one way and wandering as it grows, thinning to a bud, and forking into up to
  // three smaller twigs of its own, each turned off it by thirty to sixty degrees.
  const twig = (
    start: THREE.Vector3,
    heading: THREE.Vector3,
    r: number,
    length: number,
    level: number,
    seed: number,
  ) => {
    const dir = heading.clone();
    // Never across the web.
    if (Math.hypot(start.x, start.y) < 1.75) dir.z -= 0.7;
    dir.normalize();
    const points = [start.clone()];
    for (let p = 1; p <= 5; p++) {
      dir
        .add(new THREE.Vector3(random() - 0.5, random() * 0.35, random() - 0.5).multiplyScalar(0.3))
        .normalize();
      if (Math.hypot(points[p - 1].x, points[p - 1].y) < 1.75 && dir.z > -0.3) dir.z -= 0.25;
      points.push(points[p - 1].clone().addScaledVector(dir.normalize(), length / 5));
    }
    const curve = new THREE.CatmullRomCurve3(points);
    const end = Math.max(0.0018, r * 0.22);
    const forks =
      level < depth
        ? Array.from({ length: 1 + Math.floor(random() * 3) }, () => 0.25 + random() * 0.6).sort()
        : [];
    const g = barkTube(curve, r, end, seed, [0.02, ...forks], fine * (level ? 0.6 : 0.8));
    bark.push(g);
    tips.push({ at: curve.getPointAt(1), along: curve.getTangentAt(1), r: end });
    forks.forEach((t, n) => {
      const along = curve.getTangentAt(t);
      // Off to one side of the parent, by thirty to sixty degrees.
      const side = new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).cross(along).normalize();
      const turn = 0.5 + random() * 0.5;
      const heading = along
        .clone()
        .multiplyScalar(Math.cos(turn))
        .addScaledVector(side, Math.sin(turn))
        .add(new THREE.Vector3(0, 0.15, 0));
      twig(
        curve.getPointAt(t),
        heading,
        (r + (end - r) * t) * 0.62,
        length * (0.45 + random() * 0.25),
        level + 1,
        seed * 3 + n + 1,
      );
    });
    // Leaves toward the ends of the finest twigs.
    if (level === depth || random() < 0.4)
      leaves.push({
        at: curve.getPointAt(0.7 + random() * 0.25),
        along: curve.getTangentAt(0.85),
        size: 0.16 + random() * 0.16,
      });
  };

  LIMBS.forEach((limb, li) => {
    const curve = new THREE.CatmullRomCurve3(limb.points, false, 'centripetal');
    const forks = Array.from({ length: limb.twigs }, () => 0.12 + random() * 0.8).sort();
    const knots = Array.from({ length: 2 }, () => 0.1 + random() * 0.8);
    const geometry = barkTube(curve, limb.from, limb.to, 100 + li, [...forks, ...knots], fine);
    bark.push(geometry);
    tips.push({
      at: curve.getPointAt(1),
      along: curve.getTangentAt(1),
      r: limb.to,
    });
    // Side twigs out from the limb, each forking again into smaller ones, away from the web's face and a little up.
    forks.forEach((t, k) => {
      const at = curve.getPointAt(t);
      const r = (limb.from + (limb.to - limb.from) * t ** 0.75) * 0.5;
      const away = new THREE.Vector3(at.x, at.y, 0)
        .normalize()
        .multiplyScalar(0.6)
        .add(new THREE.Vector3(0, 0.35, -0.6))
        .addScaledVector(curve.getTangentAt(t), random() - 0.3);
      // A heavy limb puts out branches, not twigs: the thicker, the longer.
      twig(at, away, r, (0.3 + random() * 0.5) * Math.max(1, r / 0.03), 0, 200 + li * 37 + k * 5);
    });
    for (let k = 0; k < limb.leaves; k++) {
      const t = 0.1 + random() * 0.85;
      const at = curve.getPointAt(t);
      if (at.length() < 1.75 && at.z > -0.3) continue;
      leaves.push({
        at,
        along: curve.getTangentAt(t),
        size: 0.25 + random() * 0.22,
      });
    }
  });

  // Buds at every tip, and leaves on short stalks, each turned its own way, behind the web.
  const place = (at: THREE.Vector3, turn: THREE.Quaternion, size: number) =>
    new THREE.Matrix4().compose(at, turn, new THREE.Vector3(size, size, size));
  const buds = tips.map((tip) =>
    place(
      tip.at,
      new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), tip.along),
      Math.max(0.004, tip.r * 1.3),
    ),
  );
  const leafAt = leaves.map((l) => {
    const turn = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(1, 0, 0),
      l.along
        .clone()
        .add(new THREE.Vector3(random() - 0.5, random() - 0.2, -0.8))
        .normalize(),
    );
    turn.multiply(
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), (random() - 0.5) * 2.4),
    );
    return place(l.at, turn, l.size);
  });
  // Every limb and twig merged into one, here, so the hundreds of separate tubes are not kept alive beside it: they were
  // never drawn, so never on the GPU, but held their arrays in memory for the whole visit (about 29 MB on the high tier,
  // 9 MB on the low).
  const merged = mergeGeometries(bark);
  bark.forEach((geometry) => geometry.dispose());
  return { merged, leafGeo, budGeo, buds, leafAt };
}
