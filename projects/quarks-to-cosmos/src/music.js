// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Background music: three pieces in the same key, played in random order without end.
// The next piece starts nine seconds before the last one stops, and the two are cross-faded at equal power, so there is no gap and no bump.
import { asset } from './assets.js';
const FILES = [asset('bgm1.mp3'), asset('bgm2.mp3'), asset('bgm3.mp3')], FADE = 9, LEVEL = .8;
let A = null, bus = null, on = false, bag = [], last = -1, up = -1, cur = null, pause = 0, tick = 0, busy = false;
const V = [];

// every piece once per round, never the same piece twice in a row
function draw() {
  if (!bag.length) { bag = FILES.map((_, i) => i); for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; } if (bag[0] === last) bag.push(bag.shift()); }
  return last = bag.shift();
}
// phones only let a player start by itself later if it was started once by a tap, so all three play a moment of silence on the first tap
function open() {
  const n = 800, d = new DataView(new ArrayBuffer(44 + n)), w = (o, s) => [...s].forEach((c, i) => d.setUint8(o + i, c.charCodeAt(0))); w(0, 'RIFF'); d.setUint32(4, 36 + n, true); w(8, 'WAVEfmt '); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true); d.setUint32(24, 8000, true); d.setUint32(28, 8000, true); d.setUint16(32, 1, true); d.setUint16(34, 8, true); w(36, 'data'); d.setUint32(40, n, true); for (let i = 0; i < n; i++) d.setUint8(44 + i, 128);
  const hush = URL.createObjectURL(new Blob([d.buffer], { type: 'audio/wav' }));
  FILES.forEach((f, i) => { const el = new Audio(hush), g = A.createGain(); g.gain.value = 0; A.createMediaElementSource(el).connect(g).connect(bus); el.play().catch(() => { }); V[i] = { i, el, g, file: null }; });
}
// a piece is fetched whole just before it is needed, then kept
const load = i => V[i].file ||= fetch(FILES[i]).then(r => { if (!r.ok) throw new Error(r.status); return r.blob(); }).then(b => { V[i].el.src = URL.createObjectURL(new Blob([b], { type: 'audio/mpeg' })); }).catch(e => { V[i].file = null; throw e; });
const curve = rise => Float32Array.from({ length: 129 }, (_, k) => rise ? Math.sin(k / 128 * Math.PI / 2) : Math.max(0, Math.cos(k / 128 * Math.PI / 2)));
function fade(v, rise, sec) { const p = v.g.gain, t = A.currentTime + .02; p.cancelScheduledValues(0); p.setValueAtTime(rise ? 0 : 1, t - .01); p.setValueCurveAtTime(curve(rise), t, sec); }
async function next() {
  if (busy) return; busy = true; const i = up >= 0 ? up : draw(), v = V[i], old = cur; up = i;
  try {
    await load(i); if (!on) return; v.el.currentTime = 0; await v.el.play(); up = -1; cur = v; fade(v, true, old ? FADE : 4);
    if (old) { fade(old, false, FADE); old.out = setTimeout(() => old.el.pause(), FADE * 1000 + 400); }
    up = draw(); load(up).catch(() => { });
  } catch (e) { await new Promise(r => setTimeout(r, 3000)); } finally { busy = false; }
}
function watch() { if (!on) return; if (!cur) return next(); const e = cur.el; if (e.duration > 1 && (e.ended || e.duration - e.currentTime < FADE + .4)) next(); }

export function start(ctx) {
  on = true; clearTimeout(pause); if (!A) { A = ctx; bus = A.createGain(); bus.gain.value = 0; bus.connect(A.destination); open(); }
  bus.gain.cancelScheduledValues(0); bus.gain.setTargetAtTime(LEVEL, A.currentTime, .4); if (cur) cur.el.play().catch(() => { }); clearInterval(tick); tick = setInterval(watch, 250); watch();
}
// fades out, then rests where it is; the next start carries on from there
export function stop() { on = false; clearInterval(tick); if (!A) return; bus.gain.cancelScheduledValues(0); bus.gain.setTargetAtTime(0, A.currentTime, .25); clearTimeout(pause); pause = setTimeout(() => { if (!on) V.forEach(v => v.el.pause()); }, 1500); }
// for checks
export const state = () => ({ on, now: cur && cur.i + 1, next: up + 1, at: cur && +cur.el.currentTime.toFixed(1), len: cur && +(cur.el.duration || 0).toFixed(1), gains: V.map(v => +v.g.gain.value.toFixed(2)), playing: V.map(v => !v.el.paused) });
export const jump = s => { if (cur) cur.el.currentTime = cur.el.duration - s; };
export const tap = () => bus;
