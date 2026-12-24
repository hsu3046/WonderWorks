// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Moves a human skeleton: real captured motion underneath, then contact and weight on top.
// Motion: CMU Graphics Lab Motion Capture Database. Skeleton: MPFB2 (MakeHuman), 22 of its bones.
import { V, smooth, clamp, mix } from './gl.js';
import { asset } from './assets.js';
import { POSE as H_, blend, frame } from './hand.js';

export const PAR = [-1, 0, 1, 2, 3, 4, 3, 6, 7, 8, 3, 10, 11, 12, 0, 14, 15, 16, 0, 18, 19, 20], BONES = 22;   // pelvis, 3 spine, neck, head, left arm (collar, upper, fore, hand), right arm, left leg (thigh, calf, foot, ball), right leg
const TAU = Math.PI * 2, wrapA = a => { a %= TAU; return a > Math.PI ? a - TAU : a < -Math.PI ? a + TAU : a; };
// quaternions x y z w
const qm = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const qv = (q, v) => { const x = q[0], y = q[1], z = q[2], w = q[3], a = 2 * (y * v[2] - z * v[1]), b = 2 * (z * v[0] - x * v[2]), c = 2 * (x * v[1] - y * v[0]); return [v[0] + w * a + y * c - z * b, v[1] + w * b + z * a - x * c, v[2] + w * c + x * b - y * a]; };
const qa = (x, y, z, t) => { const s = Math.sin(t / 2); return [x * s, y * s, z * s, Math.cos(t / 2)]; };
const mixq = (a, b, t) => { const s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -1 : 1, r = [0, 1, 2, 3].map(i => a[i] * (1 - t) + b[i] * s * t), l = Math.hypot(...r) || 1; return r.map(v => v / l); };
function qb(x, y, z) {                                 // from three axes
  const [a, d, g] = x, [b, e, h] = y, [c, f, i] = z, t = a + e + i; let q; if (t > 0) { const s = Math.sqrt(t + 1) * 2; q = [(h - f) / s, (c - g) / s, (d - b) / s, s / 4]; } else if (a > e && a > i) { const s = Math.sqrt(1 + a - e - i) * 2; q = [s / 4, (b + d) / s, (c + g) / s, (h - f) / s]; } else if (e > i) { const s = Math.sqrt(1 + e - a - i) * 2; q = [(b + d) / s, s / 4, (f + h) / s, (c - g) / s]; } else { const s = Math.sqrt(1 + i - a - e) * 2; q = [(c + g) / s, (f + h) / s, s / 4, (d - b) / s]; } return q;
}
// turns the rest pair (direction, hinge) onto a new pair
const aim = (d0, h0, d, h) => { const F = (u, v) => { u = V.norm(u); v = V.norm(V.sub(v, V.mul(u, V.dot(u, v)))); return [u, v, V.cross(u, v)]; }, A = F(d0, h0), B = F(d, h), col = k => [0, 1, 2].map(r => B[0][r] * A[0][k] + B[1][r] * A[1][k] + B[2][r] * A[2][k]); return qb(col(0), col(1), col(2)); };
const spring = (s, k, goal, w, dt, z = 1) => { const o = s[k] ||= { x: goal, v: 0 }, n = Math.max(1, Math.ceil(dt * 90)), h = dt / n; for (let i = 0; i < n; i++) { o.v += ((goal - o.x) * w * w - 2 * z * w * o.v) * h; o.x += o.v * h; } return o.x; };

class Clip {
  constructor(d) { Object.assign(this, d); const b = Uint8Array.from(atob(d.q), c => c.charCodeAt(0)); this.q = Float32Array.from(new Int16Array(b.buffer), v => v / 32767); }
  at(u) {                                              // u runs 0..1 through the loop
    u = ((u % 1) + 1) % 1 * this.n; const i = Math.floor(u) % this.n, j = (i + 1) % this.n, f = u - Math.floor(u), Q = []; for (let b = 0; b < BONES; b++) { const a = (i * BONES + b) * 4, c = (j * BONES + b) * 4; Q.push(mixq([this.q[a], this.q[a + 1], this.q[a + 2], this.q[a + 3]], [this.q[c], this.q[c + 1], this.q[c + 2], this.q[c + 3]], f)); }
    return [Q, [0, 1, 2].map(k => mix(this.p[i][k], this.p[j][k], f))];
  }
}

