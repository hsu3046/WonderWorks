// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The modelled hair is a smooth cap with a hard edge. The page lays strands over it (src/hair.ts). This measures the cap,
// takes the lumps out of it, lets it run flat into the forehead, presses the model down to that shape, writes the shape
// and the hairline to a small file, and repaints the edge: under real hair the scalp turns darker little by little.
//   node tools/hair.mjs cut.glb combed.glb ../src/scalp.json
import {writeFileSync} from 'node:fs';
import {Vector3} from 'three';
import {combed, middle, towards, whereIs} from '../src/scalp.ts';
import {smooth} from '../src/signal.ts';
import {open} from './glb.mjs';

const [source, target, out] = process.argv.slice(2);
if (!out) { console.error('node tools/hair.mjs cut.glb combed.glb scalp.json'); process.exit(1); }
const {mesh, read, write, toRoom, picture, save} = open(source), at = read(mesh.attributes.POSITION), index = read(mesh.indices), uv = read(mesh.attributes.TEXCOORD_0), skinPicture = picture(), colour = skinPicture.at;
const points = []; for (let i = 0; i < at.length; i += 3) points.push(new Vector3().fromArray(at, i).applyMatrix4(toRoom));
const head = []; for (let i = 0; i < index.length; i += 3) { const t = [index[i], index[i + 1], index[i + 2]]; if (t.every(k => points[k].y > 1.3 && Math.abs(points[k].x) < .14)) head.push(t); }
const dark = ([r, , b]) => r < .42 && r > b * 1.05;

/** The outermost surface in one direction. */
const [e1, e2, h, s, q] = [0, 0, 0, 0, 0].map(() => new Vector3());
function look(d) {
  let r = 0, hair = false;
  for (const t of head) {
    const [a, b, c] = t.map(k => points[k]); e1.subVectors(b, a); e2.subVectors(c, a); h.crossVectors(d, e2); const det = e1.dot(h); if (Math.abs(det) < 1e-12) continue;
    const f = 1 / det; s.subVectors(middle, a); const u = f * s.dot(h); if (u < 0 || u > 1) continue; q.crossVectors(s, e1); const v = f * d.dot(q); if (v < 0 || u + v > 1) continue;
    const far = f * e2.dot(q); if (far > r) { r = far; const w = 1 - u - v; hair = dark(colour(...[0, 1].map(e => uv[t[0] * 2 + e] * w + uv[t[1] * 2 + e] * u + uv[t[2] * 2 + e] * v))); }
  }
  return {r, hair};
}
const STEP = 3, TURNS = 120, FARS = 54, d = new Vector3(), cells = [];
for (let i = 0; i < TURNS; i++) for (let j = 0; j < FARS; j++) {
  const turn = i * 3, far = j * STEP, seen = look(towards(turn, far, d)), low = Math.abs(turn - 180) < 42 && far > 43 && far < 72;
  cells.push({way: d.clone(), ...seen, low, hair: seen.hair && !low});
}
// Only what hangs together with the back of the head: brows and lashes are dark as well.
const own = new Set(), queue = [0]; while (queue.length) { const c = queue.pop(); if (own.has(c) || !cells[c].hair) continue; own.add(c); const i = Math.floor(c / FARS), j = c % FARS; if (j) queue.push(c - 1); else for (let k = 0; k < TURNS; k++) queue.push(k * FARS); if (j < FARS - 1) queue.push(c + 1); queue.push((i + 1) % TURNS * FARS + j, (i + TURNS - 1) % TURNS * FARS + j); }
cells.forEach((c, i) => { c.hair = own.has(i); });

const angle = (a, b) => Math.acos(Math.max(-1, Math.min(1, a.dot(b)))) * 180 / Math.PI, bare = cells.filter(c => !c.hair && c.r && !c.low);
for (const c of cells) {
  let sum = 0, all = 0, near = 180; for (const o of cells) { if (!o.hair) continue; const w = Math.exp(-((angle(c.way, o.way) / 5.5) ** 2) / 2) + 1e-9; sum += o.r * w; all += w; }
  c.high = sum / all;
  for (const o of bare) near = Math.min(near, angle(c.way, o.way));
  // Next to bare skin the hair is as low as the skin, and rises from there.
  let skin = 0, some = 0; for (const o of bare) { const a = angle(c.way, o.way) - near; if (a < 5) { skin += o.r * (1 - a / 5); some += 1 - a / 5; } }
  if (c.hair && some) c.high = Math.min(c.high, skin / some + .0012 + (c.high - skin / some) * smooth(near / 26));
}
const scalp = {step: STEP, line: [], side: [[], []], turns: TURNS, fars: FARS, high: cells.map(c => Math.round(c.high * 1e4))}, cell = (turn, far) => cells[Math.round(turn / 3) % TURNS * FARS + Math.min(FARS - 1, Math.round(far / STEP))];
// How far each strand can go before it meets skin.
for (let turn = 0; turn < 360; turn += 2) { let far = 0; while (far < 156) { const a = towards(combed(turn, far + 1), far + 1, d); if (!cell(...whereIs(a)).hair && !look(a).hair) break; far++; } scalp.line.push(far * 10); }
// In front of the ears it reaches further down than a strand from behind can go: how far, for every step from the ear to the cheek.
for (const s of [0, 1]) for (let far = 92; far <= 124; far += 2) { let turn = 82; while (turn < 116 && look(towards(s ? 360 - turn - 1 : turn + 1, far, d)).hair) turn++; scalp.side[s].push(turn); }
writeFileSync(out, JSON.stringify(scalp));

