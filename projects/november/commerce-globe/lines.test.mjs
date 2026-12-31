// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict';
import test from 'node:test';
import { bridges, pathAt, pointAt, ramps, railDirection } from './connections.ts';
import { air, at, funbox, hoop, landing, lines, lip, locate, ridge, tide } from './lines.ts';
import { advance, bankPad, dropPad, launchHeight, rampHeight, copingHeight, copingX, rampFoot, halfDepth, halfWidth, onDeck, parkHeight, spawn } from './physics.ts';
import { rails, plazaRails, bridgeRails, nearestRail } from './rails.ts';
import { keys, press } from './tricks.ts';

const coast = { push: false, brake: false, steer: 0 };
const step = 1 / 120;

function enter(line, reverse = false, offset = 0) {
  const heading = Math.atan2(line.fx, line.fz);
  return {
    ...spawn(),
    ...at(line, reverse ? line.length : 0, offset),
    heading,
    facing: heading,
    viewYaw: heading,
    speed: 7,
  };
}

test('the rounded guard catches both rolling exits and high jumps behind the white drop-in', () => {
  for (const [x, z] of [[dropPad.x, dropPad.z], [-21, 15]]) {
    for (const buffer of [0, .12]) for (const push of [false, true]) {
      for (const heading of [0, -Math.PI / 4, -Math.PI / 2]) {
        const b = { ...spawn(), x, z, y: parkHeight(x, z), heading, facing: heading, speed: 13.5, buffer };
        for (let i = 0; i < 204; i++) {
          advance(b, { ...coast, push }, step);
          assert.equal(b.splash, 0);
          assert.ok(onDeck(b.x, b.z));
        }
      }
    }
  }
});

test('a glancing rebound clears the High Line grind rail without steering input', () => {
  for (const [x, z] of [[dropPad.x, dropPad.z], [-21, 15], [-19, 16], [-16, 12]]) {
    for (const speed of [6, 13.5]) for (const buffer of [0, .12]) {
      for (let i = 0; i <= 18; i++) {
        const heading = -i * Math.PI / 36;
        const b = { ...spawn(), x, z, y: parkHeight(x, z), heading, facing: heading, speed, buffer };
        for (let n = 0; n < 288; n++) {
          advance(b, { ...coast, push: true }, step);
          assert.equal(b.splash, 0);
        }
      }
    }
  }
});

test('the guard keeps the adjacent Tide Run and High Line entrances open', () => {
  for (const line of [ridge, tide]) {
    const reverse = line === tide;
    const b = { ...enter(line, reverse), ...at(line, reverse ? line.length + 2 : -2, -2.4) };
    for (let i = 0; i < 90; i++) advance(b, { ...coast, push: true }, step);
    const hit = locate(line, b.x, b.z);
    assert.ok(hit && (reverse ? line.length - hit.s : hit.s) > 2);
    assert.equal(b.splash, 0);
  }
});

for (const line of lines) {
  test(line.id + ' matches the rendered cross-sections including the banked outside edge', () => {
    for (let s = 0.1; s < line.length; s += 0.24) {
      for (const offset of [-line.width, 0, line.width]) {
        const { x, y, z } = at(line, s, offset);
        const p = locate(line, x, z);
        assert.ok(p && Math.abs(p.s - s) < 1e-6 && Math.abs(p.offset - offset) < 1e-6);
        const gap = line === air && s > lip && s < landing;
        assert.equal(onDeck(x, z), !gap);
        if (!gap) assert.ok(Math.abs(parkHeight(x, z) - y) < 1e-6);
      }
    }
  });
  test(line.id + ' can be ridden back to the plaza from either end at both speeds', () => {
    for (const push of [false, true])
      for (const reverse of [false, true]) {
        const b = enter(line, reverse);
        let halfway = false;
        for (let i = 0; i < 1800; i++) {
          advance(b, { ...coast, push }, step);
          assert.equal(b.splash, 0);
          const p = locate(line, b.x, b.z);
          if (p && Math.abs(p.s - line.length / 2) < 0.2) halfway = true;
          if (halfway && b.grounded && Math.abs(b.x) < halfWidth && Math.abs(b.z) < halfDepth) break;
        }
        assert.ok(halfway && b.grounded && Math.abs(b.x) < halfWidth && Math.abs(b.z) < halfDepth);
        if (line === air) assert.equal(b.score, 500);
      }
  });
}

