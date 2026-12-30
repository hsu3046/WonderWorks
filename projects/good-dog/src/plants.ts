// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. https://www.aib.vote
// Poppies, daisies, cornflowers, buttercups, clover and seed heads, modelled petal by petal.
import * as T from 'three';
import { BEND, env, matter, MIRROR, windOn, type Noise, type Shadows, caster } from './env';
import { shoreLine, type Land } from './land';

type V = readonly [number, number, number];
class Shape {
  private readonly p: number[] = []; private readonly c: number[] = []; private readonly x: number[] = []; private readonly i: number[] = [];
  /** A sheet between two rails. `thin` is how much light passes through it. */
  strip(rows: readonly { l: V; r: V }[], colour: (t: number) => V, thin: number, stiff = 0): void {
    const base = this.p.length / 3;
    rows.forEach(({ l, r }, k) => { const c = colour(k / (rows.length - 1)); for (const q of [l, r]) { this.p.push(...q); this.c.push(...c); this.x.push(thin, stiff); } });
    for (let k = 0; k < rows.length - 1; k++) { const a = base + k * 2; this.i.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  stem(points: readonly V[], r: number, colour: V): void {
    for (let a = 0; a < 2; a++) { const u = Math.cos(a * Math.PI / 2) * r, v = Math.sin(a * Math.PI / 2) * r; this.strip(points.map(q => ({ l: [q[0] - u, q[1], q[2] - v] as V, r: [q[0] + u, q[1], q[2] + v] as V })), () => colour, .3); }
  }
  dome(at: V, r: number, h: number, colour: V, n = 7): void {
    const rows = 3, base = this.p.length / 3;
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= n; i++) { const e = j / rows * Math.PI / 2, a = i / n * Math.PI * 2, k = .65 + .5 * j / rows; this.p.push(at[0] + Math.cos(a) * Math.cos(e) * r, at[1] + Math.sin(e) * h, at[2] + Math.sin(a) * Math.cos(e) * r); this.c.push(colour[0] * k, colour[1] * k, colour[2] * k); this.x.push(0, 0); }
    for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) { const a = base + j * (n + 1) + i; this.i.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2); }
  }
  build(): T.BufferGeometry {
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('aColour', new T.Float32BufferAttribute(this.c, 3)); g.setAttribute('aThin', new T.Float32BufferAttribute(this.x, 2)); g.setIndex(this.i); g.computeVertexNormals(); return g;
  }
}
const rad = Math.PI * 2;
function petals(s: Shape, top: V, n: number, length: number, width: number, cup: number, ring: number, inner: V, outer: V, round = 1, seed = 0): void {
  for (let i = 0; i < n; i++) {
    const a = (i + .5 * ring) / n * rad + Math.sin(i * 7.3 + seed) * .12, cos = Math.cos(a), sin = Math.sin(a), k = 1 + .16 * Math.sin(i * 3.7 + seed), rows: { l: V; r: V }[] = [];
    for (let j = 0; j <= 4; j++) {
      const t = j / 4, out = length * k * (.06 + .94 * t) * Math.cos(cup * t * .8), up = length * k * Math.sin(cup * t * .9) + .0016 * ring + Math.sin(i * 5.1 + j) * .0009, w = width * (round ? Math.sin(Math.PI * (.10 + .74 * t)) : .55 + .45 * Math.sin(Math.PI * (.2 + .7 * t))) * (j === 4 ? .72 : 1), dip = w * .16;
      rows.push({ l: [top[0] + cos * out - sin * w, top[1] + up + dip, top[2] + sin * out + cos * w], r: [top[0] + cos * out + sin * w, top[1] + up + dip, top[2] + sin * out - cos * w] });
    }
    s.strip(rows, t => [inner[0] + (outer[0] - inner[0]) * Math.min(1, t * 1.6), inner[1] + (outer[1] - inner[1]) * Math.min(1, t * 1.6), inner[2] + (outer[2] - inner[2]) * Math.min(1, t * 1.6)], 1);
  }
}
const green: V = [.062, .115, .026], pale: V = [.13, .19, .05];
function leaf(s: Shape, from: V, a: number, length: number, width: number, colour: V): void {
  const rows: { l: V; r: V }[] = [];
  for (let j = 0; j <= 4; j++) { const t = j / 4, o = length * t, w = width * Math.sin(Math.PI * (.08 + .9 * t)), y = from[1] + length * (.75 * t - .62 * t * t); rows.push({ l: [from[0] + Math.cos(a) * o - Math.sin(a) * w, y, from[2] + Math.sin(a) * o + Math.cos(a) * w], r: [from[0] + Math.cos(a) * o + Math.sin(a) * w, y, from[2] + Math.sin(a) * o - Math.cos(a) * w] }); }
  s.strip(rows, () => colour, .8);
}
const SPECIES: Record<string, () => T.BufferGeometry> = {
  poppy() { const s = new Shape(), top: V = [.012, .30, .004]; s.stem([[0, 0, 0], [.004, .12, .002], [.010, .24, .004], top], .0013, green); petals(s, top, 4, .036, .031, .62, 0, [.10, .004, .003], [.78, .028, .008]); petals(s, [top[0], top[1] + .002, top[2]], 3, .031, .027, .82, 1, [.09, .003, .002], [.82, .040, .010], 1, 2); s.dome([top[0], top[1] + .002, top[2]], .0062, .009, [.018, .02, .014]); for (let i = 0; i < 4; i++) leaf(s, [0, .01 + i * .012, 0], i * 1.9, .075, .008, green); return s.build(); },
  daisy() { const s = new Shape(), top: V = [.004, .155, -.006]; s.stem([[0, 0, 0], [.002, .08, -.002], top], .0010, green); petals(s, top, 16, .019, .0036, .10, 0, [.62, .62, .52], [.86, .85, .80], 0); s.dome(top, .0062, .0045, [.80, .44, .02]); for (let i = 0; i < 6; i++) leaf(s, [0, .002, 0], i * 1.05, .038, .007, green); return s.build(); },
  corn() { const s = new Shape(), top: V = [-.008, .27, .010]; s.stem([[0, 0, 0], [-.004, .13, .004], top], .0011, [.09, .13, .075]); s.dome([top[0], top[1] - .010, top[2]], .0056, .011, [.05, .075, .035]); petals(s, top, 9, .021, .0074, .48, 0, [.06, .05, .40], [.075, .15, .82]); petals(s, top, 7, .012, .004, 1.0, 1, [.10, .02, .30], [.20, .06, .60]); for (let i = 0; i < 4; i++) leaf(s, [-.002, .03 + .04 * i, .002], i * 2.3, .055, .0026, [.09, .13, .075]); return s.build(); },
  butter() { const s = new Shape(), top: V = [.006, .20, .003]; s.stem([[0, 0, 0], [.001, .1, .0], top], .0009, green); petals(s, top, 5, .0115, .0088, .75, 0, [.68, .44, .01], [.88, .66, .015]); s.dome(top, .0035, .004, [.50, .42, .04], 5); for (let i = 0; i < 4; i++) leaf(s, [0, .01 + .02 * i, 0], i * 2, .045, .007, green); return s.build(); },
  clover() {
    const s = new Shape();
    for (let k = 0; k < 7; k++) {
      const a = k * 2.4, d = .012 + .034 * ((k * .618) % 1), h = .040 + .045 * ((k * .377) % 1), x = Math.cos(a) * d, z = Math.sin(a) * d; s.stem([[x * .4, 0, z * .4], [x * .8, h * .6, z * .8], [x, h, z]], .0007, pale);
      for (let i = 0; i < 3; i++) { const b = a + i * rad / 3, rows: { l: V; r: V }[] = []; for (let j = 0; j <= 3; j++) { const t = j / 3, o = .0145 * t, w = .0078 * Math.sin(Math.PI * (.12 + .66 * t)); rows.push({ l: [x + Math.cos(b) * o - Math.sin(b) * w, h + .003 * Math.sin(t * 3), z + Math.sin(b) * o + Math.cos(b) * w], r: [x + Math.cos(b) * o + Math.sin(b) * w, h + .003 * Math.sin(t * 3), z + Math.sin(b) * o - Math.cos(b) * w] }); } s.strip(rows, t => [.055 + .06 * Math.sin(t * 3), .15 + .05 * Math.sin(t * 3), .035], .9); }
    }
    return s.build();
  },
  seed() {
    const s = new Shape(), gold: V = [.42, .30, .13], top = .46; s.stem([[0, 0, 0], [.004, .18, .002], [.014, .34, .005], [.030, top, .010]], .0010, [.28, .24, .09]);
    for (let i = 0; i < 26; i++) { const t = i / 25, y = .33 + .15 * t, a = i * 2.4, r = .013 * Math.sin(Math.PI * (.12 + .84 * t)) + .002, cx = .013 + .020 * t, cz = .005 + .007 * t; s.strip([{ l: [cx - .0008, y, cz], r: [cx + .0008, y, cz] }, { l: [cx + Math.cos(a) * r * .7 - .0018, y + .009, cz + Math.sin(a) * r * .7], r: [cx + Math.cos(a) * r * .7 + .0018, y + .009, cz + Math.sin(a) * r * .7] }, { l: [cx + Math.cos(a) * r, y + .020, cz + Math.sin(a) * r], r: [cx + Math.cos(a) * r + .0003, y + .020, cz + Math.sin(a) * r] }], () => gold, 1); }
    for (let i = 0; i < 3; i++) leaf(s, [.002, .04 + .07 * i, 0], i * 2.6, .13, .0028, [.15, .17, .05]); return s.build();
  },
};
const PLAN: { kind: keyof typeof SPECIES; count: number; reach: number; want: (land: Land, x: number, z: number, r: number) => number; size: readonly [number, number] }[] = [
  { kind: 'poppy', count: 1500, reach: 58, size: [.75, 1.25], want: (l, x, z) => l.bloom(x, z) * .95 + .02 },
  { kind: 'daisy', count: 3200, reach: 34, size: [.7, 1.2], want: (l, x, z) => .10 + .5 * (1 - l.bloom(x, z)) * (Math.sin(x * .7) * Math.sin(z * .83 + 1) > .25 ? 1 : .08) },
  { kind: 'corn', count: 1100, reach: 40, size: [.75, 1.2], want: (l, x, z) => l.bloom(x + 7, z - 4) * .8 + .015 },
  { kind: 'butter', count: 1500, reach: 30, size: [.7, 1.2], want: (l, x, z) => .1 + .4 * l.bloom(x - 9, z + 5) },
  { kind: 'clover', count: 7600, reach: 15, size: [.8, 1.35], want: (_, x, z) => Math.sin(x * 1.3 + 1) * Math.sin(z * 1.1) > .1 ? .9 : .16 },
  { kind: 'seed', count: 5200, reach: 60, size: [.7, 1.25], want: (l, x, z) => Math.max(0, l.tall(x, z) - .62) * 2.6 },
];

