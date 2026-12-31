// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// node --test tests/drive.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {departure as unwound, step, RANGE, ROLL} from '../src/drive.ts';
import {dice, flour, coffee, cloth, outline, kitchen, ground} from '../src/layout.ts';
import {living, pile, laneAt, deep, wedge} from '../src/living.ts';
import {bath, bed, wet, comb, ducks, DRAFT} from '../src/bath.ts';

import {letGo, winding} from '../src/winding.ts';

const DT = 1 / 120;
const run = (ride, seconds, input) => {
  const log = [];
  for (let i = 0; i < seconds * 120; i++) {
    step(ride, typeof input === 'function' ? input(ride, i * DT) : input, DT);
    log.push(...ride.events.splice(0));
  }
  return log;
};
/** A car with a full spring. */
const departure = place => Object.assign(unwound(place), {spring: 1});
const idle = {gas: false, back: false, turn: 0, boost: false};
const rooms = [[kitchen, 40, 8, 0], [living, 74, 8, 0], [bath, 74, 4, -DRAFT - .001]];

for (const [place] of rooms) test('by itself the car finds all twelve stars and reaches its goal: ' + place.name, () => {
  const ride = departure(place);
  ride.auto = true;
  let time = 0, stuck = 0, longest = 0, wound = 0;
  while (!ride.arrived && time < 150) {
    ride.events.length = 0;
    const x = ride.x, z = ride.z;
    if (ride.spring <= 0 && ride.speed < .3) { ride.spring = 1; wound++; }
    step(ride, idle, DT);
    stuck = Math.hypot(ride.x - x, ride.z - z) < .004 ? stuck + DT : 0;
    longest = Math.max(longest, time > 1 ? stuck : 0);
    time += DT;
  }
  const missing = ride.found.map((f, i) => f ? '' : i + 1).filter(Boolean);
  console.log(place.name, 'auto drive', time.toFixed(1), 's, wound again', wound, 'missing', missing, 'longest stop', longest.toFixed(2), 'end', ride.x.toFixed(1), ride.z.toFixed(1), 'mark', ride.mark);
  assert.ok(ride.arrived);
  assert.deepEqual(missing, []);
  assert.ok(longest < .5);
  assert.ok(wound >= 1 && wound <= 2, 'wound again ' + wound);
});

for (const [place, wide, high, low] of rooms) for (const gas of [true, false]) test((gas ? 'holding the pedal' : 'letting it roll') + ' never strands the car, wherever it starts and points: ' + place.name, () => {
  const random = dice(7);
  let worst = 0, tries = 0;
  for (let n = 0; n < 160; n++) {
    const ride = departure(place);
    do { ride.x = (random() * 2 - 1) * 140; ride.z = (random() * 2 - 1) * wide; }
    while (place.solids.some(s => outline(s, ride.x, ride.z, {}).d < 3.4));
    ride.yaw = random() * 7;
    const turn = [0, 0, 1, -1][n % 4];
    let still = 0;
    for (let i = 0; i < 12 * 120; i++) {
      const x = ride.x, z = ride.z;
      // Real hands do not hold full lock for ever.
      ride.spring = 1;
      step(ride, {gas, back: false, turn: i % 200 < 60 ? turn : 0, boost: false}, DT);
      // Whoever rolls into the goal has every reason to stand.
      if (!gas && ride.arrived) break;
      if (i < 60) continue;
      still = Math.hypot(ride.x - x, ride.z - z) < .012 ? still + DT : 0;
      worst = Math.max(worst, still);
      assert.ok(Math.abs(ride.x) < place.halfX && Math.abs(ride.z) < place.halfZ, 'in the room');
      assert.ok(Number.isFinite(ride.y) && ride.y >= low && ride.y < high);
    }
    tries++;
  }
  console.log(place.name, 'longest standstill in', tries, 'blind drives:', worst.toFixed(2), 's');
  assert.ok(worst < 1.2);
});

