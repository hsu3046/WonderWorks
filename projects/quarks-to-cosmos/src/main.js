// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { gl, initGL, Program, fullscreen, FSV, target, msaaTarget, maxSamples, V, mul4, persp, view, clamp, smooth, mix } from './gl.js';
import { earth, wafer, loadImages } from './macro.js';
import { campus } from './campus.js';
import { room } from './room.js';
import { wires, fet, crystal, atom, nucleus, proton, quark, gate } from './micro.js';
import { unknown, phase, GUESS } from './unknown.js';
import { cosmos, GUESS_UP, LY } from './cosmos.js';
import { STAGES, LABELS, LMAX, LMIN, LEND, LEDGE, LTOP } from './text.js';
import { pick, sizeText, fmt } from './refs.js';
import * as sound from './sound.js';

// Seconds a stop needs per letter of its text. English takes about twice as many letters as Korean, for which .045 was tuned.
const READ = .0215;

const $ = i => document.getElementById(i), cv = $('view');
// drawing order: a scene that opens up to reveal the next one lies above it
const SCENES = [cosmos, atom, proton, unknown, quark, nucleus, crystal, fet, wires, earth, room, campus, wafer];
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const FOV = 32 * Math.PI / 180, TANH = Math.tan(FOV / 2), LAST = STAGES.length - 1, HOME = STAGES.findIndex(s => s.id === 'earth');
const S = { L: LMAX, goal: LMAX, yaw: 0, pitch: 0, vy: 0, vp: 0, t: 0, last: 0, touch: 0, tour: false, labels: true, rate: 2, way: 1, at: 0, pull: 0, lean: 0, fl: null, speed: 0, warp: 0, hit: 9, hitDir: -1, dwell: 0, spin: 0 };

// ---------- camera path: default elevation and heading for each scale ----------
const keys = (K) => L => { let s = 0; for (const o of [-.3, -.15, 0, .15, .3]) { const x = L + o; let v = K[0][1]; if (x <= K[K.length - 1][0]) v = K[K.length - 1][1]; else for (let i = 0; i < K.length - 1; i++) if (x <= K[i][0] && x > K[i + 1][0]) { v = mix(K[i + 1][1], K[i][1], (x - K[i + 1][0]) / (K[i][0] - K[i + 1][0])); break; } s += v / 5; } return s; };
const PITCH = keys([[29.5, 14], [27.4, 20], [26.9, 24], [26.3, 40], [25.8, 66], [25.4, 66], [24.75, 26], [22.6, 20], [21.2, 42], [20.2, 38], [19.3, 20], [17.4, 26], [16.5, 20], [13.2, 30], [11.9, 40], [8.96, 20], [8.7, 58], [7.6, 58], [6.6, 66], [6.1, 60], [5.6, 46], [4.6, 40], [3.2, 38], [2.6, 46], [1.9, 58], [1.3, 40], [.9, 32], [.3, 38], [-.4, 42], [-1.3, 54], [-2.2, 58], [-3.4, 62], [-4.3, 66], [-4.9, 56], [-5.6, 50], [-6.4, 48], [-7.0, 33], [-7.8, 24], [-8.6, 22], [-9.2, 20], [-10, 16], [-13, 12], [-15, 10], [-18, 8]]);
const YAW = keys([[29.5, 0], [27.05, 24], [26.2, 0], [25.4, 0], [24.75, 34], [22.5, 12], [21.15, 26], [19.3, 8], [17.35, -24], [13.15, -30], [11.85, -36], [9.0, 0], [7.6, 0], [5.4, 0], [3.0, 24], [1.8, 24], [.6, 30], [-1.4, 20], [-4.4, 26], [-6.4, 34], [-7.0, 50], [-8.4, 52], [-10, 46], [-18, 40]]);
const PMIN = keys([[8.6, -86], [7.9, -20], [7.6, 2], [6.4, 20], [5.5, 26], [3, 17], [2.6, 28], [1.7, 26], [1.2, 14], [0, 12], [-4.0, 24], [-5, 42], [-6.6, 40], [-7, 6], [-8.4, -10], [-9.2, -80], [-18, -80]]);

// ---------- colour behind everything ----------
const BG = [[2.4, .52, .62, .74], [1.7, .36, .41, .48], [-.55, .30, .34, .40], [-1.2, .045, .05, .062], [-5, .020, .023, .030], [-7, .036, .040, .050], [-8.6, .016, .024, .042], [-9.8, .004, .007, .016], [-18, .004, .004, .007], [-20, .0012, .0014, .0022]];
const bg = [1, 2, 3].map(i => keys(BG.map(k => [k[0], k[i]])));

