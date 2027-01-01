// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {tailor} from '../src/figure.ts';
import {solve, tuned} from '../src/gait.ts';
import {chains, names, SCALE, shapes} from '../src/hand.ts';
import {askedOutfit, looks, nextOutfit, sample} from '../src/looks.ts';
import {lines, makeFoot, makePump, under} from '../src/pump.ts';
import {CLOSER, columns, overSeam, pins, rest, SEAM, waist} from '../src/rest.ts';
import {boneIndex, Rig} from '../src/rig.ts';
import scalp from '../src/scalp.json' with {type: 'json'};
import {combed, middle, reader, towards, whereIs} from '../src/scalp.ts';
import {last, shoe, SIZE} from '../src/shoe.ts';
import {hips, lifted, round} from '../src/trunk.ts';

test('the legs are slim, close together and keep their hems', () => {
  // The leg as it was modelled, further out than the joint it hangs from now.
  const hip = rest('thighL'); hip.x += CLOSER;
  const wide = y => { const [a, b] = [-.08, .08].map(x => tailor(new Vector3(hip.x + x, hip.y + y, hip.z)).x); return [(b - a) / .16, a]; };
  for (const y of [-.15, -.2, -.25, -.3]) { const [left, inner] = wide(y); assert.ok(left < .85, `the thigh keeps ${left} of its width`); assert.ok(inner > .004 && inner < .016, `the inside of the leg is ${inner} m from the middle at ${y}`); }
  assert.ok(wide(-.8)[0] > .99, 'the hem no longer fits the ankle');
  const chest = new Vector3(.1, hip.y + .3, .05); assert.deepEqual(tailor(chest.clone()), chest);
  // Both sides are taken in alike, and no point changes sides.
  const l = tailor(new Vector3(.02, hip.y - .2, .03)), r = tailor(new Vector3(-.02, hip.y - .2, .03));
  assert.ok(Math.abs(l.x + r.x) < 1e-9 && l.x > 0);
});
for (const cut of Object.keys(lines)) for (const right of [1, -1]) for (const kind of ['slim', 'block']) test(`the ${right > 0 ? 'right' : 'left'} ${cut} shoe on a ${kind} heel stands on the floor that the walk was solved for`, () => {
  const parts = makePump(right, cut, kind), point = new Vector3(), floor = -shoe.ankle; let low = Infinity, ball = false, heel = false, tip = -Infinity;
  for (const {geometry} of parts) {
    const at = geometry.getAttribute('position');
    for (let i = 0; i < at.count; i++) {
      point.fromBufferAttribute(at, i); assert.ok(Number.isFinite(point.x + point.y + point.z));
      low = Math.min(low, point.y); tip = Math.max(tip, point.z);
      if (point.y < floor + 2e-4) { ball ||= Math.abs(point.z - shoe.ball) < .012; heel ||= point.z > shoe.heelBack - .002 && point.z < shoe.heelFront + .002; }
    }
  }
  assert.ok(Math.abs(low - floor) < 2e-4, `the sole is ${(low - floor) * 1000} mm off the floor`);
  assert.ok(ball && heel, 'the ball or the heel does not touch the floor');
  assert.ok(Math.abs(tip - shoe.toe) < .004, `the toe ends at ${tip} m`);
  for (const of of ['leather', 'heel', 'lining', 'sole', 'metal', 'rubber', 'thread']) assert.ok(parts.some(part => part.of === of), `no ${of}`);
});
for (const cut of Object.keys(lines)) test(`no skin comes out through the leather of the ${cut} shoe`, () => {
  // Look at the shoe from both sides, line by line. Wherever there is leather, it has to come before the foot. Cut low, it once went in over the side of the ball, and the skin looked like a hole behind the toe cap.
  const both = new MeshBasicMaterial({side: DoubleSide}), ray = new Raycaster(), from = new Vector3(), way = new Vector3();
  for (const right of [1, -1]) {
    const leather = makePump(right, cut).filter(part => part.of === 'leather').map(part => new Mesh(part.geometry, both)), foot = new Mesh(makeFoot(right), both); let seen = 0;
    for (let z = -.05; z < .135; z += .0045) for (const side of [1, -1]) for (let y = under(z) + .0045; y < .06; y += .0015) {
      ray.set(from.set(side * .2, (y - last.ankle) * SIZE, z * SIZE), way.set(-side, 0, 0));
      const [skin] = ray.intersectObject(foot), [hide] = ray.intersectObjects(leather); if (!skin || !hide || hide.distance > .2) continue;
      seen++; assert.ok(skin.distance - hide.distance > .0006, `${side * right > 0 ? 'outside' : 'inside'}, ${(z * 1000).toFixed()} mm along and ${(y * 1000).toFixed()} mm up, the skin stands ${((hide.distance - skin.distance) * 1000).toFixed(1)} mm out`);
    }
    assert.ok(seen > 150, `only ${seen} lines met both`);
  }
});
test('the hands are small, with slim fingers no longer than the palm', async () => {
  const file = readFileSync(new URL('../public/hand.glb', import.meta.url)), {scene} = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength), '');
  scene.updateMatrixWorld(); const points = name => { const mesh = scene.getObjectByName(name), at = mesh.geometry.getAttribute('position'); return {mesh, all: Array.from({length: at.count}, (_, i) => new Vector3().fromBufferAttribute(at, i).applyMatrix4(mesh.matrixWorld).multiplyScalar(SCALE))}; };
  const skin = points('skin'), nails = points('nails'), whole = Math.max(...skin.all.map(p => p.x)); assert.ok(whole > .138 && whole < .152, `the hand is ${whole} m long`); assert.ok(skin.mesh.geometry.index.count / 3 < 18000);
  const [thumb, , long] = chains.map(c => c.points), knuckle = long[0].x * SCALE; assert.ok(thumb[3].distanceTo(long[0]) > 25, 'the thumb touches the palm'); assert.ok((whole - knuckle) / whole > .42 && (whole - knuckle) / whole < .56, `the middle finger takes ${(whole - knuckle) / whole} of the hand`);
  // The bones lie inside the fingers, and every point is held by bones whose shares add up.
  for (const {name, points: chain} of chains) for (const joint of chain.slice(1, 3)) { const p = joint.clone().multiplyScalar(SCALE), near = Math.min(...skin.all.map(q => q.distanceTo(p))); assert.ok(near > .003 && near < .013, `a joint of the ${name} finger is ${near * 1000} mm from the skin`); }
  for (const {mesh} of [skin, nails]) { const w = mesh.geometry.getAttribute('skinWeight'); for (let i = 0; i < w.count; i += 5) assert.ok(Math.abs(w.getX(i) + w.getY(i) + w.getZ(i) + w.getW(i) - 1) < .02); }
  // Nails lie on the fingers.
  for (let i = 0; i < nails.all.length; i += 23) { const near = Math.min(...skin.all.map(q => q.distanceTo(nails.all[i]))); assert.ok(near < .0045, `a nail is ${near * 1000} mm from the skin`); }
  const [l, r] = Rig.hands; for (const name of ['along', 'ahead', 'palm']) assert.ok(Math.abs(l[name].x + r[name].x) + Math.abs(l[name].y - r[name].y) + Math.abs(l[name].z - r[name].z) < 1e-3, `${name} is not the same on both sides`);
});
test('a hand that hangs is loose, and one on her hip lies on it', async () => {
  // Stiff fingers are all bent alike. From the forefinger on, each closes more than the one before, and the middle joint does the most.
  const {easy, cup} = shapes; easy.fingers.forEach(({bend: [root, middle, tip], side}, i) => { assert.ok(middle > root && middle > tip); const before = easy.fingers[i - 1]; if (before) assert.ok(root + middle + tip > before.bend[0] + before.bend[1] + before.bend[2] + 5 && side < before.side); });
  easy.fingers.forEach(({bend}, i) => assert.ok(cup.fingers[i].bend[1] > bend[1] + 20, 'a hand on something is no more bent than one that hangs'));
  const file = readFileSync(new URL('../public/hand.glb', import.meta.url)), {scene} = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength), ''); scene.updateMatrixWorld();
  const mesh = scene.getObjectByName('skin'), at = mesh.geometry.getAttribute('position'), joint = mesh.geometry.getAttribute('skinIndex'), share = mesh.geometry.getAttribute('skinWeight'), own = ['lowerArm', 'hand', ...names.flatMap(n => [n, `${n}Mid`, `${n}Last`])];
  const walk = solve(tuned('full')), rig = new Rig(), landed = walk.plan.stretches[0].last, v = new Vector3(), p = new Vector3(), on = [0, 0, 0];
  for (const [beat, side] of [[3, 0], [11, 0], [11, 1], [14, 1], [16, 1]]) {
    const {wrist, along, ahead, palm} = Rig.hands[side], tag = side ? 'R' : 'L', near = {palm: 9, fingers: 9, thumb: 9}; rig.pose(walk, landed + beat * 60 / 126);
    for (let i = 0; i < at.count; i += 3) {
      v.fromBufferAttribute(at, i).applyMatrix4(mesh.matrixWorld).multiplyScalar(SCALE); p.copy(wrist).addScaledVector(along, v.x).addScaledVector(ahead, v.y).addScaledVector(palm, v.z);
      const held = [0, 1, 2, 3].map(k => [own[joint.getComponent(i, k)], share.getComponent(i, k)]).filter(([, s]) => s > 0), main = held.reduce((a, b) => b[1] > a[1] ? b : a)[0]; if (main === 'lowerArm') continue;
      rig.blend(p, held.map(([name, s]) => [boneIndex.get(name + tag), s]), on, 0);
      // Where that is for her hips, which bend into the waist, and how far outside them.
      const seen = name => { const m = rig.move, b = boneIndex.get(name) * 12, d = [0, 1, 2].map(e => on[e] - m[b + 3 + e * 4]); return [0, 1, 2].map(e => m[b + e] * d[0] + m[b + 4 + e] * d[1] + m[b + 8 + e] * d[2]); };
      const a = seen('hips'), b = seen('spine'), s = lifted(a[1]), [x, y, z] = a.map((q, e) => q + (b[e] - q) * s), f = hips(x, y, z, 0); if (f === 9) continue;
      const part = main === 'hand' ? 'palm' : main.startsWith('thumb') ? 'thumb' : 'fingers'; near[part] = Math.min(near[part], Math.hypot(x, z - hips.middle) * (1 - 1 / f));
    }
    for (const [part, far] of Object.entries(near)) assert.ok(far > -.001 && far < .023, `on beat ${beat} the ${part} of the ${tag} hand is ${far * 1000} mm from her hip`);
  }
});
test('her waist is slim, and the coat has another line than what she wears under it', () => {
  const girth = ring => ring.reduce((sum, {p}, i) => sum + p.distanceTo(ring[(i + 1) % ring.length].p), 0), over = girth(pins.slice(0, columns)), under = girth(waist.slice(0, waist.length / 2));
  assert.ok(over < .84, `the coat is ${over} m round the waist`); assert.ok(under < .66, `what is under it is ${under} m round the waist`); assert.ok(over - under > .12, 'the coat lies on her like a skirt');
  // From the waist to the hips it goes out by a third, and the seat goes in again below, smoothly down to where the two legs part.
  const line = Array.from({length: 29}, (_, i) => round(1.02 - i * .01, 0)), wide = Math.max(...line); assert.ok(wide > under * 1.3, `${wide} m round the hips`); for (let i = 1; i + 1 < line.length; i++) assert.ok(Math.abs(line[i - 1] - 2 * line[i] + line[i + 1]) < .012, `her line has a corner ${1.02 - i * .01} m up`);
});
test('the scalp is smooth and strands lie side by side on it', () => {
  const {line, high} = reader(scalp), d = new Vector3();
  assert.ok(scalp.high.every(Number.isFinite) && scalp.line.every(Number.isFinite));
  assert.ok(line(0) > 140, 'the hair starts behind the forehead'); assert.ok(line(90) < 90, 'the hair grows on the ear'); assert.ok(line(180) < 65, 'the hair grows on the neck');
  for (let turn = 0; turn < 360; turn += 5) for (let far = 0; far < line(turn) - 6; far += 5) {
    assert.ok(Math.abs(high(turn, far) - high(turn, far + 5)) < .006, `a step in the hair at ${turn}, ${far}`);
    const [t, f] = whereIs(towards(turn, Math.max(5, far), d)); assert.ok(Math.abs((t - turn + 540) % 360 - 180) < 1e-3 && Math.abs(f - Math.max(5, far)) < 1e-3);
  }
  for (let far = 0; far < 150; far += 10) for (let turn = 0; turn < 179; turn++) assert.ok(combed(turn + 1, far) > combed(turn, far), `strands cross at ${turn}, ${far}`);
  assert.ok(towards(0, 90, d).multiplyScalar(high(0, 90)).add(middle).y < 1.6);
});
test('every time she comes out she wears another outfit, and each has its button', () => {
  assert.equal(looks.length, 12); assert.equal(new Set(looks.map(look => look.name)).size, 12);
  for (const first of looks.keys()) { const seen = new Set(); for (let worn = first, i = 0; i < looks.length; i++, worn = nextOutfit(worn)) { assert.notEqual(nextOutfit(worn), worn); seen.add(worn); } assert.equal(seen.size, looks.length); }
  assert.equal(askedOutfit('3'), 2); for (const nonsense of ['0', '99', '', 'x', null]) assert.equal(askedOutfit(nonsense), 0);
  // No two pairs of shoes are alike, whatever their colour.
  assert.equal(new Set(looks.map(({shoe: {cut, strap, heel, hide, cap}}) => [cut, strap, heel, hide, !!cap].join())).size, looks.length); for (const {shoe: {cut, strap}} of looks) assert.ok(!strap || cut !== 'boot' && cut !== 'sling');
  // A finish out of these bounds shines like glass or makes the shader start again while she walks.
  for (const {cloth, skirt, belt, shoe} of looks) for (const {colour, rough, metal = 0} of [belt, shoe, ...[shoe.cap, shoe.heelOf, shoe.strapOf].filter(Boolean), ...skirt ? [skirt] : [], ...cloth ? [cloth.coat, cloth.knit, cloth.trousers] : []]) assert.ok(colour >= 0 && colour <= 0xffffff && rough >= .25 && rough <= 1 && metal >= 0 && metal < 1);
  for (const look of looks) assert.match(sample(look), /^linear-gradient\(90deg(,#[\da-f]{6} \d+% \d+%){3}\)$/);
});
/** The points of a packed body as it was modelled, without its pictures, which only a browser can read. */
const bare = async name => {
  const file = readFileSync(new URL(`../public/${name}`, import.meta.url)), long = file.readUInt32LE(12), gltf = JSON.parse(file.subarray(20, 20 + long)); for (const key of ['materials', 'textures', 'images', 'samplers']) delete gltf[key];
  for (const {primitives} of gltf.meshes) for (const p of primitives) delete p.material; for (const key of ['extensionsUsed', 'extensionsRequired']) gltf[key] = gltf[key]?.filter(name => !name.includes('texture'));
  const text = Buffer.from(JSON.stringify(gltf)), json = Buffer.concat([text, Buffer.alloc((4 - text.length % 4) % 4, 32)]), head = Buffer.from(file.subarray(0, 20)), rest = file.subarray(20 + long); head.writeUInt32LE(20 + json.length + rest.length, 8); head.writeUInt32LE(json.length, 12);
  const whole = Buffer.concat([head, json, rest]), {scene} = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(whole.buffer.slice(whole.byteOffset, whole.byteOffset + whole.byteLength), ''); scene.updateMatrixWorld(true);
  let body; scene.traverse(o => { if (o.isSkinnedMesh) body = o; }); const {geometry, skeleton} = body, at = geometry.getAttribute('position'), rest_ = skeleton.bones[0].matrixWorld.clone().multiply(skeleton.boneInverses[0]);
  return {points: Array.from({length: at.count}, (_, i) => new Vector3().fromBufferAttribute(at, i).applyMatrix4(rest_)), index: [...geometry.index.array], bones: skeleton.bones.map(b => b.name)};
};
test('the head of the first body goes on the second one without a gap', async () => {
  const [coat, top] = await Promise.all([bare('walker.glb'), bare('dress.glb')]); assert.deepEqual(new Set(top.bones), new Set(coat.bones));
  const plane = readFileSync(new URL('../tools/seam.py', import.meta.url), 'utf8').match(/\((-?[.\d]+), ([.\d]+)\), ([.\d]+)/).slice(1).map(Number); assert.deepEqual(plane, [-SEAM[2], SEAM[0], SEAM[1]], 'the tools cut along another plane');
  // Where the edges of each body cross the seam, seen from the middle of the neck.
  const ring = ({points, index}) => { const far = new Array(24).fill(0); for (let i = 0; i < index.length; i++) { const a = points[index[i]], b = points[index[i % 3 === 2 ? i - 2 : i + 1]], u = overSeam(a), v = overSeam(b); if (u * v >= 0 || Math.abs(a.x) > .1 || a.y < 1.3) continue; const p = a.clone().lerp(b, u / (u - v)), k = Math.round((Math.atan2(p.x, p.z + .015) / Math.PI / 2 + 1) * 24) % 24; far[k] = Math.max(far[k], Math.hypot(p.x, p.z + .015)); } return far; };
  const [a, b] = [ring(coat), ring(top)], round = k => Math.min(k, 24 - k) * 15;
  a.forEach((r, k) => {
    if (round(k) < 115) { assert.ok(Math.abs(r - b[k]) < .0015, `the necks are ${((r - b[k]) * 1000).toFixed(1)} mm apart at ${k * 15} degrees`); return; }
    // Behind the ears the hair of the first body hangs over the neck, which ends inside it.
    const here = top.points.filter(p => p.y > 1.36 && Math.abs(p.x) < .1 && Math.round((Math.atan2(p.x, p.z + .015) / Math.PI / 2 + 1) * 24) % 24 === k), high = here.reduce((m, p) => Math.max(m, overSeam(p)), -1);
    assert.ok(high > -.022, `the neck ends ${(-high * 1000).toFixed(0)} mm below the hair at ${k * 15} degrees`); assert.ok(b[k] < r + .008, `the neck stands out of the hair at ${k * 15} degrees`);
  });
});