const PLANT = /* glsl */`
in vec3 aColour;in vec2 aThin;in vec4 aAt;in vec2 aSome;
out vec3 vP,vN,vC;out vec3 vL;
void main(){
  float s=aAt.z,a=aAt.w,h=position.y*s;mat2 m=mat2(cos(a),sin(a),-sin(a),cos(a));
  vec3 p=position*s,n=normal;p.xz=m*p.xz;n.xz=m*n.xz;
  vec2 root=aAt.xy;vec3 w=windAt(root);float q=sin(uTime*(3.2+aSome.x*2.)+aSome.x*40.)*.06*(.3+w.z);
  vec2 lean=(w.xy*.42+vec2(-w.y,w.x)*q)*(.5+aSome.y);
  vec2 e=(root-uBendAt)/${BEND.toFixed(1)}+.5;vec4 b=all(greaterThan(e,vec2(.01)))&&all(lessThan(e,vec2(.99)))?textureLod(uBend,e,0.):vec4(0.);
  lean=mix(lean,b.xy*1.8,b.z)*uGive;float k=h*h/(h+.10);p.xz+=lean*k*1.4;p.y-=dot(lean,lean)*k*.55;p.y*=1.-.72*b.z*uGive;
  n=normalize(n+vec3(lean.x,0.,lean.y)*.5);
  float d=distance(uEye.xz,root),far=1.-smoothstep(uReach*.72,uReach,d);p*=far;
  p+=vec3(root.x,landY(root),root.y);vP=p;vN=n;vC=aColour*(.82+.36*aSome.y);
  #ifndef CASTER
  float sun=min(farShadow(p),nearShadow(p,.0012,aSome.x));float up=smoothstep(.0,.16,h);
  vL=vec3(aThin.x,sun*mix(.3,1.,up),mix(.4,1.,up));
  #endif
  gl_Position=clip(p);
}`;
const HEAD = 'uniform float uReach,uGive;';
const PETAL = /* glsl */`in vec3 vP,vN,vC,vL;void main(){vec3 v=normalize(cameraPosition-vP),n=normalize(vN);if(dot(n,v)<0.)n=-n;float h=under(vP);
        vec3 thin=vC*mix(vec3(.3),vec3(1.15,1.05,.9),vL.x)*vL.x;vec3 c=shade(vC,n,vP,.55,.03,vL.z,vL.y,thin);c+=thin/PI*uSunCol*vL.y*.3*pow(max(0.,dot(-v,uSunDir)),2.);if(h>0.)c=sunk(c,vP,h);outColor=vec4(air(c,vP),1.);}`;