// ---------- post ----------
const COMP = `in vec2 vUv;out vec4 o;uniform sampler2D t0,t1,t2;uniform vec4 uW;uniform vec3 uBg;
void main(){vec3 c=uBg*mix(.72,1.25,vUv.y);vec4 a;if(uW.x>0.){a=texture(t0,vUv);c=c*(1.-a.a*uW.x)+a.rgb*uW.x;}if(uW.y>0.){a=texture(t1,vUv);c=c*(1.-a.a*uW.y)+a.rgb*uW.y;}if(uW.z>0.){a=texture(t2,vUv);c=c*(1.-a.a*uW.z)+a.rgb*uW.z;}o=vec4(min(c,vec3(40.)),1.);}`;
const DOWN = `in vec2 vUv;out vec4 o;uniform sampler2D tA;uniform vec2 uD;uniform float uFirst;
vec3 s(vec2 d){vec3 c=texture(tA,vUv+d*uD).rgb;if(uFirst>.5){float l=max(c.r,max(c.g,c.b));c*=smoothstep(.75,2.2,l)/(1.+l*.12);}return c;}
void main(){o=vec4((s(vec2(-1.,-1.))+s(vec2(1.,-1.))+s(vec2(-1.,1.))+s(vec2(1.,1.)))*.2+s(vec2(0.))*.2,1.);}`;
const UP = `in vec2 vUv;out vec4 o;uniform sampler2D tA;uniform vec2 uD;uniform float uK;
vec3 s(float x,float y){return texture(tA,vUv+vec2(x,y)*uD).rgb;}
void main(){o=vec4((s(0.,0.)*4.+(s(-1.,0.)+s(1.,0.)+s(0.,-1.)+s(0.,1.))*2.+s(-1.,-1.)+s(1.,-1.)+s(-1.,1.)+s(1.,1.))/16.*uK,1.);}`;
// uWarp: 0 at rest, 1 at full speed (radial streaks, colour split); uHit: seconds since arrival (one ripple); uCh: tension before launch
const FINAL = `in vec2 vUv;out vec4 o;uniform sampler2D tA,tB;uniform float uWarp,uHit,uCh,uPh,uAsp;
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float n1(float x){float i=floor(x),f=fract(x);return mix(h(vec2(i,3.)),h(vec2(i+1.,3.)),f*f*(3.-2.*f));}
void main(){vec2 d=vUv-.5,e=d*vec2(uAsp,1.);float r=length(e);vec2 uv=vUv;
  if(uHit<1.){float q=r-uHit*1.25;uv-=d/max(r,.02)*exp(-q*q*180.)*pow(1.-uHit,2.)*.016;}
  uv=.5+(uv-.5)*(1.-uCh*.035*(1.-r*r));
  vec3 c;if(uWarp>.004){float j=h(gl_FragCoord.xy+fract(uT)*7.),k=uWarp*.34*smoothstep(.02,.55,r);vec3 s=vec3(0.),w=vec3(0.);for(int i=0;i<14;i++){float t=(float(i)+j)/14.;vec3 g=vec3(.55+.9*t,1.,1.45-.9*t);s+=(texture(tA,.5+(uv-.5)*(1.-k*t)).rgb)*g;w+=g;}c=s/w;}else c=texture(tA,uv).rgb;
  c+=texture(tB,uv).rgb*(.75+.5*uWarp);
  if(uWarp>.03){float a=atan(e.y,e.x)*24.,l=log(max(r,.004));float s=pow(n1(a*2.3+7.),7.)*smoothstep(.25,1.,sin(l*5.-uPh*2.+n1(a)*30.));s+=pow(n1(a*5.1+90.),9.)*smoothstep(.4,1.,sin(l*8.-uPh*3.1+n1(a*3.)*40.));c+=(c*1.2+vec3(.16,.20,.26))*s*uWarp*smoothstep(.10,.75,r)*1.5;}
  c*=1.-dot(d,d)*(.42+uCh*1.5+uWarp*.7);c=aces(c*.86);c=pow(c,vec3(1./2.2));c+=(h(gl_FragCoord.xy+fract(uT)*91.)-.5)/200.;o=vec4(c,1.);}`;

let P = {}, rt = null, W = 0, H = 0, samples = 0;
const STEPS = [.5, .62, .75, .87, 1], Q = { avg: 16, n: 0, from: 0, late: 24, drops: 0, stage: -1, best: {}, rest: false, mv: 0, qr: 4, rn: 0, ra: 33 }; let qi = 4;
function resize() {
  const dpr = Math.min(devicePixelRatio || 1, 2), cw = cv.clientWidth, ch = cv.clientHeight; if (cw < 2 || ch < 2) return; let k = dpr * STEPS[Q.rest ? Math.max(qi, Q.qr) : qi]; const cap = Math.sqrt(3.6e6 / (cw * ch)); k = Math.min(k, Math.max(cap, .5));
  const w = Math.max(2, Math.round(cw * k)), h = Math.max(2, Math.round(ch * k)); if (rt && w === W && h === H) return; W = w; H = h; cv.width = w; cv.height = h;
  if (rt) { rt.ms && rt.ms.free(); rt.l.forEach(t => t.free()); rt.hdr.free(); rt.b.forEach(t => t.free()); }
  samples = Math.min(maxSamples, (Q.rest ? Math.max(qi, Q.qr) : qi) > 1 ? 4 : 2);
  rt = { ms: samples > 1 ? msaaTarget(w, h, samples) : null, l: [0, 1, 2].map(i => target(w, h, { depth: !(samples > 1) })), hdr: target(w, h, {}), b: [] };
  let a = w >> 1, b = h >> 1; for (let i = 0; i < 6 && Math.min(a, b) > 6; i++) { rt.b.push(target(a, b, {})); a >>= 1; b >>= 1; }
}
const bind = (t) => { gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.fb : null); gl.viewport(0, 0, t ? t.w : W, t ? t.h : H); };