for (const [place] of rooms) test('it stops, reverses and straightens its wheels: ' + place.name, () => {
  const ride = departure(place);
  run(ride, 2, {...idle, gas: true, turn: 1});
  assert.ok(ride.speed > 15 && ride.steer > .5);
  run(ride, 3, {...idle, hold: true});
  assert.equal(ride.speed, 0);
  assert.ok(Math.abs(ride.steer) < .01);
  run(ride, 1, {...idle, back: true});
  assert.ok(ride.speed < -5);
});

test('the board is climbed by its ramp and left with a hop', () => {
  const ride = departure();
  Object.assign(ride, {x: 48, z: -27, yaw: 0});
  let top = 0, landed = false;
  for (let i = 0; i < 6 * 120; i++) {
    step(ride, {...idle, gas: true}, DT);
    top = Math.max(top, ride.y);
    landed ||= ride.events.some(e => e.kind === 'land');
    ride.events.length = 0;
    if (ride.x > 80 && ride.x < 86) ride.yaw = Math.PI / 2 * .9;
  }
  assert.ok(top > 1.8, 'top ' + top);
  assert.ok(landed);
});

for (const boost of [false, true]) test('the wedge on the rug throws the car over the meadow' + (boost ? ', and further with the spring let go' : ''), () => {
  const ride = departure(living);
  Object.assign(ride, {x: 0, z: wedge.z, yaw: 0});
  let top = 0, from = 0, far = 0, aside = 0, landed = false;
  for (let i = 0; i < 4 * 120 && ride.x < 60; i++) {
    const flew = ride.airborne;
    step(ride, {...idle, gas: true, boost: boost && i === 60}, DT);
    top = Math.max(top, ride.y); aside = Math.max(aside, Math.abs(ride.z - wedge.z));
    if (ride.airborne && !flew) from = ride.x;
    if (ride.airborne) far = Math.max(far, ride.x - from);
    landed ||= ride.events.some(e => e.kind === 'land');
    ride.events.length = 0;
  }
  console.log('hop', boost ? 'with spring' : 'plain', 'top', top.toFixed(2), 'length', far.toFixed(1));
  // At full speed the ramp once counted as a wall and pushed the car aside.
  assert.ok(aside < .1, 'pushed aside by ' + aside);
  assert.ok(top > 2, 'top ' + top); assert.ok(far > (boost ? 3 : 1.5), 'flew ' + far); assert.ok(landed);
});

for (const [{name, stars, start, goal, solids}] of rooms) test('stars, start and goal stand clear of everything: ' + name, () => {
  for (const [x, z] of [...stars, [start.x, start.z], [goal.x, goal.z]]) for (const s of solids) {
    if (s.kind === 'ramp' || s.matter === 'board' || s.top < .6) continue;
    assert.ok(outline(s, x, z, {}).d > 2, `${x},${z} beside ${s.matter} ${s.x},${s.z}`);
  }
});

test('the meadow is shorn where the road runs and slows the car where it is deep', () => {
  const heights = living.road.filter(([x, z]) => Math.abs(x + 2) < 80 && Math.abs(z - 6) < 50).map(([x, z]) => pile(x, z)).sort((a, b) => a - b);
  assert.ok(heights[Math.floor(heights.length / 2)] < .8, 'median pile on the road ' + heights[Math.floor(heights.length / 2)]);
  assert.equal(laneAt(-90, -40), 0);
  assert.equal(pile(-130, 0), 0);
  assert.ok(deep(-60, -35) > .5);
  const speed = (x, z) => { const ride = departure(living); Object.assign(ride, {x, z, yaw: 0}); run(ride, 1.6, {...idle, gas: true}); return ride.speed; };
  assert.ok(speed(-128, 9) > speed(-70, -36) + 1);
});

