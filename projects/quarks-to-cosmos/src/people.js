// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Clean-room staff. Each person repeats a small work loop (walk, operate, carry, push, talk, repair). This file decides where they are and what their hands do; body.js turns that into a moving skeleton.
import { V, rng, smooth, clamp, mix, rot } from './gl.js';
import { POSE as H_, blend } from './hand.js';

const TAU = Math.PI * 2, WHITE = [.74, .755, .78], BLUE = [.50, .66, .78], STEEL = [.56, .57, .59], ORANGE = [.58, .22, .04], NAVY = [.09, .19, .38];
const turn = (a, b, t) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return a + d * t; };
const lerp3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
// ---------- paths ----------
function path(pts) {                                   // rounded corners, then arc length
  for (let k = 0; k < 3; k++) { const q = [pts[0]]; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1]; if (i) q.push([mix(a[0], b[0], .25), mix(a[1], b[1], .25)]); if (i < pts.length - 2) q.push([mix(a[0], b[0], .75), mix(a[1], b[1], .75)]); } q.push(pts[pts.length - 1]); pts = q; }
  const s = [0]; for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return { pts, s, len: s[s.length - 1] };
}
function at(p, d) { d = clamp(d, 0, p.len); let i = 1; while (i < p.s.length - 1 && p.s[i] < d) i++; const u = (d - p.s[i - 1]) / Math.max(1e-6, p.s[i] - p.s[i - 1]); return [mix(p.pts[i - 1][0], p.pts[i][0], u), mix(p.pts[i - 1][1], p.pts[i][1], u)]; }
const heading = (p, d) => { const a = at(p, d - .28), b = at(p, d + .28); return Math.atan2(b[0] - a[0], b[1] - a[1]); };
const RAMP = .55;
const walk = (pts, v = 1.05, T) => { const p = path(pts); return { walk: p, v: T ? p.len / (T - RAMP) : v, T: T || p.len / v + RAMP }; };
function along(w, t) { const v = w.v, e = w.T - RAMP, L = w.walk.len; return t < RAMP ? [v * t * t / (2 * RAMP), t / RAMP] : t < e ? [v * (t - RAMP / 2), 1] : [L - v * (w.T - t) ** 2 / (2 * RAMP), (w.T - t) / RAMP]; }

