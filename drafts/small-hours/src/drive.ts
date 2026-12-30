// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The rules of the wind-up car, without a page, a clock or a picture.
// Steering about the rear axle and wheels that straighten themselves are adapted from
// Inch Away's shared/motion.ts, MIT, © 2026 EKKOLearnAI. See SOURCE_NOTICE.md.
// Where that car stops and asks to be reversed, this one turns aside and rolls on, as tin toys
// with a non-fall gear did when they came to the edge of a table.
import {STEP, clamp, kitchen, outline, topAt, type Footing, type Matter, type Near, type Place} from './layout.ts';

export const AXLE = 1.7, TRACK = 1.16, RADIUS = .64;
const WHEELBASE = AXLE * 2, LOCK = .56;
export const CRUISE = 19, SPRINT = 31, BACK = 9;
const BOOST = 1.15, REWIND = 2.6;

export interface Input { gas: boolean; back: boolean; turn: number; boost: boolean }
export interface Wheel { x: number; z: number; y: number; matter: Matter; depth: number }
export interface Event { kind: 'star' | 'bump' | 'land' | 'boost' | 'arrive'; power: number; matter?: Matter; index?: number; x: number; z: number }
export interface Ride {
  /** The room it drives in. */
  place: Place;
  x: number; z: number; y: number; yaw: number;
  speed: number; steer: number; fall: number; pitch: number; roll: number;
  /** Travelled by the wheels, for their spin and for the key. */
  distance: number;
  boost: number; rest: number; sore: number;
  /** The way it last turned aside, and for how long it keeps to it. */
  side: number; held: number;
  braking: boolean; airborne: boolean;
  found: boolean[];
  arrived: boolean;
  wheels: [Wheel, Wheel, Wheel, Wheel];
  auto: boolean;
  /** Place on the road that the car follows by itself. */
  mark: number;
  events: Event[];
}

const wheel = (): Wheel => ({x: 0, z: 0, y: 0, matter: 'wood', depth: 0});
export function departure(place: Place = kitchen): Ride {
  const ride: Ride = {
    place, ...place.start, y: 0, speed: 0, steer: 0, fall: 0, pitch: 0, roll: 0, distance: 0, boost: 0, rest: 0, sore: 0, side: 1, held: 0,
    braking: false, airborne: false, found: place.stars.map(() => false), arrived: false,
    wheels: [wheel(), wheel(), wheel(), wheel()], auto: false, mark: 0, events: [],
  };
  stand(ride, 1);
  return ride;
}

const approach = (v: number, to: number, by: number) => v + clamp(to - v, -by, by);
const foot: Footing = {y: 0, matter: 'wood'};
const near: Near = {d: 0, nx: 0, nz: 0};

/** Put every wheel on what lies under it. Returns the mean height. */
function stand(r: Ride, ease: number) {
  const c = Math.cos(r.yaw), s = Math.sin(r.yaw);
  let mean = 0;
  r.wheels.forEach((w, i) => {
    const u = i < 2 ? AXLE : -AXLE, v = i % 2 ? TRACK : -TRACK;
    w.x = r.x + u * c - v * s;
    w.z = r.z + u * s + v * c;
    // A wheel climbs from where it stands. The body follows a slope a little late, and at full speed
    // it was so late that the ramp under the front wheels counted as a wall.
    r.place.ground(w.x, w.z, (r.airborne ? r.y : Math.max(r.y, w.y)) + STEP, foot);
    w.y = foot.y; w.matter = foot.matter;
    w.depth = r.place.depth(foot.matter, w.x, w.z);
    mean += foot.y / 4;
  });
  const [a, b, d, e] = r.wheels;
  const pitch = Math.atan((a.y + b.y - d.y - e.y) / 2 / WHEELBASE), roll = Math.atan((a.y + d.y - b.y - e.y) / 2 / (TRACK * 2));
  if (!r.airborne) {
    r.pitch += (clamp(pitch, -.5, .5) - r.pitch) * ease;
    r.roll += (clamp(roll, -.4, .4) - r.roll) * ease;
  }
  return mean;
}

// The body as three discs. Its corners are round enough for that.
const discs = [1.5, 0, -1.5], GIRTH = 1.42;