/** Where the open flowers stand, for whoever wants to sit on one. */
export class Flowers {
  private readonly list: number[] = []; private readonly wind = new T.Vector3();
  constructor(private readonly land: Land) {}
  get count(): number { return this.list.length / 9; }
  add(top: V, x: number, z: number, size: number, turn: number, a: number, b: number): void { this.list.push(x, z, size, turn, a, b, ...top); }
  x(i: number): number { return this.list[i * 9]!; }
  z(i: number): number { return this.list[i * 9 + 1]!; }
  /** The same bend that the shader gives the stem. */
  tip(i: number, out: T.Vector3): T.Vector3 {
    const [x, z, s, turn, a, b, tx, ty, tz] = this.list.slice(i * 9, i * 9 + 9) as [number, number, number, number, number, number, number, number, number], w = this.wind, gust = windOn(this.land.noise, x, z, w) * env.uWind.value.z, h = ty * s, c = Math.cos(turn), d = Math.sin(turn);
    const q = Math.sin(env.uTime.value * (3.2 + a * 2) + a * 40) * .06 * (.3 + gust), lx = (w.x * .42 - w.z * q) * (.5 + b), lz = (w.z * .42 + w.x * q) * (.5 + b), k = h * h / (h + .10);
    return out.set(x + (c * tx - d * tz) * s + lx * k * 1.4, this.land.height(x, z) + h - (lx * lx + lz * lz) * k * .55, z + (d * tx + c * tz) * s + lz * k * 1.4);
  }
}
/** The top of an open flower, where an insect finds room. */
const SEAT: Partial<Record<keyof typeof SPECIES, V>> = { poppy: [.012, .314, .004], daisy: [.004, .1595, -.006], corn: [-.008, .283, .010], butter: [.006, .2075, .003] };