test('the opening run launches through the hoop and banks a flip only on landing', () => {
  const b = spawn();
  // The separated drop-in now starts farther back along the diagonal.
  for (let i = 0; i < 9 / step && !b.throughHoop; i++) {
    advance(b, coast, step);
    assert.ok(!b.grinding && !b.splash);
  }
  assert.ok(!b.grounded && b.throughHoop);
  assert.equal(b.score, 0);
  press(b, keys.kick);
  for (let i = 0; i < 120 && !b.grounded; i++) advance(b, coast, step);
  assert.equal(b.award?.name, 'Sky Ring + Kickflip');
  assert.equal(b.score, 600);
  assert.equal(b.throughHoop, false);
});

test('missing the landing splashes and clears the pending ring without losing banked points', () => {
  const b = {
    ...enter(air),
    ...at(air, hoop - 0.01, 0),
    grounded: false,
    y: 0.7,
    vx: air.fx,
    vz: air.fz,
    score: 120,
  };
  for (let i = 0; i < 100 && !b.splash; i++) advance(b, coast, step);
  assert.ok(b.splash && b.throughHoop);
  for (let i = 0; i < 110; i++) advance(b, coast, step);
  assert.equal(b.score, 120);
  assert.equal(b.throughHoop, false);
  assert.equal(b.splash, 0);
});

test('the middle gate needs steering and the sequence works in either direction', () => {
  for (const reverse of [false, true])
    for (const steer of [false, true]) {
      const b = enter(tide, reverse);
      let ticks = 0;
      for (let i = 0; i < 720; i++) {
        const p = locate(tide, b.x, b.z);
        if (!p) break;
        const distance = reverse ? tide.length - p.s : p.s;
        const turn = steer && distance > 16 && ticks++ < 20;
        advance(b, { ...coast, push: true, steer: turn ? (reverse ? -1 : 1) : 0 }, step);
        assert.equal(b.splash, 0);
      }
      assert.equal(b.score, steer ? 600 : 100);
    }
});

test('a long grind earns a High Line bonus and a short grind keeps its normal score', () => {
  for (const speed of [6, 8]) {
    const b = { ...enter(ridge, false, 1.6), speed, buffer: 0.14 };
    for (let i = 0; i < 350 && !b.award; i++) advance(b, coast, step);
    assert.equal(b.award?.name, speed === 6 ? 'High Line + 50-50' : '50-50');
    assert.equal(b.score, speed === 6 ? 530 : 150);
  }
});

test('a low, short jump cannot land through the underside of the far pier', () => {
  const b = {
    ...enter(air),
    ...at(air, landing - 0.08, 0),
    grounded: false,
    y: -0.18,
    vy: -3,
    vx: 10 * air.fx,
    vz: 10 * air.fz,
  };
  for (let i = 0; i < 25 && !b.splash; i++) advance(b, coast, step);
  assert.ok(b.splash > 0 && !b.grounded);
});

test('speed increases the flight from the curved lip without an ollie', () => {
  const distances = [false, true].map((push) => {
    const b = spawn();
    let launch = 0;
    for (let i = 0; i < 1150; i++) {
      advance(b, { ...coast, push }, step);
      const p = locate(air, b.x, b.z);
      if (!p) continue;
      if (!launch && !b.grounded) {
        assert.ok(Math.abs(p.s - lip) < 0.15 && b.y > 0.9 && b.vy > 4 && !b.jumped);
        launch = p.s;
      }
      if (launch && b.grounded) {
        assert.ok(b.score === 500 && p.s > landing);
        return p.s - launch;
      }
    }
    assert.fail('the rider should clear the channel');
  });
  assert.ok(distances[1] > distances[0] + 3);
});

test('the tabletop launches a fast board in either direction and both bowls have a high outer lip', () => {
  for (const sign of [-1, 1]) {
    const heading = (sign * Math.PI) / 2;
    const b = {
      ...spawn(),
      x: funbox.x - sign * funbox.half,
      z: funbox.z,
      y: 0,
      heading,
      facing: heading,
      speed: 12,
    };
    let high = 0;
    for (let i = 0; i < 90; i++) {
      advance(b, { ...coast, push: true }, step);
      if (!b.grounded) high = Math.max(high, b.y);
    }
    assert.ok(high > 1.75 && b.pops === 0);
  }
  for (const line of [air, ridge]) {
    const s = line.length / 2;
    const floor = at(line, s, 0).y;
    assert.ok(at(line, s, -line.width).y > floor + 3);
    assert.ok(at(line, s, line.width).y > floor + 0.4);
  }
});

