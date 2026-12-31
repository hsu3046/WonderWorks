// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The rules of the wind-up car, without a page, a clock or a picture.
// Steering about the rear axle and wheels that straighten themselves are adapted from
// Inch Away's shared/motion.ts, MIT, © 2026 EKKOLearnAI. See SOURCE_NOTICE.md.
// Where that car stops and asks to be reversed, this one turns aside and rolls on, as tin toys
// with a non-fall gear did when they came to the edge of a table.
import {STEP, clamp, kitchen, outline, topAt, type Footing, type Matter, type Near, type Place, type Solid} from './layout.ts';

export const AXLE = 1.7, TRACK = 1.16, RADIUS = .64;
const WHEELBASE = AXLE * 2, LOCK = .56;
/** Wound up it rolls by itself. The pedal asks for more. */
export const ROLL = 15, CRUISE = 19, SPRINT = 31, BACK = 9;
const BOOST = 1.15, REWIND = 2.6;
/** How far a full spring carries it, and the share of the spring over which it slowly loses its strength. */
export const RANGE = 320;
const WANING = .2;

export interface Input { gas: boolean; back: boolean; turn: number; boost: boolean; /** A hand holds the car. */ hold?: boolean }
export interface Wheel { x: number; z: number; y: number; matter: Matter; depth: number }
export interface Event { kind: 'star' | 'bump' | 'land' | 'splash' | 'pop' | 'boost' | 'arrive' | 'wind' | 'spent'; power: number; matter?: Matter; index?: number; x: number; z: number }
/** Something that floats, and the spot it drifts back to. */
export interface Drifter { solid: Solid; home: {x: number; z: number}; vx: number; vz: number; yaw: number; spin: number }
export interface Ride {
  /** The room it drives in. */
  place: Place;
  /** What it can run into. The floating things among them are its own copies, so that they can move. */
  solids: Solid[]; drifters: Drifter[];
  /** 1 when all wheels have lost the floor, and how fast it then turns and slips sideways. */
  afloat: number; swing: number; drift: number;
  x: number; z: number; y: number; yaw: number;
  speed: number; steer: number; fall: number; pitch: number; roll: number;
  /** Travelled by the wheels, for their spin and for the key. */
  distance: number;
  /** How full the spring is, from 0 to 1. */
  spring: number;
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
  const solids = place.solids.map(s => s.light ? {...s} : s);
  const ride: Ride = {
    place, solids, drifters: solids.filter(s => s.light).map(solid => ({solid, home: {x: solid.x, z: solid.z}, vx: 0, vz: 0, yaw: 0, spin: 0})), afloat: 0, swing: 0, drift: 0, ...place.start, y: 0, speed: 0, steer: 0, fall: 0, pitch: 0, roll: 0, distance: 0, spring: 0, boost: 0, rest: 0, sore: 0, side: 1, held: 0,
    braking: false, airborne: false, found: place.stars.map(() => false), arrived: false,
    wheels: [wheel(), wheel(), wheel(), wheel()], auto: false, mark: 0, events: [],
  };
  ride.y = stand(ride, 1);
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
  const {solids} = r, {halfX, halfZ, walls} = r.place, [a, b, c, d] = r.wheels;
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
      if (s.light) nudge(r, s, x, z, dt); else deflect(r, near.nx, near.nz, GIRTH - near.d, at, dt, pushing, s.matter);
    }
    if (x > halfX - GIRTH) deflect(r, -1, 0, x - halfX + GIRTH, at, dt, pushing, walls[0]);
    if (x < GIRTH - halfX) deflect(r, 1, 0, GIRTH - halfX - x, at, dt, pushing, walls[1]);
    if (z > halfZ - GIRTH) deflect(r, 0, -1, z - halfZ + GIRTH, at, dt, pushing, walls[2]);
    if (z < GIRTH - halfZ) deflect(r, 0, 1, GIRTH - halfZ - z, at, dt, pushing, walls[3]);
  }
}
/** Push something that floats out of the way. What is heavy pushes back a little. */
function nudge(r: Ride, s: Solid, x: number, z: number, dt: number) {
  const d = r.drifters.find(e => e.solid === s)!, light = s.light!, {nx, nz} = near, depth = GIRTH - near.d;
  const vx = r.speed * Math.cos(r.yaw), vz = r.speed * Math.sin(r.yaw), into = -(vx - d.vx) * nx - (vz - d.vz) * nz;
  s.x -= nx * depth * light; s.z -= nz * depth * light;
  r.x += nx * depth * (1 - light); r.z += nz * depth * (1 - light);
  if (into <= 0) return;
  d.vx -= nx * into * light * 1.1; d.vz -= nz * into * light * 1.1;
  // Hit beside its middle, it turns as well.
  d.spin += clamp(((x - s.x) * vz - (z - s.z) * vx) * .010 / s.r!, -2.4, 2.4) * light;
  // Dead ahead it would only be pushed along, so it slips off to one side, and the car to the other.
  const cross = vx * nz - vz * nx, side = Math.abs(cross) > 1 ? Math.sign(cross) : r.side;
  d.vx += nz * side * into * .16; d.vz -= nx * side * into * .16;
  r.yaw += side * Math.sign(r.speed) * dt * 1.3 * (1 - light);
  r.speed *= Math.exp(-dt * 3.4 * (1 - light));
  if (into > 3 && r.sore <= 0) { r.events.push({kind: 'bump', power: clamp(into / 20, .15, 1) * (1.2 - .6 * light), matter: s.matter, x: s.x + nx * s.r!, z: s.z + nz * s.r!}); r.sore = .3; }
}
/** Everything adrift comes to rest and is drawn back, as on a slack line. */
function float(r: Ride, dt: number) {
  const slow = Math.exp(-dt * .9);
  for (const d of r.drifters) {
    const {solid: s, home} = d, dx = home.x - s.x, dz = home.z - s.z, far = Math.hypot(dx, dz);
    const pull = Math.max(0, far - .5) * (far > 12 ? 1.2 : .22) * dt / (far || 1);
    d.vx = (d.vx + dx * pull) * slow; d.vz = (d.vz + dz * pull) * slow; d.spin *= slow;
    s.x += d.vx * dt; s.z += d.vz * dt; d.yaw += d.spin * dt;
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
/** At the goal, or at the landmark for whoever makes for that instead. */
function isThere(r: Ride) {
  const {goal, landmark} = r.place;
  return Math.hypot(goal.x - r.x, goal.z - r.z) < 3.6 || !!landmark && !r.auto && Math.hypot(landmark.x - r.x, landmark.z - r.z) < landmark.r;
}
/** One small step. Call it a fixed number of times a second. */
export function step(r: Ride, given: Readonly<Input>, dt: number) {
  const input = r.auto ? guide(r, pilot) : given;
  r.rest = Math.max(0, r.rest - dt);
  r.sore = Math.max(0, r.sore - dt);
  r.held = Math.max(0, r.held - dt);
  if (input.boost && r.rest <= 0 && r.spring > .04) {
    r.boost = BOOST; r.rest = BOOST + REWIND;
    r.events.push({kind: 'boost', power: 1, x: r.x, z: r.z});
  }
  r.boost = Math.max(0, r.boost - dt);

  let wet = 0, soft = 0, woolly = 0, tall = 0, sea = 0, grit = 0, up = 0;
  for (const w of r.wheels) {
    if (w.matter === 'coffee') wet += w.depth / 4;
    if (w.matter === 'flour') soft += clamp(w.depth, 0, 1) / 4;
    if (w.matter === 'cloth') woolly += .25;
    if (w.matter === 'pile') tall += w.depth / 4;
    if (w.matter === 'sea') { sea += w.depth / 4; if (w.depth > .98) up += .25; }
    if (w.matter === 'salt') grit += w.depth / 4;
  }
  r.afloat = up;
  const drag = 1 - .30 * wet - .20 * soft - .10 * woolly - .16 * tall - .24 * sea - .14 * grit;
  // A hand stops it, and so does the goal. Otherwise it would roll past.
  const halt = !!given.hold || !r.arrived && !r.auto && isThere(r);
  const push = halt || input.gas === input.back ? 0 : input.gas ? 1 : -1;
  // The last of the spring is weaker and weaker, so it rolls to a stop instead of halting.
  const power = Math.min(1, Math.sqrt(r.spring / WANING)) * drag;
  const goalSpeed = halt || r.spring <= 0 ? 0 : r.boost > 0 && push >= 0 ? SPRINT * power : push > 0 ? CRUISE * power : push < 0 ? -BACK * power : r.auto || r.arrived ? 0 : ROLL * power;
  // The wheels and the spring hang together, so it also runs down while the car coasts.
  if (r.spring > 0 && !given.hold && (goalSpeed || Math.abs(r.speed) > .5)) {
    r.spring -= Math.max(goalSpeed ? 4 : 0, Math.abs(r.speed)) * (r.boost > 0 ? 2 : 1) * dt / RANGE;
    if (r.spring < .001) { r.spring = r.boost = 0; r.events.push({kind: 'spent', power: 1, x: r.x, z: r.z}); }
  }
  const stopping = goalSpeed * r.speed < 0 || halt && Math.abs(r.speed) > .01;
  r.braking = stopping || (input.back && r.speed > .5);
  if (!r.airborne) {
    // Wheels that only paddle take longer to bring it up to speed, and it glides on without them.
    const rate = (stopping ? 62 : goalSpeed ? (r.boost > 0 ? 58 : 25) : 13 + 12 * wet + 9 * soft) * (1 - .52 * up);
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
    let turn = travel * Math.tan(r.steer) / WHEELBASE * grip;
    if (up || r.swing || r.drift) {
      // Afloat the wheels are oars and rudders: it swings round a moment later than it is told to,
      // and slips outwards in a bend until the water has caught it.
      const now = turn / dt;
      r.swing = up ? r.swing + (now - r.swing) * (1 - Math.exp(-dt * (6.5 + 40 * (1 - up)))) : 0;
      if (up) turn = r.swing * dt;
      r.drift = up ? (r.drift - r.speed * turn * .46 * up) * Math.exp(-dt * (2.6 + 24 * (1 - up))) : Math.abs(r.drift) < .05 ? 0 : r.drift * Math.exp(-dt * 26);
      r.x -= Math.sin(r.yaw) * r.drift * dt; r.z += Math.cos(r.yaw) * r.drift * dt;
    }
    const yaw = r.yaw + turn, middle = (r.yaw + yaw) / 2;
    r.x += travel * Math.cos(middle) + (Math.cos(yaw) - Math.cos(r.yaw)) * AXLE;
    r.z += travel * Math.sin(middle) + (Math.sin(yaw) - Math.sin(r.yaw)) * AXLE;
    r.yaw = yaw;
  } else {
    r.x += travel * Math.cos(r.yaw);
    r.z += travel * Math.sin(r.yaw);
  }
  r.distance += travel;
  if (r.drifters.length) float(r, dt);
  slide(r, dt, Math.sign(goalSpeed));

  const floor = stand(r, 1 - Math.exp(-dt * 15));
  // The body rides on the mean of its wheels. Past an edge it falls, faster than a real toy
  // would seem to at this distance, slower than a stone.
  if (r.y > floor + .09 || r.airborne) {
    if (!r.airborne) { r.airborne = true; r.fall = Math.max(0, Math.sin(r.pitch) * r.speed); }
    r.fall -= 330 * dt;
    r.y += r.fall * dt;
    if (r.y <= floor) {
      r.airborne = false;
      const wading = r.wheels.filter(w => w.matter === 'sea').length > 1;
      if (wading ? r.fall < -6 : r.fall < -14) r.events.push({kind: wading ? 'splash' : 'land', power: clamp(-r.fall / 60, .2, 1), matter: r.wheels[0].matter, x: r.x, z: r.z});
      r.fall = 0; r.y = floor;
    }
  } else r.y += (floor - r.y) * (1 - Math.exp(-dt * 26));

  const {stars} = r.place;
  stars.forEach(([x, z], index) => {
    if (r.found[index] || Math.hypot(x - r.x, z - r.z) > 3.2) return;
    r.found[index] = true;
    r.events.push({kind: 'star', power: 1, index, x, z});
  });
  if (!r.arrived && isThere(r) && Math.abs(r.speed) < 12) {
    r.arrived = true;
    r.auto = false;
    r.events.push({kind: 'arrive', power: r.found.filter(Boolean).length / stars.length, x: r.x, z: r.z});
  }
}
