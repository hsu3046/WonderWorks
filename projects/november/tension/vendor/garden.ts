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
  canopy?: number;
};
// The tree: a trunk rising from far below and behind, heavy limbs spreading out round the edges of the view, and the
// branches the web hangs from growing out of those, each passing through the points its frame threads are tied to.
const LIMBS: Limb[] = [
  // The trunk.
  {
    points: [
      v([-6.8, -38, -6]),
      v([-5.7, -14, -5.4]),
      v([-5.25, -6, -4.8]),
      v([-4.9, 0, -4.45]),
      v([-5.2, 6, -4.6]),
      v([-6.8, 15, -5.9]),
      v([-7.3, 36, -7.2]),
    ],
    from: 3.85,
    to: 1.52,
    twigs: 0,
    leaves: 0,
  },
  // A low limb sweeping out under the web to the right.
  {
    points: [
      v([-4.95, -5.12, -4.5]),
      v([-2.85, -3.15, -2.3]),
      v([-1.5, -2.95, -1.6]),
      v([0.5, -3.05, -1.0]),
      v([2.6, -2.65, -0.5]),
      v([4.6, -2.0, -0.6]),
      v([6.8, -1.3, -1.3]),
    ],
    canopy: 14,
    from: 1.03,
    to: 0.07,
    twigs: 6,
    leaves: 4,
  },
  // A high limb arching over it.
  {
    points: [
      v([-4.97, -.82, -4.46]),
      v([-2.85, 1.2, -2.4]),
      v([-1.6, 2.35, -1.7]),
      v([0.5, 2.95, -1.2]),
      v([2.8, 3.15, -1.0]),
      v([5.0, 3.65, -1.4]),
      v([7.2, 4.5, -2.1]),
    ],
    canopy: 14,
    from: .88,
    to: 0.06,
    twigs: 6,
    leaves: 4,
  },
  // Back and away to the left, up from the high one, and down from the low one.
  {
    points: [v([-5, -1, -4]), v([-7.5, 1.4, -4]), v([-11, 3, -4.8]), v([-18, 9, -8])],
    canopy: 15,
    from: 1.24,
    to: 0.07,
    twigs: 4,
    leaves: 2,
  },
  {
    points: [v([1.5, 3.05, -1.1]), v([2.34, 3.65, -1.58]), v([3.05, 4.94, -2.66]), v([3.65, 6.8, -4.2])],
    canopy: 7,
    from: 0.15,
    to: 0.04,
    twigs: 3,
    leaves: 2,
  },
  {
    points: [v([2.6, -2.65, -0.5]), v([3.46, -3.09, -1.05]), v([4.16, -4.48, -1.76]), v([4.6, -7.2, -3.2])],
    canopy: 8,
    from: 0.14,
    to: 0.04,
    twigs: 3,
    leaves: 2,
  },
  // An old fork and a long lateral bough beyond the web.
  {
    points: [v([-5, -5, -5]), v([-3.4, -2.3, -7]), v([-2.1, 2.8, -8.2]), v([.8, 8, -11]), v([4, 21, -13])],
    canopy: 14,
    from: 1.65, to: .54, twigs: 2, leaves: 0,
  },
  {
    points: [v([-2.1, 2.8, -8.2]), v([-.54, 4.05, -8.98]), v([2.14, 4.61, -9.15]), v([7, 5.2, -9]), v([15, 5.4, -10])],
    canopy: 16,
    from: .77, to: .12, twigs: 4, leaves: 0,
  },
  // Short shoots frame the silk without crossing its open centre.
  {
    points: [v(anchorPoint(4)), v([-1.97, -.73, .02]), v([-1.68, -1.04, .12]), v([-1.34, -1.35, .17])],
    from: .044, to: .005, twigs: 0, leaves: 4,
  },
  {
    points: [v(anchorPoint(1)), v([2.06, 1.15, .02]), v([2.22, .91, .06]), v([2.34, .5, .08])],
    from: .028, to: .005, twigs: 0, leaves: 4,
  },
  // The branches the web is strung between, out of the limbs.
  {
    points: [
      v([-1.6, -2.9, -1.6]),
      v([-2.35, -1.95, -0.6]),
      v(anchorPoint(4)),
      v(anchorPoint(5)),
      v(anchorPoint(0)),
      v([0.7, 2.35, -0.2]),
      v([1.4, 2.95, -1.1]),
    ],
    from: 0.14,
    to: 0.09,
    twigs: 7,
    leaves: 4,
  },
  {
    points: [v([3.6, 3.3, -1.1]), v([2.65, 1.97, -0.35]), v(anchorPoint(1)), v([1.38, 1.72, 0.06])],
    from: 0.08,
    to: 0.012,
    twigs: 4,
    leaves: 3,
  },
  {
    points: [v([2.0, -2.8, -0.65]), v([1.86, -1.97, -0.2]), v(anchorPoint(2)), v([1.85, -0.48, 0.03])],
    from: 0.05,
    to: 0.009,
    twigs: 2,
    leaves: 2,
  },
  {
    points: [v([-0.4, -3.0, -1.2]), v([-0.65, -2.38, -0.3]), v(anchorPoint(3)), v([0.14, -1.56, 0.05])],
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

// Grow out along the parent before turning toward the light. Projecting the
// side vector first keeps even a downward shoot at an acute fork angle.
function forkDirection(parent: THREE.Vector3, side: THREE.Vector3, angle: number) {
  return side.projectOnPlane(parent).normalize().multiplyScalar(Math.sin(angle))
    .addScaledVector(parent, Math.cos(angle));
}

// Seat the root of each heavy limb on the actual ridged trunk. Trace two
// concentric rings from inside the wood, then bend the bark from the wider
// footprint through the inner ring into the unmodified limb.
function graft(
  trunk: THREE.BufferGeometry, curve: THREE.Curve<THREE.Vector3>, position: number[],
  uvs: number[], sides: number, steps: number, radius: number, tile: number,
) {
  const root = curve.getPointAt(0);
  const neck = Math.round(steps * Math.min(.55, (3.35 + radius * 1.24) / curve.getLength()));
  const centre = curve.getPointAt(neck / steps);
  const axis = centre.clone().sub(root).normalize();
  const tangent = curve.getTangentAt(neck / steps);
  const probe = new THREE.Ray(root.clone(), axis);
  const tip = new THREE.Vector3(), radial = new THREE.Vector3(), p = new THREE.Vector3();
  // The trunk has up to 120k triangles. Only test the small patch facing this fork.
  const vertices = trunk.getAttribute('position'), index = trunk.getIndex()!;
  const near = new Uint8Array(vertices.count);
  for (let i = 0; i < vertices.count; i++) {
    p.fromBufferAttribute(vertices, i);
    if (probe.distanceSqToPoint(p) < (2.2 * radius) ** 2) near[i] = 1;
  }
  const patch: THREE.Triangle[] = [];
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i), b = index.getX(i+1), c = index.getX(i+2);
    if (near[a] || near[b] || near[c]) patch.push(new THREE.Triangle().setFromAttributeAndIndices(vertices, a, b, c));
  }
  const sample = (spread: number) => {
    probe.origin.copy(root).addScaledVector(radial, spread);
    let closest = Infinity;
    for (const {a,b,c} of patch) {
      if (probe.intersectTriangle(c, b, a, true, p)) closest = Math.min(closest, p.distanceToSquared(probe.origin));
    }
    return isFinite(closest) ? probe.at(Math.sqrt(closest), new THREE.Vector3()) : undefined;
  };
  for (let j = 0; j <= sides; j++) {
    tip.fromArray(position, 3 * (neck * (sides + 1) + j));
    radial.subVectors(tip, centre).projectOnPlane(axis);
    const joint = sample(1), skirt = sample(1.62);
    if (!joint || !skirt) continue;
    // Tuck the rim beneath the bark so relief cannot reveal a cut edge.
    skirt.addScaledVector(axis, -.1 * radius);
    // Follow the outgoing tangent at the neck. Measure the bark along each
    // curved strip so the texture does not bunch up at the inner bend.
    const shoulder = tip.clone().addScaledVector(tangent, -joint.distanceTo(tip) * .36);
    const last = tip.clone();
    for (let i = neck - 1; i >= 0; i--) {
      const t = i / neck, u = 1 - t, index = i * (sides + 1) + j;
      p.copy(skirt).multiplyScalar(u ** 3).addScaledVector(joint, 3*u*u*t)
        .addScaledVector(shoulder, 3*u*t*t).addScaledVector(tip, t ** 3);
      p.toArray(position, 3 * index);
      uvs[2*index + 1] = uvs[2*(index + sides + 1) + 1] - last.distanceTo(p) / tile;
      last.copy(p);
    }
  }
}