export function buildPlants(land: Land, shadows: Shadows): { group: T.Group; flowers: Flowers; update(camera: T.Camera): void } {
  const flowers = new Flowers(land), group = new T.Group(), all: { mesh: T.Mesh; centre: T.Vector3; reach: number }[] = [];
  let s = 4242; const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
  for (const { kind, count, reach, want, size } of PLAN) {
    const shape = SPECIES[kind]!(), cells = new Map<string, number[]>(), uniforms = { uReach: { value: reach }, uGive: { value: 1 } }, span = Math.min(60, reach + 22), cell = 12;
    for (let made = 0, tries = 0; made < count && tries < count * 14; tries++) {
      // Closer to the start there are more of them.
      const r = span * Math.sqrt(rnd()) * (.25 + .75 * rnd()), a = rnd() * rad, x = Math.cos(a) * r, z = Math.sin(a) * r - 6;
      if (Math.abs(x) > 60 || Math.abs(z) > 60 || land.track(x, z) > .22 || rnd() > want(land, x, z, r)) continue;
      const key = `${Math.floor(x / cell)},${Math.floor(z / cell)}`, list = cells.get(key) ?? []; if (!cells.has(key)) cells.set(key, list);
      const one = [x, z, size[0] + (size[1] - size[0]) * rnd(), rnd() * rad, rnd(), rnd()] as const, seat = SEAT[kind]; list.push(...one); made++; if (seat) flowers.add(seat, ...one);
    }
    const material = matter({
      name: 'plant-' + kind, side: T.DoubleSide, uniforms, vertex: HEAD + PLANT, fragment: PETAL,
    });
    const depth = caster('plant-' + kind, HEAD + PLANT.replace('out vec3 vP,vN,vC;out vec3 vL;', 'vec3 vP,vN,vC;'), '', uniforms);
    for (const list of cells.values()) {
      const n = list.length / 6, g = new T.InstancedBufferGeometry(); g.index = shape.index; for (const name of ['position', 'normal', 'aColour', 'aThin']) g.setAttribute(name, shape.getAttribute(name));
      const at = new Float32Array(n * 4), some = new Float32Array(n * 2), centre = new T.Vector3();
      for (let i = 0; i < n; i++) { at.set(list.slice(i * 6, i * 6 + 4), i * 4); some.set(list.slice(i * 6 + 4, i * 6 + 6), i * 2); centre.x += list[i * 6]! / n; centre.z += list[i * 6 + 1]! / n; }
      g.setAttribute('aAt', new T.InstancedBufferAttribute(at, 4)); g.setAttribute('aSome', new T.InstancedBufferAttribute(some, 2)); g.instanceCount = n;
      centre.y = land.height(centre.x, centre.z) + .2; g.boundingSphere = new T.Sphere(centre, cell * .95);
      const mesh = new T.Mesh(g, material); mesh.renderOrder = 9; group.add(mesh); all.push({ mesh, centre, reach });
      if (kind !== 'seed') shadows.add(mesh, depth, true, false);
    }
  }
  return { group, flowers, update(camera) { for (const { mesh, centre, reach } of all) mesh.visible = Math.hypot(camera.position.x - centre.x, camera.position.z - centre.z) < reach + 12; } };
}

