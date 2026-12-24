// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Voyager 1 as a small lit model, in metres. +z is the dish axis, which points home.
import { gl, Mesh, Program, V } from './gl.js';

const VERT = PJ => PJ + `in vec3 aP;in vec4 aN,aC;out vec3 vN;out vec4 vC;uniform float uMin,uDep;uniform vec3 uA1,uA2,uA3;void main(){vec3 q=aP+aN.xyz*(aN.w>0.?max(aN.w,uMin):0.),p=uA1*q.x+uA2*q.y+uA3*q.z;float th=aN.w>0.?clamp(aN.w/uMin,0.,1.):1.;vN=normalize(mix(uZ,uA1*aN.x+uA2*aN.y+uA3*aN.z,smoothstep(.3,1.,th)));vC=vec4(aC.rgb*mix(.42,1.,th),aC.a);gl_Position=pj(p);gl_Position.z=-dot(uZ,p)/uDep*gl_Position.w;}`;
const FRAG = `in vec3 vN;in vec4 vC;out vec4 o;uniform vec3 uZ,uY,uSun;uniform float uK;void main(){vec3 n=normalize(vN);if(dot(n,uZ)<0.)n=-n;float s=max(dot(n,uSun),0.),f=max(dot(n,uZ),0.),k=pow(max(dot(n,normalize(uSun+uZ)),0.),mix(14.,46.,vC.a));
vec3 c=vC.rgb*(vec3(1.,.93,.82)*s*.98+vec3(.50,.58,.72)*(.16+.30*f+.16*max(dot(n,uY),0.)))+mix(vec3(.10),vC.rgb*1.3,vC.a)*k*(.35+vC.a);o=vec4(c*uK,1.);}`;

