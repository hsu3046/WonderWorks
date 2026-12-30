// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The tree at the end of the journey. Every sugar star that was found wakes one string of its lights,
// from the lowest boughs to the top, and the toy train round its foot starts when the car arrives.
import * as T from 'three';
import {noiseGlsl, patch} from './glsl';
import {Kit, box, drawing, extrude, finish, lathe, matrix, tube, warp} from './kit';
import {platform, tree} from './living';
import {clamp, dice, mix, noise, smooth} from './place';

const TAU = Math.PI * 2;
const FOOT = 15, TOP = 112, WIDE = 28, PITCH = 8;
const girth = (y: number) => WIDE * (1 - (y - FOOT) / (TOP - FOOT)) ** .92;
const palette = [0xffb866, 0xffc987, 0xff5a35, 0xffb866, 0x59d889, 0xffd9a0, 0x6a9dff, 0xffb866, 0xff7fa0].map(c => new T.Color(c));

export interface Tree {
  group: T.Group;
  /** `found` says which strings burn, `bar` which one is being sung (-1 before the music, 12 after it). */
  live: (time: number, dt: number, found: readonly boolean[], bar: number) => void;
  /** Fewer twigs from afar. */
  see: (eye: T.Vector3) => void;
}
export function buildTree(phone: boolean): Tree {
  const group = new T.Group(), random = dice(24), kit = new Kit(), free = -Infinity;
  group.position.set(tree.x, 0, tree.z);

  // Boughs and needles -------------------------------------------------------------------------
  const bark = finish(new T.MeshStandardMaterial({vertexColors: true, roughness: .95}), {scale: 1.4, cloud: .3, speck: .3, bump: .1});
  kit.add(bark, warp(new T.CylinderGeometry(.5, 2.3, TOP - 2, 14, 30).translate(0, TOP / 2 + 1, 0), .25, .3), {}, 0x3b2a1c, 0);
  const seats: T.Matrix4[] = [], tones: T.Color[] = [], tips: [number, number, number][] = [], basis = new T.Matrix4(), X = new T.Vector3(), Y = new T.Vector3(), Z = new T.Vector3(), tone = new T.Color();
  const sprig = (x: number, y: number, z: number, dx: number, dy: number, dz: number, size: number, age: number) => {
    X.set(dx, dy, dz).normalize(); Z.crossVectors(X, Y.set(random() * .5 - .25, 1, random() * .5 - .25)).normalize(); Y.crossVectors(Z, X);
    seats.push(basis.clone().makeBasis(X, Y, Z).scale(new T.Vector3(size, size, size)).setPosition(x, y, z));
    tones.push(tone.setRGB(.030, .085, .045).lerp(new T.Color(.075, .165, .060), age * (.55 + .6 * random())).clone());
  };
  const whorls = phone ? 19 : 25;
  for (let w = 0, turn = 0; w < whorls; w++) {
    const t = (w / whorls) ** .92, y = mix(FOOT + 1.5, TOP - 5, t), n = Math.round(mix(11, 5, t));
    turn += 1.1;
    for (let b = 0; b < n; b++) {
      const a = turn + (b + .5 * random()) / n * TAU, l = girth(y) * (.86 + .24 * random()), rise = mix(-.20, .75, t ** 1.4) + .1 * random(), lift = .26, c = Math.cos(a), s = Math.sin(a);
      const at = (k: number): [number, number, number] => [c * l * k, y + l * (rise * k + lift * k * k), s * l * k];
      kit.add(bark, tube([at(0), at(.35), at(.7), at(1)], .16 + .016 * l, 5, 4), {}, 0x35261a, free);
      const steps = Math.max(2, Math.round(l / (phone ? 3.6 : 2.7)));
      for (let k = 1; k <= steps; k++) {
        const u = (k - .3 * random()) / steps, p = at(u), up = rise + 2 * lift * u, size = mix(6.6, 4.4, u) * Math.min(1, .45 + l / 22);
        for (const side of k === steps ? [0] : [-1, 1]) {
          const out = side * (.80 + .25 * random());
          sprig(p[0], p[1], p[2], c * .75 - s * out, up * .75 - .05 + .10 * random(), s * .75 + c * out, size, u);
        }
      }
      tips.push(at(.93));
    }
  }
  sprig(0, TOP - 5, 0, .02, 1, 0, 7, 1);
  const needles = twig(phone ? 26 : 40), green = new T.MeshStandardMaterial({roughness: .62, side: T.DoubleSide});
  const lit = {value: new Float32Array(12)};
  patch(green, 'fir', {lit}, [['common', 'varying vec3 vAt;varying float vTip;'], ['begin_vertex', 'vAt=(instanceMatrix*vec4(transformed,1.)).xyz;vTip=position.x;']], [
    ['common', noiseGlsl + 'varying vec3 vAt;varying float vTip;uniform float lit[12];'],
    ['=normal_fragment_begin', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;'],
    ['color_fragment', 'diffuseColor.rgb*=.55+.75*vTip;'],
    ['aomap_fragment', /* glsl */`
      float k=(vAt.y-${FOOT.toFixed(1)})/${(TOP - FOOT).toFixed(1)};float cone=${WIDE.toFixed(1)}*pow(max(0.,1.-k),.92);
      float depth_=clamp(length(vAt.xz)/max(cone,1.),0.,1.);reflectedLight.indirectDiffuse*=.18+.82*depth_*depth_;reflectedLight.directDiffuse*=.4+.6*depth_;
      // The needles round each lamp take its light.
      float turn=(vAt.y-${FOOT.toFixed(1)})/${PITCH.toFixed(1)}-atan(vAt.z,vAt.x)/6.28318;float off=(fract(turn+.5)-.5)*${PITCH.toFixed(1)};
      int s=int(clamp(k*12.,0.,11.));float near_=exp(-off*off*.22)*(.35+.9*noise2(vec2(turn*37.,3.)))*smoothstep(.45,1.,depth_);
      totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.60,.26)*lit[s]*(3.6*near_+.35*depth_);`],
  ]);
  const boughs = new T.InstancedMesh(needles, green, seats.length);
  const order = seats.map((_, i) => i).sort((a, b) => noise(a * 7.3, 3) - noise(b * 7.3, 3));
  order.forEach((from, i) => { boughs.setMatrixAt(i, seats[from]!); boughs.setColorAt(i, tones[from]!); });
  boughs.computeBoundingSphere(); boughs.receiveShadow = !phone;
  group.add(boughs);

  // Glass balls at the ends of the boughs.
  const glass = new T.MeshPhysicalMaterial({metalness: .85, roughness: .13, clearcoat: 1, clearcoatRoughness: .05}), hung = tips.filter((_, i) => i % 4 === 1), balls = new T.InstancedMesh(new T.SphereGeometry(1, 24, 16), glass, hung.length);
  hung.forEach(([x, y, z], i) => { const r = mix(2.1, 1.2, (y - FOOT) / 100); balls.setMatrixAt(i, matrix({x, y: y - r - .5, z, s: r})); balls.setColorAt(i, tone.set([0xa82218, 0xd59a3a, 0x24606c, 0xc8c2b8, 0x7d1c2e][i % 5]!)); });
  group.add(balls);

  // Lamps on a wire that winds up from the foot --------------------------------------------------
  const lamps: {p: T.Vector3; string: number; color: T.Color; beat: number}[] = [], wire: [number, number, number][] = [];
  for (let y = FOOT, k = 0; y < TOP - 4; k++) {
    const r = girth(y) * .97 + .5, a = (y - FOOT) / PITCH * TAU, sag = .5 * Math.sin(k * 2.1), p: [number, number, number] = [Math.cos(a) * r, y + sag, Math.sin(a) * r];
    wire.push(p);
    lamps.push({p: new T.Vector3(p[0] * 1.03, p[1] + .55, p[2] * 1.03), string: Math.min(11, Math.floor((y - FOOT) / (TOP - FOOT) * 12)), color: palette[(k * 4 + (k >> 3)) % palette.length]!, beat: random() * 9});
    const round = TAU * r;
    y += 3.9 * PITCH / Math.hypot(PITCH, round);
  }
  kit.add(finish(new T.MeshStandardMaterial({vertexColors: true, roughness: .7}), {}), tube(wire, .085, wire.length * 2, 4), {}, 0x10251a, free);
  const bulbs = new T.InstancedMesh(new T.SphereGeometry(.44, 12, 9).scale(1, 1.45, 1), new T.MeshBasicMaterial(), lamps.length);
  lamps.forEach((l, i) => { bulbs.setMatrixAt(i, basis.makeTranslation(l.p)); bulbs.setColorAt(i, tone.setScalar(.02)); });
  bulbs.frustumCulled = false;
  group.add(bulbs);
  const crown = new T.Mesh(starry(5.2, 1.5), new T.MeshPhysicalMaterial({color: 0xe8b45a, metalness: .6, roughness: .25, emissive: 0xff9c30, emissiveIntensity: 0}));
  crown.position.set(0, TOP + 4, 0); crown.rotation.y = -2.2;
  group.add(crown);

  village(kit, random);
  kit.build(group);
  group.add(lawn());
  const train = railway(group);
  const near = new T.PointLight(0xffa552, 0, 130, 1.5), high = new T.PointLight(0xffb060, 0, 160, 1.5);
  near.position.set(-26, 17, 20); high.position.set(-30, 52, 12);
  group.add(near, high);

  const glow = lit.value, flare = new Float32Array(12);
  let star = 0;
  return {group, see(eye) { boughs.count = Math.round(seats.length * clamp(75 / Math.hypot(eye.x - tree.x, eye.z - tree.z), .45, 1)); }, live(time, dt, found, bar) {
    let sum = 0;
    for (let i = 0; i < 12; i++) {
      const wanted = found[i] ? 1 : 0;
      if (wanted && glow[i]! < .01) flare[i] = 1.5;
      if (i === bar && wanted && flare[i]! < .2) flare[i] = 1.2;
      flare[i]! *= Math.exp(-dt * 1.5);
      glow[i]! += (wanted * (1 + flare[i]!) - glow[i]!) * (1 - Math.exp(-dt * 7));
      sum += glow[i]! / 12;
    }
    lamps.forEach((l, i) => {
      const g = glow[l.string]! * (.80 + .20 * Math.sin(time * 1.3 + l.beat * 5));
      tone.copy(l.color).multiplyScalar(.030 + 7.5 * g);
      bulbs.setColorAt(i, tone);
    });
    bulbs.instanceColor!.needsUpdate = true;
    near.intensity = 330 * sum; high.intensity = 620 * sum;
    star += ((bar >= 12 && found.every(Boolean) ? 1 : 0) - star) * (1 - Math.exp(-dt * 2.2));
    crown.material.emissiveIntensity = star * 7;
    train(time, dt, bar >= 0);
  }};
}

/** A twig of unit length with needles all round. */
function twig(count: number) {
  const position: number[] = [], normal: number[] = [], index: number[] = [], a = new T.Vector3(), side = new T.Vector3(), up = new T.Vector3(), n = new T.Vector3();
  for (let i = 0; i < count; i++) {
    const t = .04 + .94 * i / (count - 1), turn = i * 2.4, l = .25 * (1 - .55 * t) * (.85 + .3 * noise(i * 3.7, 1)), spread = Math.sin(turn);
    a.set(.62 + .5 * t, .34 * Math.cos(turn) + .12, spread).normalize(); side.crossVectors(a, up.set(0, 1, 0)).normalize(); n.crossVectors(side, a).normalize();
    const w = .0125, b = position.length / 3, push = (k: number, s: number) => { position.push(t * .94 + a.x * l * k + side.x * s, a.y * l * k + side.y * s, a.z * l * k + side.z * s); normal.push(n.x + a.x * .3, n.y + .35, n.z + a.z * .5); };
    push(0, 0); push(.35, -w); push(.35, w); push(1, 0);
    index.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
  }
  // The twig itself, as three thin sides.
  const b = position.length / 3;
  for (const [x, r] of [[0, .012], [1, .004]] as const) for (let i = 0; i < 3; i++) { const q = i * TAU / 3; position.push(x, Math.cos(q) * r, Math.sin(q) * r); normal.push(0, Math.cos(q), Math.sin(q)); }
  for (let i = 0; i < 3; i++) { const j = (i + 1) % 3; index.push(b + i, b + j, b + 3 + i, b + j, b + 3 + j, b + 3 + i); }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(position, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(normal, 3)); g.setIndex(index);
  return g;
}
function starry(r: number, h: number) {
  const s = new T.Shape();
  for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * TAU / 10, l = i % 2 ? r * .46 : r; if (i) s.lineTo(Math.cos(a) * l, Math.sin(a) * l); else s.moveTo(Math.cos(a) * l, Math.sin(a) * l); }
  s.closePath();
  return extrude(s, h, h * .42, 2, 1).center();
}

