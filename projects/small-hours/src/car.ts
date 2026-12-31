// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// A clockwork racer of pressed tin with a peg doll at the wheel. Our own design.
import * as T from 'three';
import {Kit, drawing, extrude, finish, lathe, matrix, tube} from './kit';
import {AXLE, RADIUS, TRACK, type Ride} from './drive';
import {clamp, mix} from './place';
import type {Winding} from './winding';

const TAU = Math.PI * 2;
// Along the body: half its width, its belly and its back.
const ribs: readonly (readonly [x: number, w: number, lo: number, hi: number])[] = [
  [-2.62, .05, .86, .96], [-2.42, .22, .68, 1.14], [-2.05, .43, .53, 1.33], [-1.5, .63, .44, 1.49], [-.9, .77, .39, 1.57],
  [-.3, .82, .37, 1.56], [.3, .80, .37, 1.47], [.9, .71, .38, 1.36], [1.5, .61, .40, 1.27], [2.0, .53, .43, 1.19], [2.16, .50, .45, 1.16],
];
function rib(x: number) {
  let i = 0;
  while (i < ribs.length - 2 && ribs[i + 1]![0] < x) i++;
  const at = (k: number) => ribs[clamp(k, 0, ribs.length - 1)]!, a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2);
  const t = clamp((x - b[0]) / (c[0] - b[0]), 0, 1), t2 = t * t, t3 = t2 * t;
  const f = (k: 1 | 2 | 3) => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t2 + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t3);
  return {w: f(1), lo: f(2), hi: f(3)};
}
/** Height of the back of the body beside its middle. */
const back = (x: number, z = 0) => {
  const {w, lo, hi} = rib(x), mid = (lo + hi) / 2;
  return mid + (hi - mid) * Math.max(0, 1 - Math.abs(z / w) ** 2.7) ** (1 / 2.7);
};
/** A round plate pressed to the shape of the back. The profile runs outwards, each height above the tin. */
function plate(x0: number, profile: readonly (readonly [r: number, h: number])[], sides = 48) {
  const position: number[] = [], index: number[] = [], n = profile.length;
  for (let j = 0; j <= sides; j++) for (const [r, h] of profile) {
    const a = TAU * j / sides, x = x0 + r * Math.cos(a), z = r * Math.sin(a);
    position.push(x, back(x, z) + h, z);
  }
  for (let j = 0; j < sides; j++) for (let i = 0; i < n - 1; i++) {
    const k = j * n + i;
    index.push(k, k + n, k + 1, k + 1, k + n, k + n + 1);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(position, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  // The first and the last ray are one, so their light has to agree.
  const normal = g.getAttribute('normal');
  for (let i = 0; i < n; i++) {
    const k = sides * n + i;
    tmp.set(normal.getX(i) + normal.getX(k), normal.getY(i) + normal.getY(k), normal.getZ(i) + normal.getZ(k)).normalize();
    normal.setXYZ(i, tmp.x, tmp.y, tmp.z); normal.setXYZ(k, tmp.x, tmp.y, tmp.z);
  }
  return g;
}
function hull() {
  const rows = 64, sides = 56, position: number[] = [], uv: number[] = [], index: number[] = [];
  for (let i = 0; i <= rows; i++) {
    const u = i / rows, x = -2.62 + 4.78 * u, {w, lo, hi} = rib(x), mid = (lo + hi) / 2, h = (hi - lo) / 2;
    for (let j = 0; j <= sides; j++) {
      const v = j / sides, a = TAU * (v - .25), c = Math.cos(a), s = Math.sin(a), n = 2 / 2.7;
      position.push(x, mid + h * Math.sign(s) * Math.abs(s) ** n, w * Math.sign(c) * Math.abs(c) ** n);
      uv.push(u, v);
      if (i && j) {
        const k = i * (sides + 1) + j;
        index.push(k - sides - 2, k - 1, k, k - sides - 2, k, k - sides - 1);
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** The printed tin. Across the picture runs the length, up it the way round from belly to back. */
const livery = () => drawing(2048, 1024, (g, w, h) => {
  const X = (x: number) => (x + 2.62) / 4.78 * w, Y = (v: number) => h * (1 - v);
  g.fillStyle = '#b3261b'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#8f1a13'; g.fillRect(0, Y(.10), w, h); g.fillRect(0, 0, w, Y(.90));
  // Cream over the spine, narrowing to the tail.
  g.fillStyle = '#f0dfb8';
  g.beginPath(); g.moveTo(0, Y(.5)); g.lineTo(X(-1.6), Y(.445)); g.lineTo(w, Y(.452)); g.lineTo(w, Y(.548)); g.lineTo(X(-1.6), Y(.555)); g.fill();
  g.strokeStyle = '#d9a441'; g.lineWidth = 5;
  for (const s of [-1, 1]) { g.beginPath(); g.moveTo(X(-2.5), Y(.5 + s * .02)); g.lineTo(X(-1.6), Y(.5 + s * .066)); g.lineTo(w, Y(.5 + s * .059)); g.stroke(); }
  for (const side of [0, 1]) {
    const flip = (v: number) => side ? 1 - v : v;
    g.lineWidth = 5; g.strokeStyle = '#d9a441';
    g.beginPath(); g.moveTo(X(-2.2), Y(flip(.205))); g.lineTo(w, Y(flip(.185))); g.stroke();
    g.fillStyle = '#f0dfb8';
    g.beginPath(); g.moveTo(X(-2.4), Y(flip(.235))); g.lineTo(X(2.16), Y(flip(.205))); g.lineTo(X(2.16), Y(flip(.245))); g.lineTo(X(-2.4), Y(flip(.25))); g.fill();
    // The number in its round.
    g.save(); g.translate(X(-1.35), Y(flip(.285))); if (side) g.rotate(Math.PI);
    g.scale(1, 1.02);
    g.fillStyle = '#f0dfb8'; g.beginPath(); g.arc(0, 0, 122, 0, TAU); g.fill();
    g.strokeStyle = '#d9a441'; g.lineWidth = 9; g.beginPath(); g.arc(0, 0, 106, 0, TAU); g.stroke();
    g.fillStyle = '#26303c'; g.font = 'bold 184px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('3', 0, 8);
    g.restore();
    // Louvres of the bonnet, and rivets.
    for (let i = 0; i < 7; i++) {
      const x = X(.75 + i * .15);
      g.fillStyle = '#5e0f0b'; g.fillRect(x, Y(flip(.355)) - (side ? 78 : 0), 13, 78);
      g.fillStyle = '#d9553f'; g.fillRect(x + 13, Y(flip(.355)) - (side ? 78 : 0), 5, 78);
    }
    g.fillStyle = 'rgba(60,10,6,.55)';
    for (let i = 0; i < 26; i++) { g.beginPath(); g.arc(X(-2.2 + i * .17), Y(flip(.125)), 5, 0, TAU); g.fill(); }
  }
  // It has been played with: rubbed corners and a hundred small scratches.
  let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 150; i++) {
    g.strokeStyle = r() > .4 ? 'rgba(236,220,190,.34)' : 'rgba(40,16,12,.35)'; g.lineWidth = .8 + r() * 1.5;
    const x = r() * w, y = r() * h, a = r() * 7, l = 8 + r() * 46;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
});

/** A strip of wool that trails behind the driver. */
class Scarf {
  readonly mesh: T.Mesh;
  private readonly points = Array.from({length: 10}, () => new T.Vector3());
  private readonly old = Array.from({length: 10}, () => new T.Vector3());
  private started = false;
  constructor(map: T.Texture) {
    const g = new T.PlaneGeometry(1, 1, 9, 1);
    this.mesh = new T.Mesh(g, new T.MeshStandardMaterial({map, side: T.DoubleSide, roughness: .95}));
    this.mesh.castShadow = true;
    this.mesh.frustumCulled = false;
  }
  update(anchor: T.Vector3, side: T.Vector3, speed: number, time: number, dt: number) {
    const {points, old} = this;
    if (!this.started || points[0]!.distanceTo(anchor) > 6) {
      points.forEach((p, i) => { p.copy(anchor).addScaledVector(side, 0); p.y -= i * .2; old[i]!.copy(p); });
      this.started = true;
    }
    const drag = Math.exp(-dt * 5.5), flutter = Math.min(1, Math.abs(speed) / 14);
    points.forEach((p, i) => {
      if (!i) return void p.copy(anchor);
      tmp.copy(p).sub(old[i]!).multiplyScalar(drag);
      old[i]!.copy(p);
      p.add(tmp);
      p.y -= 26 * dt * dt * (1 - .74 * flutter) * 4;
      p.addScaledVector(side, Math.sin(time * 15 - i * 1.05) * flutter * i * .0035);
      p.y += Math.cos(time * 12.3 - i * .9) * flutter * i * .003;
    });
    for (let n = 0; n < 4; n++) for (let i = 1; i < points.length; i++) {
      const a = points[i - 1]!, b = points[i]!, d = tmp.copy(b).sub(a), l = d.length() || 1, fix = (l - .2) / l;
      if (i === 1) b.addScaledVector(d, -fix); else { a.addScaledVector(d, fix / 2); b.addScaledVector(d, -fix / 2); }
    }
    const p = this.mesh.geometry.getAttribute('position');
    points.forEach((q, i) => {
      p.setXYZ(i, q.x - side.x * .02, q.y + .15, q.z - side.z * .02);
      p.setXYZ(i + 10, q.x + side.x * .05, q.y - .15, q.z + side.z * .05);
    });
    p.needsUpdate = true;
    this.mesh.geometry.computeVertexNormals();
  }
}
const tmp = new T.Vector3(), side = new T.Vector3(), neck = new T.Vector3();

export class Car {
  readonly group = new T.Group();
  readonly scarf: Scarf;
  readonly beam: T.SpotLight;
  /** One on each side, tied on with twine, for rooms that are under water. */
  readonly corks = new T.Group();
  private readonly body = new T.Group();
  private readonly wheels: T.Group[] = [];
  private readonly key = new T.Group();
  private readonly doll = new T.Group();
  private readonly brake: T.MeshStandardMaterial;
  private readonly lens: T.MeshStandardMaterial;
  private readonly aim = new T.Object3D();
  // How the body answers: a spring each for nose, side and height.
  private nod = 0; private nodding = 0; private lean = 0; private leaning = 0; private heave = 0; private heaving = 0;
  private before = 0; private winding = 0; private turned = 0;
  /** What the hand on the key does, how bright the lamps are, and how far the driver looks round at it. */
  private hand: Pick<Winding, 'key' | 'torque' | 'spring'> = {key: 0, torque: 0, spring: 0}; private lamp = 1; private glance = 0;

  constructor() {
    const paint = new T.MeshPhysicalMaterial({map: livery(), roughness: .42, metalness: .15, clearcoat: .85, clearcoatRoughness: .16, vertexColors: true});
    const brass = finish(new T.MeshStandardMaterial({color: 0xd9a24a, metalness: 1, roughness: .27, vertexColors: true}), {scale: 1.4, cloud: .16, rough: .22});
    const steel = finish(new T.MeshStandardMaterial({color: 0x9c9a94, metalness: 1, roughness: .38, vertexColors: true}), {scale: 1.5, cloud: .15, rough: .15});
    const leather = finish(new T.MeshStandardMaterial({color: 0x3a1d12, roughness: .62, vertexColors: true}), {scale: 1.6, bump: .012, cloud: .2});
    const rubber = finish(new T.MeshStandardMaterial({color: 0x1d1b1a, roughness: .82, vertexColors: true}), {scale: 1.8, bump: .010, cloud: .15});
    const beech = finish(new T.MeshStandardMaterial({color: 0xffffff, roughness: .5, vertexColors: true}), {scale: 2, cloud: .06});
    this.lens = new T.MeshStandardMaterial({color: 0xfff0cf, emissive: 0xffc877, emissiveIntensity: 9, roughness: .2});
    this.brake = new T.MeshStandardMaterial({color: 0x5a0a06, emissive: 0xff2a12, emissiveIntensity: .4, roughness: .3});

    const kit = new Kit(), free = -Infinity;
    kit.add(paint, hull(), {}, 0xffffff, free);
    // Radiator with its bars.
    const nose = new T.CircleGeometry(1, 40);
    kit.add(steel, nose, {x: 2.17, y: .805, ry: Math.PI / 2, s: [.46, .33, 1]}, 0x33302c, free);
    kit.add(brass, new T.TorusGeometry(1, .09, 10, 48), matrix({x: 2.16, y: .805, ry: Math.PI / 2, s: [.485, .345, .6]}), 0xffffff, free);
    for (let i = -3; i <= 3; i++) kit.add(brass, new T.CylinderGeometry(.018, .018, .62 * Math.sqrt(1 - (i / 4) ** 2), 6), {x: 2.185, y: .805, z: i * .115}, 0xffffff, free);
    kit.add(brass, lathe([[0, .2], [.05, .19], [.06, .12], [.03, .09], [.07, .04], [.09, 0]], 20), {x: 2.02, y: back(2.02) - .02}, 0xffffff, free);
    // Axles, belly pan and the pipe along its side.
    for (const x of [AXLE, -AXLE]) kit.add(steel, new T.CylinderGeometry(.085, .085, TRACK * 2 - .2, 12), {x, y: RADIUS, rx: Math.PI / 2}, 0xffffff, free);
    for (const s of [-1, 1]) {
      kit.add(steel, tube([[AXLE + .1, RADIUS + .02, s * .78], [AXLE - .35, .78, s * .74], [AXLE - .8, .66, s * .70]], .05, 12, 6), {}, 0xffffff, free);
      kit.add(steel, tube([[-AXLE - .1, RADIUS + .02, s * .72], [-AXLE + .3, .80, s * .74], [-AXLE + .8, .66, s * .76]], .05, 12, 6), {}, 0xffffff, free);
    }
    kit.add(brass, tube([[1.15, .93, .69], [1.02, .84, .93], [.6, .74, .97], [-.6, .72, .98], [-1.0, .74, .95], [-2.15, .82, .74]], .085, 40, 10), {}, 0xffffff, free);
    kit.add(brass, lathe([[.085, 0], [.13, .05], [.14, .42], [.10, .46]], 16), {x: -1.95, y: .80, z: .785, rz: 1.51, ry: .17}, 0xffffff, free);
    for (let i = 0; i < 3; i++) kit.add(brass, tube([[1.45 - i * .2, .98, .60], [1.32 - i * .2, .96, .80], [1.12 - i * .2, .86, .90]], .055, 10, 8), {}, 0xffffff, free);
    // The cockpit: a dark hollow within a padded edge.
    const seat = new T.SphereGeometry(1, 32, 12, 0, TAU, Math.PI / 2, Math.PI / 2);
    kit.add(leather, new T.CircleGeometry(1, 40), {x: -.42, y: back(-.42, .42) + .015, rx: -Math.PI / 2, s: [.66, .54, 1]}, 0x2a1a12, free);
    kit.add(leather, seat, {x: -.42, y: back(-.42, .42) + .01, s: [.62, .02, .5]}, 0x120b08, free);
    kit.add(leather, new T.TorusGeometry(1, .10, 12, 56), matrix({x: -.42, y: back(-.42, .42) + .05, rx: Math.PI / 2, s: [.70, .57, .9]}), 0xffffff, free);
    // Steering wheel and windscreen.
    kit.add(steel, new T.TorusGeometry(.24, .028, 8, 28), {x: .02, y: 1.80, ry: Math.PI / 2, rz: 0, rx: 0}, 0x332620, free);
    kit.add(steel, tube([[.02, 1.80, 0], [.35, 1.46, 0]], .03, 4, 6), {}, 0xffffff, free);
    kit.add(brass, tube([[.36, 1.42, -.52], [.30, 1.70, -.44], [.26, 1.90, -.2], [.26, 1.90, .2], [.30, 1.70, .44], [.36, 1.42, .52]], .03, 30, 6), {}, 0xffffff, free);
    // Lamps.
    for (const s of [-1, 1]) {
      kit.add(brass, lathe([[0, -.26], [.10, -.24], [.20, -.12], [.245, .05], [.265, .08], [.24, .10]], 28), matrix({x: 1.92, y: 1.16, z: s * .60, rz: -Math.PI / 2}), 0xffffff, free);
      kit.add(steel, tube([[1.86, .92, s * .42], [1.88, 1.0, s * .56], [1.9, 1.08, s * .60]], .035, 8, 6), {}, 0xffffff, free);
      kit.add(this.lens, new T.SphereGeometry(.235, 20, 8, 0, TAU, 0, 1.0), matrix({x: 1.86, y: 1.16, z: s * .60, rz: -Math.PI / 2}), 0xffffff, free);
      kit.add(this.brake, new T.SphereGeometry(.085, 12, 8), {x: -2.18, y: .93, z: s * .38}, 0xffffff, free);
    }
    // Tin tabs that hold the halves together.
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) kit.add(steel, new T.BoxGeometry(.15, .05, .02), {x: -1.7 + i * .8, y: .60, z: s * (rib(-1.7 + i * .8).w + .002)}, 0xffffff, free);
    // The socket of the key belongs to the tin: a gasket, a plate with four rivets, and a collar along the shaft.
    const tail = -1.62, tilt = .52, seatX = tail - .035;
    kit.add(rubber, plate(seatX, [[.20, .012], [.300, .012], [.314, .008], [.320, -.012]]), {}, 0xffffff, free);
    kit.add(brass, plate(seatX, [[.06, .040], [.232, .040], [.262, .036], [.280, .026], [.286, .004]]), {}, 0xffffff, free);
    for (let i = 0; i < 4; i++) {
      const a = (i + .5) / 4 * TAU, x = seatX + .218 * Math.cos(a), z = .218 * Math.sin(a);
      kit.add(steel, new T.SphereGeometry(.021, 10, 6), {x, y: back(x, z) + .040, z, s: [1, .6, 1]}, 0xffffff, free);
    }
    const mount = new T.Vector3(tail, back(tail) - .06, 0);
    kit.add(brass, lathe([[.165, 0], [.165, .125], [.150, .145], [.150, .185], [.138, .200], [.100, .200], [.096, .185]], 28), {x: mount.x, y: mount.y, rz: tilt}, 0xffffff, free);
    kit.build(this.body);

    // The key: two loops on a shaft that leans back out of the tail.
    const keyKit = new Kit();
    keyKit.add(brass, new T.CylinderGeometry(.085, .085, .95, 14), {y: .30}, 0xffffff, free);
    keyKit.add(brass, new T.CylinderGeometry(.13, .13, .36, 14), {y: .80}, 0xffffff, free);
    const wing = new T.Shape();
    wing.absellipse(.50, 0, .46, .37, 0, TAU);
    const eye = new T.Path(); eye.absellipse(.53, 0, .25, .19, 0, TAU, true); wing.holes.push(eye);
    for (const s of [0, Math.PI]) keyKit.add(brass, extrude(wing, .12, .035, 3, 28), matrix({y: .92, ry: s}).multiply(matrix({z: -.06})), 0xffffff, free);
    keyKit.build(this.key);
    // It leans once and turns within that, so that the shaft stays where it is.
    const socket = new T.Group();
    socket.position.copy(mount); socket.rotation.z = tilt;
    socket.add(this.key); this.body.add(socket);

    // The driver.
    const dollKit = new Kit();
    dollKit.add(beech, lathe([[0, 0], [.33, 0], [.35, .2], [.32, .5], [.2, .66], [.13, .72], [0, .74]], 32), {}, 0x2f5570, free);
    dollKit.add(beech, new T.SphereGeometry(.335, 32, 24), {y: .99}, 0xe0ac74, free);
    dollKit.add(leather, new T.SphereGeometry(.36, 32, 16, 0, TAU, 0, 1.72), {y: 1.0, rz: .28, x: -.012}, 0x8a4a26, free);
    for (const s of [-1, 1]) {
      dollKit.add(leather, new T.SphereGeometry(.10, 12, 8), {x: -.04, y: .90, z: s * .325, s: [1, 1.3, .6]}, 0x8a4a26, free);
      dollKit.add(brass, new T.TorusGeometry(.105, .026, 8, 20), {x: .265, y: 1.19, z: s * .12, ry: Math.PI / 2 - s * .35, rx: 0}, 0xffffff, free);
      dollKit.add(beech, new T.SphereGeometry(.034, 10, 8), {x: .318, y: 1.0, z: s * .105}, 0x241610, free);
      dollKit.add(beech, new T.SphereGeometry(.05, 10, 8), {x: .275, y: .90, z: s * .17, s: [.4, .7, 1]}, 0xc9654a, free);
    }
    const wool = drawing(256, 64, (g, w, h) => {
      for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#e9d9b4' : '#3f7a6b'; g.fillRect(i * w / 8, 0, w / 8, h); }
      g.fillStyle = 'rgba(0,0,0,.14)';
      for (let y = 0; y < h; y += 4) for (let x = (y / 4 % 2) * 4; x < w; x += 8) g.fillRect(x, y, 4, 3);
    });
    const knit = new T.MeshStandardMaterial({map: wool, roughness: .95, vertexColors: true});
    dollKit.add(knit, new T.TorusGeometry(.20, .095, 10, 28), {y: .68, rx: Math.PI / 2}, 0xffffff, free);
    dollKit.build(this.doll);
    this.doll.position.set(-.55, back(-.5, .4) - .12, 0);
    this.body.add(this.doll);
    this.scarf = new Scarf(wool);

    // Wheels: rubber with blocks, spokes and a knock-off hub.
    const wheelKit = new Kit(), W = .25;
    wheelKit.add(rubber, lathe([[.40, -W], [.50, -W], [.585, -W * .86], [.62, -W * .5], [.625, 0], [.62, W * .5], [.585, W * .86], [.50, W], [.40, W], [.40, -W]], 56), {rx: Math.PI / 2}, 0xffffff, free);
    for (let i = 0; i < 26; i++) for (const s of [-1, 1]) {
      const a = (i + (s > 0 ? .5 : 0)) / 26 * TAU;
      wheelKit.add(rubber, new T.BoxGeometry(.085, .05, .17), matrix({rz: a}).multiply(matrix({y: .622, z: s * .105, ry: s * .38})), 0xffffff, free);
    }
    for (const s of [-1, 1]) wheelKit.add(brass, new T.TorusGeometry(.405, .032, 8, 48), {z: s * W * .82}, 0xffffff, free);
    wheelKit.add(steel, lathe([[.385, -W * .8], [.375, 0], [.385, W * .8]], 40), {rx: Math.PI / 2}, 0xf0dfb8, free);
    for (let i = 0; i < 14; i++) wheelKit.add(steel, new T.CylinderGeometry(.013, .013, .40, 5), matrix({rz: i / 14 * TAU}).multiply(matrix({y: .2, z: i % 2 ? .07 : -.07, rx: i % 2 ? -.16 : .16})), 0xf4ead0, free);
    for (const s of [-1, 1]) wheelKit.add(brass, lathe([[0, .21], [.05, .20], [.07, .14], [.12, .10], [.13, 0]], 18), {rx: s * Math.PI / 2, z: s * .05}, 0xffffff, free);
    const master = new T.Group();
    wheelKit.build(master);
    for (let i = 0; i < 4; i++) {
      const wheel = new T.Group(), spin = master.clone();
      wheel.add(spin);
      wheel.position.set(i < 2 ? AXLE : -AXLE, RADIUS, i % 2 ? TRACK : -TRACK);
      this.wheels.push(wheel);
      this.group.add(wheel);
    }
    const raft = new Kit(), bark = finish(new T.MeshStandardMaterial({vertexColors: true, roughness: .88}), {scale: 2.4, bump: .05, speck: .34, cloud: .16}), twine = finish(new T.MeshStandardMaterial({vertexColors: true, roughness: .95}), {scale: 4, bump: .05, speck: .2});
    for (const s of [-1, 1]) {
      raft.add(bark, lathe([[0, -.98], [.36, -.98], [.40, -.94], [.45, .92], [.42, .98], [0, .98]], 36), {y: .58, z: s * 1.13, rz: Math.PI / 2}, 0xc8955a, free);
      for (const x of [-.55, -.47, .47, .55]) raft.add(twine, new T.TorusGeometry(.455, .035, 7, 32), {x, y: .58, z: s * 1.13, ry: Math.PI / 2}, 0xe3d3ae, free);
      for (const x of [-.51, .51]) raft.add(twine, tube([[x, .98, s * 1.02], [x, 1.02, s * .82], [x, .74, s * .72], [x, .40, s * .5], [x, .36, 0]], .035, 16, 6), {}, 0xe3d3ae, free);
      raft.add(twine, tube([[.51, 1.02, s * 1.18], [.60, 1.12, s * 1.26], [.70, 1.02, s * 1.34], [.66, .92, s * 1.42]], .028, 12, 6), {}, 0xe3d3ae, free);
    }
    raft.build(this.corks); this.corks.visible = false; this.body.add(this.corks);
    this.group.add(this.body);
    this.group.rotation.order = 'YZX';
    this.beam = new T.SpotLight(0xffc27a, 0, 95, .62, .85, 1.35);
    this.beam.position.set(2.1, 1.35, 0);
    this.aim.position.set(24, -1.4, 0);
    this.beam.target = this.aim;
    this.body.add(this.beam, this.aim);
  }

  /** Somebody takes hold of the key. */
  grip() { this.turned -= this.hand.key; this.hand = {key: 0, torque: 0, spring: 0}; }
  wind(hand: Winding) {
    if (hand.free) {
      // All at once the key runs back, the tail comes up and the lamps flare.
      this.turned -= hand.key; this.hand = {key: 0, torque: 0, spring: 0};
      this.winding = 34; this.heaving += 2.5; this.nodding -= 1.1; this.lamp = 1.9;
    } else this.hand = hand;
  }
  /** Where the loops of the key are, on one side or the other. */
  loop(out: T.Vector3, side: number) { return out.set(.62 * side, .92, 0).applyMatrix4(this.key.matrixWorld); }

  /** `r` is already smoothed between two steps. */
  pose(r: Ride, time: number, dt: number, dark: number, held = false) {
    const {group, body, hand} = this;
    group.position.set(r.x, r.y, r.z);
    group.rotation.set(r.roll, -r.yaw, r.pitch);
    const pull = dt > 0 ? clamp((r.speed - this.before) / dt, -90, 90) : 0;
    this.before = r.speed;
    const curve = clamp(r.speed * r.speed * Math.tan(r.steer) / (AXLE * 2), -90, 90), steps = Math.max(1, Math.ceil(dt / .008)), h = dt / steps;
    for (let i = 0; i < steps; i++) {
      this.nodding += (pull * .30 - this.nod * 260 - this.nodding * 15) * h; this.nod += this.nodding * h;
      this.leaning += (-curve * .34 - this.lean * 240 - this.leaning * 14) * h; this.lean += this.leaning * h;
      this.heaving += (-this.heave * 420 - this.heaving * 15) * h; this.heave += this.heaving * h;
    }
    for (const e of r.events) {
      if (e.kind === 'land' || e.kind === 'splash') this.heaving -= 2.6 * e.power;
      if (e.kind === 'bump') this.nodding -= 1.5 * e.power * Math.sign(r.speed || 1);
    }
    // Clockwork shivers while it runs down.
    const run = Math.min(1, Math.abs(r.speed) / 16), shiver = run * .007 * Math.sin(time * 94) + hand.spring ** 3 * .010 * Math.sin(time * 71);
    // The whole car gives way to the hand, and its tail goes down as the spring fills.
    body.position.y = clamp(this.heave, -.16, .2) + shiver - .045 * hand.spring;
    body.rotation.set(clamp(this.lean, -.16, .16) + .060 * hand.torque, .050 * hand.torque, clamp(this.nod, -.14, .14) + shiver * .6 + .040 * hand.spring);
    this.glance += (Number(held) - this.glance) * (1 - Math.exp(-dt * 7));
    this.doll.rotation.set(clamp(this.lean * 1.6, -.3, .3) + r.steer * -.12, -r.steer * .55 - 2.15 * this.glance, clamp(-this.nod * 1.3, -.2, .25) + .10 * this.glance * hand.torque);
    r.wheels.forEach((w, i) => {
      const wheel = this.wheels[i]!, u = i < 2 ? AXLE : -AXLE, v = i % 2 ? TRACK : -TRACK;
      const rest = r.y + u * Math.sin(r.pitch) - v * Math.sin(r.roll);
      wheel.position.y = RADIUS + (r.airborne ? -.09 : clamp(w.y - rest, -.22, .22));
      wheel.rotation.y = i < 2 ? -r.steer : 0;
      wheel.children[0]!.rotation.z = -r.distance / RADIUS;
    });
    // The spring lets go quickly when it is given all it has.
    this.winding += ((r.boost > 0 ? 17 : r.speed * .30) - this.winding) * (1 - Math.exp(-dt * 9));
    this.turned += this.winding * dt;
    this.key.rotation.y = hand.key - this.turned;
    this.brake.emissiveIntensity += ((r.braking ? 9 : .5) - this.brake.emissiveIntensity) * (1 - Math.exp(-dt * 20));
    // Nearly out while it is wound, and then brighter than ever for a moment.
    this.lamp = held ? mix(this.lamp, .10 + .45 * hand.spring, 1 - Math.exp(-dt * 6)) : 1 + (this.lamp - 1) * Math.exp(-dt * 2.6);
    this.beam.intensity = 210 * dark * this.lamp;
    this.lens.emissiveIntensity = (5 + 6 * dark) * this.lamp;
    group.updateMatrixWorld(true);
    side.set(0, 0, 1).transformDirection(this.doll.matrixWorld);
    neck.set(-.2, .70, .12).applyMatrix4(this.doll.matrixWorld);
    this.scarf.update(neck, side, r.speed, time, Math.min(dt, .033));
  }
}