/** Reeds with brown heads, and lower sedge, where the bank is steep. They stand in the water with wet feet. */
export function buildReeds(noise: Noise, shadows: Shadows): T.Group {
  let s = 1881; const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296, group = new T.Group();
  const blade = (g: Shape, a: number, out: number, h: number, bend: number, wide: number, drop: number, colour: V) => { const rows: { l: V; r: V }[] = [], c = Math.cos(a), d = Math.sin(a), turn = a + 1.2 + rnd(); for (let j = 0; j <= 9; j++) { const t = j / 9, o = out + bend * t * t, y = h * (t - drop * Math.max(0, t - .62) ** 2 * 4), w = wide * Math.min(1, .55 + t * 1.6) * (1 - t ** 3.2) + .0002, k = turn + t * .8; rows.push({ l: [c * o - Math.cos(k) * w, y, d * o - Math.sin(k) * w], r: [c * o + Math.cos(k) * w, y, d * o + Math.sin(k) * w] }); } g.strip(rows, t => { const k = .55 + .6 * t, e = Math.max(0, t - .72) * 1.6; return [colour[0] * k + e * .16, colour[1] * k + e * .10, colour[2] * k + e * .02]; }, .8); };
  const reed = (heads: number) => { const g = new Shape(); for (let i = 0; i < 15; i++) blade(g, i * 2.4 + rnd(), .008 + .05 * rnd(), .52 + .42 * rnd(), .06 + .26 * rnd(), .0042 + .0026 * rnd(), rnd() < .3 ? .9 : .15, rnd() < .16 ? [.20, .165, .065] : [.070 + .03 * rnd(), .112 + .03 * rnd(), .030]);
    for (let i = 0; i < heads; i++) { const a = i * 2.1 + rnd(), x = Math.cos(a) * .03, z = Math.sin(a) * .03, h = .74 + .24 * rnd(), lx = x + .05 * Math.cos(a), lz = z + .05 * Math.sin(a); g.stem([[x, 0, z], [x * 1.3, h * .5, z * 1.3], [lx, h, lz]], .0021, [.12, .14, .05]); g.dome([lx, h, lz], .0072, .074, [.085, .042, .018], 8); g.dome([lx, h, lz], .0072, -.006, [.06, .03, .014], 8); g.stem([[lx, h + .07, lz], [lx, h + .12, lz]], .0009, [.22, .17, .08]); } return g.build(); };
  const sedge = () => { const g = new Shape(); for (let i = 0; i < 22; i++) blade(g, i * 2.4 + rnd(), .004 + .03 * rnd(), .20 + .24 * rnd(), .05 + .16 * rnd(), .0022 + .0014 * rnd(), .5 * rnd(), [.075 + .04 * rnd(), .125 + .04 * rnd(), .026]); return g.build(); };
  const spots: number[][] = [[], [], [], []], line = shoreLine(noise, 200);
  line.forEach((q, i) => {
    // The bank beside the track stays low, so that the water is seen from there.
    const open = Math.max(0, q.nx * .75 + q.nz * .55), thick = noise.at(i * .031, .37, 0) + .25 * Math.sin(i * .19), tall = q.beach < .25 && open < .30 && thick > .36;
    for (let k = 0; k < (tall ? 3 : 1); k++) { if (q.beach > .30 || !tall && rnd() > .62) continue; const o = tall ? -.42 + .62 * rnd() : -.14 + .26 * rnd(), x = q.x + q.nx * o + (rnd() - .5) * .12, z = q.z + q.nz * o + (rnd() - .5) * .12, kind = tall && rnd() < .78 ? Math.floor(rnd() * 3) : 3; spots[kind]!.push(x, z, (kind < 3 ? .74 : .72) + .38 * rnd(), rnd() * 6.283, rnd(), rnd()); }
  });
  const uniforms = { uReach: { value: 90 }, uGive: { value: .42 } }, look = matter({ name: 'reed', side: T.DoubleSide, uniforms, vertex: HEAD + PLANT, fragment: PETAL }), depth = caster('reed', HEAD + PLANT.replace('out vec3 vP,vN,vC;out vec3 vL;', 'vec3 vP,vN,vC;'), '', uniforms);
  [reed(2), reed(1), reed(0), sedge()].forEach((shape, k) => {
    const list = spots[k]!, n = list.length / 6, g = new T.InstancedBufferGeometry(), at = new Float32Array(n * 4), some = new Float32Array(n * 2); g.index = shape.index; for (const name of ['position', 'normal', 'aColour', 'aThin']) g.setAttribute(name, shape.getAttribute(name));
    for (let i = 0; i < n; i++) { at.set(list.slice(i * 6, i * 6 + 4), i * 4); some.set(list.slice(i * 6 + 4, i * 6 + 6), i * 2); } g.setAttribute('aAt', new T.InstancedBufferAttribute(at, 4)); g.setAttribute('aSome', new T.InstancedBufferAttribute(some, 2)); g.instanceCount = n;
    const mesh = new T.Mesh(g, look); mesh.frustumCulled = false; mesh.renderOrder = 8; mesh.layers.enable(MIRROR); group.add(mesh); shadows.add(mesh, depth, true, true);
  });
  return group;
}