// ---------- frame ----------
const F = { cams: {} };
const nz = (t, k) => Math.sin(t * 13.1 + k) + Math.sin(t * 23.7 + k * 2.3) * .6;
function camera() {
  const bounce = S.hit < 1.2 && !still ? S.hitDir * .045 * Math.exp(-5.5 * S.hit) * Math.sin(11 * S.hit) : 0;
  const L = clamp(S.L + S.lean + bounce, LMIN - .2, LTOP + .2), asp = W / H, sway = still ? 0 : Math.sin(S.t * .11) * 3.2, w = still ? 0 : S.warp; const lo = PMIN(L), hi = 87, base = PITCH(L); S.pitch = clamp(S.pitch, lo - base, hi - base);
  const p = (base + S.pitch + nz(S.t, 1) * w * .35) * Math.PI / 180, y = (YAW(L) + S.yaw + S.spin + sway + nz(S.t, 5) * w * .35) * Math.PI / 180;
  const dir = [Math.cos(p) * Math.sin(y), Math.sin(p), Math.cos(p) * Math.cos(y)]; let right = V.norm(V.cross([0, 1, 0], dir)), up = V.cross(dir, right);
  const roll = S.fl && !still ? S.fl.roll * Math.sin(Math.PI * smooth(.1, 1, S.fl.t / S.fl.T)) : 0; if (roll) { const c = Math.cos(roll), s = Math.sin(roll), r = V.add(V.mul(right, c), V.mul(up, s)); up = V.add(V.mul(up, c), V.mul(right, -s)); right = r; }
  const th = Math.tan(FOV / 2 + w * .30 - Math.abs(S.pull) * .035), k = Math.max(1, .92 / asp); Object.assign(F, { L, t: S.t, dir, right, up, th, tan: [th * asp, th], asp, dist: 10 ** L / (2 * TANH) * k, k: k * th / TANH });
}
function sceneCam(s) {
  if (s === cosmos) return { uCam: [0, 0, 0], uT: S.t % 3600, uL: F.L, uPx: 2 * F.th / H, uRes: [W, H] };
  const B = s === earth && F.earth || F;
  const U = typeof s.U === 'function' ? s.U(F.L) : s.U, d = S.look ? S.lookD : F.dist / U, tg = S.look || s.target(F.L), pos = V.add(tg, V.mul(B.dir, d)), n = d * .035, f = Math.max(d * s.far, 4 * V.len(tg));
  const vp = mul4(persp(2 * Math.atan(F.th), F.asp, n, f), view(pos, B.right, B.up, B.dir)); F.cams[s.id] = { vp, d, tg };
  return { uVP: new Float32Array(vp), uCam: pos, uT: S.t % 3600, uL: F.L, uPx: 2 * F.th / H, uRes: [W, H] };
}
cv.addEventListener('ww-redraw', render);
function render() {
  camera(); let live = []; F.cams = {}; const far = cosmos.on && cosmos.w(F.L) > 0 && cosmos.progs.every(p => p.ready); if (far) cosmos.tick(F); else F.earth = null; earth.sky = far ? 1 - cosmos.w(F.L) : 1;
  for (const s of SCENES) { if (S.look && s !== room) continue; const w = s.w(F.L); if (w > .002 && s.on && s.progs.every(p => p.ready)) { if (!s.seen) { s.seen = 1; warm = performance.now() + 900; } live.push([s, w, sceneCam(s)]); } }
  while (live.length > 3) live.splice(live.reduce((m, l, i) => l[1] < live[m][1] ? i : m, 0), 1);
  gl.disable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  for (const [s, , c] of live) if (s.prep) s.prep(c, F, W, H);
  live.forEach(([s, , c], i) => {
    const tg = rt.ms || rt.l[i]; bind(tg); gl.clearColor(0, 0, 0, 0); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.depthFunc(gl.LEQUAL);
    s.draw(c, F);
    if (rt.ms) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, rt.ms.fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, rt.l[i].fb); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, rt.ms.fb); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]); }
  });
  gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); const w = live.map(l => l[1]);
  bind(rt.hdr); P.comp.use({ t0: rt.l[0].t, t1: rt.l[1].t, t2: rt.l[2].t, uW: [w[0] || 0, w[1] || 0, w[2] || 0, 0], uBg: bg.map(f => f(F.L)) }); fullscreen();
  rt.b.forEach((t, i) => { const s = i ? rt.b[i - 1] : rt.hdr; bind(t); P.down.use({ tA: s.t, uD: [1 / s.w, 1 / s.h], uFirst: i ? 0 : 1 }); fullscreen(); });
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = rt.b.length - 1; i > 0; i--) { const s = rt.b[i], t = rt.b[i - 1]; bind(t); P.up.use({ tA: s.t, uD: [1 / s.w, 1 / s.h], uK: .82 }); fullscreen(); } gl.disable(gl.BLEND);
  bind(null); P.fin.use({ tA: rt.hdr.t, tB: rt.b[0].t, uT: S.t % 100, uWarp: still ? 0 : S.warp, uHit: still ? 1 : Math.min(1, S.hit), uCh: Math.abs(S.pull), uPh: F.L * 3, uAsp: F.asp }); fullscreen();
}