/** Lead the car out of anything it touches, and along it. */
function slide(r: Ride, dt: number, pushing: number) {
  const {solids, halfX, halfZ, walls} = r.place, [a, b, c, d] = r.wheels;
  for (const at of discs) {
    const axle = at > 0 ? (a.y + b.y) / 2 : at < 0 ? (c.y + d.y) / 2 : 0, up = (r.airborne ? r.y : Math.max(r.y, axle)) + STEP;
    const x = r.x + at * Math.cos(r.yaw), z = r.z + at * Math.sin(r.yaw);
    for (const s of solids) {
      const span = (s.r ?? s.hw! + s.hd!) + GIRTH;
      if (Math.abs(x - s.x) > span || Math.abs(z - s.z) > span) continue;
      outline(s, x, z, near);
      if (near.d >= GIRTH) continue;
      if (topAt(s, x, near.d) <= up) continue;
      // Beside a ramp only its flanks are walls. Its low end is the way up.
      if (s.kind === 'ramp' && Math.abs(near.nx) > .5) continue;
      deflect(r, near.nx, near.nz, GIRTH - near.d, at, dt, pushing, s.matter);
    }
    if (x > halfX - GIRTH) deflect(r, -1, 0, x - halfX + GIRTH, at, dt, pushing, walls[0]);
    if (x < GIRTH - halfX) deflect(r, 1, 0, GIRTH - halfX - x, at, dt, pushing, walls[1]);
    if (z > halfZ - GIRTH) deflect(r, 0, -1, z - halfZ + GIRTH, at, dt, pushing, walls[2]);
    if (z < GIRTH - halfZ) deflect(r, 0, 1, GIRTH - halfZ - z, at, dt, pushing, walls[3]);
  }
}
function deflect(r: Ride, nx: number, nz: number, depth: number, at: number, dt: number, pushing: number, matter: Matter) {
  r.x += nx * depth;
  r.z += nz * depth;
  const way = Math.sign(r.speed) || pushing || 1;
  // Only the end that leads can run into something.
  if (at * way < 0) return;
  const dx = Math.cos(r.yaw) * way, dz = Math.sin(r.yaw) * way;
  const into = -(dx * nx + dz * nz);
  if (into <= .02) return;
  const force = Math.abs(r.speed) * into;
  if (force > 4 && r.sore <= 0) {
    r.events.push({kind: 'bump', power: clamp(force / 20, .15, 1), matter, x: r.x + dx * 2.6, z: r.z + dz * 2.6});
    r.sore = .3;
  }
  r.speed *= Math.exp(-dt * 15 * into * into);
  // Turn towards the side it already leans to. Dead ahead, follow the wheel.
  const tx = dx + nx * into, tz = dz + nz * into, cross = dx * tz - dz * tx;
  // In a corner two walls would send it left and right in turn, and it would stay there.
  // So it keeps to the first side until it has been clear for a moment.
  if (r.held <= 0) r.side = Math.abs(cross) > .06 ? Math.sign(cross) : Math.sign(r.steer * way) || 1;
  r.held = .45;
  const side = r.side;
  r.yaw += side * dt * (pushing ? 3.1 : 1.1) * Math.min(1, into * 1.5);
}

/** Steer along the road, and lift off before a bend. */
export function guide(r: Ride, out: Input) {
  const {road} = r.place;
  let best = Infinity, mark = r.mark;
  for (let i = Math.max(0, r.mark - 4); i < Math.min(road.length, r.mark + 26); i++) {
    const p = road[i]!, d = (p[0] - r.x) ** 2 + (p[1] - r.z) ** 2;
    if (d < best) { best = d; mark = i; }
  }
  r.mark = mark;
  const aim = road[Math.min(road.length - 1, mark + 6 + Math.round(Math.abs(r.speed) * .14))]!;
  const far = road[Math.min(road.length - 1, mark + 15)]!;
  const bearing = (p: readonly number[]) => {
    const a = Math.atan2(p[1]! - r.z, p[0]! - r.x) - r.yaw;
    return Math.atan2(Math.sin(a), Math.cos(a));
  };
  const left = Math.hypot(road[road.length - 1]![0] - r.x, road[road.length - 1]![1] - r.z);
  const want = clamp(bearing(aim) * 1.75, -LOCK, LOCK);
  out.turn = clamp((want - r.steer) * 9, -1, 1);
  const limit = left < 1 || mark >= road.length - 2 ? 0 : clamp(18.5 - 13 * Math.abs(bearing(far)), 6.5, mark > road.length - 16 ? 8 : 18.5);
  out.gas = r.speed < limit;
  out.back = r.speed > limit + 4 && r.speed > 1;
  out.boost = false;
  return out;
}