// ---- press the model down to that shape
const {reader} = await import('../src/scalp.ts'), {high} = reader(scalp), normal = read(mesh.attributes.NORMAL), turnBack = toRoom.clone().invert(), a = new Vector3(), b = new Vector3(); let pressed = 0;
const surface = (turn, far, to) => towards(turn, far, to).multiplyScalar(high((turn + 360) % 360, Math.max(0, far))).add(middle);
points.forEach((p, i) => {
  if (p.y < 1.3 || Math.abs(p.x) > .14) return;
  const way = p.clone().sub(middle), r = way.length(), [turn, far] = whereIs(way.normalize()); let near = cell(turn, far); if (!near.hair && !near.low && !cell(turn, Math.max(0, far - 3)).hair) return;
  // The step from the cap to the forehead is painted like skin. Everywhere else skin stays as it is: the ears stand out there.
  if (!dark(colour(uv[i * 2], uv[i * 2 + 1])) && Math.abs((turn + 180) % 360 - 180) > 72) return;
  const wanted = high(turn, far) - .0009; if (r < wanted * .86 || r <= wanted && !near.hair) return;
  p.copy(middle).addScaledVector(way, Math.min(r, wanted)).applyMatrix4(turnBack).toArray(at, i * 3); pressed++;
  if (far > 1) { surface(turn, far + 1, a).sub(surface(turn, far - 1, b)); surface(turn + 1, far, d).sub(surface(turn - 1, far, b)); a.cross(d).normalize(); if (a.dot(way) < 0) a.negate(); a.transformDirection(turnBack).toArray(normal, i * 3); }
});

// Between the cap and the forehead the light needs one even surface: the points there face the way the new shape faces, and agree with their neighbours.
{
  const spots = new Map(), one = points.map((p, i) => { a.fromArray(at, i * 3).applyMatrix4(toRoom); const key = a.toArray().map(v => Math.round(v * 2e4)).join(); if (!spots.has(key)) spots.set(key, {n: new Vector3(), next: new Set(), p: a.clone()}); return spots.get(key); });
  for (const t of head) { const [x, y, z] = t.map(i => one[i]), n = b.subVectors(y.p, x.p).cross(d.subVectors(z.p, x.p)); for (const o of [x, y, z]) { o.n.add(n); for (const q of [x, y, z]) if (q !== o) o.next.add(q); } }
  for (const o of spots.values()) o.n.normalize();
  for (let k = 0; k < 3; k++) { for (const o of spots.values()) { o.soft = o.n.clone(); for (const q of o.next) o.soft.add(q.n); } for (const o of spots.values()) if (o.next.size) o.n.copy(o.soft).normalize(); }
  points.forEach((p, i) => { const o = one[i]; if (!o.next.size || o.p.z < .02 || o.p.y < 1.44) return; const [turn, far] = whereIs(d.copy(o.p).sub(middle).normalize()); const near = scalp.line[Math.round(turn / 2) % 180] / 10 - far, k = 1 - smooth((Math.abs(near) - 7) / 8); if (k > 0) a.fromArray(normal, i * 3).lerp(b.copy(o.n).transformDirection(turnBack), k).normalize().toArray(normal, i * 3); });
}