for (const bridge of bridges) {
  test(bridge.id + ' joins the entire edge of both runs and follows the painted surface', () => {
    for (const s of [0, bridge.length]) {
      for (let o = -bridge.width; o <= bridge.width; o += 0.2) {
        const p = pointAt(bridge, s, o);
        assert.ok(onDeck(p.x, p.z) && Math.abs(parkHeight(p.x, p.z)) < 1e-6);
      }
    }
    for (let s = 0.1; s < bridge.length; s += 0.18) {
      for (const offset of [-bridge.width, -1, 0, 2, bridge.width]) {
        const p = pointAt(bridge, s, offset);
        const hit = pathAt(p.x, p.z);
        assert.equal(hit?.line.id, bridge.id);
        assert.ok(Math.abs(hit.s - s) < 0.001 && Math.abs(hit.offset - offset) < 0.001);
        assert.ok(Math.abs(parkHeight(p.x, p.z) - p.y) < 0.002);
      }
    }
  });

  test(bridge.id + ' leads around a full lap in either direction, coasting and pushing', () => {
    for (const push of [false, true])
      for (const dir of [-1, 1]) {
        const s = bridge.length / 2,
          p = pointAt(bridge, s),
          next = pointAt(bridge, s + dir * 0.1);
        const heading = Math.atan2(next.x - p.x, next.z - p.z);
        const b = { ...spawn(), ...p, heading, facing: heading, viewYaw: heading, speed: push ? 13.5 : 5 };
        const seen = new Set();
        for (let i = 0; i < 120 * 85; i++) {
          advance(b, { ...coast, push }, step);
          const path = pathAt(b.x, b.z);
          assert.ok(!b.splash && path);
          seen.add(path.line.id);
          if (seen.size === 6 && path.line === bridge && (path.s - s) * dir > 0) break;
        }
        assert.equal(seen.size, 6);
        assert.equal(pathAt(b.x, b.z)?.line.id, bridge.id);
      }
  });
}

test('a straight drop-in finds the outer loop and a steering input releases it', () => {
  for (const push of [false, true]) {
    const b = spawn();
    for (let i = 0; i < 120 * 16 && pathAt(b.x, b.z)?.line.id !== 'cape'; i++)
      advance(b, { ...coast, push }, step);
    assert.equal(pathAt(b.x, b.z)?.line.id, 'cape');
    assert.equal(b.circuit, 1);
    advance(b, { ...coast, steer: 1 }, step);
    assert.equal(b.circuit, 0);
  }
});

function rollIn(line, s, dir, offset, push) {
  const p = pointAt(line, s, offset),
    ahead = pointAt(line, s + dir * 0.1, offset);
  const heading = Math.atan2(ahead.x - p.x, ahead.z - p.z);
  return { ...spawn(), ...p, heading, facing: heading, viewYaw: heading, speed: push ? 13.5 : 6 };
}

for (const line of bridges) {
  test(line.id + ' kicker offers a straight jump or a rail, at either speed', () => {
    const dir = railDirection(line.id);
    const start = ramps.find((r) => r.id === line.id && !r.target).s - dir * 3.1;
    for (const push of [false, true])
      for (const rail of [false, true]) {
        const b = rollIn(line, start, dir, rail ? -1.1 : 0, push);
        let airtime = 0,
          grinding = 0;
        for (let i = 0; i < 840; i++) {
          advance(b, { ...coast, push }, step);
          assert.equal(b.splash, 0);
          if (!b.grounded) airtime += step;
          if (b.grinding) {
            assert.equal(b.track, bridgeRails[line.id]);
            const hit = nearestRail(b.track, b.x, b.z);
            assert.ok(hit.distance < 0.002 && Math.abs(hit.y - b.y) < 0.002);
            grinding += step;
          } else if (b.grounded && airtime > 0.1) break;
        }
        assert.ok(b.grounded && !b.grinding && airtime > 0.45);
        if (rail) assert.ok(grinding > 0.5 && b.award?.points > 0);
        else assert.equal(grinding, 0);
      }
  });
}

