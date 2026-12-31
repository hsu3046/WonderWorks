// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import test from 'node:test';
import assert from 'node:assert/strict';
import { plazaRails } from './rails.ts';
import { advance, parkHeight, railTop, spawn } from './physics.ts';
import { fingers, keyboard, swipe } from './hands.ts';
import { coach, course, paceFor, timing, windowLeft } from './lesson.ts';
import { languages, touched, typed } from './moves.ts';
import { listen } from '../../shared/tests/mixer.mjs';
import { cheers, compose, hear } from './sound.ts';
import { mount } from './footing.ts';
import { stance } from './stance.ts';
import { bailDuration, dip, fall, flips, fly, grabs, grinds, keys, press, stepOn, still } from './tricks.ts';

const coast = { steer: 0, push: false, brake: false };
const step = 1 / 120;
function level(x = -11, z = -11, heading = Math.PI / 2) {
  return { ...spawn(), x, z, heading, facing: heading, viewYaw: heading, speed: 6, y: 0, pitch: 0, bank: 0 };
}
/** Play a script of `[seconds, action]` and run `each` after every step. */
function play(b, seconds, script = [], input = coast, each = () => {}) {
  const rest = [...script];
  for (let i = 0; i * step < seconds; i++) {
    while (rest.length && rest[0][0] <= i * step + 1e-9) rest.shift()[1](b, input);
    advance(b, input, step);
    each(b, i * step);
  }
  return b;
}
const tap = (...names) => (b) => { for (const n of names) press(b, keys[n]); };
const jump = (b) => { b.buffer = 0.14; };
const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} is not ${b}`);

const table = [
  ['Kickflip', ['kick'], 2 * Math.PI, 0],
  ['Pop Shove-it', ['shove'], 0, Math.PI],
  ['Heelflip', ['heel'], -2 * Math.PI, 0],
  ['360 Flip', ['kick', 'shove'], 2 * Math.PI, 2 * Math.PI],
  ['Varial Heelflip', ['shove', 'heel'], -2 * Math.PI, -Math.PI],
  ['Hardflip', ['kick', 'heel'], 2 * Math.PI, -Math.PI],
];
for (const [name, names, flip, shove] of table)
  test(`${name}: the board turns all the way round and is caught in the air`, () => {
    let most = 0, around = 0, caught = -1, last = 0;
    const b = play(level(), 1.2, [[0, jump], [0.1, tap(...names)]], coast, (r, t) => {
      if (r.trick) {
        // The board never turns back on itself.
        assert.ok(Math.abs(r.flip) >= last - 1e-9);
        last = Math.abs(r.flip);
        if (Math.abs(r.flip) > Math.abs(most)) most = r.flip;
        if (Math.abs(r.shove) > Math.abs(around)) around = r.shove;
      }
      if (r.catches && caught < 0) {
        caught = t;
        assert.ok(!r.grounded && r.eta > 0.05 && r.y > parkHeight(r.x, r.z) + 0.2);
      }
    });
    near(most, flip, 0.35);
    near(around, shove, 0.35);
    assert.ok(caught > 0.35 && caught < 1.02);
    assert.deepEqual([b.award.name, b.award.mark, b.catches, b.pops, b.flip], [name, 'clean', 1, 1, 0]);
    assert.ok(b.score > 0 && b.grounded && !b.bail);
    near(Math.abs(Math.sin(b.shove)), 0);
  });

test('a chord is one flick, but overlapping tricks or mashing all keys breaks the landing', () => {
  const together = play(level(), 1.2, [[0, jump], [0.15, tap('kick')], [0.2, tap('shove')]]);
  assert.equal(together.award.name, '360 Flip');
  for (const script of [
    [[0, jump], [0.15, tap('kick')], [0.28, tap('shove')]],
    [[0, jump], [0.15, tap('kick', 'shove', 'heel')]],
  ]) {
    const b = play(level(), 1.2, script);
    assert.deepEqual([b.award.miss, b.score, b.combo, b.landedFlips], ['sequence', 0, 0, 0]);
  }
});

test('a short pop supports a single flick, but a two-key flip needs a jump first', () => {
  for (const [, names] of table) {
    const b = play(level(), 1.25, [[0, tap(...names)]]);
    if (names.length === 1) assert.equal(b.award.mark, 'clean');
    else {
      assert.equal(b.award.miss, 'height');
      assert.equal(b.landedFlips, 0);
      const high = play(level(), 1.25, [[0, jump], [0.25, tap(...names)]]);
      assert.equal(high.award.mark, 'clean');
    }
  }
});

test('same timing on a tap and a held jump gives different results, even with a slow clock', () => {
  for (const pace of [1, 0.5]) for (const duration of [50, 300]) {
    const b = level();
    jump(b);
    b.pendingJump = { duration };
    for (let tick = 0; tick < 150 / pace; tick++) {
      if (tick === 42 / pace) tap('kick')(b);
      advance(b, coast, step, [], pace);
    }
    assert.equal(b.award.mark, duration === 50 ? 'bail' : 'clean');
  }
});

test('a flip key before Space, with it or in the air gives the same trick', () => {
  for (const script of [
    [[0, tap('heel')], [0.04, jump]],
    [[0, jump], [0, tap('heel')]],
    [[0, jump], [0.2, tap('heel')]],
  ]) {
    const b = play(level(), 1.3, script);
    assert.deepEqual([b.award.name, b.pops, b.bail], ['Heelflip', 1, 0]);
  }
});

test('a late flick fails this jump and never starts another one', () => {
  for (const time of [1.03, 1.12]) {
    const b = play(level(), 1.25, [[0, jump], [time, tap('kick')]]);
    assert.deepEqual([b.pops, b.chord, b.award.miss, b.landedFlips], [1, 0, 'late', 0]);
    play(b, 2);
    assert.ok(b.grounded && !b.bail && b.pops === 1);
  }
});

test('landing before the catch wobbles when it is close and falls when it is not', () => {
  const marks = [];
  for (let t = 0.45; t < 0.94; t += 0.01) {
    let mark, top = 0;
    const b = play(level(), 1.35, [[0, jump], [t, tap('kick')]], coast, (r) => {
      if (r.award && !mark) mark = r.award.mark;
      top = Math.max(top, r.bail);
    });
    marks.push(mark);
    if (mark === 'bail') {
      assert.ok(top > bailDuration - 0.05 && b.score === 0 && b.combo === 0);
      play(b, bailDuration);
      // The skater is up again, on a board that is the right way up.
      assert.ok(!b.bail && b.grounded && b.speed > 1);
      near(b.flip, 0);
    }
  }
  assert.deepEqual([...new Set(marks)], ['clean', 'sketchy', 'bail']);
  assert.ok(marks.indexOf('sketchy') < marks.indexOf('bail') && marks.includes('sketchy'));
});

test('a low hop turns the board faster and a high one slower', () => {
  const turn = (y, vy) => {
    const b = { ...level(), y, vy, grounded: false, air: 0.2 };
    let start = -1, end = -1;
    play(b, 1.6, [[0, tap('kick')]], coast, (r, t) => {
      if (r.trick && start < 0) start = t;
      if (r.catches && end < 0) end = t;
    });
    return end - start;
  };
  const low = turn(1.6, 1.5), high = turn(4, 3);
  assert.ok(low < flips.kickflip.time && high > flips.kickflip.time);
  assert.ok(low > flips.kickflip.time / 1.08 && high < flips.kickflip.time / 0.75);
});

test('holding a direction spins half a turn, and longer a full one, and then rides on', () => {
  const half = play(level(), 1.2, [[0, jump]], { ...coast, steer: 0 }, () => {});
  assert.equal(half.award.name, 'Ollie');
  const spin = (steer, held) => {
    const input = { ...coast };
    const b = play(level(), 1.3, [[0, jump], [0.02, (_, i) => { i.steer = steer; }], [held, (_, i) => { i.steer = 0; }]], input);
    assert.ok(b.grounded && !b.bail && b.speed > 4.5, `${b.speed}`);
    near(b.spin, b.aim, 0.01);
    return [b.award.name, b.lead, b.award.mark];
  };
  assert.deepEqual(spin(1, 0.3), ['BS 180', -1, 'clean']);
  assert.deepEqual(spin(-1, 0.3), ['FS 180', -1, 'clean']);
  assert.deepEqual(spin(1, 0.8), ['BS 360', 1, 'clean']);
  assert.deepEqual(spin(-1, 0.8), ['FS 360', 1, 'clean']);
  // A tap still only trims the line.
  const input = { ...coast, steer: 1 };
  const trim = play(level(), 1.2, [[0, jump], [0.1, (_, i) => { i.steer = 0; }]], input);
  assert.deepEqual([trim.award.name, trim.aim], ['Ollie', 0]);
});

test('a spin and a flip join into one trick, and switch is named', () => {
  const input = { ...coast };
  const b = play(level(), 1.3, [[0, tap('kick')], [0.02, (_, i) => { i.steer = -1; }], [0.3, (_, i) => { i.steer = 0; }]], input);
  assert.deepEqual([b.award.name, b.lead], ['FS 180 Kickflip', -1]);
  play(b, 1.3, [[0, tap('shove')]]);
  assert.deepEqual([b.award.name, b.award.combo], ['Switch Pop Shove-it', 2]);
  assert.equal(b.lead, -1);
});

test('up and down tip the board in the air, and it is level again for the ground', () => {
  for (const speed of [2, 6, 11])
    for (const [key, way] of [['brake', 1], ['push', -1]])
      for (const spin of [0, 1]) {
        let most = 0, last = 0;
        const input = { ...coast }, b = level();
        b.speed = speed;
        play(b, 1.3, [[0, jump], [0.12, (_, i) => { i[key] = true; i.steer = spin; }]], input, (r) => {
          if (r.grounded) return;
          most = Math.max(most, r.nose * way);
          last = Math.abs(r.nose);
          assert.ok(r.nose * way > -1e-9);
          // Neither end of the board reaches the ground before the wheels do.
          assert.ok(0.42 * Math.sin(last) < r.y - parkHeight(r.x, r.z) + 0.06, `${r.nose} at ${r.y}`);
        });
        assert.ok(most > 0.9 * dip && last < 0.12, `${most}, then ${last}`);
        assert.deepEqual([b.grounded, b.award.mark, b.bail], [true, 'clean', 0]);
        near(b.nose, 0, 0.01);
      }
});
test('a key that was held to push does nothing in the air until it is pressed again', () => {
  const input = { ...coast, push: true }, b = level();
  play(b, 0.3, [], input);
  play(b, 0.5, [[0, jump]], input, (r) => near(r.nose, 0));
  assert.ok(!b.grounded);
  input.push = false;
  play(b, 0.03, [], input);
  input.push = true;
  play(b, 0.2, [], input);
  assert.ok(b.nose < -0.5 * dip);
  // The other key works at once.
  const other = level(), held = { ...coast, push: true };
  play(other, 0.3, [], held);
  play(other, 0.5, [[0, jump], [0.15, (_, i) => { i.push = false; i.brake = true; }]], held);
  assert.ok(other.nose > 0.9 * dip);
});
test('the board tips along the way ahead, however the rider has turned', () => {
  for (const spin of [0, 0.8, Math.PI / 2, Math.PI, -2])
    for (const nose of [dip, -dip]) {
      const { deck } = mount()({ ...level(), grounded: false, air: 0.5, eta: 0.5, spin, nose }, step, true);
      // The end of the line of travel, as the turned rider sees it.
      const ahead = deck.position.clone().set(-Math.sin(spin), 0, Math.cos(spin)).applyQuaternion(deck.quaternion);
      assert.equal(Math.sign(ahead.y), Math.sign(nose));
      near(Math.abs(ahead.y), Math.sin(0.58 * dip), 0.01);
    }
});

test('grabs follow the direction, let go before the ground, and score with the hold', () => {
  const grab = (extra, until = 9) => {
    const input = { ...coast };
    let late = 0;
    const b = play(level(), 1.2, [[0, jump], [0.05, (_, i) => Object.assign(i, extra, { grab: true })], [until, (_, i) => { i.grab = false; }]], input, (r) => {
      if (!r.grounded && r.eta < 0.02) late = Math.max(late, r.reach);
    });
    assert.ok(late < 0.2 && !b.grab && b.award.mark === 'clean');
    return b.award;
  };
  assert.equal(grab({}).name, 'Indy');
  assert.equal(grab({ steer: 1 }).name, 'Mute');
  assert.equal(grab({ steer: -1 }).name, 'Melon');
  assert.equal(grab({ push: true }).name, 'Nosegrab');
  assert.equal(grab({ brake: true }).name, 'Tailgrab');
  assert.ok(grab({}).points > grab({}, 0.45).points);
});

test('a last-moment grab leaves too little time to let go before impact', () => {
  for (const start of [0.35, 0.77]) {
    const input = { ...coast };
    const b = play(level(), 1.2, [[0, jump], [start, (_, i) => { i.grab = true; }]], input);
    if (start === 0.35) assert.equal(b.award.name, 'Indy');
    else assert.deepEqual([b.award.miss, b.score], ['late', 0]);
  }
});

test('a catch followed by a bail does not complete the lesson or the flip mission', () => {
  const teacher = coach();
  const b = play(level(), 1.3, [[0, jump], [0.1, tap('kick')], [0.32, tap('heel')]], coast, r => teacher.watch(r, step));
  assert.equal(b.catches, 1);
  assert.equal(b.landedFlips, 0);
  assert.equal(teacher.learned.size, 0);
});

function dropOnRail(extra = {}, input = coast, seconds = 0.12, angle = 0) {
  const heading = Math.PI / 2 + angle;
  const b = level(6.4, plazaRails[1].points[0].z + 0.12 * Math.sin(angle), heading);
  Object.assign(b, { grounded: false, jumped: true, y: 1.03, vx: 4.5 * Math.cos(angle), vz: -4.5 * Math.sin(angle), vy: -2.5 }, extra);
  play(b, seconds, [], input);
  return b;
}
test('the keys and the angle choose the grind', () => {
  assert.equal(dropOnRail().grind, 'fifty');
  assert.equal(dropOnRail({}, { ...coast, push: true }).grind, 'nosegrind');
  assert.equal(dropOnRail({}, { ...coast, brake: true }).grind, 'fiveO');
  assert.equal(dropOnRail({}, { ...coast, steer: 1 }).grind, 'boardslide');
  assert.equal(dropOnRail({}, coast, 0.12, 0.7).grind, 'boardslide');
  const slide = dropOnRail({}, { ...coast, steer: -1 }, 0.4);
  assert.equal(slide.y, railTop);
  near(slide.spin, -Math.PI / 2, 0.02);
  play(slide, 1.4);
  assert.deepEqual([slide.award.name, slide.grind, slide.grounded, slide.lead], ['Boardslide', '', true, 1]);
  near(slide.spin, 0, 0.02);
});
test('an upside-down board does not lock on to the rail', () => {
  const b = dropOnRail({ trick: 'kickflip', phase: 0.3 });
  assert.ok(!b.grinding && !b.grind);
  const nearly = dropOnRail({ trick: 'kickflip', phase: 0.93 });
  assert.equal(nearly.grind, '');
  assert.equal(nearly.landedFlips, 0);
  const caught = dropOnRail({ done: ['Kickflip'], worth: 100 });
  assert.equal(caught.grind, 'fifty');
  assert.equal(caught.landedFlips, 1);
});
test('a flip out of a grind keeps the combo', () => {
  const b = dropOnRail({}, coast, 0.3);
  play(b, 1.4, [[0, tap('kick')]]);
  assert.deepEqual([b.award.name, b.award.combo, b.award.mark], ['Kickflip', 2, 'clean']);
  play(b, 2.4);
  assert.equal(b.combo, 0);
});

test('a manual tips over unless it is balanced, and links two flips', () => {
  const alone = level();
  let over = -1;
  play(alone, 5, [], { ...coast, manual: true }, (r, t) => {
    if (over < 0 && t > 0.2 && (!r.manual || r.wobble)) over = t;
  });
  assert.ok(over > 1.4 && over < 4, `${over}`);
  // Lean against the tilt, as a player would.
  const input = { ...coast, manual: true };
  let longest = 0;
  play(level(-11, -11), 3, [], input, (r) => {
    input.push = r.tilt + r.sway * 0.4 > 0.12;
    input.brake = r.tilt + r.sway * 0.4 < -0.12;
    longest = Math.max(longest, r.manual ? r.ridden : 0);
  });
  assert.ok(longest > 2.6);
  const line = { ...coast };
  const b = play(level(), 3.1, [
    [0, tap('kick')],
    [0.6, (_, i) => { i.manual = true; }],
    [1.6, tap('heel')],
    [1.65, (_, i) => { i.manual = false; }],
  ], line);
  assert.deepEqual([b.recent, b.award.combo], [['Kickflip', 'Manual', 'Heelflip'], 3]);
});

test('repeating one trick is worth half, and a fall ends the combo', () => {
  const b = play(level(), 1.3, [[0, tap('kick')]]);
  const first = b.award.points;
  play(b, 1.3, [[0, tap('kick')]]);
  assert.deepEqual([b.award.combo, b.award.points], [2, first]);
  play(b, 1.25, [[0, jump], [0.84, tap('kick')]]);
  assert.deepEqual([b.award.mark, b.combo], ['bail', 0]);
});

test('tricks do not depend on how often the scene is drawn', () => {
  const states = [30, 60, 120].map((hz) => {
    const b = level();
    const input = { ...coast };
    for (let i = 0; i < hz * 1.5; i++) {
      if (i === 0) press(b, keys.kick);
      input.steer = i >= hz * 0.1 && i < hz * 0.4 ? 1 : 0;
      advance(b, input, 1 / hz);
    }
    return b;
  });
  for (const b of states) for (const k of ['x', 'y', 'z', 'spin', 'shove', 'score']) near(b[k], states[0][k]);
});

test('no jump, spin or key can break the ride', () => {
  // A fixed sequence of random input over every part of the park.
  let seed = 7;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const b = spawn();
  const input = { ...coast, grab: false, manual: false };
  for (let i = 0; i < 120 * 240; i++) {
    if (i % 12 === 0) {
      input.steer = Math.round(random() * 2.4 - 1.2);
      input.push = random() < 0.5;
      input.brake = random() < 0.1;
      input.grab = random() < 0.2;
      input.manual = random() < 0.2;
      if (random() < 0.12) jump(b);
      if (random() < 0.12) press(b, 1 << Math.floor(random() * 3));
    }
    advance(b, input, step);
    for (const k of ['x', 'y', 'z', 'spin', 'flip', 'shove', 'speed', 'score', 'pitch', 'eta']) assert.ok(Number.isFinite(b[k]), k);
    assert.ok(Math.abs(b.spin) < 20 && b.reach >= 0 && b.reach <= 1 && b.phase >= 0 && b.phase <= 1);
    if (b.grounded && !b.bail) assert.ok(b.flip === 0 && !b.trick);
  }
  assert.ok(b.score > 0);
});

test('a swipe asks for the trick in its direction, and a short one for nothing', () => {
  const { kick, shove, heel } = keys;
  assert.deepEqual(
    [[-40, 3], [0, 40], [40, -3], [-30, 30], [30, 30], [2, -40], [-30, -30]].map(([x, y]) => swipe(x, y)),
    [kick, shove, heel, kick | shove, shove | heel, 'grab', 'grab'],
  );
  assert.equal(swipe(12, 12), undefined);
});
test('steering, tapping and swiping do not get in the way of each other', () => {
  const log = [];
  const hand = fingers({ flip: (k) => log.push(k), jump: () => log.push('jump') });
  // A drag on the ground steers and does nothing else.
  hand.start(1, 200, 400, false);
  hand.move(1, 135, 400);
  assert.deepEqual([hand.read(), log], [{ steer: 1, grab: false }, []]);
  // A second finger taps, then swipes once, while the first keeps steering.
  hand.start(2, 300, 300, false);
  hand.end(2, 302, 301, true);
  hand.start(3, 300, 300, true);
  hand.move(3, 280, 302);
  hand.move(3, 262, 304);
  hand.move(3, 210, 304);
  hand.end(3, 210, 304, true);
  assert.deepEqual([hand.read().steer, log], [1, ['jump', keys.kick]]);
  hand.end(1, 135, 400, true);
  // In the air an upward swipe holds a grab until the finger lifts.
  hand.start(4, 100, 300, true);
  hand.move(4, 100, 260);
  assert.deepEqual(hand.read(), { steer: 0, grab: true });
  hand.end(4, 100, 260, true);
  assert.deepEqual([hand.read(), log.length], [{ steer: 0, grab: false }, 2]);
  // A click of the mouse is not a tap.
  hand.start(5, 100, 100, false);
  hand.end(5, 100, 100, false);
  assert.equal(log.length, 2);
});

test('a jump lifts the skater over two metres, for more than a second', () => {
  let top = 0, air = 0;
  play(level(), 1.4, [[0, jump]], coast, (r) => { top = Math.max(top, r.y); if (!r.grounded) air += step; });
  assert.ok(top > 2.1 && top < 2.4, `${top} m`);
  assert.ok(air > 1.05 && air < 1.25, `${air} s`);
});

test('a jump from a ramp ends in the park, and one from the edge of the pier in the sea', () => {
  for (const speed of [5, 9, 13])
    for (const act of [jump, tap('kick')])
      for (let from = 11; from < 17.5; from += 0.5) {
        const b = { ...level(8.5, 3), speed };
        for (let i = 0; i < 400 && b.x < from; i++) advance(b, { ...coast, push: true }, step);
        act(b);
        for (let i = 0; i < 300 && !b.award && !b.splash; i++) advance(b, { ...coast, push: true }, step);
        assert.ok(b.award && !b.splash, `from ${from} m, ${speed} m/s`);
      }
  const off = { ...level(0, 18, 0) };
  play(off, 1.6, [[0, jump]]);
  assert.ok(off.splash > 0);
});

test('a rising quarter-pipe allows a basic flick but cannot rescue a low 360 Flip', () => {
  const push = { ...coast, push: true };
  for (const speed of [5, 9, 13])
    for (const names of [['kick'], ['shove'], ['kick', 'shove']])
      for (let from = 11.6; from < 13; from += 0.4) {
        const b = { ...level(8.5, 3), speed };
        for (let i = 0; i < 400 && b.x < from; i++) advance(b, push, step);
        tap(...names)(b);
        for (let i = 0; i < 260 && !b.award; i++) advance(b, push, step);
        const where = `${names} at ${from.toFixed(1)} m, ${speed} m/s`;
        if (names.length === 2) assert.equal(b.award.miss, 'height', where);
        else {
          assert.match(b.award.name, /Kickflip|Shove-it/, where);
          assert.equal(b.award.mark, 'clean', where);
        }
      }
});

/** Do what a line of the settings panel says, and name what comes of it. */
function follow(way, by) {
  const b = Object.assign(still(), { eta: 0.6 });
  const said = typeof way === 'object' ? [] : way.split(' ').filter((s) => s !== '+');
  const input = by(b, said);
  for (let i = 0; i < 24; i++) fly(Object.assign(b, { chordAge: b.chordAge + step }), input(), 0.12, step);
  const air = b.trick ? flips[b.trick].name : b.grab ? grabs[b.grab].name : '';
  if (air) return air;
  stepOn(b, input(), 0);
  return grinds[b.grind].name;
}
const codes = { '←': 'ArrowLeft', '→': 'ArrowRight', '↑': 'ArrowUp', '↓': 'ArrowDown' };
function typing(b, said) {
  const window = (globalThis.window = new EventTarget());
  globalThis.HTMLButtonElement ??= class {};
  const board = keyboard({ flip: (k) => press(b, k), jump() {}, pause() {} });
  for (const s of said) window.dispatchEvent(Object.assign(new Event('keydown'), { code: codes[s] ?? `Key${s}` }));
  delete globalThis.window;
  return board.read;
}
const ways = { '←': [-60, 0], '→': [60, 0], '↑': [0, -60], '↓': [0, 60], '↙': [-60, 60], '↘': [60, 60] };
function touching(b, said) {
  const hand = fingers({ flip: (k) => press(b, k), jump() {} });
  said.forEach((s, i) => {
    // With two arrows the first finger was already steering on the ground.
    hand.start(i, 200, 200, i === said.length - 1);
    hand.move(i, 200 + ways[s][0], 200 + ways[s][1]);
  });
  return () => ({ ...coast, ...hand.read() });
}
test('every key and swipe in the settings panel does the trick beside it', () => {
  const tricks = [...Object.values(flips), ...Object.values(grabs), ...Object.values(grinds)].map((t) => t.name);
  for (const t of Object.values(languages)) {
    const seen = new Set();
    for (const [, , rows] of typed(t))
      for (const [name, ...sides] of rows) {
        if (!tricks.includes(name)) continue;
        seen.add(name);
        assert.equal(sides.length, 2);
        for (const way of sides)
          // Either side of a slide is the same trick.
          for (const one of typeof way === 'object' ? [way] : way.split(' / ')) assert.equal(follow(one, typing), name);
      }
    assert.deepEqual([...seen].sort(), [...tricks].sort());
    for (const [title, , rows] of touched(t))
      for (const [name, way] of rows)
        // Dragging in a slide is steering, which the finger tests cover.
        if (tricks.includes(name) && title !== t.grinds) assert.equal(follow(way, touching), name);
  }
});
test('the settings panel says the same in every language', () => {
  const shape = (t) => [typed(t), touched(t)].map((l) => l.map(([, note, rows]) => [!!note, rows.map((r) => r.length)]));
  for (const t of Object.values(languages)) {
    assert.deepEqual(Object.keys(t), Object.keys(languages.en));
    assert.ok(Object.values(t).every(Boolean));
    assert.deepEqual(shape(t), shape(languages.en));
  }
});

/** Jump with a teacher, at sixty frames a second. `answer` presses the keys after `reading` real seconds. */
function lessonJump(teacher, b, lessons, answer, reading = 0) {
  b.buffer = 0.14;
  const from = b.pops, frame = 1 / 60;
  let real = 0, slow = 1, slowed = 0, held = () => coast, asked, answered = false;
  do {
    const pace = teacher.watch(b, frame, true);
    advance(b, { ...coast, ...held() }, frame, [], pace);
    if (!real) asked = teacher.ask(lessons, b.eta);
    if (!answered && real >= reading && asked && answer) {
      held = answer(b, asked.way.split(/ [+/] /).slice(0, ['180 Spin', 'Board Tilt'].includes(asked.name) ? 1 : 2));
      answered = true;
    }
    slow = Math.min(slow, pace);
    if (pace < 0.9) slowed += frame;
    real += frame;
  } while (!b.grounded && real < 6);
  assert.equal(b.pops, from + 1, 'One jump at a time');
  // On the ground time goes back to normal.
  let pace;
  for (let i = 0; i < 40; i++) pace = teacher.watch(b, frame, true);
  return { asked, real, slow, slowed, pace };
}
for (const reading of [0.2, 0.7, 1.25])
  for (const [arrows, lead] of [[false, 1], [true, 1], [false, -1], [true, -1]])
    test(`each jump teaches a new trick: ${arrows ? 'arrows' : 'WASD'}${lead < 0 ? ', switch' : ''}, ${reading} s to answer`, () => {
      const teacher = coach(), names = [];
      for (let i = 0; i < 13; i++) {
        const b = Object.assign(level(), { lead });
        const lessons = course(languages.en, false, arrows, lead);
        assert.equal(lessons.length, 13);
        const { asked, slow, pace } = lessonJump(teacher, b, lessons, typing, reading);
        assert.ok(teacher.learned.has(asked.name), `${asked.name} came out as ${b.award?.name}`);
        assert.equal(b.award.mark, 'clean', asked.name);
        assert.ok(slow < 0.45);
        assert.equal(pace, 1);
        names.push(asked.name);
      }
      assert.equal(new Set(names).size, 13);
      // Then the rider is on their own, at full speed.
      const after = lessonJump(teacher, level(), course(languages.en, false, arrows, lead));
      assert.equal(after.asked, undefined);
      assert.equal(after.slow, 1);
    });
test('a trick that was missed comes round again after the others', () => {
  const teacher = coach(), lessons = course(languages.en, true, false, 1), names = [];
  assert.equal(lessons.length, 6);
  for (let i = 0; i < 8; i++) names.push(lessonJump(teacher, level(), lessons).asked.name);
  assert.deepEqual(names, [...lessons, ...lessons.slice(0, 2)].map((l) => l.name));
});
test('slow motion leaves time to read on any jump, and the landing is where it always was', () => {
  for (const lesson of course(languages.en, false, false, 1)) {
    const b = level(), other = level();
    const { slowed } = lessonJump(coach(), b, [lesson]);
    assert.ok(slowed > 1.2 && slowed < 1.9, `${lesson.name}: ${slowed} seconds`);
    other.buffer = 0.14;
    do advance(other, coast, 1 / 60); while (!other.grounded);
    near(b.x, other.x, 0.12);
    near(b.score, other.score);
  }
  // High jumps have air enough already.
  assert.ok(paceFor(1.6, 0.5) > 0.65 && paceFor(3, 0.5) === 0.7);
});

test('friends shout after a trick that is landed well, never the same words twice in a row', () => {
  const ear = listen(compose), b = level(), input = { ...coast };
  let time = 0;
  const go = (seconds, act) => {
    act?.(b);
    for (let i = 0; i * step < seconds; i++) ear.play(hear(b, input, (time += step)), step);
  };
  const skate = (seconds, act) => {
    act?.(b);
    for (let i = 0; i * step < seconds; i++) {
      advance(b, input, step);
      ear.play(hear(b, input, (time += step)), step);
    }
  };
  const again = () => Object.assign(b, { ...level(), score: b.score, award: b.award });
  const [music, friends] = ear.tracks;
  skate(1.5, jump);
  assert.deepEqual([b.award.name, friends.changes.length], ['Ollie', 0]);
  const heard = new Set();
  for (let i = 1; i <= 60; i++) {
    again();
    skate(1.3, tap('kick'));
    assert.equal(b.award.mark, 'clean');
    assert.equal(friends.changes.length, i);
    assert.ok(cheers.includes(friends.part) && friends.part !== friends.changes.at(-2)?.part);
    assert.ok(music.loudness < 0.6, 'The music makes room');
    go(1);
    assert.ok(music.loudness > 0.7);
    heard.add(friends.part);
  }
  assert.equal(heard.size, 6);
  // A fall is not cheered.
  again();
  skate(1.3, (r) => { jump(r); });
  again();
  let count = friends.changes.length;
  skate(0.84, jump);
  skate(0.6, tap('kick'));
  assert.deepEqual([b.award.mark, friends.changes.length], ['bail', count]);
});
test('each shout lies whole in its part of the recording, with silence to repeat behind it', () => {
  cheers.forEach(({ from, loop: [start, end] }, i) => {
    assert.ok(start - from > 0.9 && start - from < 1.5 && end - start > 0.2);
    if (cheers[i + 1]) assert.ok(cheers[i + 1].from > end - 0.05);
  });
});

test('rolling is a quiet sound, well under the music', () => {
  const ear = listen(compose), b = { ...level(0, -11), speed: 12 };
  let loudest = 0, time = 0;
  for (let i = 0; i < 240; i++) {
    b.speed = 12;
    b.x = 0;
    advance(b, coast, step);
    ear.play(hear(b, coast, (time += step)), step);
    loudest = Math.max(loudest, ...ear.layers.slice(3, 6).map((l) => l.loudness));
  }
  assert.ok(b.grounded && loudest > 0.12 && loudest < 0.37, `${loudest}`);
});

test('someone who falls sits on the slope, not in it', () => {
  for (const slope of [-0.7, 0, 0.7])
    for (const lead of [1, -1]) {
      const b = { ...level(), lead }, move = stance(), place = mount();
      const above = (p) => p.y - slope * p.z;
      fall(b);
      b.bail = bailDuration * 0.6;
      const s = move(b, coast, place(b, step, true).deck, step, true, above);
      assert.equal(s.fall, 1);
      assert.ok(above(s.hips) > 0.09, `Hips at ${above(s.hips)}`);
      for (const { foot, knee } of s.legs) assert.ok(above(foot) > 0.09 && above(knee) > 0.05, `Foot at ${above(foot)}, knee at ${above(knee)}`);
    }
});

test('each tutorial window counts down to the last safe input for its trick', () => {
  const lessons = course(languages.ko, false, false, 1);
  const kick = lessons.find(l => l.name === 'Kickflip');
  const tre = lessons.find(l => l.name === '360 Flip');
  const b = { ...level(), grounded: false, eta: 1.1 };
  assert.equal(windowLeft(kick, b), 1);
  for (const lesson of [kick, tre]) assert.equal(timing(lesson, b), 'now');
  b.eta = 0.72;
  b.air = 0.38;
  assert.equal(timing(kick, b), 'now');
  assert.ok(windowLeft(kick, b) > 0 && windowLeft(kick, b) < 0.5);
  assert.equal(timing(tre, b), 'land');
  assert.equal(windowLeft(tre, b), 0);
  b.air = 0.05;
  assert.equal(timing(tre, b), 'higher');
  b.grounded = true;
  assert.equal(timing(kick, b), 'land');
});

test('following the mint cue on short and held jumps gives a clean landing', () => {
  for (const duration of [50, 300]) for (const pace of [0.4, 1]) {
    for (const [name, names] of table) {
      const lesson = course(languages.en, false, false, 1).find(l => l.name === name);
      const b = level();
      b.pendingJump = { duration };
      jump(b);
      let last;
      for (let i = 0; i < 400 && !b.award; i++) {
        advance(b, coast, step, [], pace);
        if (timing(lesson, b) === 'now') last = { ...b };
      }
      if (duration === 300 || names.length === 1) assert.ok(last, name);
      if (!last) continue;
      tap(...names)(last);
      assert.equal(timing(lesson, last), 'wait');
      for (let i = 0; i < 400 && !last.award; i++) advance(last, coast, step, [], pace);
      assert.deepEqual([last.award.name, last.award.mark], [name, 'clean']);
    }
  }
});

test('a touch grab changes from swipe to hold, release and landing', () => {
  const lesson = course(languages.ko, true, false, 1).find(l => l.name === 'Indy');
  const b = level();
  const states = new Set();
  play(b, 1.25, [[0, jump], [0.22, (_, input) => { input.grab = true; }]], { ...coast }, r => {
    states.add(timing(lesson, r));
  });
  assert.deepEqual([...states], ['now', 'hold', 'release', 'land']);
});

test('releasing Space early keeps a readable slow-motion window without extending the trick deadline', () => {
  const measure = (ms, slow, hz) => {
    const b = level(), teacher = coach(), frame = 1 / hz, key = {};
    jump(b);
    b.pendingJump = key;
    const lessons = course(languages.ko, false, false, 1);
    for (let i = 0; i < hz * 3; i++) {
      if (i * frame * 1000 >= ms) key.duration = ms;
      advance(b, coast, frame, [], teacher.watch(b, frame, slow));
      if (!i) teacher.ask(lessons, b.eta);
      if (timing(lessons[0], b) !== 'now') {
        assert.equal(windowLeft(lessons[0], b), 0);
        return i * frame;
      }
    }
    assert.fail('cue did not close');
  };
  for (const hz of [30, 60, 120]) {
    for (const ms of [40, 150, 300]) {
      near(measure(ms, true, hz), 1.6, 0.09);
      assert.ok(measure(ms, false, hz) < 0.6);
    }
  }
});

test('the slow-motion switch restores full speed mid-lesson without losing the prompt', () => {
  const teacher = coach(), b = level();
  b.buffer = 0.14;
  advance(b, coast, step);
  const prompt = teacher.ask(course(languages.en, false, false, 1), b.eta);
  assert.ok(teacher.watch(b, 0.1, true) < 0.6);
  assert.equal(teacher.watch(b, step, false), 1);
  assert.equal(teacher.asked(), prompt);
  assert.ok(teacher.watch(b, 0.1, true) < 0.6);
});

test('free practice keeps optional slow motion without cycling through prompts', () => {
  const teacher = coach(), b = level(), lessons = course(languages.en, false, false, 1);
  b.buffer = 0.14;
  advance(b, coast, step);
  assert.equal(teacher.ask(undefined, b.eta), undefined);
  assert.equal(teacher.watch(b, 0.1), 1);
  assert.ok(teacher.watch(b, 0.1, true) < 0.6);
  assert.equal(teacher.asked(), undefined);
  assert.equal(teacher.ask(lessons, b.eta), lessons[0]);
  teacher.dismiss();
  assert.equal(teacher.asked(), undefined);
  assert.ok(teacher.watch(b, 0.1, true) < 0.6);
});

test('short, medium and held ollies travel progressively farther with either clock', () => {
  for (const touch of [false, true]) for (const slow of [false, true]) {
    const distances = [40, 170, 300, 700].map((duration) => {
      const teacher = coach(), b = level();
      const action = {};
      const jump = (press) => { b.buffer = 0.14; b.pendingJump = press; };
      if (touch) {
        const hand = fingers({ jump, flip() {} });
        hand.start(1, 120, 230, false, 1000);
        hand.end(1, 120, 230, true, 1000 + duration);
      } else jump(action);
      const start = b.x;
      for (let i = 0; i < 500; i++) {
        if (!touch && i * step * 1000 >= duration) action.duration = duration;
        const pace = teacher.watch(b, step, slow);
        if (!slow) assert.equal(pace, 1);
        advance(b, coast, step, [], pace);
        if (!i) teacher.ask(course(languages.en, touch, false, 1), b.eta);
        if (b.grounded) break;
      }
      assert.ok(b.grounded && b.pops === 1 && !b.splash);
      return b.x - start;
    });
    assert.ok(distances[1] > distances[0] + 0.3 && distances[2] > distances[1] + 0.3, distances.join(', '));
    near(distances[0], 4.85, 0.2);
    near(distances[2], 6.84, 0.12);
    near(distances[2], distances[3], 0.001);
  }
});