// A limb along a curve: thinning from one end to the other, swelling at knots and where twigs fork from it, and
// rounding off at its tip. Its bark is the scan, wrapped round a whole number of times so it meets itself with no seam,
// with ridges that follow the length of the branch.
function barkTube(
  curve: THREE.Curve<THREE.Vector3>,
  from: number,
  to: number,
  seed: number,
  swellings: number[],
  fine: number,
  trunk?: THREE.BufferGeometry,
) {
  const noise = makeNoise(seed);
  const length = curve.getLength();
  const steps = Math.min(420, Math.max(24, Math.round((length / 0.01) * fine)));
  const sides = Math.max(
    10,
    Math.round((from > 1.5 ? 144 : from > 0.2 ? 64 : from > 0.03 ? 40 : from > 0.012 ? 24 : 14) * fine),
  );
  const frames = curve.computeFrenetFrames(steps, false);
  const position: number[] = [];
  const uvs: number[] = [];
  const thickness: number[] = [];
  const index: number[] = [];
  const n = new THREE.Vector3();
  // Turned a different way on each limb, so no two show the same stretch of bark.
  const offset = noise(seed, 1, 2) * 10;
  // Keep the same wrap count along each branch so the grain never shears at a knot.
  const tile = TILE * Math.min(4.5, 1 + from * 1.65);
  const around = Math.max(1, Math.round(Math.PI * (from + to) / tile));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const at = curve.getPointAt(t);
    const s = t * length;
    let r = from + (to - from) * t ** 0.75;
    // Adjacent knots share a swelling instead of multiplying into sharp bulges.
    let knot = 0;
    for (const k of swellings) knot = Math.max(knot, Math.exp(-(((s - k * length) / Math.min(1.4, r * 2.8)) ** 2)));
    r *= 1 + (from > .2 ? .11 : .17) * knot;
    r *= 1 + 0.07 * noise(s * 1.4 / tile, 0, seed);
    if (t > 0.985) r *= Math.sqrt(Math.max(0, (1 - t) / 0.015));

    for (let j = 0; j <= sides; j++) {
      const a = (j / sides) * Math.PI * 2;
      n.copy(frames.normals[i]).multiplyScalar(Math.cos(a)).addScaledVector(frames.binormals[i], Math.sin(a));
      const relief = noise(n.x * 9 + seed, n.y * 9 + s * .55 / tile, n.z * 9);
      const ridge = Math.sin(7*a + .3*s/tile + relief) + .45 * Math.cos(13*a - .48*s/tile);
      const outer = r * (1 + .08 * relief + .046 * ridge);
      position.push(at.x + n.x * outer, at.y + n.y * outer, at.z + n.z * outer);
      thickness.push(r);
      uvs.push((j / sides) * around, s / tile + offset);
    }
  }
  if (trunk) graft(trunk, curve, position, uvs, sides, steps, from, tile);
  for (let i = 0; i < steps; i++)
    for (let j = 0; j < sides; j++) {
      const a = i * (sides + 1) + j;
      const b = a + sides + 1;
      // Match outward bark normals so the near wall hides the inside of each branch.
      index.push(a, a + 1, b, b, a + 1, b + 1);
    }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('thickness', new THREE.Float32BufferAttribute(thickness, 1));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  // The UV seam duplicates positions. Share lighting across its two edges.
  const normals = geometry.getAttribute('normal');
  const other = new THREE.Vector3();
  for (let i = 0; i <= steps; i++) {
    const first = i * (sides + 1), last = first + sides;
    n.fromBufferAttribute(normals, first).add(other.fromBufferAttribute(normals, last)).normalize();
    normals.setXYZ(first, n.x, n.y, n.z);
    normals.setXYZ(last, n.x, n.y, n.z);
  }
  return geometry;
}