test('the surfaces lie where the picture shows them', () => {
  assert.ok(flour(-61, -16) > 2.5);
  assert.equal(flour(20, 0), 0);
  assert.equal(coffee(17, -3), 1);
  assert.equal(coffee(-30, 0), 0);
  assert.ok(cloth(66, 7) > .1);
  assert.equal(ground(95, -26, 5, {}).matter, 'board');
  assert.equal(ground(95, -26, .5, {}).y, 0);
});

test('off the comb it splashes into the sea, floats, glides and swings, and rolls ashore again', () => {
  const ride = departure(bath);
  let splash = 0, top = 0;
  for (let i = 0; i < 4 * 120; i++) {
    step(ride, {...idle, gas: true}, DT);
    for (const e of ride.events.splice(0)) if (e.kind === 'splash') splash = Math.max(splash, e.power);
    top = Math.max(top, ride.y);
    if (ride.x > -70) break;
  }
  assert.ok(top > 1.3, 'top of the comb ' + top); assert.ok(splash > .3, 'splash ' + splash);
  run(ride, .4, {...idle, gas: true});
  assert.equal(ride.afloat, 1); assert.ok(Math.abs(ride.y + DRAFT) < .02, 'lies at ' + ride.y);
  assert.ok(ride.speed > 12 && ride.speed < 16, 'speed ' + ride.speed);
  // In a bend it slips outwards, but never more than a little.
  run(ride, .7, {...idle, gas: true, turn: 1});
  assert.ok(ride.drift < -.5 && ride.drift > -5, 'drift ' + ride.drift);
  // It glides on for longer than it rolls on land.
  const glide = place => { const c = unwound(place); if (place === bath) Object.assign(c, {x: -30, z: -6, yaw: 1.2}); run(c, .1, idle); c.speed = 13; const {x, z} = c; for (let i = 0; i < 600 && c.speed > .2; i++) step(c, idle, DT); return Math.hypot(c.x - x, c.z - z); };
  assert.ok(glide(bath) > glide(living) * 1.4);
  const home = departure(bath);
  Object.assign(home, {x: 96, z: 8, yaw: 0}); run(home, 1.6, {...idle, gas: true});
  assert.equal(home.afloat, 0); assert.equal(home.drift, 0); assert.ok(home.x > 110 && home.y > -.3);
});

test('what floats gives way, turns, and drifts home, and starts anew with every drive', () => {
  const [x, z] = ducks[0], ride = departure(bath);
  Object.assign(ride, {x: x - 14, z: z + 2, yaw: 0}); run(ride, .1, idle);
  const log = run(ride, 2.2, {...idle, gas: true}), duck = ride.drifters[0], far = () => Math.hypot(duck.solid.x - x, duck.solid.z - z);
  assert.ok(log.some(e => e.kind === 'bump' && e.matter === 'rubber'));
  assert.ok(far() > 2, 'pushed ' + far()); assert.ok(Math.abs(duck.yaw) > .02);
  Object.assign(ride, {x: 60, z: -20, spring: 0});
  run(ride, 40, idle);
  assert.ok(far() < 1.5, 'came back to ' + far());
  assert.equal(bath.solids.find(s => s.matter === 'rubber').x, x);
});

test('the sea is where it should be', () => {
  assert.ok(bed(bath.start.x, bath.start.z) > .8); assert.ok(bed(-20, -52) < -3); assert.equal(wet(-20, -52), 1);
  assert.ok(bed(13, 19) < -.05 && bed(13, 19) > -DRAFT, 'the towel is a sandbank: ' + bed(13, 19));
  assert.ok(bed(bath.goal.x, bath.goal.z) > -.25); assert.ok(bed(comb.x + comb.hw, comb.z) < -DRAFT);
});

test('whoever makes for the lighthouse itself has arrived too', () => {
  for (const [dx, dz, yaw] of [[-34, 6, -.1], [2, 34, -Math.PI / 2], [26, 20, -2.45]]) {
    const ride = departure(bath), {landmark} = bath;
    Object.assign(ride, {x: landmark.x + dx, z: landmark.z + dz, yaw}); run(ride, .1, idle);
    assert.equal(ride.arrived, false);
    const log = run(ride, 6, {...idle, gas: true});
    assert.ok(ride.arrived && log.some(e => e.kind === 'arrive'), `from ${dx}, ${dz}: ${ride.x.toFixed(0)}, ${ride.z.toFixed(0)}`);
  }
});