for (const ramp of ramps.filter((r) => r.target)) {
  test(ramp.id + ' gap crosses open water and scores only after landing on the next run', () => {
    const line = bridges.find((l) => l.id === ramp.id);
    for (const push of [false, true]) {
      const start = push && line.id === 'swell' ? 7 : 5;
      const b = rollIn(line, ramp.s - start, 1, 0, push);
      let crossed = false,
        landed = false;
      for (let i = 0; i < 540; i++) {
        const steer = i < (push ? 40 : 45) ? -Math.sign(ramp.offset) : 0;
        advance(b, { ...coast, push, steer }, step);
        assert.equal(b.splash, 0);
        if (!landed && !onDeck(b.x, b.z)) {
          assert.equal(b.score, 0);
          if (!crossed) press(b, keys.kick);
          crossed = true;
        }
        if (crossed && !landed && b.grounded) {
          assert.equal(pathAt(b.x, b.z)?.line.id, ramp.target.line.id);
          assert.equal(b.award?.name, 'Sea Transfer + Kickflip');
          assert.equal(b.score, 850);
          landed = true;
        }
      }
      assert.ok(crossed && landed);
    }
  });
}

test('a failed catch on the rail axis separates sideways without moving along the rail', () => {
  for (const rail of rails) {
    const { start, end, dx, dz } = rail.segments[Math.floor(rail.segments.length / 2)];
    const heading = Math.atan2(dx, dz);
    const b = {
      ...spawn(),
      x: (start.x + end.x) / 2,
      z: (start.z + end.z) / 2,
      y: (start.y + end.y) / 2 + 0.005,
      vy: -2,
      vx: 4 * dx,
      vz: 4 * dz,
      grounded: false,
      heading,
      facing: heading,
      trick: 'kickflip',
      phase: 0.3,
    };
    const { x, z } = b;
    advance(b, coast, step);
    assert.ok(!b.grinding && nearestRail(rail, b.x, b.z).distance > 0.37);
    assert.ok(Math.abs((b.x - x) * dx + (b.z - z) * dz) < 0.06);
  }
});

test('rolling into either end hops above every rail and lands sideways without an extra trick', () => {
  for (const rail of rails)
    for (const sign of [1, -1])
      for (const push of [false, true]) {
        const segment = sign > 0 ? rail.segments[0] : rail.segments.at(-1);
        const end = sign > 0 ? segment.start : segment.end;
        const x = end.x - sign * 3 * segment.dx,
          z = end.z - sign * 3 * segment.dz;
        const heading = Math.atan2(sign * segment.dx, sign * segment.dz);
        const b = {
          ...spawn(),
          x,
          z,
          y: parkHeight(x, z),
          heading,
          facing: heading,
          viewYaw: heading,
          speed: push ? 13.5 : 5,
        };
        let slid = false, air = 0, peak = -Infinity, turned = false;
        for (let i = 0; i < 960; i++) {
          advance(b, { ...coast, push }, step);
          assert.equal(b.pops, 0);
          assert.equal(b.splash, 0);
          if (slid && !b.grinding) break;
          if (b.runIn) {
            assert.ok(!b.grounded && !b.grinding && !b.jumped);
            assert.equal(b.score, 0);
            air += step;
            peak = Math.max(peak, b.y);
            turned ||= Math.abs(b.spin) > 0.4 && Math.abs(b.spin) < 1.4;
          } else assert.ok(b.grounded);
          if (b.grinding) {
            if (!slid) {
              assert.ok(air >= 0.26 && air <= 0.41);
              assert.ok(peak > b.y + 0.14 && peak < b.y + 0.19);
              assert.ok(turned && Math.abs(b.spin + Math.PI / 2) < 0.01);
              assert.ok(b.impact > 0.25);
            }
            assert.equal(b.track, rail);
            assert.equal(b.grind, 'boardslide');
            assert.equal(b.score, 0);
            slid = true;
          }
        }
        assert.ok(slid && !b.grinding);
        assert.match(b.award.name, /Boardslide/);
      }
});

test('rolling entry requires a clear line to the tip and respects braking', () => {
  const tip = plazaRails[1].points[0];
  for (const [angle, offset, brake, expected] of [
    [17, 0, false, true],
    [30, 0, false, true],
    [-31, 0, false, true],
    [35, 0, false, false],
    [0, 0.51, false, true],
    [0, 0.57, false, false],
    [0, 0, true, false],
  ]) {
    const heading = Math.PI / 2 + (angle * Math.PI) / 180;
    const b = {
      ...spawn(),
      x: tip.x - 1.3,
      z: tip.z + offset + 1.3 * Math.tan((angle * Math.PI) / 180),
      y: 0,
      speed: 6,
      heading,
      facing: heading,
    };
    let slid = false;
    for (let i = 0; i < 70; i++) {
      advance(b, { ...coast, brake }, step);
      slid ||= b.grinding;
    }
    assert.equal(slid, expected);
  }
});

