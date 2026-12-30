// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. https://www.aib.vote
// The shelter, the split-rail fence, the stump, and the stones of the track.
import * as T from 'three';
import { caster, matter, type Shadows } from './env';
import { BARN, type Land } from './land';
import { worn, type Stones } from './stones';

const random = (seed: number) => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;

/** Boards and poles in one mesh. Grain runs along each piece and every piece has its own tone. */
class Timber {
  private readonly p: number[] = []; private readonly n: number[] = []; private readonly g: number[] = []; private readonly i: number[] = [];
  private readonly rnd = random(515);
  board(from: T.Vector3, to: T.Vector3, across: T.Vector3, width: number, thick: number, bark = 0): void {
    const along = to.clone().sub(from), length = along.length(); along.normalize(); const u = across.clone().addScaledVector(along, -across.dot(along)).normalize(), v = new T.Vector3().crossVectors(along, u), tone = this.rnd(), shift = this.rnd() * 50;
    const corner = (a: number, b: number, t: number) => from.clone().addScaledVector(along, t * length).addScaledVector(u, a * width / 2).addScaledVector(v, b * thick / 2);
    const face = (q: T.Vector3[], normal: T.Vector3, coords: [number, number][]) => { const k = this.p.length / 3; q.forEach((c, j) => { this.p.push(c.x, c.y, c.z); this.n.push(normal.x, normal.y, normal.z); this.g.push(coords[j]![0], coords[j]![1], tone, bark); }); this.i.push(k, k + 1, k + 2, k, k + 2, k + 3); };
    for (const s of [1, -1]) {
      face([corner(-1, s, 0), corner(1, s, 0), corner(1, s, 1), corner(-1, s, 1)].slice()[s > 0 ? 'slice' : 'reverse'](), v.clone().multiplyScalar(s), (s > 0 ? [0, 1, 2, 3] : [3, 2, 1, 0]).map(j => [[shift, 0], [shift, width], [shift + length, width], [shift + length, 0]][j] as [number, number]));
      face([corner(s, -1, 0), corner(s, -1, 1), corner(s, 1, 1), corner(s, 1, 0)].slice()[s > 0 ? 'slice' : 'reverse'](), u.clone().multiplyScalar(s), (s > 0 ? [0, 1, 2, 3] : [3, 2, 1, 0]).map(j => [[shift, 9], [shift + length, 9], [shift + length, 9 + thick], [shift, 9 + thick]][j] as [number, number]));
      const t = s > 0 ? 1 : 0; face([corner(-1, -1, t), corner(1, -1, t), corner(1, 1, t), corner(-1, 1, t)].slice()[s > 0 ? 'slice' : 'reverse'](), along.clone().multiplyScalar(s), [[0, 0], [.02, 0], [.02, thick], [0, thick]]);
    }
  }
  /** A split rail or a log: never quite round, never quite straight. Returns the line along its top. */
  pole(from: T.Vector3, to: T.Vector3, r: number, bark: number, sides = 7, bow = .03): T.Vector3[] {
    const steps = 6, base = this.p.length / 3, along = to.clone().sub(from), length = along.length(); along.normalize(); const u = new T.Vector3(.3, 1, .2).cross(along).normalize(), v = new T.Vector3().crossVectors(along, u), tone = this.rnd(), shift = this.rnd() * 50, shape = Array.from({ length: sides }, () => .78 + .44 * this.rnd()), a0 = this.rnd() * 6, b0 = (this.rnd() - .5) * 2 * bow, b1 = (this.rnd() - .5) * 2 * bow;
    for (let j = 0; j <= steps; j++) { const t = j / steps, c = from.clone().addScaledVector(along, length * t).addScaledVector(u, Math.sin(t * Math.PI) * b0 * length).addScaledVector(v, Math.sin(t * Math.PI) * b1 * length); for (let s = 0; s <= sides; s++) { const a = s / sides * Math.PI * 2, k = shape[s % sides]! * r * (1 + .07 * Math.sin(t * 9 + s * 2 + a0)), n = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a)); this.p.push(c.x + n.x * k, c.y + n.y * k, c.z + n.z * k); this.n.push(n.x, n.y, n.z); this.g.push(shift + length * t, a * r, tone, bark); } }
    for (let j = 0; j < steps; j++) for (let s = 0; s < sides; s++) { const a = base + j * (sides + 1) + s, b = a + sides + 1; this.i.push(a, a + 1, b, a + 1, b + 1, b); }
    for (const e of [0, 1]) { const k = this.p.length / 3, c = e ? to : from, n = along.clone().multiplyScalar(e ? 1 : -1); this.p.push(c.x, c.y, c.z); this.n.push(n.x, n.y, n.z); this.g.push(0, 0, tone, 2); for (let s = 0; s <= sides; s++) { const q = base + (e ? steps * (sides + 1) : 0) + s; this.p.push(this.p[q * 3]!, this.p[q * 3 + 1]!, this.p[q * 3 + 2]!); this.n.push(n.x, n.y, n.z); this.g.push(r, 0, tone, 2); } for (let s = 0; s < sides; s++) this.i.push(k, e ? k + 1 + s : k + 2 + s, e ? k + 2 + s : k + 1 + s); }
    const line = (s: number) => Array.from({ length: steps + 1 }, (_, j) => new T.Vector3().fromArray(this.p, (base + j * (sides + 1) + s) * 3)), high = (l: T.Vector3[]) => l.reduce((y, p) => y + p.y, 0); return Array.from({ length: sides }, (_, s) => line(s)).reduce((a, b) => high(b) > high(a) ? b : a);
  }
  build(): T.BufferGeometry { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3)); g.setAttribute('aGrain', new T.Float32BufferAttribute(this.g, 4)); g.setIndex(this.i); g.computeBoundingSphere(); return g; }
}