test('the car stands on the floor before it starts, also where salt lies on it', () => {
  for (const [place] of rooms) {
    const ride = unwound(place), y = ride.y;
    run(ride, .5, idle);
    assert.ok(Math.abs(ride.y - y) < .02, place.name + ' ' + y + ' ' + ride.y);
  }
});
test('the key goes round tooth by tooth, the spring fills, and the hand lets go once', () => {
  for (const grips of [1, 2, 3]) {
    let before = winding(0, grips), clicks = 0;
    assert.deepEqual([before.key, before.spring, before.teeth, before.free], [0, 0, 0, false]);
    for (let t = 0; t < letGo(grips) - .001; t += 1 / 60) {
      const now = winding(t, grips);
      assert.ok(now.teeth - before.teeth <= 2 && now.spring >= before.spring - 1e-9 && !now.free, `${grips} grips, ${t.toFixed(2)} s`);
      clicks = Math.max(clicks, now.teeth); before = now;
    }
    assert.ok(before.spring > .999 && before.torque < .01, 'full before it is let go');
    assert.ok(clicks >= grips * 8, clicks + ' clicks');
    assert.ok(winding(letGo(grips), grips).free);
  }
});

test('wound up it sets off by itself, slows down little by little and stands until it is wound again', () => {
  const ride = unwound(living);
  run(ride, 2, {...idle, gas: true, boost: true});
  assert.equal(ride.distance, 0, 'without a spring the pedal does nothing');
  // An open stretch without walls or a goal, so that only the spring decides.
  const flat = {...living, solids: [], stars: [], goal: {...living.goal, x: 1e4}, landmark: undefined, halfX: 1e4, halfZ: 1e4, ground: (x, z, up, out) => Object.assign(out, {y: 0, matter: 'wood'}), depth: () => 0};
  const car = departure(flat), speeds = [];
  let spent = 0;
  for (let i = 0; i < 60 * 120 && !(spent && car.speed === 0); i++) { step(car, idle, DT); spent += car.events.splice(0).filter(e => e.kind === 'spent').length; speeds.push(car.speed); }
  const top = Math.max(...speeds), slowing = speeds.length - speeds.findLastIndex(v => v > top * .95);
  console.log('one spring', car.distance.toFixed(0), 'far', (speeds.length * DT).toFixed(1), 's, slowing for', (slowing * DT).toFixed(1), 's');
  assert.ok(Math.abs(top - ROLL) < .1); assert.equal(spent, 1); assert.equal(car.spring, 0);
  assert.ok(Math.abs(car.distance - RANGE) < 15, 'went ' + car.distance);
  assert.ok(slowing * DT > 4 && slowing * DT < 12);
  for (let i = 1; i < speeds.length; i++) assert.ok(speeds[i] > speeds[i - 1] - .2, 'no jerk');
  run(car, 3, {...idle, gas: true}); assert.equal(car.speed, 0);
  car.spring = 1; run(car, 2, idle); assert.ok(car.speed > ROLL * .95);
});

for (const [place] of rooms) test('a car that rolls into the goal stops there and stays: ' + place.name, () => {
  for (const gas of [false, true]) {
    const ride = departure(place), [x, z] = place.road.at(-8), {goal} = place;
    Object.assign(ride, {x, z, yaw: Math.atan2(goal.z - z, goal.x - x), speed: gas ? 19 : 15}); run(ride, .02, {...idle, gas});
    run(ride, 4, () => ({...idle, gas: gas && !ride.arrived}));
    assert.ok(ride.arrived); assert.ok(Math.abs(ride.speed) < .3); assert.ok(Math.hypot(ride.x - goal.x, ride.z - goal.z) < 6);
  }
});