test('a tap lines up with an uphill bend before the wheels touch the bar', () => {
  const rail = bridgeRails.cape, { start, dx, dz } = rail.segments[0];
  const x = start.x - 3.2 * dx - 0.72 * dz, z = start.z - 3.2 * dz + 0.72 * dx;
  const heading = Math.atan2(dx, dz);
  const b = {
    ...spawn(), x, z, y: parkHeight(x, z), speed: 6, heading, facing: heading,
    buffer: 0.14, pendingJump: { duration: 40 },
  };
  for (let i = 0; i < 150 && !b.grinding; i++) {
    const { x, z } = b;
    advance(b, coast, step);
    assert.ok(Math.hypot(b.x - x, b.z - z) < 0.08, 'no sideways snap');
  }
  assert.equal(b.track, rail);
  assert.ok(Math.abs(b.y - nearestRail(rail, b.x, b.z).y) < 1e-6);
});

test('both quarter-pipes rise steeply at the lip and flatten at the High Line entrances', () => {
  for (const side of [-1, 1]) {
    assert.equal(parkHeight(side * rampFoot, 0), 0);
    assert.equal(parkHeight(side * copingX, 0), copingHeight);
    assert.ok(copingHeight >= 7 && copingX - rampFoot >= 7);
    assert.ok(copingHeight - parkHeight(side * (copingX - .5), 0) > 2);
    assert.equal(parkHeight(-18, side * 9.5), 0);
  }
});

test('all six approaches accept angled, off-centre riders at both speeds', () => {
  for (const line of lines) for (const reverse of [false, true]) for (const push of [false, true])
    for (const offset of [-2, 0, 2]) for (const angle of [-0.2, 0.2]) {
      const { x, z } = at(line, reverse ? line.length + 5 : -5, offset);
      const heading = Math.atan2(line.fx, line.fz) + angle;
      const b = { ...spawn(), x, z, y: parkHeight(x, z), heading, facing: heading, speed: push ? 13.5 : 6 };
      let reached = false;
      for (let i = 0; i < 550; i++) {
        advance(b, { ...coast, push }, step);
        assert.equal(b.splash, 0);
        const p = locate(line, b.x, b.z);
        if (p && (reverse ? line.length - p.s : p.s) > 11) {
          assert.ok(Math.abs(p.offset) < 1);
          reached = true;
          break;
        }
      }
      assert.ok(reached);
    }
});


test('both edges of all three bowls turn a fast board back before open water', () => {
  for (const line of lines) for (const side of [-1, 1]) {
    const s = line.length / 2, p = at(line, s, 0), q = at(line, s, side);
    const heading = Math.atan2(q.x - p.x, q.z - p.z);
    const b = { ...spawn(), ...p, heading, facing: heading, speed: 13.5 };
    let high = 0;
    for (let i = 0; i < 240; i++) {
      advance(b, { ...coast, push: true }, step);
      const pos = locate(line, b.x, b.z);
      assert.ok(pos && !b.splash);
      high = Math.max(high, side * pos.offset);
      if (high > 2 && side * pos.offset < 1) break;
    }
    assert.ok(high > 2 && side * locate(line, b.x, b.z).offset < 1);
  }
});


test('two long plaza rails leave the centre, half-pipe and diagonal launch unobstructed', () => {
  assert.equal(plazaRails.length, 2);
  const start = spawn();
  for (const rail of plazaRails) {
    const { length, start: p, dx, dz } = rail.segments[0];
    assert.ok(length >= 8 && dz === 0);
    for (let i = 0; i <= length; i += .25) {
      const x = p.x + i * dx;
      assert.equal(parkHeight(x, p.z), 0);
      assert.ok(Math.abs(x) >= 1.5 && Math.abs(p.z) >= 7);
      assert.ok(Math.abs((x - start.x) * Math.cos(start.heading) - (p.z - start.z) * Math.sin(start.heading)) > 1.5);
    }
  }
});

test('the starter hill, green bank and main wall each have their own footprint', () => {
  assert.ok(launchHeight(dropPad.x, dropPad.z) > 5);
  assert.ok(parkHeight(bankPad.x, bankPad.z) > 1.4);
  assert.ok(bankPad.z + bankPad.halfZ < halfDepth - tide.apron);
  for (let x = -21; x < 0; x += .25) for (let z = 3; z < 17; z += .25) {
    if (launchHeight(x, z) <= 0) continue;
    assert.equal(rampHeight(x, z), 0);
    assert.ok(x < bankPad.x - bankPad.halfX - 1);
  }
});