// A bud at a twig's tip: a pointed cone of scales.
function budGeometry() {
  const g = new THREE.ConeGeometry(1, 3, 10, 4);
  g.setAttribute("thickness", new THREE.BufferAttribute(new Float32Array(g.getAttribute("position").count), 1));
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
function leafGeometry(distant = false) {
  const geometry = new THREE.PlaneGeometry(1, 1, distant ? 6 : 18, distant ? 4 : 8);
  const p = geometry.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) + 0.5;
    const y = p.getY(i) * 0.52;
    p.setXYZ(i, x, y, Math.abs(y) * .36 - x*x*.21 + y*Math.sin(x*5)*.25 + .009*Math.sin(x*17)*Math.abs(y)*4);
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
    if (Math.hypot(start.x, start.y) < 2.15) dir.z -= 0.7;
    dir.normalize();
    const points = [start.clone()];
    for (let p = 1; p <= 5; p++) {
      dir
        .add(new THREE.Vector3(random() - 0.5, random() * 0.35, random() - 0.5).multiplyScalar(0.3))
        .normalize();
      if (Math.hypot(points[p - 1].x, points[p - 1].y) < 2.15 && dir.z > -0.3) dir.z -= 0.25;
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
    const geometry = barkTube(curve, limb.from, limb.to, 100 + li, [...forks, ...knots], fine,
      li >= 1 && li <= 3 ? bark[0] : undefined);
    bark.push(geometry);
    if (limb.to < .1) tips.push({
      at: curve.getPointAt(1),
      along: curve.getTangentAt(1),
      r: limb.to,
    });
    // Side twigs out from the limb, each forking again into smaller ones, away from the web's face and a little up.
    forks.forEach((t, k) => {
      const at = curve.getPointAt(t);
      const r = Math.min(.16, (limb.from + (limb.to - limb.from) * t ** 0.75) * .5);
      const away = new THREE.Vector3(at.x, at.y, 0)
        .normalize()
        .multiplyScalar(0.6)
        .add(new THREE.Vector3(0, 0.35, -0.6));
      forkDirection(curve.getTangentAt(t), away, .53 + random() * .46);
      // A heavy limb puts out branches, not twigs: the thicker, the longer.
      twig(at, away, r, (0.3 + random() * 0.5) * Math.max(1, r / 0.03), 0, 200 + li * 37 + k * 5);
    });
    for (let k = 0; k < limb.leaves; k++) {
      const t = 0.1 + random() * 0.85;
      const at = curve.getPointAt(t);
      if (at.length() < 1.78 && at.z > -0.3) continue;
      leaves.push({
        at,
        along: curve.getTangentAt(t),
        size: 0.25 + random() * 0.22,
      });
    }
  });

  // New growth along the lit edges of the old boughs. Keep the near shoots
  // outside the spiral, with a second layer visible between the limbs.
  const sprays = [
    [v(anchorPoint(5)), v([-2.25,.91,.08]), v([-2.46,1.32,.18])],
    [v(anchorPoint(4)), v([-2.35,-.24,.04]), v([-2.68,.29,.16])],
    [v(anchorPoint(3)), v([-.95,-1.74,-.07]), v([-1.46,-1.54,.02])],
    [v(anchorPoint(1)), v([1.83,1.52,.06]), v([1.2,1.63,.13])],
    [v(anchorPoint(2)), v([1.97,-.95,.02]), v([2.48,-.71,.18])],
    [v([2.65,1.97,-.35]), v([2.59,1.62,-.31]), v([2.82,1.12,-.47]), v([2.67,.42,-.33])],
    [v([2.6,-2.65,-.5]), v([3.18,-1.4,-.9]), v([3.06,-.03,-1.13])],
    [v([-2.85,1.2,-2.4]), v([-2.3,1.61,-1.73]), v([-1.44,1.56,-1.03])],
    [v([-2.85,-3.15,-2.3]), v([-2.36,-1.86,-1.96]), v([-2.26,-.87,-1.63])],
    [v([.5,2.95,-1.2]), v([1.13,2.36,-1.7]), v([2.04,1.62,-1.85])],
    [v([.5,-3.05,-1]), v([1.27,-2.12,-1.48]), v([1.88,-1.49,-1.94])],
    [v([4.6,-2,-.6]), v([5.09,-1.35,-1.36]), v([4.48,-.19,-2.5]), v([3.25,.75,-3])],
  ];
  sprays.forEach((points,i)=>{
    const curve=new THREE.CatmullRomCurve3(points);
    const length=curve.getLength();
    const nodes=Math.ceil(length*4);
    bark.push(barkTube(curve,.019+.009*length,.003,801+i,[],fine));
    for(let k=1;k<=nodes;k++){
      const t=(k-random()*.3)/nodes;
      const at=curve.getPointAt(t);
      const along=curve.getTangentAt(t);
      const axis=new THREE.Vector3(-along.y,along.x,.3).multiplyScalar(k%2?1:-1);
      const reach=.18+random()*.23;
      const tip=at.clone().addScaledVector(forkDirection(along,axis,.62+reach),.14+reach*.78);
      const shoot=new THREE.CatmullRomCurve3([at,at.clone().lerp(tip,.48).addScaledVector(along,.043),tip]);
      bark.push(barkTube(shoot,.008,.0018,902+i*16+k,[],fine*.75));
      for(const u of [.48,.96])leaves.push({
        at:shoot.getPointAt(u),along:shoot.getTangentAt(u),size:(i<5?.2:.28)+random()*.13,
      });
    }
  });

  // Distribute leafy side shoots along the full length of each scaffold branch.
  // Keep their seed separate so the near leaves retain their placement.
  const nearCount = leaves.length;
  const crown = mulberry32(765);
  LIMBS.forEach((limb, li) => {
    if (!limb.canopy) return;
    const curve = new THREE.CatmullRomCurve3(limb.points);
    for (let k=0; k<limb.canopy; k++) {
      const t = .18 + .81*(k+.2+.6*crown())/limb.canopy;
      const root = curve.getPointAt(t);
      const along = curve.getTangentAt(t);
      const side = new THREE.Vector3(0,0,1).cross(along).normalize()
        .applyAxisAngle(along, k*2.4+crown()*.65);
      const radius = limb.from+(limb.to-limb.from)*t**.75;
      const span = radius*1.25 + .68 + crown()*.98;
      const direction = forkDirection(along, side, .68 + crown()*.37);
      const tip = root.clone().addScaledVector(direction,span*1.13);
      tip.y += .19;
      if (Math.hypot(tip.x,tip.y)<2.55 && tip.z> -3) tip.y = Math.sign(root.y)*2.6;
      const mid = root.clone().lerp(tip,.49).addScaledVector(along,.12*span);
      const stem = new THREE.CatmullRomCurve3([root,mid,tip]);
      bark.push(barkTube(stem,.026+radius*.035,.003,3100+li*100+k,[],fine*.55));
      const forks = fine<.75 ? 3 : 5;
      for (let j=0; j<forks; j++) {
        const u=.34+.65*(j+crown()*.64)/forks;
        const start=stem.getPointAt(u), tangent=stem.getTangentAt(u);
        const lateral=along.clone().multiplyScalar(j%2?1:-1).applyAxisAngle(tangent,crown()*.8-.4);
        const out=forkDirection(tangent,lateral,.56+crown()*.48);
        const end=start.clone().addScaledVector(out,.42+crown()*.32);
        const shoot=new THREE.CatmullRomCurve3([start,start.clone().lerp(end,.5).addScaledVector(tangent,.055),end]);
        bark.push(barkTube(shoot,.012,.0018,5000+li*100+k*5+j,[],fine*.4));
        for (const f of [.36,.7,.99]) leaves.push({
          at:shoot.getPointAt(f),along:shoot.getTangentAt(f),size:.27+crown()*.23,
        });
      }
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
  // Alternate blades around each shoot, varying width and twist.
  const leafAt: THREE.Matrix4[] = [];
  const axis = new THREE.Vector3(1, 0, 0);
  const canopyAt: THREE.Matrix4[] = [];
  for (const [index,l] of leaves.entries()) {
    const placements = index < nearCount ? leafAt : canopyAt;
    const side = new THREE.Vector3(0, 0, 1).cross(l.along).normalize();
    const count = 3 + Math.floor(random()*3);
    for (let i = 0; i < count; i++) {
      side.applyAxisAngle(l.along, 2.4);
      const heading = side.clone().addScaledVector(l.along, .32 + random()).normalize();
      if (l.at.z > -.45 && Math.hypot(l.at.x,l.at.y) < 2.5 &&
          heading.x*l.at.x + heading.y*l.at.y < -.4) continue;
      const turn = new THREE.Quaternion().setFromUnitVectors(axis, heading);
      turn.multiply(new THREE.Quaternion().setFromAxisAngle(axis, (random()-.5)*2.5));
      const size = l.size * (.88 + random()*.75);
      placements.push(place(l.at, turn, size).scale(new THREE.Vector3(1,.8+random()*.42,.6+random()*.85)));
    }
  }
  // Every limb and twig merged into one, here, so the hundreds of separate tubes are not kept alive beside it: they were
  // never drawn, so never on the GPU, but held their arrays in memory for the whole visit (about 29 MB on the high tier,
  // 9 MB on the low).
  const merged = mergeGeometries(bark);
  bark.forEach((geometry) => geometry.dispose());
  return { merged, leafGeo, budGeo, buds, leafAt, canopyAt, canopyGeo:leafGeometry(true) };
}