export class Movers {
  async load() {
    const d = await (await fetch(asset('motion.json'))).json(); this.set(d);
  }
  set(d) {
    this.H = [d.H, d.Hw]; this.c = {}; for (const k in d) if (d[k].q) this.c[k] = new Clip(d[k]);
    // how far each walk has to be lowered for the standing foot to touch the floor, on both bodies
    for (const k in this.c) { const c = this.c[k], top = Math.max(...c.p.map(p => p[1])), mx = c.p.reduce((s, p) => s + p[0], 0) / c.n, mz = c.p.reduce((s, p) => s + p[2], 0) / c.n; c.p = c.p.map(p => [p[0] - (k.startsWith('talk') ? mx * .45 : c.stride ? 0 : mx), p[1] - top, p[2] - mz]); if (c.stride) { let s = 0, n = 0; for (let i = 0; i < c.n; i++) { const [Q, p] = c.at(i / c.n), { J } = this.fk(Q, [0, this.H[0][0][1] + p[1], 0], this.H[0]); for (const e of [0, 1]) if (this.down(c, i / c.n, e)) { s += J[16 + e * 4][1] - this.H[0][16][1]; n++; } } c.dy = -s / n; } }
    this.ok = true;
  }
  down(c, u, e) { const a = c.on[e * 2], l = c.on[e * 2 + 1]; return (((u - a) % 1) + 1) % 1 < l; }
  fk(Q, p, H, G = [], J = []) { for (let b = 0; b < BONES; b++) { const a = PAR[b]; G[b] = a < 0 ? Q[b] : qm(G[a], Q[b]); J[b] = a < 0 ? p : V.add(J[a], qv(G[a], V.sub(H[b], H[a]))); } return { G, J }; }
  // m: who, s: what is asked for (position, heading, hands ...), all in metres. Returns rotations and joints in the person's own frame, plus the gloves.
  solve(m, s, t, dt) {
    const k = m.k, H = m.H ||= this.H[m.w ? 1 : 0].map(v => V.mul(v, k)), sp = m.sp ||= {}, fresh = !m.feet || dt > .3 || dt < 0; if (fresh) { m.sp = {}; m.feet = null; dt = 1 / 60; } const S = m.sp;
    const cy = Math.cos(s.yaw), sy = Math.sin(s.yaw), out = p => [s.x + p[0] * cy + p[2] * sy, p[1], s.z - p[0] * sy + p[2] * cy], into = p => { const x = p[0] - s.x, z = p[2] - s.z; return [x * cy - z * sy, p[1], x * sy + z * cy]; };
    // captured motion: walking follows the distance covered, standing follows the clock
    const W = this.c[m.walk], a = s.walking ? s.amp : 0, A = fresh ? a : spring(S, 'a', a, 11, dt), ratio = Math.sqrt(clamp((s.v || .9) * W.T / W.stride / k, .45, 1.2)), stride = W.stride * k * ratio, u = (s.d || 0) / stride + m.s; if (s.walking) m.u = u; const I = this.c[s.act === 'talk' ? (s.turn ? 'talk2' : 'talk1') : m.idle], [Qw, pw] = W.at(m.u ?? 0), [Qi, pi] = I.at(s.act === 'talk' ? s.clock / I.T : s.loop / m.T * Math.max(1, Math.round(m.T / I.T)) + m.s * 7), Q = Qi.map((q, b) => A < .001 ? q : mixq(q, Qw[b], clamp(A, 0, 1)));
    const L = spring(S, 'lean', s.lean, 7, dt), low = spring(S, 'low', s.low, 5, dt), look = spring(S, 'look', s.look, 6, dt), nod = spring(S, 'nod', s.nod, 6, dt), calm = s.act === 'talk' ? .8 : .55;
    // heading: the head turns first, the chest a little later than the hips
    const turnv = fresh || dt < 1e-4 ? 0 : clamp(wrapA(s.yaw - (m.y0 ?? s.yaw)) / dt, -4, 4); m.y0 = s.yaw; const lag = spring(S, 'lag', turnv, 7, dt, .8);
    const X = (b, x) => { Q[b] = qm(Q[b], qa(1, 0, 0, x)); }, Y = (b, y) => { Q[b] = qm(Q[b], qa(0, 1, 0, y)); };
    if (s.act === 'talk') { const [Qr] = this.c[m.idle].at(s.clock / this.c[m.idle].T); for (let b = 6; b < 14; b++) Q[b] = mixq(Q[b], Qr[b], .36 * (1 - A)); }   // people talk with smaller gestures at work
    if (A < .999 && s.act !== 'talk') for (const b of [1, 2, 3, 4, 5]) Q[b] = mixq([0, 0, 0, 1], Q[b], mix(.75, 1, A));
    Q[0] = qm(qa(1, 0, 0, L * .50), Q[0]); X(1, L * .17); X(2, L * .17); X(3, L * .16); Y(1, -lag * .030); Y(3, -lag * .035 + look * .18); Y(4, look * .32 + lag * .05); Y(5, look * .50 + lag * .07); X(4, nod * .42 - L * .22); X(5, nod * .58 - L * .30);
    const pel = [mix(pi[0] * calm, pw[0], A) * k, 0, mix(pi[2] * .6, pw[2], A) * k - L * .16 - low * .16]; let ph = H[0][1] + (mix(pi[1] * .6 - .014, pw[1] + W.dy, A)) * k - low;
    // feet: planted where they landed, they only move in a step
    m.feet ||= [1, -1].map(d => ({ p: null, y: 0, h: 0 })); const F = m.feet, sideways = [0, 0], gait = this.fk(Q, [pel[0], ph, pel[2]], H), foot = [];
    for (const e of [0, 1]) {
      const f = F[e], d = e ? -1 : 1, b = 16 + e * 4, clip = gait.J[b], on = this.down(W, m.u ?? 0, e), ank = H[16][1];
      if (s.walking && a > .12) {
        const w = out([d * Math.max(.055 * k, d * mix(d * .105 * k, clip[0], .6)), 0, (clip[2] - H[16][2]) * ratio * Math.min(1, a * 1.15)]); f.step = null;
        if (!f.p) { f.p = w; f.y = s.yaw; }
        if (on) { if (!f.lock) { f.lock = 1; f.hold = [f.p[0], 0, f.p[2]]; f.hy = f.y; } const dx = f.hold[0] - w[0], dz = f.hold[2] - w[2], l = Math.hypot(dx, dz); if (l > .13) { f.hold[0] = w[0] + dx / l * .13; f.hold[2] = w[2] + dz / l * .13; } f.p = [f.hold[0], 0, f.hold[2]]; f.off = [f.hold[0] - w[0], f.hold[2] - w[2]]; f.y = f.hy; }
        else { f.lock = 0; const q = Math.exp(-dt * 10); f.off = f.off ? [f.off[0] * q, f.off[1] * q] : [f.p[0] - w[0], f.p[2] - w[2]]; f.p = [w[0] + f.off[0], 0, w[2] + f.off[1]]; f.y += wrapA(s.yaw - f.y) * (1 - Math.exp(-dt * 9)); }
        f.h = Math.max(0, clip[1] - ank) * clamp(a * 1.2, 0, 1); f.g = mixq([0, 0, 0, 1], gait.G[b], clamp(a * 1.2, 0, 1)); f.still = 0;
      } else {
        const st = s.act === 'fix' ? [d * .125, d > 0 ? .17 : -.15] : [d * (.092 + .02 * m.s), (m.s > .5 ? d : -d) * .035 + .005], q = out([st[0] * k, 0, st[1] * k]), wy = s.yaw + d * (.10 + .08 * m.s), o = F[1 - e]; f.lock = 0; f.off = null;
        if (!f.p) { f.p = q; f.y = wy; }
        const far = Math.hypot(f.p[0] - q[0], f.p[2] - q[2]), tw = Math.abs(wrapA(wy - f.y)), need = Math.max(far / .075, tw / .30);
        if (!f.step && (need > 1 || f.h > .012) && !o.step && (need >= (o.need || 0) - .05 || f.h > .012)) f.step = { u: 0, p: f.p, y: f.y, h: f.h, T: clamp(.30 + far * .35, .3, .5) };
        f.need = f.step ? 0 : need;
        if (f.step) { const z = f.step; z.u = Math.min(1, z.u + dt / z.T); const w = z.u * z.u * (3 - 2 * z.u); f.p = [mix(z.p[0], q[0], w), 0, mix(z.p[2], q[2], w)]; f.y = z.y + wrapA(wy - z.y) * w; f.h = Math.max(z.h * (1 - z.u), .055 * Math.sin(Math.PI * z.u)); sideways[0] -= d * .035 * Math.sin(Math.PI * z.u); if (z.u >= 1) { f.step = null; f.h = 0; } }
        f.g = mixq(f.g || [0, 0, 0, 1], [0, 0, 0, 1], 1 - Math.exp(-dt * 14));
      }
      const lp = into(f.p); foot.push([lp[0], ank + f.h, lp[2]]);
    }
    pel[0] += spring(S, 'side', sideways[0], 9, dt); const mid = [(foot[0][0] + foot[1][0]) / 2, (foot[0][2] + foot[1][2]) / 2]; if (A < .98) { pel[0] = mix(pel[0] + mid[0] * .7, pel[0], A); pel[2] = mix(pel[2] + mid[1] * .6, pel[2], A); }
    // sink the hips until both legs can reach
    const l1 = V.len(V.sub(H[15], H[14])), l2 = V.len(V.sub(H[16], H[15])); for (let i = 0; i < 3; i++) { let need = 0; for (const e of [0, 1]) { const h = V.add([pel[0], ph, pel[2]], qv(Q[0], V.sub(H[14 + e * 4], H[0]))), r = V.sub(foot[e], h), g = Math.hypot(r[0], r[2]), max = (l1 + l2) * .9985; if (V.len(r) > max) need = Math.max(need, -r[1] - Math.sqrt(Math.max(.01, max * max - g * g))); } ph -= need; }
    ph = fresh ? ph : spring(S, 'ph', ph, 24, dt); const { G, J } = this.fk(Q, [pel[0], ph, pel[2]], H);
    const two = (a, b, r1, r2, pole) => { let d = V.sub(b, a), l = V.len(d) || 1e-4; const n = V.mul(d, 1 / l); l = clamp(l, Math.abs(r1 - r2) + .01, (r1 + r2) * .9992); const c = (r1 * r1 + l * l - r2 * r2) / (2 * r1 * l), h = r1 * Math.sqrt(Math.max(0, 1 - c * c)), p = V.norm(V.sub(pole, V.mul(n, V.dot(pole, n)))); return [V.add(a, V.add(V.mul(n, r1 * c), V.mul(p, h))), V.add(a, V.mul(n, l)), V.norm(V.cross(n, p))]; };
    for (const e of [0, 1]) {
      const b = 14 + e * 4, d = e ? -1 : 1, f = F[e], fy = wrapA(f.y - s.yaw), knee0 = V.sub(gait.J[b + 1], V.mul(V.add(gait.J[b], gait.J[b + 2]), .5)), fwd = [Math.sin(fy) + d * low * .5, 0, Math.cos(fy)], pole = A > .1 ? V.add(V.mul(V.norm(knee0), clamp(V.len(knee0) * 6, 0, .7) * A), fwd) : fwd, [kn, an, hg] = two(J[b], foot[e], l1, l2, pole), D0 = V.sub(H[b + 2], H[b]), h0 = V.norm(V.cross(D0, [0, 0, 1]));
      G[b] = aim(V.sub(H[b + 1], H[b]), h0, V.sub(kn, J[b]), hg); G[b + 1] = aim(V.sub(H[b + 2], H[b + 1]), h0, V.sub(an, kn), hg); J[b + 1] = kn; J[b + 2] = an; G[b + 2] = qm(qa(0, 1, 0, fy), f.g); const toe = clamp((f.h - .02) * 9, 0, .5) * (A > .2 ? 1 : 0); J[b + 3] = V.add(an, qv(G[b + 2], V.sub(H[b + 3], H[b + 2]))); G[b + 3] = qm(G[b + 2], qa(1, 0, 0, -toe));
    }
    // arms: captured swing, or a reach that ends exactly on the thing being used
    const gloves = [], w0 = s.hands ? s.w : 0;
    for (const e of [0, 1]) {
      const b = 7 + e * 4, d = e ? -1 : 1, i = 1 - e, fx = v => [-d * v[0], v[1], v[2]], p1 = w0 && s.pose[i] ? s.pose[i] : H_.rest, w = w0 && s.hands[i] ? w0 : 0, tip = (R, at) => V.add(V.mul(R[0], -d * at[0]), V.add(V.mul(R[1], at[1]), V.mul(R[2], at[2]))); let P = H_.rest;
      if (w > .001) {
        const h = s.hands[i], g0 = [0, 1, 2].map(c => spring(S, 'h' + e + c, h[c], s.stiff || 17, dt)), R = frame(fx(p1.F), fx(p1.N)), goal = V.sub(g0, V.mul(tip(R, p1.at), k)), g = V.add(V.mul(J[b + 2], 1 - w), V.mul(goal, w)), r1 = V.len(V.sub(H[b + 1], H[b])), r2 = V.len(V.sub(H[b + 2], H[b + 1]));
        // the collar bone helps when the reach is long
        const sh = V.sub(g, J[b]), over = clamp((V.len(sh) / (r1 + r2) - .80) * 2.2, 0, .45) * w; if (over > 0) { const q = V.norm(V.sub(J[b], J[b - 1])), n = V.norm(V.add(q, V.mul(V.norm(sh), over * .5))), ax = V.cross(q, n), l = V.len(ax); if (l > 1e-4) { const r = qa(...V.mul(ax, 1 / l), Math.asin(clamp(l, 0, 1))); G[b - 1] = qm(r, G[b - 1]); J[b] = V.add(J[b - 1], qv(G[b - 1], V.sub(H[b], H[b - 1]))); } }
        const free = V.sub(J[b + 1], V.mul(V.add(J[b], J[b + 2]), .5)), pole = V.add(V.mul(V.norm(free), 1 - w), V.mul([d * (s.elbow ?? .55), -1, -.35], w)), [el, ha, hg] = two(J[b], g, r1, r2, pole), D0 = V.sub(H[b + 2], H[b]), n0 = V.norm(D0), e0 = V.sub(H[b + 1], H[b]), h0 = V.norm(V.cross(n0, V.sub(e0, V.mul(n0, V.dot(e0, n0)))));
        G[b] = aim(e0, h0, V.sub(el, J[b]), hg); G[b + 1] = aim(V.sub(H[b + 2], H[b + 1]), h0, V.sub(ha, el), hg); J[b + 1] = el; J[b + 2] = ha; G[b + 2] = G[b + 1]; P = blend(H_.rest, p1, w);
      }
      const Ar = V.norm(V.sub(J[b + 2], J[b + 1])), palm = qv(G[b + 2], this.palm[e]), F0 = V.norm(V.add(Ar, [0, -.12, .04])), Fh = w ? V.norm(V.add(V.mul(F0, 1 - w), V.mul(V.norm(fx(p1.F)), w))) : F0, Nh = w ? V.add(V.mul(palm, 1 - w), V.mul(V.norm(fx(p1.N)), w)) : palm, R = frame(Fh, Nh), wg = s.wig && w ? s.wig[i] : 0;
      gloves.push({ p: J[b + 2], R, A: Ar, c: wg ? P.c.map((v, j) => v + wg[j] * w) : P.c, th: P.th, op: P.op, touch: V.add(J[b + 2], V.mul(tip(R, P.at), k)), w });
    }
    return { G, J, H, gloves, yaw: s.yaw };
  }
  palm = [[-.776, -.631, -.03], [.776, -.631, -.03]];   // which way the palms face in the rest pose
}