const WHITE = [.86, .85, .82, .1], GREY = [.50, .51, .53, .3], DARK = [.085, .085, .095, .35], GOLD = [.95, .62, .20, 1], SILVER = [.74, .73, .70, .6], RTG = [.20, .20, .215, .4];
function build() {
  const P = [], N = [], C = []; const v = (p, n, r, c) => { P.push(...p); N.push(...n, r); C.push(...c); }, tri = (a, b, c, col) => { const n = V.norm(V.cross(V.sub(b, a), V.sub(c, a))); for (const p of [a, b, c]) v(p, n, 0, col); }, quad = (a, b, c, d, col) => { tri(a, b, c, col); tri(a, c, d, col); };
  const basis = z => { const x = V.norm(V.cross(Math.abs(z[2]) > .9 ? [1, 0, 0] : [0, 0, 1], z)); return [x, V.cross(z, x)]; };
  const rod = (a, b, r, c, n = 5) => { const [x, y] = basis(V.norm(V.sub(b, a))), d = i => { const t = i / n * 2 * Math.PI; return V.add(V.mul(x, Math.cos(t)), V.mul(y, Math.sin(t))); }; for (let i = 0; i < n; i++) { const p = d(i), q = d(i + 1); v(a, p, r, c); v(b, p, r, c); v(b, q, r, c); v(a, p, r, c); v(b, q, r, c); v(a, q, r, c); } };
  const can = (a, b, r0, r1, c, n = 16, cap = c) => { const z = V.norm(V.sub(b, a)), [x, y] = basis(z), at = (o, r, i) => { const t = i / n * 2 * Math.PI; return V.add(o, V.mul(V.add(V.mul(x, Math.cos(t)), V.mul(y, Math.sin(t))), r)); }; for (let i = 0; i < n; i++) { const n0 = V.sub(at([0, 0, 0], 1, i), [0, 0, 0]), n1 = at([0, 0, 0], 1, i + 1), A = at(a, r0, i), B = at(b, r1, i), D = at(b, r1, i + 1), E = at(a, r0, i + 1); v(A, n0, 0, c); v(B, n0, 0, c); v(D, n1, 0, c); v(A, n0, 0, c); v(D, n1, 0, c); v(E, n1, 0, c); if (r0) tri(a, A, E, cap); if (r1) tri(b, B, D, cap); } };
  const box = (o, s, c, z = [0, 0, 1], x = null) => { const X = x || basis(z)[0], Y = V.cross(z, X), p = (i, j, k) => V.add(o, V.add(V.mul(X, i * s[0] / 2), V.add(V.mul(Y, j * s[1] / 2), V.mul(z, k * s[2] / 2)))); for (const k of [-1, 1]) { quad(p(-1, -1, k), p(1, -1, k), p(1, 1, k), p(-1, 1, k), c); quad(p(k, -1, -1), p(k, 1, -1), p(k, 1, 1), p(k, -1, 1), c); quad(p(-1, k, -1), p(1, k, -1), p(1, k, 1), p(-1, k, 1), c); } };
  const truss = (a, b, w, step, r, c) => { const L = V.len(V.sub(b, a)), z = V.norm(V.sub(b, a)), [x, y] = basis(z), at = (t, i) => V.add(V.add(a, V.mul(z, t)), V.mul(V.add(V.mul(x, Math.cos(i * 2.0944)), V.mul(y, Math.sin(i * 2.0944))), w)), n = Math.round(L / step); for (let i = 0; i < 3; i++) { rod(at(0, i), at(L, i), r, c); for (let k = 0; k <= n; k++) { rod(at(k * L / n, i), at(k * L / n, i + 1), r * .6, c, 3); if (k < n) rod(at(k * L / n, i), at((k + 1) * L / n, i + 1), r * .6, c, 3); } } };
  // 3.7 m dish: front, back, rim, then the small mirror on its three legs
  const RD = 1.83, bowl = r => .10 + .56 * (r / RD) ** 2, seg = 56, ring = [.0, .32, .62, .92, 1.22, 1.52, RD];
  for (const [off, col] of [[0, WHITE], [-.05, [.66, .66, .66, .1]]]) for (let j = 0; j < ring.length - 1; j++) for (let i = 0; i < seg; i++) { const q = (r, i) => { const t = i / seg * 2 * Math.PI, sl = 1.12 * r / (RD * RD), l = Math.hypot(1, sl); return [[Math.cos(t) * r, Math.sin(t) * r, bowl(r) + off], [-Math.cos(t) * sl / l, -Math.sin(t) * sl / l, 1 / l]]; }, a = q(ring[j], i), b = q(ring[j + 1], i), c = q(ring[j + 1], i + 1), d = q(ring[j], i + 1); for (const e of [a, b, c, a, c, d]) v(e[0], e[1], 0, col); }
  for (let i = 0; i < seg; i++) { const e = i => [Math.cos(i / seg * 2 * Math.PI) * RD, Math.sin(i / seg * 2 * Math.PI) * RD, bowl(RD) - .025]; rod(e(i), e(i + 1), .035, SILVER, 4); }
  for (let i = 0; i < 12; i++) { const t = i / 12 * 2 * Math.PI, a = r => [Math.cos(t) * r, Math.sin(t) * r, bowl(r) - .075]; rod(a(.55), a(1.2), .018, GREY, 3); rod(a(1.2), a(RD), .014, GREY, 3); }
  can([0, 0, .10], [0, 0, .62], .26, .15, GREY); can([0, 0, 1.42], [0, 0, 1.52], .27, .22, WHITE, 20); for (let i = 0; i < 3; i++) { const t = i * 2.0944 + .5; rod([Math.cos(t) * 1.05, Math.sin(t) * 1.05, bowl(1.05)], [Math.cos(t) * .2, Math.sin(t) * .2, 1.44], .022, WHITE); }
  // ten-sided body with its covers, and the golden record
  for (let i = 0; i < 10; i++) { const p = (k, z, r = .89) => { const t = (k + .5) / 10 * 2 * Math.PI; return [Math.cos(t) * r, Math.sin(t) * r, z]; }; quad(p(i, -.62), p(i + 1, -.62), p(i + 1, -.13), p(i, -.13), DARK); tri([0, 0, -.62], p(i, -.62), p(i + 1, -.62), DARK); tri([0, 0, -.13], p(i, -.13), p(i + 1, -.13), DARK); if (i % 3 === 1) { const m = (a, b, u) => a.map((x, k) => x + (b[k] - x) * u), A = p(i, -.56, .905), B = p(i + 1, -.56, .905), D = p(i, -.19, .905), E = p(i + 1, -.19, .905); quad(m(A, B, .12), m(A, B, .88), m(D, E, .88), m(D, E, .12), [.62, .63, .66, .7]); } rod(p(i, -.13), p(i, .16), .018, GREY, 3); }
  { const t = 1.6 * Math.PI, d = [Math.cos(t), Math.sin(t), 0]; can(V.add(V.mul(d, .85), [0, 0, -.375]), V.add(V.mul(d, .91), [0, 0, -.375]), .21, .21, GOLD, 24); }
  // science boom and the steerable platform with the cameras
  truss([.85, 0, -.36], [3.05, 0, -.36], .13, .37, .020, SILVER); box([1.75, 0, -.12], [.34, .30, .24], DARK); box([2.15, .02, -.62], [.26, .26, .22], WHITE); box([2.55, 0, -.10], [.24, .32, .22], GREY); box([3.18, 0, -.36], [.40, .56, .34], DARK);
  { const q = V.norm([.25, .82, .50]); can([3.22, -.42, -.52], V.add([3.22, -.42, -.52], V.mul(q, 1.02)), .125, .125, WHITE); can([3.46, -.30, -.30], V.add([3.46, -.30, -.30], V.mul(q, .62)), .10, .10, WHITE); const o = [3.12, -.06, .02]; can(o, V.add(o, V.mul(q, .16)), .12, .27, GOLD, 20); }
  // the three power units, end to end on the opposite boom
  truss([-.85, 0, -.36], [-1.55, 0, -.44], .13, .35, .020, SILVER); for (let i = 0; i < 3; i++) { const a = [-1.56 - i * .56, 0, -.44 - i * .06], b = [a[0] - .50, 0, a[2] - .054]; can(a, b, .155, .155, RTG); for (let k = 0; k < 6; k++) { const t = k / 6 * 2 * Math.PI + .3, d = [0, Math.cos(t), Math.sin(t)]; quad(V.add(a, V.mul(d, .15)), V.add(b, V.mul(d, .15)), V.add(b, V.mul(d, .25)), V.add(a, V.mul(d, .25)), RTG); } }
  // 13 m magnetometer boom with a sensor at 7 m and at the tip, and two 10 m whip antennas at right angles
  { const d = V.norm([-.50, .82, .28]), a = [-.45, .74, -.30], at = s => V.add(a, V.mul(d, s)); can(a, at(.62), .16, .16, SILVER); truss(at(.5), at(13), .125, .50, .011, [.80, .70, .48, .5]); box(at(7), [.24, .24, .24], WHITE, d); box(at(13.1), [.24, .24, .24], WHITE, d); }
  for (const s of [1, -1]) rod([-.52, -.55, -.42], V.add([-.52, -.55, -.42], V.mul(V.norm([-.60, -.372, .708 * s]), 10)), .008, SILVER, 4);
  return new Mesh({ aP: [3, new Float32Array(P)], aN: [4, new Float32Array(N)], aC: [4, new Float32Array(C)] });
}

export const voyager = {
  init(PJ) { this.prog = new Program(VERT(PJ), FRAG); this.mesh = build(); return this.prog; },
  // base: camera uniforms; rel: camera minus craft in world metres; wpp: world metres per pixel there; dish: wanted dish width in pixels; home: direction to the Sun
  draw(base, rel, wpp, dish, home, roll, k) {
    const s = dish / 3.66 * wpp, z = home, x0 = V.norm(V.cross([0, 0, 1], z)), y0 = V.cross(z, x0), c = Math.cos(roll), n = Math.sin(roll);
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.BLEND);
    this.prog.use({ ...base, uC: V.mul(rel, 1 / s), uMin: .60 / (dish / 3.66), uDep: 24, uA1: V.add(V.mul(x0, c), V.mul(y0, n)), uA2: V.add(V.mul(y0, c), V.mul(x0, -n)), uA3: z, uSun: home, uK: k }); this.mesh.draw();
    gl.disable(gl.DEPTH_TEST); gl.depthMask(false); gl.enable(gl.BLEND);
  },
};