export class Crew {
  constructor(spots, F, hands, movers) {
    this.F = F; this.hands = hands; this.movers = movers; this.last = 0; const r = this.r = rng(41), side = (z0, s) => spots.filter(p => Math.abs(p.z - z0) < 5 && Math.sign(p.z - z0) === s && Math.abs(p.x) < 19), pickAt = (list, x, used) => { const q = list.filter(p => !used.has(p)).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0]; if (q) used.add(q); return q; };
    const used = new Set(), W = this.men = [], add = (segs, o = {}) => { let T = 0; for (const s of segs) T += s.T; const n = W.length, w = [1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1][n % 16], m = { segs, T, off: r() * T, c: WHITE, w, k: w ? .985 + r() * .055 : .97 + r() * .065, s: r(), walk: ['walk1', 'walk3', 'walk2'][n % 3], idle: ['idle1', 'idle2', 'idle3'][n % 3], ...o }; W.push(m); return m; };
    const act = (name, q, T, o = {}) => ({ act: name, x: q.sx, z: q.sz, face: q.face, y: q.y, port: q, T, ...o });
    // from one standing place to another along the aisle, keeping clear of the station in the middle
    const lane = (z0, a, b, w) => { const za = z0 + Math.sign(a.sz - z0) * w, zb = z0 + Math.sign(b.sz - z0) * w, d = Math.sign(b.sx - a.sx) || 1, P = [[a.sx, a.sz], [a.sx + d * .5, za]]; if (za !== zb) { let c = (a.sx + b.sx) / 2; if (!z0 && Math.abs(c) < 4.4) c = 4.4 * (a.sx + b.sx < 0 ? -1 : 1); P.push([c - d * .9, za], [c + d * .9, zb]); } P.push([b.sx - d * .5, zb], [b.sx, b.sz]); return P; };
    const S = (z0, s, kind) => side(z0, s).filter(p => p.kind === kind && (kind !== 'port' || p.free));
    // 0: operator at the wafer station, between the wafer and the monitor
    const st = { sx: -1.38, sz: .12, face: Math.PI / 2, y: .872 }, mon = { sx: 1.66, sz: .88, face: Math.PI + .10, y: 1.13, kz: .585, tz: .72 }, round = [[-1.38, .12], [-1.62, 1.15], [-.6, 1.62], [1.0, 1.66], [1.64, 1.42], [1.66, .88]];
    add([act('inspect', st, 9), walk(round, .85), act('type', mon, 10), walk([...round].reverse(), .85)], { off: 1.5 });
    // 1: colleague checking carriers on the trolley, then the back of the station
    const cart = { sx: -2.02, sz: -1.5, face: -Math.PI / 2, y: 1 }, back = { sx: -.35, sz: -1.16, face: 0, y: .872 };
    add([act('tablet', cart, 8), walk([[-2.02, -1.5], [-1.5, -1.75], [-.7, -1.7], [-.35, -1.16]], .8), act('inspect', back, 7), act('tablet', back, 5), walk([[-.35, -1.16], [-.7, -1.75], [-1.5, -1.8], [-2.02, -1.5]], .8)], { c: BLUE, off: 2 });
    // carriers: take a box from one tool, load it into another, bring it back
    for (const [s, xa, xb, z0, w] of [[-1, -9, 6, 0, 2.35], [1, 7, -7, 0, 2.7], [-1, -8, 9, -14.5, 1.0]]) {
      const P = S(z0, s, 'port'), a = pickAt(P, xa, used), b = pickAt(P, xb, used), c = pickAt(S(z0, s, 'screen'), xb, used); if (!a || !b) continue; const go = walk(lane(z0, a, b, w), .95), segs = [act('pick', a, 3), { ...go, hold: 1 }, act('place', b, 3)];
      if (c) segs.push(walk(lane(z0, b, c, w)), act('type', c, 7), walk(lane(z0, c, b, w))); else segs.push(act('tablet', b, 5)); segs.push(act('pick', b, 3), { ...walk(lane(z0, b, a, w), .95), hold: 1 }, act('place', a, 3), act('tablet', a, 5)); add(segs, { box: s > 0 ? ORANGE : NAVY, a, b, c: s > 0 ? WHITE : BLUE });
    }
    // operators doing the rounds of the screens
    for (const [z0, s, xs, w] of [[0, -1, [4, 12, -5], 1.95], [0, 1, [-4.5, 5, -12], 2.15], [14.5, 1, [-9, 0, 8], .9], [14.5, -1, [6, -6, 13], 1.2], [-14.5, 1, [3, -11, 12], 1.1]]) {
      const q = xs.map((x, i) => pickAt(S(z0, i === 1 && !z0 ? -s : s, 'screen'), x, used)).filter(Boolean); if (q.length < 2) continue; const segs = []; q.forEach((p, i) => { segs.push(act(i % 2 ? 'tablet' : 'type', p, 6 + r() * 5)); if (i % 2) segs.push(act('type', p, 4 + r() * 3)); segs.push(walk(lane(z0, p, q[(i + 1) % q.length], w), .95 + r() * .25)); }); add(segs, { c: r() < .4 ? BLUE : WHITE });
    }
    // trolley pusher: a long circuit of the main aisle
    { const z = 2.9, zz = -2.75, stop = (x, q, f) => ({ sx: x, sz: q, face: f, y: 1 }); add([{ ...walk([[-15, z], [15.5, z]], .85), push: 1 }, act('hold', stop(15.5, z, Math.PI / 2), 2.4), { ...walk([[15.5, z], [17.2, z], [17.2, zz], [15.5, zz], [6.5, zz]], .75), push: 1 }, act('hold', stop(6.5, zz, -Math.PI / 2), 4), { ...walk([[6.5, zz], [-15, zz], [-17, zz], [-17, z], [-15, z]], .85), push: 1 }, act('hold', stop(-15, z, Math.PI / 2), 2)], { cart: 1, off: 11 }); }
    // two people walking and talking
    { const A = [[4.6, 1.15], [12.4, 1.15]], B = [[12.4, .35], [4.6, .35]], o = .36, a1 = walk([[4.6, .72 - o], [12.4, .72 - o]], .8), a2 = walk([[4.6, .72 + o], [12.4, .72 + o]], .8, a1.T), b1 = walk([[12.4, .72 - o], [4.6, .72 - o]], .8), b2 = walk([[12.4, .72 + o], [4.6, .72 + o]], .8, b1.T), sp = (x, d, f) => ({ sx: x, sz: .72 + d * o, face: f, y: 1 });
      add([a1, act('talk', sp(12.4, -1, .35), 11, { turn: 0 }), b1, act('talk', sp(4.6, -1, -.35), 12, { turn: 0 })], { off: 6, chat: 1 }); add([a2, act('talk', sp(12.4, 1, Math.PI - .35), 11, { turn: 1 }), b2, act('talk', sp(4.6, 1, Math.PI + .35), 12, { turn: 1 })], { off: 6, c: BLUE, chat: 1 }); }
    // repair at the foot of a tool
    { const P = [...side(0, 1), ...side(0, -1)].filter(p => p.kind === 'port'), p = pickAt(P, 8, used); if (p) add([act('fix', p, 12), act('tablet', p, 6), act('fix', p, 10)], { off: 3 }); }
    this.at = new Float32Array(16 * 4); this.heads = []; this.out = new Float32Array(16 * 200); this.pose = []; W.forEach((m, i) => { m.tone = m.c === BLUE ? 1 : 0; m.skin = (i * .37 + .2) % 1; });
  }
  put(c, h, r, yaw, tilt, col, o = 0) { const a = this.out, j = this.j; if (j + 16 > a.length) return; a[j] = c[0]; a[j + 1] = c[1]; a[j + 2] = c[2]; a[j + 3] = r; a[j + 4] = h[0]; a[j + 5] = h[1]; a[j + 6] = h[2]; a[j + 7] = rot(yaw, tilt); a[j + 8] = col[0]; a[j + 9] = col[1]; a[j + 10] = col[2]; a[j + 11] = o.m || 0; a[j + 12] = o.ro ?? .72; a[j + 13] = o.k ?? 2; a[j + 14] = o.s || 0; a[j + 15] = o.g || 0; this.j += 16; }
  update(t) {
    const dt = t - this.last; this.last = t; this.j = 0; this.hands.clear(); this.pose.length = 0; if (!this.movers.ok) return this.out.subarray(0, 0); const M = this.men, st = M.map(m => this.state(m, t));
    for (let i = 0; i < M.length; i++) for (let j = i + 1; j < M.length; j++) { if (M[i].chat && M[j].chat) continue; const a = st[i], b = st[j], dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 1e-3; if (d < .8) { const p = (.8 - d) * .5 * smooth(.8, .6, d) / d; const wa = a.amp > .3 ? 1 : 0, wb = b.amp > .3 ? 1 : 0, n = wa + wb || 1; a.x -= dx * p * 2 * wa / n; a.z -= dz * p * 2 * wa / n; b.x += dx * p * 2 * wb / n; b.z += dz * p * 2 * wb / n; } }
    st.forEach((s, i) => { this.figure(M[i], s, t, dt); if (i < 16) { this.at.set([s.x, s.z, s.yaw, 1], i * 4); } });
    this.hands.upload(); return this.out.subarray(0, this.j);
  }
  state(m, t) {                                        // where in the loop, and the pose it asks for
    t = (t + m.off) % m.T; const at0 = t; let u = t, i = 0;   // everything below repeats exactly with the loop, so do the wrinkles that were computed for it
    while (u >= m.segs[i].T && i < m.segs.length - 1) { u -= m.segs[i].T; i++; } const g = m.segs[i], n = m.segs.length, nx = m.segs[(i + 1) % n], pv = m.segs[(i + n - 1) % n], s = { amp: 0, phase: 0, lean: 0, look: 0, nod: 0, low: 0, hands: null, w: 0, box: null, prop: null, act: g.act, walking: !!g.walk, clock: u, loop: at0 };
    if (g.walk) { const [d, a] = along(g, u), p = at(g.walk, d); Object.assign(s, { x: p[0], z: p[1], yaw: heading(g.walk, d), amp: clamp(a, 0, 1) * Math.min(1, g.v / .9), d, v: g.v, lean: .02 * a, nod: .03 }); if (g.hold) { s.hands = [[-.186, 1.09, .37], [.186, 1.09, .37]]; s.pose = [H_.side, H_.side]; s.w = 1; s.box = 'hand'; } else if (m.box) s.box = this.where(m, i); if (g.push) { s.hands = [[-.19, 1.0, .46], [.19, 1.0, .46]]; s.pose = [H_.bar, H_.bar]; s.w = 1; s.lean = .10; } if (m.chat) s.look = (m.c === BLUE ? 1 : -1) * Math.sin(s.yaw) * .5 * smooth(-.2, .5, Math.sin(u * .8 + (m.c === BLUE ? 2 : 0))) * smooth(0, .8, u); return s; }
    const T = g.T, e0 = pv.walk ? heading(pv.walk, pv.walk.len) : pv.face, e1 = nx.walk ? heading(nx.walk, 0) : nx.face, w = smooth(.1, .75, u) * smooth(T - .1, T - .75, u), k0 = smooth(0, .7, u), k1 = smooth(T - .65, T, u);
    s.x = g.x; s.z = g.z; s.yaw = turn(turn(e0, g.face, k0), e1, k1); s.w = w; 
    const n1 = (f, p = 0) => Math.sin(t * f + m.s * 40 + p), y = g.y;
    const q0 = g.port, fing = (k, on) => [0, 1, 2, 3].map(j => k * on * Math.max(0, Math.sin(t * (8.3 + j * .7) + j * 2.1 + m.s * 20 + 2 * n1(1.3, j))));
    if (g.act === 'type') { const touch = smooth(.35, .75, n1(.55)), on = smooth(-.4, .2, n1(.9, 2)), kz = q0.kz || .465; s.hands = [[-.095 + .03 * n1(1.3), y + .006, kz], lerp3([.095 + .035 * n1(1.1, 1), y + .006, kz], [.05 + .10 * n1(.8, 4), y + .43 + .07 * n1(1.0, 2), (q0.tz || .558) - .012 * (1 + n1(2.6, 1))], touch)]; s.pose = [H_.type, blend(H_.type, H_.point, touch)]; s.wig = [fing(.20, on), fing(.20, on * (1 - touch))]; s.lean = .12; s.nod = mix(.30, .02, touch); s.look = .10 * n1(.4); }
    else if (g.act === 'tablet') { const up = smooth(.3, .8, n1(.5, 1)); s.hands = [[-.075, 1.12, .33], [.035 + .05 * n1(2.1), 1.155 + .012 * (1 + n1(4.3, 1)) + .05 * up, .325 + .02 * n1(1.7, 2)]]; s.pose = [H_.under, H_.tap]; s.nod = mix(.42, -.05, up); s.look = up * .45 * n1(.33, 2); s.prop = 'tablet'; }
    else if (g.act === 'inspect') { const pt = smooth(.2, .7, n1(.42, 1)); s.lean = .37 + .03 * n1(.5); s.nod = .30; s.look = .22 * n1(.45, 3); s.hands = [[-.24, y + .002, .50], lerp3([.24, y + .002, .50], [.10 + .10 * n1(.9), 1.03 + .02 * n1(1.3), .74], pt)]; s.pose = [H_.flat, blend(H_.flat, H_.point, pt)]; }
    else if (g.act === 'pick' || g.act === 'place') { const v = g.act === 'pick' ? T - u : u, r = smooth(.75, 1.75, v), off = smooth(1.9, 2.5, v), D = .62, hy = mix(1.10, 1.055, r) + .05 * Math.sin(Math.PI * r), hz = mix(.37, D, r); s.w = 1 - smooth(2.3, 2.95, v); s.hands = [[-.186 - .07 * off, hy - .01 + .03 * off, mix(hz - .03 * r, .42, off)], [.186 + .07 * off, hy - .01 + .03 * off, mix(hz - .03 * r, .42, off)]]; const p = blend(H_.side, H_.open, off * .6); s.pose = [p, p]; s.lean = .20 * r * (1 - off); s.nod = .22; s.box = v > 1.82 ? g.port : [0, hy, hz]; }
    else if (g.act === 'hold') { s.hands = [[-.19, 1.0, .46], [.19, 1.0, .46]]; s.pose = [H_.bar, H_.bar]; s.w = 1; s.lean = .05; s.look = .7 * smooth(.2, .8, n1(.7)) * w; s.nod = .18; }
    else if (g.act === 'fix') { const a = t * 1.9 + m.s * 9, tw = .8 * Math.sin(a) * (Math.cos(a) > 0 ? 1 : .6); s.low = .43 * w; s.lean = .42; s.nod = .20; s.hands = [[-.17, .70 + .01 * n1(1.2), .625], [.10 + .006 * n1(2.1), .66, .47 + .006 * n1(3.3)]]; s.pose = [H_.press, { ...H_.tool, N: [.95 * Math.cos(tw), -.25 - Math.sin(tw), 0] }]; s.prop = 'driver'; }
    else if (g.act === 'talk') { s.turn = g.turn; s.w = 0; s.look = .10 * n1(.6); s.nod = .05 * Math.max(0, n1(2.2)); }
    if (m.box && !s.box) s.box = this.where(m, i); s.lean *= g.act === 'hold' ? 1 : w; s.nod *= w; s.look *= w; return s;
  }
  where(m, i) { for (let k = 0; k < m.segs.length; k++) { const g = m.segs[(i - k + m.segs.length * 2) % m.segs.length]; if (g.act === 'place') return g.port; if (g.act === 'pick' && k) return 'hand'; } return m.a; }
  figure(m, s, t, dt) {
    const F = this.F, k = m.k, r = this.movers.solve(m, s, t, dt), cy = Math.cos(s.yaw), sy = Math.sin(s.yaw), W = p => [s.x + p[0] * cy + p[2] * sy, F + p[1], s.z - p[0] * sy + p[2] * cy], D = v => [v[0] * cy + v[2] * sy, v[1], -v[0] * sy + v[2] * cy], i = this.men.indexOf(m), blue = m.c === BLUE ? 1 : 0, g = r.gloves, w = s.hands ? s.w : 0;
    this.pose.push({ m, s, r }); this.heads[i] = W(V.add(r.J[5], [0, .30 * k, 0]));
    g.forEach((h, e) => this.hands.add(!e, W(h.p), k * (m.w ? .93 : 1), D(h.R[2]), D(V.mul(h.R[1], -1)), D(h.A), h.c, h.th, h.op, blue));
    const box = (p, h, q, y = 0, tilt = 0, col, o) => this.put(W(p), h, q, s.yaw + y, tilt, col, o), seg = (p, q, R, col, o) => { let d = V.sub(q, p); if (d[1] < 0) d = V.mul(d, -1); const l = V.len(d) || 1e-3; this.put(W(V.mul(V.add(p, q), .5)), [R, l / 2 + R * .75, R * 1.06], R * .97, s.yaw + Math.atan2(d[0], d[2]), Math.acos(clamp(d[1] / l, 0, 1)), col, o); };
    if (s.prop === 'tablet' && w > .25) { const n = g[1].R[1], c0 = V.add(g[1].touch, V.add(V.mul(n, .007), [.055, 0, 0])); box(c0, [.105, .006, .075], .004, 0, -.55, [.10, .11, .13], { k: 0, ro: .2 }); box(V.add(c0, V.mul(n, .005)), [.095, .003, .065], .002, 0, -.55, [.30, .62, .80], { k: 0, ro: .15, g: .55 }); }
    if (s.prop === 'driver' && w > .5) { const f = g[0].R[2], q = z => V.add(g[0].touch, V.mul(f, z)); seg(q(-.045), q(.045), .012, [.62, .30, .03], { k: 0, ro: .3 }); seg(q(.05), q(.150), .0035, STEEL, { k: 0, m: .9, ro: .25 }); }
    if (m.box) { const b = s.box; if (b === 'hand') this.pod(W([0, 1.10, .37]), s.yaw, m.box); else if (Array.isArray(b)) this.pod(W(b), s.yaw, m.box); else if (b) this.pod([b.x, F + 1.055, b.z], 0, m.box); }
    if (m.cart) this.trolley(W([0, 0, .98]), s.yaw);
  }
  pod(p, yaw, col) { const o = { k: 0, ro: .10 }; this.put(p, [.185, .155, .17], .04, yaw, 0, col, o); this.put([p[0], p[1] + .172, p[2]], [.08, .018, .08], .012, yaw, 0, [.7, .7, .7], { k: 0, ro: .3 }); }
  trolley(p, yaw) {
    const c = Math.cos(yaw), s = Math.sin(yaw), P = (x, y, z) => [p[0] + x * c + z * s, p[1] + y, p[2] - x * s + z * c], o = { k: 6, m: .9, ro: .3 }; for (const y of [.32, .80]) this.put(P(0, y, 0), [.30, .018, .44], .012, yaw, 0, STEEL, o); for (const a of [-1, 1]) for (const b of [-1, 1]) { this.put(P(a * .275, .48, b * .41), [.014, .42, .014], .012, yaw, 0, STEEL, o); this.put(P(a * .275, .05, b * .41), [.018, .048, .048], .04, yaw, 0, [.06, .06, .07], { k: 0, ro: .5 }); }
    this.put(P(0, 1.0, -.52), [.25, .015, .015], .014, yaw, 0, STEEL, o); for (const a of [-1, 1]) this.put(P(a * .24, .95, -.47), [.013, .06, .05], .012, yaw, .0, STEEL, o); [[-.21, .975, NAVY], [.20, .975, ORANGE], [0, .50, NAVY]].forEach(([z, y, k]) => this.pod(P(0, y, z), yaw, k));
  }
}