// ---------- read-outs ----------
const POW = '⁰¹²³⁴⁵⁶⁷⁸⁹', tiny = m => { const e = Math.floor(Math.log10(m) + 1e-9); return Math.round(m / 10 ** e) + ' × 10⁻' + [...String(-e)].map(c => POW[c]).join('') + ' m'; };
const len = m => m < .99e-15 ? tiny(m) : fmt(m).join(' ');
// the big figure: how tall the picture is, in the unit people use for that size
const big = m => { if (m >= .99e-17) return fmt(m, 2); let e = Math.floor(Math.log10(m)), d = Math.round(m / 10 ** e); if (d > 9) { d = 1; e++; } return [`${d} × 10<sup>−${-e}</sup>`, 'm']; };
const el = { exp: $('exp'), unit: $('unit'), cap: $('cap'), bar: $('bar'), barT: $('barText'), name: $('name'), text: $('text'), thumb: $('thumb'), labels: $('labels'), rule: $('rule'), guess: $('guess'), ref: $('ref'), refT: $('refText'), refS: $('refSvg'), stage: $('stage') };
let stage = -1, shown = '', ref = null;
// the ruler shows one journey at a time: Earth at the top going down, or Earth at the bottom going up
const KNOWN = .90, yOf = L => S.way > 0 ? (L >= LEND ? (LMAX - L) / (LMAX - LEND) * KNOWN : KNOWN + (LEND - L) / (LEND - LMIN) * (1 - KNOWN)) * 100 : (L <= LEDGE ? 1 - (L - LMAX) / (LEDGE - LMAX) * KNOWN : (LTOP - L) / (LTOP - LEDGE) * (1 - KNOWN)) * 100;
const atY = y => S.way > 0 ? (y <= KNOWN ? LMAX - y / KNOWN * (LMAX - LEND) : LEND - (y - KNOWN) / (1 - KNOWN) * (LEND - LMIN)) : (y >= 1 - KNOWN ? LMAX + (1 - y) / KNOWN * (LEDGE - LMAX) : LTOP - y / (1 - KNOWN) * (LTOP - LEDGE));
$('marks').innerHTML = STAGES.map((s, i) => `<button type="button" data-i="${i}"${s.mark ? ` class="q" aria-label="${s.name}"` : ''}><span>${s.mark || s.name}</span></button>`).join('');
const marks = [...$('marks').children];
function drawRuler() { marks.forEach((m, i) => { m.hidden = S.way > 0 ? i < HOME : i > HOME; m.style.top = yOf(STAGES[i].L).toFixed(2) + '%'; }); $('ticks').innerHTML = Array.from({ length: S.way > 0 ? 26 : 20 }, (_, i) => S.way > 0 ? 7 - i : 8 + i).map(d => `<i style="top:${yOf(d).toFixed(2)}%"></i>`).join(''); $('ruler').classList.toggle('up', S.way < 0); }
const whole = s => s.replace(/ · (.+)$/, ' · <em>$1</em>');   // keep a size and its unit on one line
const tags = LABELS.map(l => { const d = document.createElement('div'); d.innerHTML = '<i></i><span></span>'; if (/^(p\d|earth|moon|sun|voyager|ring\d+|acen|sirius|barnard|procyon|eri|wolf|betel|rigel|polaris|antares|m31|m33|lmc|dark)$/.test(l[1])) d.className = 'bare'; d.lastChild.innerHTML = whole(l[2]); el.labels.append(d); return d; });
const gateTag = tags[LABELS.findIndex(l => l[2] === 'gate')].lastChild;
// Names wrap on a phone, and they give way to the page's own text. Measure it all again when the layout changes.
let sayBoxes = null;
const remeasure = () => { sayBoxes = null; tags.forEach(d => { d._w = d._h = 0; }); };
addEventListener('resize', remeasure); document.fonts?.ready.then(remeasure);
const stageOf = L => { let i = 0; while (i < LAST && L <= STAGES[i + 1].from) i++; return i; };
function hud() {
  const L = F.L, cw = cv.clientWidth, ch = cv.clientHeight, mpp = 10 ** L * F.k / ch, flying = !!S.fl && S.fl.d > .3;
  const mx = mpp * Math.min(150, cw * .32), un = mx > .1 * LY ? LY : 1, max = mx / un, e = 10 ** Math.floor(Math.log10(max)), v = (max / e >= 5 ? 5 * e : max / e >= 2 ? 2 * e : e) * un, b2 = big(mpp * ch), t = b2[0] + b2[1] + v;
  el.bar.style.width = (v / mpp).toFixed(1) + 'px'; if (t !== shown && !el.deep) { shown = t; el.exp.innerHTML = b2[0]; el.unit.textContent = b2[1]; el.barT.textContent = len(v); }
  el.thumb.style.top = clamp(yOf(L), 0, 100) + '%'; if (el.stage.classList.contains('fly') !== flying) el.stage.classList.toggle('fly', flying);
  const deep = (L < -34.6 || L > LTOP - .4) && !flying; if (deep !== el.deep) { el.deep = deep; el.since = S.t; el.stage.classList.toggle('deep', deep); el.cap.textContent = deep ? 'No way to measure this' : 'Height of this view'; if (deep) el.unit.textContent = ''; else shown = ''; }
  if (deep) { const k = S.t - el.since, x = L > 0 || k > 1.5 && Math.sin(S.t * 1.3) < .985 ? '?' : `10<sup>−${19 + Math.floor(Math.abs(Math.sin(Math.floor(S.t * 14) * 91.7)) * 17)}</sup>`; if (el.dx !== x) { el.dx = x; el.exp.innerHTML = x; } } else el.dx = '';
  { const hi = L > 0, G = hi ? GUESS_UP : GUESS, g = deep ? phase(S.t - (hi ? cosmos : unknown).t0) : null, a = g ? g.a : 0; if (g && g.i >= 0 && el.gi !== g.i + (hi ? 9 : 0)) { el.gi = g.i + (hi ? 9 : 0); el.guess.innerHTML = `<b>${G[g.i][0]}</b><span>${G[g.i][1]}</span>`; } if (el.ga !== a) { el.ga = a; el.guess.style.opacity = a.toFixed(2); } }
  const i = flying ? stage : stageOf(L);
  if (i !== stage) { stage = i; el.name.textContent = STAGES[i].name; el.text.textContent = STAGES[i].text; sayBoxes = null; marks.forEach((m, k) => m.setAttribute('aria-current', k === i ? 'true' : 'false')); }
  const rm = pick(mpp, Math.min(180, ch * .24)); if (rm !== ref) { ref = rm; if (rm) { el.refS.setAttribute('viewBox', `-2 -2 104 ${rm[2] + 4}`); el.refS.innerHTML = rm[3]; el.refT.innerHTML = whole(rm[1] + ' · ' + sizeText(rm[4] || rm[0])); } }
  el.ref.style.opacity = rm && S.labels && !flying ? 1 : 0; if (rm) { const w = rm[0] / mpp * 1.04; el.refS.style.width = w.toFixed(1) + 'px'; el.refS.style.height = (w * (rm[2] + 4) / 104).toFixed(1) + 'px'; }
  if (STAGES[stage].id === 'fet') { const g = gate(S.t) > .5 ? 'Gate · on' : 'Gate · off'; if (gateTag.textContent !== g) gateTag.textContent = g; }
  if (flying) sayBoxes = null; else sayBoxes ||= [el.name, el.text, $('exp').parentNode, el.cap, $('barText'), $('ww-signature')].filter(Boolean).map(e => { const g = document.createRange(); g.selectNodeContents(e); const r = g.getBoundingClientRect(); return [r.left, r.bottom, r.width, r.height]; });
  const q = proton.q, put = sayBoxes ? [...sayBoxes] : []; LABELS.forEach((l, k) => {
    const d = tags[k], c = l[0] === 'cosmos' ? cosmos.cam && L > 6.8 && F : F.cams[l[0]]; let a = S.labels && c && !flying ? smooth(l[3], l[3] - .12, L) * smooth(l[4], l[4] + .12, L) : 0; if (a > .01) {
      let p = l[1], n = null; if (l[0] === 'cosmos') { n = cosmos.where(p); p = n ? [0, 0, 0] : null; } else if (typeof p === 'string') { if (p[0] === 'm') p = room.crew ? room.crew.heads[+p[1]] : null; else if (p[0] === 'q') p = q ? q[+p[1]] : null; else if (p === 'j') p = q ? V.mul(V.add(V.add(q[0], q[1]), q[2]), 1 / 3) : null; else { const r = 10 ** -(+p[1]), an = .72; p = V.add(V.mul(F.right, r * Math.cos(an)), V.mul(F.up, r * Math.sin(an))); } }
      if (p) { const m = c.vp, w = n ? 1 : m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15], x = n ? n[0] : (m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w, y = n ? n[1] : (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w; if (w > 0 && Math.abs(x) < .93 && Math.abs(y) < .9 && (cw < 761 || (x * .5 + .5) * cw < cw - 300)) { const r = n ? (cosmos.pxr?.[l[1]] || 0) * ch / H * .71 : 0, X = (x * .5 + .5) * cw, lf = X + r + (d._w ||= d.lastChild.offsetWidth) + 16 > cw - (cw < 761 ? 26 : 190); if (d._l !== lf) { d._l = lf; d.classList.toggle('left', lf); }
        const sh = lf ? Math.max(0, Math.round(14 + d._w + r - X)) : 0; if (d._s !== sh) { d._s = sh; d.lastChild.style.translate = sh ? sh + 'px' : ''; }   // a long name stays inside a narrow screen
        d.style.transform = `translate(${(X + (lf ? -r : r)).toFixed(1)}px,${((.5 - y * .5) * ch - r).toFixed(1)}px)`; } else a = 0;
        if (a) { let X = (x * .5 + .5) * cw; const Y = (.5 - y * .5) * ch, wd = d._w + 14, ht = (d._h ||= d.lastChild.offsetHeight) + 6; if (d._l) X -= wd - d._s; if (put.some(b => X < b[0] + b[2] && X + wd > b[0] && Y - ht < b[1] && b[1] - b[3] < Y)) a = 0; else put.push([X, Y, wd, ht]); } } else a = 0;
    } if (d._a !== a) { d._a = a; d.style.opacity = a.toFixed(2); d.style.visibility = a > .01 ? 'visible' : 'hidden'; }
  });
}

// ---------- travel: rest, lean in, surge, brake hard ----------
const CURVE = (() => { const n = 256, a = new Float32Array(n + 1); let s = 0; for (let i = 0; i < n; i++) { const t = (i + .5) / n; s += Math.pow(t, 2.5) * Math.pow(1 - t, .85); a[i + 1] = s; } return t => { const x = clamp(t, 0, 1) * n, i = Math.min(n - 1, x | 0); return mix(a[i], a[i + 1], x - i) / s; }; })();
function fly(to, T) {
  to = clamp(to, LMIN, LTOP); const from = S.L + S.lean, d = Math.abs(to - from); S.pull = S.lean = 0; S.L = from; if (d < .004) { S.L = S.goal = to; S.fl = null; navState(); return; }
  S.fl = { from, to, d, t: 0, T: Math.max(T || (Math.max(to, from) > LMAX + .1 ? clamp(1.5 + .62 * d, 1, 4.2) : clamp(1.05 + .44 * d, .7, 3.4)), d > 12 && to < -30 ? 6.4 : 0), moon: d < 6 && Math.min(from, to) < 8.2 && Math.max(from, to) > 8.7, roll: (d > .6 ? .10 : 0) * (stageOf(to) % 2 ? 1 : -1) * (to < from ? 1 : -1) }; S.goal = to; navState(); if (d > .5) sound.launch(); poke();
}
const near = () => { let b = 0; STAGES.forEach((s, i) => { if (Math.abs(s.L - S.L) < Math.abs(STAGES[b].L - S.L)) b = i; }); return b; };
function step(d) { // +1 = one stop further along the chosen way; past the last stop the journey rewinds to Earth, and Earth is where it starts
  const L = S.L, deeper = d * S.way > 0; if (d < 0 && Math.abs(L - LMAX) < .05) return; const i = deeper ? STAGES.findIndex(s => s.L < L - .05) : STAGES.findLastIndex(s => s.L > L + .05);
  if (i < 0) { if (d > 0) fly(LMAX, 7.5); return; } fly(STAGES[i].L);
}
const atEnd = L => S.way > 0 ? L < STAGES[LAST].L + .3 : L > STAGES[0].L - .3;
function setWay(w, go) {                               // smaller than Earth (1) or bigger than Earth (-1); chosen by hand, the trip starts again from Earth
  if (w !== S.way) { S.way = w; el.end = null; drawRuler(); const b = $('way'); b.setAttribute('aria-label', w > 0 ? 'Direction: smaller, down to quarks. Press to go bigger, out to the universe' : 'Direction: bigger, out to the universe. Press to go smaller, down to quarks'); b.classList.toggle('up', w < 0); }
  if (go) { const d = Math.abs((S.fl ? S.fl.to : S.goal) - LMAX); if (S.fl || d > .05) fly(LMAX, clamp(1 + .3 * Math.abs(S.L - LMAX), 1, 5)); else if (S.tour) S.dwell = 99; } navState();
}
function advance(dt) {
  S.t += still ? dt * .35 : dt; S.hit += dt; const L0 = S.L;
  if (S.fl) { const f = S.fl; f.t += dt * S.rate; { const p = still || f.d < .5 ? 0 : Math.sin(Math.PI * clamp(f.t / .42, 0, 1)); S.lean = p * .06 * Math.sign(f.from - f.to); S.pull = p * .9 * Math.sign(f.from - f.to); } if (f.moon && S.L > 8.335 && S.L < 8.47) f.t -= dt * S.rate * mix(.90, .55, smooth(8.36, 8.47, S.L)); S.L = mix(f.from, f.to, CURVE(f.t / f.T)); if (f.t >= f.T) { S.L = S.goal = f.to; S.fl = null; S.dwell = S.lean = S.pull = 0; navState(); if (f.d > .4) { S.hit = 0; S.hitDir = Math.sign(f.to - f.from); sound.land(clamp(f.d / 2, .4, 1)); } } }
  else {
    S.lean *= Math.exp(-dt * 8); S.pull *= Math.exp(-dt * 8);
    S.L += (S.goal - S.L) * (1 - Math.exp(-dt * 7.5)); if (Math.abs(S.goal - S.L) < 2e-4) S.L = S.goal;
    if (S.tour) { S.dwell += dt * S.rate; const i = near(); if (S.dwell > (STAGES[i].stay * S.rate || 2.6 + STAGES[i].text.length * READ)) { S.dwell = 0; const k = i + S.way; if (k < 0 || k > LAST) { tour(false); fly(LMAX, 7.5); } else fly(STAGES[k].L); } }
  }
  S.spin = S.tour ? S.spin + dt * 1.6 * S.rate : S.spin * Math.exp(-dt * 1.5);
  for (const q of [unknown, cosmos]) q.eye[2] *= Math.exp(-dt * 1.1);
  const v = dt > 0 ? Math.abs(S.L - L0) / dt : 0; S.speed += (v - S.speed) * (1 - Math.exp(-dt * 11)); S.warp = smooth(.75, 2.9, S.speed); sound.update(S.L, S.speed, S.pull);
  if (!drag) { S.yaw += S.vy * dt; S.pitch += S.vp * dt; const k = Math.exp(-dt * 4); S.vy *= k; S.vp *= k; }
}

// ---------- loop: full rate while moving, half rate at rest, resolution follows the frame time ----------
// Drop one step when frames run late. If that buys nothing the display itself is capped (30 fps battery saver), so give the sharpness back.
// A still picture is drawn half as often, so it can be sharper: it has a level of its own. Every stop on the way is judged afresh, so one heavy scene does not blur the rest.
let warm = 0;
function adapt(gap) {
  Q.avg += (gap - Q.avg) * .08; Q.n++;
  if (Q.from && Q.n > 40) { if (Q.avg > Q.from * .92 && Q.from < 38) { qi = Math.min(4, qi + 1); Q.late = Q.from * 1.35; } Q.from = 0; }
  if (Q.n > 24 && Q.avg > Q.late && qi > 0) { Q.from = Q.avg; Q.n = 0; qi--; Q.drops++; Q.best[stage] = qi; }
  else if (Q.n > 200 && Q.avg < 17.4 && qi < 4 && Q.drops < 4) { qi++; Q.n = 0; }
}
function loop(now) {
  requestAnimationFrame(loop); if (document.hidden || S.hold) { S.last = now; return; }
  const moving = S.fl || Math.abs(S.goal - S.L) > 2e-4 || Math.abs(S.pull) > .004 || S.hit < 1.2 || drag || S.tour || now - S.touch < 1200 || cosmos.pop.live, gap = now - S.last; if (!moving && gap < 30) return;
  const dt = Math.min(gap / 1000, .1); S.last = now; if (moving) Q.mv = now; Q.rest = !moving && now - Q.mv > 300; resize(); advance(dt); render(); hud();
  if (stage !== Q.stage) { Q.stage = stage; qi = Q.best[stage] ?? 4; Q.qr = 4; Object.assign(Q, { n: 0, from: 0, late: 24, drops: 0, avg: 16, rn: 0, ra: 33 }); warm = Math.max(warm, now + 200); }
  if (Q.rest && gap < 250) { Q.ra += (gap - Q.ra) * .1; if (++Q.rn > 24 && Q.ra > 48 && Q.qr > 0) { Q.qr--; Q.rn = 0; Q.ra = 33; } }
  if (moving && gap < 250 && now > warm && S.all) adapt(gap);
}

// ---------- input ----------
const poke = () => { S.touch = performance.now(); if (!S.poked) { S.poked = 1; $('tip').classList.add('gone'); } };
const nudge = d => { if (S.fl) { S.fl = null; S.goal = S.L; } if (S.goal < LEND) d *= 4; else if (S.goal < -10.6 && S.goal > -13.4) d *= 1.6; S.goal = clamp(S.goal + d, LMIN, LTOP); if ((S.goal - LMAX) * S.way > .12) setWay(-S.way); poke(); navState(); };   // empty stretches pass faster
function navState() { const L = S.fl ? S.fl.to : S.goal, end = atEnd(L); $('prev').disabled = Math.abs(L - LMAX) < .05; if (el.end !== end) { el.end = end; $('next').classList.toggle('end', end); $('next').setAttribute('aria-label', end ? 'Start over' : 'Forward'); $('next').title = end ? 'Start over' : 'Forward'; } }
function tour(on) {                                   // stopping always hands the zoom back to the viewer
  if (S.tour === on) return; S.tour = on; const b = $('tour'); b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', on ? 'Pause' : 'Play'); b.title = on ? 'Pause' : 'Play'; S.dwell = 0;
  if (!on) { if (S.fl) { S.fl = null; S.goal = S.L; } navState(); return; }
  poke(); if (S.fl) return; const i = near(); if (atEnd(S.goal)) fly(LMAX, 7.5); else if (Math.abs(S.goal - STAGES[i].L) < .06) S.dwell = i === HOME ? 99 : 1.6; else step(1);
}
let run = 0, lastW = 0;
$('stage').addEventListener('wheel', e => {
  if (about.open) return; e.preventDefault(); tour(false); poke(); let d = e.deltaY * (e.deltaMode === 1 ? 18 : e.deltaMode === 2 ? 400 : 1); const n = e.timeStamp, calm = n - lastW > 170; lastW = n; d = clamp(d, -160, 160);
  run = calm ? 0 : Math.min(run + Math.abs(d) * .0009, 1.6); nudge(-d * (e.ctrlKey ? .011 : .00135) * (1 + run));
}, { passive: false });
// below the quark the pointer is an eye: moving it lights the dark and scatters what it touches
$('stage').addEventListener('pointermove', e => { const deep = S.L < -19 ? unknown : S.L > 28 ? cosmos : null; if (!deep) return; const r = cv.getBoundingClientRect(), x = (e.clientX - r.left - r.width / 2) / (r.height / 2), y = -(e.clientY - r.top - r.height / 2) / (r.height / 2), q = deep.eye, d = Math.hypot(x - q[0], y - q[1]); q[2] = Math.min(1, q[2] + Math.min(d, .3) * 1.6); q[0] = x; q[1] = y; S.touch = performance.now(); });
let drag = 0; const pts = new Map(); let pinch = 0;
cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); drag = 1; S.vy = S.vp = 0; tour(false); poke(); if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); } });
cv.addEventListener('pointermove', e => {
  const p = pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY; poke();
  if (pts.size === 2) { const [a, b] = [...pts.values()], q = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch > 10) { nudge(-Math.log10(q / pinch) * 1.7); } pinch = q; return; }
  const k = .24; S.yaw -= dx * k; S.pitch += dy * k; S.vy = mix(S.vy, -dx * k * 60, .3); S.vp = mix(S.vp, dy * k * 60, .3);
});
// the spacecraft can be tapped
const craft = tags[LABELS.findIndex(l => l[1] === 'voyager')], onCraft = e => { if (S.L < 13.4 || S.L > 15.1 || !(cosmos.pxr?.voyager > 1)) return false; const r = cv.getBoundingClientRect(), n = cosmos.where('voyager'); if (!n) return false; if (Math.hypot(e.clientX - r.left - (n[0] * .5 + .5) * r.width, e.clientY - r.top - (.5 - n[1] * .5) * r.height) < Math.max(26, cosmos.pxr.voyager * r.height / H * 3)) return true; const t = craft.lastChild.getBoundingClientRect(); return craft._a > .3 && e.clientX > t.left - 6 && e.clientX < t.right + 6 && e.clientY > t.top - 6 && e.clientY < t.bottom + 6; };
let press = null; cv.addEventListener('pointerdown', e => { press = [e.clientX, e.clientY, performance.now()]; }); cv.addEventListener('pointerup', e => { if (press && Math.hypot(e.clientX - press[0], e.clientY - press[1]) < 8 && performance.now() - press[2] < 500 && onCraft(e)) { cosmos.poke(); poke(); } press = null; });
cv.addEventListener('pointermove', e => { if (pts.size || e.pointerType === 'touch') return; const h = onCraft(e); if (h !== craft.hit) { craft.hit = h; cosmos.pop.near = h ? 1 : 0; cosmos.pop.live = true; cv.classList.toggle('hit', h); } });
const lift = e => { pts.delete(e.pointerId); if (!pts.size) drag = 0; }; cv.addEventListener('pointerup', lift); cv.addEventListener('pointercancel', lift);
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey || about.open) return; const go = d => () => { if (!S.fl) step(d); }, near1 = d => () => nudge(d); if (e.key === ' ' && !e.target.closest('button')) { e.preventDefault(); tour(!S.tour); return; } if (e.key === 'l' || e.key === 'L') { S.labels = !S.labels; return; } if ((e.key === 'f' || e.key === 'F') && !full.hidden) { toggleFull(); return; }
  const m = { ArrowDown: near1(-.12), ArrowUp: near1(.12), PageDown: go(1), PageUp: go(-1), '+': near1(-.12), '=': near1(-.12), '-': near1(.12), ArrowLeft: () => { S.vy = -60; poke(); }, ArrowRight: () => { S.vy = 60; poke(); }, Home: () => fly(LMAX, 4.5), End: () => fly(STAGES[S.way > 0 ? LAST : 0].L, 4.5) }[e.key];
  if (m) { e.preventDefault(); tour(false); m(); }
});
$('marks').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { tour(false); const L = STAGES[b.dataset.i].L; fly(L, clamp(1.05 + .44 * Math.abs(L - S.L), .7, 5)); } });
const rail = $('rail'), setRail = e => { setTimeout(navState); const r = rail.getBoundingClientRect(); S.fl = null; S.goal = atY(clamp((e.clientY - r.top) / r.height, 0, 1)); poke(); };
rail.addEventListener('pointerdown', e => { rail.setPointerCapture(e.pointerId); tour(false); rail.on = 1; setRail(e); }); rail.addEventListener('pointermove', e => rail.on && setRail(e)); for (const n of ['pointerup', 'pointercancel']) rail.addEventListener(n, () => rail.on = 0);
$('tour').addEventListener('click', () => tour(!S.tour)); $('way').addEventListener('click', () => { poke(); setWay(-S.way, 1); });
$('prev').addEventListener('click', () => { const p = S.tour; if (S.fl) { S.L = S.goal = S.fl.to; S.fl = null; } step(-1); if (p) S.dwell = 0; });
$('next').addEventListener('click', () => { if (S.fl) { S.L = S.goal = S.fl.to; S.fl = null; } step(1); });
const fsOn = () => document.fullscreenElement || document.webkitFullscreenElement, page = document.documentElement, full = $('full'); full.hidden = !(document.fullscreenEnabled || document.webkitFullscreenEnabled);
const toggleFull = async () => { try { fsOn() ? await (document.exitFullscreen || document.webkitExitFullscreen).call(document) : await (page.requestFullscreen || page.webkitRequestFullscreen).call(page); } catch (e) { const h = $('tip'); h.textContent = 'Full screen is not available here'; h.classList.remove('gone'); setTimeout(() => h.classList.add('gone'), 2600); } };
full.addEventListener('click', toggleFull); for (const n of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(n, () => { const on = !!fsOn(), t = on ? 'Exit full screen' : 'Full screen'; full.setAttribute('aria-pressed', on); full.setAttribute('aria-label', t); full.title = t; poke(); });
$('sndBtn').addEventListener('click', () => { const on = sound.toggle(); $('sndBtn').setAttribute('aria-pressed', on); $('sndBtn').setAttribute('aria-label', on ? 'Turn sound off' : 'Turn sound on'); $('sndBtn').title = on ? 'Turn sound off' : 'Turn sound on'; });
const about = $('about'); $('aboutBtn').addEventListener('click', () => { tour(false); about.showModal(); $('aboutT').focus({ preventScroll: true }); about.scrollTop = 0; }); about.addEventListener('click', e => { if (e.target === about || e.target.closest('[data-close]')) about.close(); });
addEventListener('hashchange', () => { const s = STAGES.find(s => '#' + s.id === location.hash); if (s) { if (s.L !== LMAX) setWay(s.L > LMAX ? -1 : 1); fly(s.L); } });

// ---------- start: Earth first, the rest is prepared in the gaps ----------
function start() {
  if (!initGL(cv)) { $('fail').hidden = false; $('load').hidden = true; return; }
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); $('fail').hidden = false; });
  P = { comp: new Program(FSV, COMP), down: new Program(FSV, DOWN), up: new Program(FSV, UP), fin: new Program(FSV, FINAL) };
  if (matchMedia('(pointer: coarse)').matches) $('tip').textContent = 'Pinch to zoom and drag to turn';
  const h = STAGES.find(s => '#' + s.id === location.hash); if (h) { S.L = S.goal = h.L; if (h.L > LMAX) setWay(-1); } drawRuler();
  navState(); resize(); earth.progs = earth.init(); earth.on = 1; S.last = performance.now(); requestAnimationFrame(loop);
  loadImages((f, k) => { $('loadBar').style.width = Math.round(f * 100) + '%'; if (f >= 1) $('load').classList.add('gone'); }).catch(() => { });
  const rest = SCENES.filter(s => s !== earth).sort((a, b) => b.w(S.L) - a.w(S.L)); const pre = [wafer, room, campus, cosmos]; rest.sort((a, b) => pre.indexOf(b) - pre.indexOf(a)); const next = () => { const s = rest.shift(); if (!s) { S.all = 1; return; } s.progs = s.init(earth.S); s.on = 1; setTimeout(next, 30); }; setTimeout(next, 60);
}
// hook for checks: draw one frame at a chosen scale
window.zoomView = { S, F, sound, crew: () => room.crew, room, cosmos, setWay, fly, step, at(L, o = {}) { S.hold = 1; S.fl = o.fl || null; S.L = S.goal = L; S.lean = 0; S.yaw = o.yaw || 0; S.pitch = o.pitch || 0; S.warp = o.warp || 0; S.hit = o.hit ?? 9; S.pull = o.pull || 0; S.look = o.look || null; S.lookD = o.dist || 1; if (o.t != null) S.t = o.t; if (o.unk != null) unknown.t0 = S.t - o.unk; unknown.eye = cosmos.eye = o.eye || [9, 9, 0]; if (o.unk != null) cosmos.t0 = S.t - o.unk; if (Math.abs(L - LMAX) > .1) setWay(L > LMAX ? -1 : 1); if (o.days != null) cosmos.days = o.days; resize(); render(); hud(); gl.finish(); return [W, H]; }, ready: () => S.all && campus.cityOn && room.hands?.on && cosmos.loaded && SCENES.every(s => s.progs.every(p => p.ready)), info: () => ({ W, H, qi, samples }) };
start();