const pilot: Input = {gas: false, back: false, turn: 0, boost: false};
/** One small step. Call it a fixed number of times a second. */
export function step(r: Ride, given: Readonly<Input>, dt: number) {
  const input = r.auto ? guide(r, pilot) : given;
  r.rest = Math.max(0, r.rest - dt);
  r.sore = Math.max(0, r.sore - dt);
  r.held = Math.max(0, r.held - dt);
  if (input.boost && r.rest <= 0) {
    r.boost = BOOST; r.rest = BOOST + REWIND;
    r.events.push({kind: 'boost', power: 1, x: r.x, z: r.z});
  }
  r.boost = Math.max(0, r.boost - dt);

  let wet = 0, soft = 0, woolly = 0, tall = 0;
  for (const w of r.wheels) {
    if (w.matter === 'coffee') wet += w.depth / 4;
    if (w.matter === 'flour') soft += clamp(w.depth, 0, 1) / 4;
    if (w.matter === 'cloth') woolly += .25;
    if (w.matter === 'pile') tall += w.depth / 4;
  }
  const drag = 1 - .30 * wet - .20 * soft - .10 * woolly - .16 * tall;
  const push = input.gas === input.back ? 0 : input.gas ? 1 : -1;
  const goalSpeed = r.boost > 0 && push >= 0 ? SPRINT * drag : push > 0 ? CRUISE * drag : push < 0 ? -BACK * drag : 0;
  const stopping = goalSpeed * r.speed < 0;
  r.braking = stopping || (input.back && r.speed > .5);
  if (!r.airborne) {
    const rate = stopping ? 62 : goalSpeed ? (r.boost > 0 ? 58 : 25) : 13 + 12 * wet + 9 * soft;
    r.speed = approach(r.speed, goalSpeed, rate * dt);
    // Slopes help and hinder a little.
    r.speed -= Math.sin(r.pitch) * 16 * dt;
    if (!goalSpeed && Math.abs(r.speed) < .5) r.speed = approach(r.speed, 0, 8 * dt);
  }
  if (input.turn) r.steer = clamp(r.steer + input.turn * dt * 2.7, -LOCK, LOCK);
  else r.steer = approach(r.steer, 0, (.55 + Math.abs(r.speed) * .05 + 3.4 * Math.abs(r.steer)) * dt);

  // Turn about the rear axle, then find the middle of the body again.
  const travel = r.speed * dt;
  if (!r.airborne) {
    const grip = 1 - .16 * soft - .12 * wet;
    const yaw = r.yaw + travel * Math.tan(r.steer) / WHEELBASE * grip, middle = (r.yaw + yaw) / 2;
    r.x += travel * Math.cos(middle) + (Math.cos(yaw) - Math.cos(r.yaw)) * AXLE;
    r.z += travel * Math.sin(middle) + (Math.sin(yaw) - Math.sin(r.yaw)) * AXLE;
    r.yaw = yaw;
  } else {
    r.x += travel * Math.cos(r.yaw);
    r.z += travel * Math.sin(r.yaw);
  }
  r.distance += travel;
  slide(r, dt, push);

  const floor = stand(r, 1 - Math.exp(-dt * 15));
  // The body rides on the mean of its wheels. Past an edge it falls, faster than a real toy
  // would seem to at this distance, slower than a stone.
  if (r.y > floor + .09 || r.airborne) {
    if (!r.airborne) { r.airborne = true; r.fall = Math.max(0, Math.sin(r.pitch) * r.speed); }
    r.fall -= 330 * dt;
    r.y += r.fall * dt;
    if (r.y <= floor) {
      r.airborne = false;
      if (r.fall < -14) r.events.push({kind: 'land', power: clamp(-r.fall / 60, .2, 1), matter: r.wheels[0].matter, x: r.x, z: r.z});
      r.fall = 0; r.y = floor;
    }
  } else r.y += (floor - r.y) * (1 - Math.exp(-dt * 26));

  const {stars, goal} = r.place;
  stars.forEach(([x, z], index) => {
    if (r.found[index] || Math.hypot(x - r.x, z - r.z) > 3.2) return;
    r.found[index] = true;
    r.events.push({kind: 'star', power: 1, index, x, z});
  });
  if (!r.arrived && Math.hypot(goal.x - r.x, goal.z - r.z) < 3.6 && Math.abs(r.speed) < 12) {
    r.arrived = true;
    r.auto = false;
    r.events.push({kind: 'arrive', power: r.found.filter(Boolean).length / stars.length, x: goal.x, z: goal.z});
  }
}