/** Cotton wool for snow. */
function lawn() {
  const g = new T.RingGeometry(0, tree.fence + .5, 90, 34).rotateX(-Math.PI / 2), p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z), flat = smooth(2.6, 1.3, Math.abs(r - tree.rail));
    p.setY(i, mix(.35 + 1.5 * noise(x * .16 + 4, z * .16) + .5 * noise(x * .6, z * .6), .28, flat) * smooth(tree.fence + .4, tree.fence - 1.2, r) + .03);
  }
  g.computeVertexNormals();
  const m = new T.Mesh(g, finish(new T.MeshStandardMaterial({color: 0xe9e6df, roughness: 1}), {scale: 2.4, bump: .12, speck: .08, cloud: .05}));
  m.receiveShadow = true;
  return m;
}

/** Paper houses with a light inside, and the fence round them all. */
function village(kit: Kit, random: () => number) {
  const card = finish(new T.MeshStandardMaterial({vertexColors: true, roughness: .92}), {scale: 2, cloud: .08, speck: .05}), sugar = finish(new T.MeshStandardMaterial({vertexColors: true, roughness: .9}), {scale: 4, speck: .15, bump: .06}), pane = new T.MeshBasicMaterial({color: new T.Color(3.4, 1.75, .62)});
  const house = (a: number, r: number, w: number, d: number, h: number, wall: number, roof: number, tower = false) => {
    const root = matrix({x: Math.cos(a) * r, y: .5, z: Math.sin(a) * r, ry: -a + Math.PI / 2 + (random() - .5) * .5}), put = (m: T.Material, g: T.BufferGeometry, p: Parameters<typeof matrix>[0], c: number) => kit.add(m, g, root.clone().multiply(matrix(p)), c, .4);
    const gable = new T.Shape([[-w / 2, 0], [w / 2, 0], [w / 2, h], [0, h + w * .62], [-w / 2, h]].map(([x, y]) => new T.Vector2(x, y)));
    put(card, extrude(gable, d, .06, 1, 1), {z: -d / 2}, wall);
    const slope = Math.hypot(w / 2, w * .62) + .9, tilt = Math.atan2(w * .62, w / 2);
    for (const s of [-1, 1]) { put(card, box(slope, .22, d + 1, .08, 2), {x: s * w * .29, y: h + w * .29, rz: -s * tilt}, roof); put(sugar, warp(box(slope * .96, .5, d + .9, .24, 4), .1, .9, s), {x: s * w * .30, y: h + w * .29 + .34, rz: -s * tilt}, 0xf1eee8); }
    for (const s of [-1, 1]) { put(pane, box(w * .20, h * .30, .1, .03, 1), {x: s * w * .24, y: h * .58, z: d / 2 + .03}, 0xffffff); put(pane, box(.1, h * .30, d * .2, .03, 1), {x: s * (w / 2 + .03), y: h * .55, z: 0}, 0xffffff); }
    put(card, box(w * .24, h * .52, .16, .05, 1), {y: h * .26, z: d / 2 + .04}, 0x5c2a1a);
    put(pane, new T.CylinderGeometry(w * .09, w * .09, .1, 16).rotateX(Math.PI / 2), {y: h + w * .2, z: d / 2 + .03}, 0xffffff);
    if (tower) { put(card, box(w * .42, h * 1.7, w * .42, .06, 1), {y: h * .85, z: d / 2 - w * .1}, wall); put(card, new T.ConeGeometry(w * .36, w * .9, 4).rotateY(Math.PI / 4), {y: h * 1.7 + w * .45, z: d / 2 - w * .1}, roof); put(pane, box(w * .16, h * .24, w * .43, .03, 1), {y: h * 1.4, z: d / 2 - w * .1}, 0xffffff); }
  };
  // Towards the room, that is towards -x and +z.
  house(1.32, 12.4, 5.4, 5.0, 4.0, 0xd8b98a, 0x7a2a20); house(1.98, 13.0, 4.6, 5.4, 3.4, 0x9fb7b0, 0x33454f); house(2.62, 12.2, 5.8, 5.2, 4.6, 0xe6d8bd, 0x54622f, true);
  house(3.24, 13.2, 4.8, 4.8, 3.5, 0xc98f7a, 0x4a2a22); house(.62, 12.8, 5.0, 5.2, 3.8, 0xd9c08e, 0x2f4a55); house(2.3, 6.6, 5.2, 5.0, 5.4, 0xb9c4b2, 0x6d2a24); house(3.9, 12.5, 5, 5, 4, 0xe0cba4, 0x3b4a30);
  // Bottle-brush trees.
  const brush = finish(new T.MeshStandardMaterial({vertexColors: true, roughness: 1}), {scale: 5, speck: .4, bump: .2});
  for (const [a, r, s] of [[1.66, 11, 1], [2.3, 14.4, .8], [2.94, 14.2, 1.1], [1.0, 14.6, .9], [2.74, 7.6, 1.5], [1.7, 7, 1.3], [3.56, 14.8, 1], [.3, 13.6, 1.2]] as const) for (let k = 0; k < 4; k++)
    kit.add(brush, warp(new T.ConeGeometry((1.7 - k * .36) * s, 1.9 * s, 20, 3), .12, 2.4, k + a), {x: Math.cos(a) * r, y: .8 + (1.2 + k * 1.05) * s, z: Math.sin(a) * r}, k > 2 ? 0xd9e0d2 : 0x3f6a4c, free);
  // The fence.
  const paint = finish(new T.MeshStandardMaterial({vertexColors: true, roughness: .6}), {scale: 2, cloud: .08}), count = 92, white = 0xe7dfce;
  const slat = new T.Shape([[-.46, 0], [.46, 0], [.46, 2.5], [0, 3.1], [-.46, 2.5]].map(([x, y]) => new T.Vector2(x, y))), g = extrude(slat, .26, .05, 1, 1);
  for (let i = 0; i < count; i++) { const a = i / count * TAU; kit.add(paint, g, {x: Math.cos(a) * tree.fence, y: .04, z: Math.sin(a) * tree.fence, ry: Math.PI / 2 - a, rz: (random() - .5) * .04}, white, 0); }
  for (const y of [.9, 1.95]) kit.add(paint, new T.TorusGeometry(tree.fence - .16, .17, 6, 120).rotateX(Math.PI / 2), {y}, white, 0);
}
const free = -Infinity;

