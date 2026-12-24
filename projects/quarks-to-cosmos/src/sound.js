// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Sound, off until the viewer turns it on: background music (music.js), a quiet drone that changes with scale, a rush in flight, a thud on arrival.
import * as music from './music.js';
let A = null, out, bus, rush, rushF, rushG, layers = [], tick = 0, on = false;
const ramp = (p, v, t = .4) => p.setTargetAtTime(v, A.currentTime, t);
function noise(sec, brown) { const n = A.sampleRate * sec, b = A.createBuffer(1, n, A.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; l = brown ? (l + .02 * w) / 1.02 : w; d[i] = brown ? l * 3.4 : w; } return b; }
const src = b => { const s = A.createBufferSource(); s.buffer = b; s.loop = true; s.start(); return s; };
const node = (t, f, q) => { const n = A.createBiquadFilter(); n.type = t; n.frequency.value = f; n.Q.value = q || .7; return n; };
function layer(at, wide, build) { const g = A.createGain(); g.gain.value = 0; g.connect(bus); build(g); layers.push({ at, wide, g }); }
const tone = (g, f, v, type = 'sine', wob = 0) => { const o = A.createOscillator(), a = A.createGain(); o.type = type; o.frequency.value = f; a.gain.value = v; o.connect(a).connect(g); o.start(); if (wob) { const l = A.createOscillator(), m = A.createGain(); l.frequency.value = .05 + Math.random() * .12; m.gain.value = wob; l.connect(m).connect(a.gain); l.start(); } return o; };
function build() {
  A = new (window.AudioContext || window.webkitAudioContext)(); out = A.createGain(); out.gain.value = 0; const cmp = A.createDynamicsCompressor(); out.connect(cmp).connect(A.destination);
  bus = A.createGain(); const n = A.sampleRate * 3.2, ir = A.createBuffer(2, n, A.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.6); } const rv = A.createConvolver(), wet = A.createGain(); rv.buffer = ir; wet.gain.value = .5; bus.connect(out); bus.connect(rv).connect(wet).connect(out);
  const br = noise(6, true), wh = noise(4, false);
  layer(7, 2.2, g => { tone(g, 55, .10, 'sine', .05); tone(g, 82.5, .06, 'sine', .04); tone(g, 164.8, .022, 'sine', .018); const f = node('lowpass', 160); src(br).connect(f).connect(g); });
  layer(3.2, 1.6, g => { const f = node('lowpass', 700), a = A.createGain(); a.gain.value = .55; src(br).connect(f).connect(a).connect(g); tone(g, 98, .020, 'triangle', .01); });
  layer(.9, 1.5, g => { const f = node('bandpass', 420, .6), a = A.createGain(); a.gain.value = .085; src(wh).connect(f).connect(a).connect(g); tone(g, 120, .034); tone(g, 240, .012); });
  layer(-1.9, 1.9, g => { tone(g, 110, .040, 'triangle', .02); tone(g, 220.5, .018, 'sine', .012); tone(g, 659.3, .006, 'sine', .005); });
  layer(-5.6, 1.9, g => { tone(g, 73.4, .055, 'sawtooth', .02); tone(g, 146.8, .016, 'triangle', .01); });
  layer(-9, 1.5, g => { [392, 587.3, 784, 1174.7].forEach((f, i) => tone(g, f, .014 / (1 + i * .5), 'sine', .010)); });
  layer(-11.8, 2, g => { tone(g, 41.2, .12, 'sine', .06); tone(g, 1318.5, .0022, 'sine', .002); });
  layer(-14.4, 1.2, g => { tone(g, 48, .13, 'sine', .09); tone(g, 96.6, .05, 'triangle', .04); });
  layer(-17.6, 2.4, g => { tone(g, 61.7, .07, 'sine', .04); tone(g, 185, .022, 'sine', .015); tone(g, 246.9, .018, 'sine', .014); tone(g, 370, .009, 'sine', .008); });
  layer(-35, 6, g => { tone(g, 32.7, .16, 'sine', .10); tone(g, 34.1, .10, 'sine', .07); [932.3, 987.8, 1396.9].forEach(f => tone(g, f, .0022, 'sine', .0026)); const f = node('bandpass', 240, 2.2), a = A.createGain(); a.gain.value = .05; src(wh).connect(f).connect(a).connect(g); });
  layer(9.3, 1.5, g => { tone(g, 65.4, .09, 'sine', .05); tone(g, 98, .05, 'sine', .035); tone(g, 392, .008, 'sine', .007); });
  layer(12.4, 2.4, g => { tone(g, 58.3, .10, 'sine', .05); tone(g, 116.5, .03, 'triangle', .02); tone(g, 233.1, .012, 'sine', .010); tone(g, 349.2, .008, 'sine', .007); });
  layer(17.6, 2.8, g => { tone(g, 49, .10, 'sine', .06); [523.3, 784, 1046.5].forEach(f => tone(g, f, .005, 'sine', .0045)); });
  layer(21.6, 2.2, g => { tone(g, 43.7, .12, 'sine', .06); tone(g, 87.3, .05, 'sine', .035); tone(g, 174.6, .022, 'sine', .016); tone(g, 261.6, .012, 'sine', .010); });
  layer(25.4, 2, g => { tone(g, 36.7, .15, 'sine', .08); tone(g, 146.8, .020, 'sine', .016); tone(g, 220, .013, 'sine', .011); const f = node('lowpass', 210), a = A.createGain(); a.gain.value = .5; src(br).connect(f).connect(a).connect(g); });
  layer(29, 2, g => { tone(g, 30.9, .17, 'sine', .10); tone(g, 32.2, .10, 'sine', .07); [830.6, 880, 1244.5].forEach(f => tone(g, f, .0022, 'sine', .0026)); });
  rushF = node('bandpass', 300, .9); rushG = A.createGain(); rushG.gain.value = 0; src(wh).connect(rushF).connect(rushG).connect(bus);
}
export function toggle() { if (!A) build(); on = !on; A.resume(); on ? music.start(A) : music.stop(); ramp(out.gain, on ? .85 : 0, .25); return on; }
export function update(L, speed, pull) {
  if (!on) return; if (++tick % 3) return; for (const l of layers) { const d = Math.abs(L - l.at) / l.wide; ramp(l.g.gain, Math.max(0, 1 - d * d) * .22, .3); }
  const s = Math.min(1, speed / 2.4); ramp(rushG.gain, s * s * .34 + Math.abs(pull) * .03, .05); ramp(rushF.frequency, 180 + s * 2100 + Math.abs(pull) * 160, .06);
}
export function launch() { if (!on) return; const t = A.currentTime, o = A.createOscillator(), g = A.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(46, t); o.frequency.exponentialRampToValueAtTime(230, t + 1.3); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.045, t + .7); g.gain.linearRampToValueAtTime(0, t + 1.5); const f = node('lowpass', 480); o.connect(f).connect(g).connect(bus); o.start(t); o.stop(t + 1.6); }
export function land(k = 1) { if (!on) return; const t = A.currentTime, o = A.createOscillator(), g = A.createGain(); o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(34, t + .35); g.gain.setValueAtTime(.42 * k, t); g.gain.exponentialRampToValueAtTime(.001, t + .9); o.connect(g).connect(bus); o.start(t); o.stop(t + 1); }
export const isOn = () => on;
// silent while the page is out of sight
document.addEventListener('visibilitychange', () => { if (!on) return; if (document.hidden) { ramp(out.gain, 0, .2); music.stop(); } else { A.resume(); ramp(out.gain, .85, .4); music.start(A); } });
export { music };