export interface Solid { x: number; z: number; r: number }
/** A place for birds: any point of a line. */
export type Perch = readonly T.Vector3[];
export function buildProps(land: Land, shadows: Shadows, bark: T.Texture, stones: Stones): { group: T.Group; solids: Solid[]; perches: Perch[] } {
  const group = new T.Group(), solids: Solid[] = [], perches: Perch[] = [], timber = new Timber(), V = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
  const c = Math.cos(BARN.turn), s = Math.sin(BARN.turn), floor = land.height(BARN.x, BARN.z) - .02, at = (x: number, y: number, z: number) => V(BARN.x + x * c + z * s, floor + y, BARN.z - x * s + z * c), side = V(c, 0, -s), deep = V(s, 0, c), up = V(0, 1, 0);
  const L = 3.3, D = 2.3, eave = 2.15, ridge = 3.55, rnd = random(99);
  for (const x of [-L, -L / 3, L / 3, L]) for (const z of [-D, D]) { timber.board(at(x, -.2, z), at(x, eave, z), side, .19, .19); const p = at(x, 0, z); solids.push({ x: p.x, z: p.z, r: .22 }); for (const k of [-1, 1]) if (Math.abs(x + k * .6) <= L + .1) timber.board(at(x, eave - .62, z), at(x + k * .6, eave - .02, z), deep, .09, .09); }
  for (const z of [-D, D]) timber.board(at(-L - .35, eave + .08, z), at(L + .35, eave + .08, z), up, .20, .16);
  timber.board(at(-L - .5, ridge, 0), at(L + .5, ridge, 0), up, .2, .14); perches.push([at(-L * .8, ridge + .07, 0), at(L * .8, ridge + .07, 0)]);
  for (let i = 0; i <= 8; i++) { const x = -L - .3 + (2 * L + .6) * i / 8; for (const k of [-1, 1]) timber.board(at(x, ridge, 0), at(x, eave - .16, k * (D + .55)), side, .07, .13); if (i % 2 === 0) timber.board(at(x, eave + .1, -D), at(x, eave + .1, D), up, .15, .09); }
  // Roof shakes in overlapping rows.
  for (const k of [-1, 1]) for (let row = 0; row < 7; row++) for (let x = -L - .55; x < L + .55;) { const w = .16 + .14 * rnd(), t0 = row / 7, t1 = Math.min(1.03, (row + 1.28) / 7), y = (t: number) => ridge + .12 + (eave - .16 - ridge) * t + .028 * (7 - row) / 7 + .012 * rnd(), z = (t: number) => k * (D + .55) * t; timber.board(at(x + w / 2, y(t0) + .01, z(t0)), at(x + w / 2 + (rnd() - .5) * .03, y(t1) + .035, z(t1 + (rnd() - .5) * .02)), side, w - .012, .024); x += w; }
  // Back wall, one gable and a low front rail.
  for (let x = -L; x < L - .1;) { const w = .17 + .08 * rnd(); timber.board(at(x + w / 2, -.05, -D - .06), at(x + w / 2, eave - .05 - (rnd() > .93 ? .6 : 0), -D - .06), side, w - .02, .03); x += w; }
  for (let z = -D; z < D - .1;) { const w = .17 + .08 * rnd(), top = eave + (ridge - eave) * (1 - Math.abs(z + w / 2) / (D + .4)); timber.board(at(-L - .08, -.05, z + w / 2), at(-L - .08, top - .1, z + w / 2), deep, w - .022, .03); if (z > -.9 && z < .5) z += .1; z += w; }
  for (const y of [.42, .86]) { timber.board(at(-L, y, D + .06), at(-L / 3, y, D + .06), up, .13, .035); timber.board(at(L / 3, y, D + .06), at(L, y, D + .06), up, .13, .035); timber.board(at(L + .08, y, -D), at(L + .08, y, D), up, .13, .035); }

  const fence = (points: [number, number][]) => {
    let last: T.Vector3 | null = null;
    for (let k = 0; k < points.length - 1; k++) { const [ax, az] = points[k]!, [bx, bz] = points[k + 1]!, n = Math.round(Math.hypot(bx - ax, bz - az) / 2.5); for (let i = k ? 1 : 0; i <= n; i++) {
      const x = ax + (bx - ax) * i / n + (rnd() - .5) * .12, z = az + (bz - az) * i / n + (rnd() - .5) * .12, y = land.height(x, z); if (land.track(x, z) > .45) { last = null; continue; }
      const post = V(x, y, z); timber.pole(V(x, y - .25, z), V(x + (rnd() - .5) * .12, y + 1.12 + rnd() * .16, z + (rnd() - .5) * .12), .082, 0, 7, .01); solids.push({ x, z, r: .1 });
      if (last) for (const h of [.34, .66, .97]) if (rnd() > .07) { const d = post.clone().sub(last).normalize().multiplyScalar(.16); const a = last.clone().sub(d).add(V((rnd() - .5) * .05, h + (rnd() - .5) * .07, (rnd() - .5) * .05)), b = post.clone().add(d).add(V((rnd() - .5) * .05, h + (rnd() - .5) * .07, (rnd() - .5) * .05)); const top = timber.pole(a, b, .048, 0, 6, .014); if (h > .9) perches.push(top.slice(1, -1)); }
      last = post; } }
  };
  fence([[-9.5, -23.5], [-2, -24.8], [6, -22.2], [14.5, -20], [24, -17], [33, -15.6]]); fence([[-20.5, -29.5], [-31, -26], [-36, -15], [-34, 0], [-30, 14]]); fence([[33, -11], [36, 2], [30, 16], [16, 23]]);
  { const x = 3.7, z = -13.6, y = land.height(x, z); timber.pole(V(x, y - .1, z), V(x + .02, y + .44, z - .01), .27, 1, 12, 0); solids.push({ x, z, r: .36 }); timber.pole(V(x + .7, y + .13, z + .7), V(x + 2.7, y + .15, z + .1), .17, 1, 10, .02); solids.push({ x: x + 1.2, z: z + .55, r: .3 }, { x: x + 1.9, z: z + .34, r: .3 }, { x: x + 2.5, z: z + .16, r: .3 }); }
  const vertex = 'in vec4 aGrain;out vec3 vP,vN;out vec4 vG;void main(){vP=position;vN=normal;vG=aGrain;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}';
  const wood = new T.Mesh(timber.build(), matter({
    name: 'timber', vertex, uniforms: { uBark: { value: bark } },
    fragment: /* glsl */`in vec3 vP,vN;in vec4 vG;uniform sampler2D uBark;
      void main(){vec3 n=normalize(vN);vec2 g=vG.xy;float r=vG.z;vec3 alb;
        if(vG.w>1.5){float k=length(g)*36.+texture(uNoise,vP.xz*2.+vP.y).r*3.;alb=mix(vec3(.23,.15,.085),vec3(.10,.062,.036),smoothstep(.2,.8,fract(k)));}
        else if(vG.w>.5){alb=texture(uBark,g*vec2(.8,2.2)).rgb;alb*=alb*.8;}
        else{float a=texture(uNoise,vec2(g.x*.10+r*7.,g.y*2.6+r*3.)).r,b=texture(uNoise,vec2(g.x*.35+r,g.y*9.+r*5.)).g,f=texture(uNoise,vec2(g.x*.9,g.y*31.)).a;
          float line=a*.5+b*.35+f*.15;alb=mix(vec3(.030,.019,.012),vec3(.108,.073,.046),smoothstep(.25,.78,line))*(.62+.75*r);
          alb=mix(alb,vec3(.135,.122,.104)*(.6+.6*line),smoothstep(.1,.9,n.y)*.55);n=normalize(n+vec3(0.,(b-.5)*.35,(f-.5)*.25));}
        float low=smoothstep(0.,.5,vP.y-landY(vP.xz));float sun=min(farShadow(vP+n*.05),nearShadow(vP,.001,.3));
        // Under the roof only a part of the sky is seen.
        vec2 q=mat2(${c.toFixed(5)},${s.toFixed(5)},${(-s).toFixed(5)},${c.toFixed(5)})*(vP.xz-vec2(${BARN.x.toFixed(2)},${BARN.z.toFixed(2)}));float in_=step(abs(q.x),${(L + .3).toFixed(2)})*step(abs(q.y),${(D + .5).toFixed(2)})*(1.-smoothstep(-.2,.25,n.y));
        vec3 c=shade(alb,n,vP,.82,.03,mix(.45,1.,low)*mix(1.,.34,in_),sun,vec3(0.));
        // Sunlight that comes back from the grass.
        c+=alb*uSunCol*uSunDir.y*farShadow(vP)*vec3(.150,.135,.075)*(.6-.4*n.y)*(1.-.8*in_);outColor=vec4(air(c,vP),1.);}`,
  }));
  wood.frustumCulled = false; wood.renderOrder = 4; group.add(wood); shadows.add(wood, caster('timber', 'void main(){gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}'), true, true);

  // Stones: thousands of places.
  const spots: number[][] = [[], [], [], [], [], []];
  const place = (x: number, z: number, size: number) => { if (land.shore(x, z) < 1.7) return; const k = Math.floor(rnd() * 3) + (size > .034 ? 3 : 0); spots[k]!.push(x, land.height(x, z) - size * (size > .034 ? .02 : .20), z, size, rnd() * 6.283, .45 + .4 * rnd(), rnd(), rnd()); if (size > .16) solids.push({ x, z, r: size * .8 }); };
  for (let i = 0, made = 0; i < 90000 && made < 5200; i++) { const r = 26 * rnd() ** .8, a = rnd() * 6.283, x = Math.cos(a) * r, z = Math.sin(a) * r - 4, t = land.track(x, z); if (t < .3 || rnd() > .35 + .65 * Math.sin(x * 2.1) * Math.sin(z * 1.7) + (t < .8 ? .4 : 0)) continue; place(x, z, .006 + .026 * rnd() ** 2.6 + (rnd() > .975 ? .022 : 0)); made++; }
  for (let i = 0; i < 46; i++) { const r = 5 + 20 * rnd(), a = rnd() * 6.283, x = Math.cos(a) * r, z = Math.sin(a) * r - 5; if (land.track(x, z) < .5) place(x, z, .05 + .20 * rnd() ** 2.4); }
  spots.forEach((list, k) => { const mesh = stones.lay(list, worn(300 + k * 17, k < 3 ? 1 : 6, k < 3 ? .02 : .05), true, false); if (mesh) group.add(mesh); });
  return { group, solids, perches };
}