/** The rails, the train on them and the station in front. Returns what moves it. */
function railway(group: T.Group) {
  const kit = new Kit(), R = tree.rail;
  const steel = new T.MeshStandardMaterial({vertexColors: true, metalness: .9, roughness: .3}), wood = finish(new T.MeshStandardMaterial({vertexColors: true, roughness: .8}), {scale: 1.6, cloud: .2, speck: .15});
  const lacquer = new T.MeshPhysicalMaterial({vertexColors: true, roughness: .34, clearcoat: .9, clearcoatRoughness: .12}), brass = new T.MeshStandardMaterial({vertexColors: true, metalness: .95, roughness: .24}), pane = new T.MeshBasicMaterial({color: new T.Color(4, 2.2, .85)});
  for (const s of [-1, 1]) kit.add(steel, new T.TorusGeometry(R + s * 1.12, .13, 6, 160).rotateX(Math.PI / 2), {y: .74}, 0xb9b2a6, free);
  for (let i = 0; i < 76; i++) { const a = i / 76 * TAU; kit.add(wood, box(3.5, .26, .62, .06, 1), {x: Math.cos(a) * R, y: .48, z: Math.sin(a) * R, ry: -a}, 0x4b3020, free); }

  // The station: boards with a white edge, a lamp, a clock and a name.
  const at = (x: number, z: number) => ({x: x - tree.x, z: z - tree.z}), planks = 11;
  for (let i = 0; i < planks; i++) kit.add(wood, box(platform.hw * 2 / planks - .06, platform.top, platform.hd * 2, .09, 2), {...at(platform.x - platform.hw + (i + .5) * platform.hw * 2 / planks, platform.z), y: platform.top / 2}, [0x8a6238, 0x7d5731, 0x956c40][i % 3]!, 0);
  kit.add(lacquer, box(platform.hw * 2 + .1, platform.top * .9, .5, .08, 2), {...at(platform.x, platform.z - platform.hd + .2), y: platform.top * .55}, 0xe7dfce, 0);
  const edge = Math.sqrt(tree.fence ** 2 - (platform.x - tree.x) ** 2) + tree.z + .2;
  for (const [x, h] of [[-8.6, 13.5], [8.2, 13.5]] as const) {
    const o = at(platform.x + x, tree.z + Math.sqrt(tree.fence ** 2 - (platform.x + x - tree.x) ** 2) + .5);
    kit.add(lacquer, lathe([[0, 0], [.9, 0], [.9, .5], [.42, 1.1], [.26, 2], [.24, h - 2.2], [.5, h - 2], [.3, h - 1.7], [0, h - 1.7]], 18), o, 0x1f3a34, 0);
    kit.add(lacquer, new T.ConeGeometry(1.25, .9, 6), {...o, y: h + 1.25}, 0x1f3a34, free);
    kit.add(pane, new T.CylinderGeometry(.85, .55, 1.9, 6), {...o, y: h - .3}, 0xffffff, free);
  }
  // The name hangs from a beam between the two lamps.
  const o = at(platform.x - .2, edge);
  kit.add(lacquer, tube([[o.x - 8.4, 10.4, o.z - .35], [o.x - 4, 11.9, o.z + .35], [o.x, 12.4, o.z + .6], [o.x + 4, 11.9, o.z + .1], [o.x + 8.4, 10.4, o.z - 1.7]], .2, 40, 8), {}, 0x1f3a34, free);
  for (const s of [-1, 1]) kit.add(brass, new T.CylinderGeometry(.05, .05, 1.4, 6), {x: o.x + s * 3.4, y: 11.4, z: o.z + .3}, 0xd9a648, free);
  kit.build(group);
  const name = drawing(768, 192, (g, w, h) => {
    g.fillStyle = '#1f3a34'; g.fillRect(0, 0, w, h); g.strokeStyle = '#e9ddc0'; g.lineWidth = 7; g.strokeRect(14, 14, w - 28, h - 28);
    g.fillStyle = '#f1e6cb'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '600 86px Georgia, serif'; g.fillText('Small Hours', w / 2, h / 2 + 5);
  });
  const plain = new T.MeshStandardMaterial({color: 0x1f3a34, roughness: .5}), printed = new T.MeshStandardMaterial({map: name, roughness: .5, emissive: 0xffffff, emissiveMap: name, emissiveIntensity: .22});
  const board = new T.Mesh(new T.BoxGeometry(9.2, 2.3, .34), [plain, plain, plain, plain, printed, plain]);
  board.position.set(o.x, 9.7, o.z + .3); board.castShadow = true;
  group.add(board);

  // The train ----------------------------------------------------------------------------------
  const wheels: {car: number; x: number; z: number; r: number}[] = [], cars: T.Group[] = [];
  const under = (length: number, rs: readonly (readonly [number, number])[]) => { for (const [x, r] of rs) for (const s of [-1, 1]) wheels.push({car: cars.length, x, z: s * 1.12, r}); kit.add(steel, box(length, .3, 1.5, .08, 1), {y: 1.35}, 0x2c2a2a, free); for (const s of [-1, 1]) kit.add(brass, new T.CylinderGeometry(.09, .09, .7, 8).rotateZ(Math.PI / 2), {x: s * (length / 2 + .3), y: 1.35}, 0x8a7a5a, free); };
  const finishCar = () => { const c = new T.Group(); kit.build(c); cars.push(c); group.add(c); };
  const RED = 0x9c2018, GREEN = 0x1d4a3c, CREAM = 0xe6d6ae, GOLD = 0xd9a648;
  // The engine.
  under(8.2, [[-2.4, 1.05], [-.2, 1.05], [2.5, .62]]);
  kit.add(lacquer, new T.CylinderGeometry(1.28, 1.28, 5.2, 32).rotateZ(Math.PI / 2), {x: .9, y: 3.0}, GREEN, free);
  for (const x of [-.9, .8, 2.5]) kit.add(brass, new T.TorusGeometry(1.30, .07, 8, 32).rotateY(Math.PI / 2), {x, y: 3.0}, GOLD, free);
  kit.add(steel, new T.CylinderGeometry(1.36, 1.36, .5, 32).rotateZ(Math.PI / 2), {x: 3.6, y: 3.0}, 0x2b2a2c, free);
  kit.add(brass, new T.SphereGeometry(.42, 16, 10).scale(.5, 1, 1), {x: 3.9, y: 3.0}, GOLD, free);
  kit.add(steel, lathe([[0, 0], [.42, 0], [.40, 1.2], [.78, 1.9], [.80, 2.15], [.55, 2.15], [.4, 1.4], [0, 1.4]], 24), {x: 2.7, y: 4.1}, 0x2b2a2c, free);
  kit.add(brass, lathe([[0, 0], [.62, 0], [.62, .5], [.45, .95], [0, 1.1]], 24), {x: .9, y: 4.15}, GOLD, free);
  kit.add(lacquer, box(2.6, 1.9, 2.9, .14), {x: -2.6, y: 2.4}, GREEN, free); kit.add(lacquer, box(2.4, 1.6, .2, .06), {x: -2.6, y: 4.1, z: 1.3}, GREEN, free); kit.add(lacquer, box(2.4, 1.6, .2, .06), {x: -2.6, y: 4.1, z: -1.3}, GREEN, free);
  kit.add(lacquer, box(.2, 1.6, 2.6, .06), {x: -1.5, y: 4.1}, GREEN, free); kit.add(lacquer, box(3.3, .28, 3.4, .13), {x: -2.7, y: 5.05}, RED, free);
  for (const s of [-1, 1]) { kit.add(pane, box(1.1, .8, .1, .04, 1), {x: -2.6, y: 4.2, z: s * 1.41}, 0xffffff, free); kit.add(lacquer, box(5.4, .22, .7, .08), {x: 1, y: 2.1, z: s * 1.35}, RED, free); }
  kit.add(steel, box(1.1, .95, 2.4, .1).applyMatrix4(new T.Matrix4().makeShear(0, 0, -.6, 0, 0, 0)), {x: 4.6, y: 1.0}, 0x3a3432, free);
  kit.add(brass, new T.CylinderGeometry(.5, .42, .6, 18).rotateZ(-Math.PI / 2), {x: 3.7, y: 4.65}, GOLD, free); kit.add(pane, new T.SphereGeometry(.40, 14, 10).scale(.4, 1, 1), {x: 4.0, y: 4.65}, 0xffffff, free);
  finishCar();
  // Its coal, and three carriages.
  under(4.6, [[-1.4, .62], [1.4, .62]]);
  kit.add(lacquer, box(4.6, 1.9, 2.7, .16), {y: 2.4}, GREEN, free); kit.add(brass, box(4.64, .12, 2.74, .05, 1), {y: 3.1}, GOLD, free);
  for (let i = 0; i < 26; i++) kit.add(steel, new T.IcosahedronGeometry(.34 + .2 * noise(i, 2), 0), {x: (noise(i, 5) - .5) * 4.6, y: 3.45 + .4 * noise(i, 9), z: (noise(i, 7) - .5) * 2.8, rx: i, ry: i * 2}, 0x191818, free);
  finishCar();
  for (const [body, roof] of [[RED, CREAM], [CREAM, GREEN], [RED, 0x3a2a22]] as const) {
    under(7.4, [[-2.3, .62], [2.3, .62]]);
    kit.add(lacquer, box(7.2, 2.0, 2.8, .2), {y: 2.6}, body, free); kit.add(lacquer, box(7.0, 1.2, 2.6, .1), {y: 4.0}, body, free); kit.add(brass, box(7.24, .12, 2.84, .05, 1), {y: 3.3}, GOLD, free);
    const arc = new T.Shape(); arc.moveTo(-1.62, 0); arc.lineTo(1.62, 0); arc.lineTo(1.62, .16); arc.quadraticCurveTo(.9, .98, 0, .98); arc.quadraticCurveTo(-.9, .98, -1.62, .16); arc.closePath();
    kit.add(lacquer, extrude(arc, 7.8, .06, 2, 10), {x: -3.9, y: 4.5, ry: Math.PI / 2}, roof, free);
    kit.add(lacquer, box(3.4, .34, .7, .1), {y: 5.5}, roof, free);
    for (let i = -2; i <= 2; i++) for (const s of [-1, 1]) kit.add(pane, box(.86, .82, .08, .04, 1), {x: i * 1.32, y: 3.95, z: s * 1.31}, 0xffffff, free);
    finishCar();
  }
  const wheel = new T.InstancedMesh(rim(), new T.MeshStandardMaterial({vertexColors: true, metalness: .6, roughness: .4}), wheels.length);
  wheel.castShadow = true; wheel.frustumCulled = false; group.add(wheel);

  // Steam.
  const puffs = 26, cloud = new T.InstancedMesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: 'attribute float fade;varying vec2 v;varying float f;void main(){v=uv*2.-1.;f=fade;vec4 c=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);c.xy+=position.xy*length(instanceMatrix[0].xyz);gl_Position=projectionMatrix*c;}',
    fragmentShader: 'varying vec2 v;varying float f;void main(){float a=exp(-dot(v,v)*2.6)-.075;if(a<=0.)discard;gl_FragColor=vec4(vec3(.62,.50,.40)*(.7+.4*v.y),a*f);}',
  }), puffs), fade = new T.InstancedBufferAttribute(new Float32Array(puffs), 1), lives = Array.from({length: puffs}, () => ({age: 9, p: new T.Vector3()}));
  cloud.geometry.setAttribute('fade', fade); cloud.frustumCulled = false; cloud.renderOrder = 3; group.add(cloud);

  const offsets = [0, 7.6, 14.8, 23.4, 32.0], home = Math.atan2(platform.z - tree.z, platform.x - tree.x) + .52, m = new T.Matrix4(), q = new T.Matrix4();
  let way = 0, speed = 0, next = 0, slot = 0;
  return (time: number, dt: number, running: boolean) => {
    speed += ((running ? 15 : 0) - speed) * (1 - Math.exp(-dt * (running ? .45 : 1.6)));
    if (!running && speed < .05) { speed = 0; way = 0; }
    way += speed * dt;
    cars.forEach((c, i) => { const a = home + (way - offsets[i]!) / R; c.position.set(Math.cos(a) * R, .16 + .015 * Math.sin(time * 19 + i) * Math.min(1, speed), Math.sin(a) * R); c.rotation.y = Math.atan2(-Math.cos(a), -Math.sin(a)); c.updateMatrix(); });
    wheels.forEach((w, i) => { q.makeRotationZ(-way / w.r).scale(X3.setScalar(w.r)); m.makeTranslation(w.x, w.r + .16, w.z).multiply(q).premultiply(cars[w.car]!.matrix); wheel.setMatrixAt(i, m); });
    wheel.instanceMatrix.needsUpdate = true;
    next -= dt * clamp(speed, 0, 15);
    if (speed > .4 && next < 0) { next = 3.4; const l = lives[slot = (slot + 1) % puffs]!; l.age = 0; l.p.set(2.7, 6.2, 0).applyMatrix4(cars[0]!.matrix); }
    lives.forEach((l, i) => { l.age += dt; l.p.y += dt * 3.4 * Math.exp(-l.age * .7); const k = clamp(l.age / 3, 0, 1), s = .6 + 2.8 * Math.sqrt(k); cloud.setMatrixAt(i, m.makeScale(s, s, s).setPosition(l.p)); fade.setX(i, k < 1 ? .55 * (1 - k) ** 1.6 * smooth(0, .06, k) : 0); });
    cloud.instanceMatrix.needsUpdate = fade.needsUpdate = true;
  };
}
const X3 = new T.Vector3();
/** A spoked wheel of radius one, its axle along z. */
function rim() {
  const kit = new Kit(), m = new T.MeshBasicMaterial(), hold = new T.Group();
  kit.add(m, new T.TorusGeometry(.86, .14, 8, 28), {}, 0x7c1a14, free); kit.add(m, new T.CylinderGeometry(.24, .24, .3, 14).rotateX(Math.PI / 2), {}, 0xd9a648, free);
  for (let i = 0; i < 4; i++) kit.add(m, box(1.7, .12, .12, .04, 1), {rz: i * Math.PI / 4}, 0x7c1a14, free);
  kit.build(hold);
  return (hold.children[0] as T.Mesh).geometry;
}