// ---- repaint the edge
// Every dot of the picture that lies on the head, and where on the head it is.
const {wide, high: tall, data} = skinPicture, dots = [], seen = new Uint8Array(wide * tall), corner = [0, 0, 0].map(() => new Vector3());
for (const t of head) {
  const [[ax, ay], [bx, by], [cx, cy]] = t.map(k => [uv[k * 2] * wide - .5, uv[k * 2 + 1] * tall - .5]), area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay); if (Math.abs(area) < 1e-9) continue;
  t.forEach((k, n) => corner[n].fromArray(at, k * 3).applyMatrix4(toRoom));
  // One dot more all round, so that no old edge shows where two patches of the picture meet.
  for (let y = Math.max(0, Math.floor(Math.min(ay, by, cy)) - 1); y <= Math.min(tall - 1, Math.max(ay, by, cy) + 1); y++) for (let x = Math.max(0, Math.floor(Math.min(ax, bx, cx)) - 1); x <= Math.min(wide - 1, Math.max(ax, bx, cx) + 1); x++) {
    const v = ((x - ax) * (cy - ay) - (cx - ax) * (y - ay)) / area, w = ((bx - ax) * (y - ay) - (x - ax) * (by - ay)) / area, u = 1 - v - w, i = y * wide + x, slack = 1.5 / Math.sqrt(Math.abs(area)); if (seen[i] || Math.min(u, v, w) < -slack) continue;
    const p = new Vector3().addScaledVector(corner[0], u).addScaledVector(corner[1], v).addScaledVector(corner[2], w); if (Math.min(u, v, w) >= 0) seen[i] = 1; dots.push({i, p});
  }
}
const SIDE = .004, box = p => `${Math.floor(p.x / SIDE)},${Math.floor(p.y / SIDE)},${Math.floor(p.z / SIDE)}`, tone = i => [data[i * 4] / 255, data[i * 4 + 1] / 255, data[i * 4 + 2] / 255];
/** Belongs to the scalp and not to a brow or a lash. */
const scalpDot = p => { const [turn, far] = whereIs(p.clone().sub(middle).normalize()); return [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3]].some(([a, b]) => { const c = cell((turn + a + 360) % 360, Math.max(0, far + b)); return c.hair || c.low; }); };
const inside = new Set(), outside = new Map(); for (const dot of dots) { const c = tone(dot.i); dot.dark = dark(c) && scalpDot(dot.p); const key = box(dot.p); if (dot.dark) inside.add(key); else if (c[0] > .45 && c[0] < .85 && c[0] > c[2] * 1.3) { const o = outside.get(key) ?? [0, 0, 0, 0]; c.forEach((v, e) => { o[e] += v; }); o[3]++; outside.set(key, o); } }
const list = [...inside].map(k => k.split(',').map(Number)), around = (n, r, visit) => { for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) for (let c = -r; c <= r; c++) visit(`${n[0] + a},${n[1] + b},${n[2] + c}`, Math.hypot(a, b, c) * SIDE); };
/** For small boxes along the edge: how far it is to the other side, and the colour of the skin nearby. */
const edge = new Map(); for (const n of new Set([...list.map(l => l.join()), ...outside.keys()])) {
  const own = n.split(',').map(Number), within = inside.has(n); let near = 1; const c = [0, 0, 0, 0];
  around(own, 5, (k, far) => { if (within ? outside.has(k) && !inside.has(k) : inside.has(k)) near = Math.min(near, far); const o = outside.get(k); if (o && far > .006 && !inside.has(k)) for (let e = 0; e < 4; e++) c[e] += o[e]; });
  if (near < 1) edge.set(n, {far: within ? near : -near, skin: c[3] ? c.slice(0, 3).map(v => v / c[3]) : null});
}
const HAIR = [.1, .068, .058], relief = picture('normal'), rough = picture('rough'), soft = (p, e) => {
  // Between the middles of the boxes, or the boxes would show.
  const f = [p.x, p.y, p.z].map(v => v / SIDE - .5), g = f.map(Math.floor); let sum = 0, all = 0; const c = [0, 0, 0]; let some = 0;
  for (let k = 0; k < 8; k++) { const o = [k & 1, k >> 1 & 1, k >> 2], w = o.reduce((m, b, e) => m * (b ? f[e] - g[e] : 1 - f[e] + g[e]), 1), hit = edge.get(g.map((v, e) => v + o[e]).join()); if (!hit) continue; sum += hit.far * w; all += w; if (hit.skin) { hit.skin.forEach((v, e) => { c[e] += v * w; }); some += w; } }
  return all ? {far: sum / all, skin: some ? c.map(v => v / some) : null} : null;
}; let painted = 0;
for (const {i, p, dark: hairy} of dots) {
  const e = soft(p); if (!e && !hairy) continue;
  const wave = .0016 * Math.sin(p.x * 700 + 2 * Math.sin(p.y * 500)) + .0012 * Math.sin(p.z * 900 + p.y * 640), far = e ? e.far : .03, there = smooth((far + wave - .002) / .024), old = tone(i), base = e?.skin ?? old;
  // On the side of the skin the old colour comes back a little way off. So does the relief.
  const mine = hairy ? 1 : smooth((far + .011) / .006); if (!mine) continue; painted++;
  for (let c = 0; c < 3; c++) data[i * 4 + c] = Math.round(255 * (old[c] * (1 - mine) + mine * (base[c] * (1 - there) + HAIR[c] * there)));
  for (const [picture_, flat] of [[relief, [128, 128, 255]], [rough, [255, 150 + 105 * there, 0]]]) { const x = Math.floor((i % wide + .5) * picture_.wide / wide), y = Math.floor((Math.floor(i / wide) + .5) * picture_.high / tall), k = (y * picture_.wide + x) * 4; for (let c = 0; c < 3; c++) picture_.data[k + c] = Math.round(picture_.data[k + c] * (1 - mine) + flat[c] * mine); }
}
skinPicture.keep(); relief.keep(); rough.keep();
mesh.attributes.POSITION = write(at, 5126, 'VEC3'); mesh.attributes.NORMAL = write(normal, 5126, 'VEC3'); save(target);
console.log(`${painted} dots painted; sides ${scalp.side.join(' | ')}\n${own.size} of ${cells.length} directions show hair, ${pressed} points pressed; hairline ${scalp.line.map(l => Math.round(l / 10)).filter((_, i) => i % 6 === 0).join(' ')}`);
