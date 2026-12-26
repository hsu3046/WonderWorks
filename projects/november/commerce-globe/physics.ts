// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { dip, fly, land, leaning, leave, ready, ride, settle, stepOn, still, tip, type Hands } from './tricks.ts';

const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));
const tick = 1 / 120;
const gravity = 14;
/** Higher than anyone can jump: 2.2 m, for more than a second in the air. */
const popSpeed = 8;
export const halfWidth = 24.5,
  halfDepth = 19,
  seaLevel = -0.61,
  splashDuration = 0.8;
export function onDeck(x: number, z: number) {
  return Math.abs(x) <= halfWidth && Math.abs(z) <= halfDepth;
}
export const rails = [
  { x: -8.5, z: -6.9 },
  { x: 7.5, z: -6.9 },
  { x: 7.5, z: 6.9 },
  { x: -6.5, z: 2.3 },
];
export const railTop = 0.895;
export const wheelRadius = 0.046;

export function rampHeight(x: number, z: number) {
  // Both sides of the coping are reachable. Ease the ends back onto the plaza.
  const q = Math.max(0, 1 - Math.abs(Math.abs(x) - 18) / 5);
  const end = clamp((14.5 - Math.abs(z + 0.5)) / 3, 0, 1);
  return 2.85 * q * q * end * end * (3 - 2 * end);
}
export function bankHeight(x: number, z: number) {
  const across = clamp((4.65 - Math.abs(x + 6)) / 1.65, 0, 1);
  const along = clamp(1 - Math.abs(z - 8.6) / 5.4, 0, 1);
  return 1.85 * across * along;
}
export function launchHeight(x: number, z: number) {
  const across = clamp((4 - Math.abs(z - 6.4)) / 1.4, 0, 1);
  const q = clamp(Math.min((-9 - x) / 8, (x + 23) / 5), 0, 1);
  return 5.15 * across * q * q * (3 - 2 * q);
}

// Elliptical concrete roller. The slope vanishes both at its peak and rim.
export const rollerX = 3.85,
  rollerZ = 2.65;
export function rollerHeight(x: number, z: number) {
  const r2 = (x / rollerX) ** 2 + (z / rollerZ) ** 2;
  return r2 >= 1 ? 0 : 1.22 * (1 - r2) ** 2;
}

// Keep the rideable surface and rendered geometry in the same coordinates.
export function parkHeight(x: number, z: number) {
  const ramp = rampHeight(x, z);
  return Math.max(ramp, rollerHeight(x, z), bankHeight(x, z), launchHeight(x, z));
}
export function grade(x: number, z: number, dx: number, dz: number) {
  const a = parkHeight(x + 0.32 * dx, z + 0.32 * dz);
  const b = parkHeight(x - 0.32 * dx, z - 0.32 * dz);
  return (a - b) / 0.64;
}
export function spawn() {
  const x = -17.25,
    z = 6.4,
    heading = 2.23;
  const dx = Math.sin(heading),
    dz = Math.cos(heading);
  return {
    x,
    z,
    y: parkHeight(x, z),
    heading,
    facing: heading,
    viewYaw: heading,
    carve: 0,
    speed: 2,
    vy: 0,
    vx: 0,
    vz: 0,
    turn: 0,
    pitch: -Math.atan(grade(x, z, dx, dz)),
    bank: Math.atan(grade(x, z, dz, -dx)),
    impact: 0,
    grounded: true,
    air: 0,
    jumped: false,
    buffer: 0,
    grinding: false,
    roll: 0,
    splash: 0,
    entryX: 0,
    entryZ: 0,
    entrySpeed: 0,
    remainder: 0,
    downX: x,
    downZ: z,
    ...still(),
  };
}
export type Rider = ReturnType<typeof spawn>;
export type Inputs = Hands;

/** Look ahead along the arc for the moment the wheels meet the park, a rail or the sea. */
function foresee(b: Rider) {
  let gap = Infinity,
    last = b.y,
    stride = 0.02;
  const start = b.y + 0.2;
  // Short strides at first: the crest of a ramp is narrow.
  for (let t = stride; t < 2.6; t += stride) {
    const x = b.x + b.vx * t,
      z = b.z + b.vz * t,
      y = b.y + b.vy * t - 0.5 * gravity * t * t;
    let floor = onDeck(x, z) ? parkHeight(x, z) : seaLevel;
    for (const r of rails)
      if (last >= railTop && y < last && Math.abs(x - r.x) <= 2 && Math.abs(z - r.z) < 0.29)
        floor = Math.max(floor, railTop);
    // A crest that is only just cleared counts as touched.
    const above = y - floor - (t > 0.1 && floor > start ? 0.05 : 0);
    if (above <= 0) {
      b.eta = Number.isFinite(gap) ? t - (stride * above) / (above - gap) : 0;
      b.downX = x;
      b.downZ = z;
      return;
    }
    gap = above;
    last = y;
    if (t > 0.6) stride = 0.04;
  }
  b.eta = 2.6;
}

/** Air a flip needs from the pop until the feet are back on the board. */
const flipRoom = 0.54;

/** Towards a ramp, a flip is popped off the face, not into it: way is traded for height to turn in. */
function popOff(b: Rider, dx: number, dz: number) {
  for (let i = 0; i < 14 && b.eta + b.air < flipRoom && b.vx * dx + b.vz * dz > 1.5; i++) {
    if (!onDeck(b.downX, b.downZ) || parkHeight(b.downX, b.downZ) < parkHeight(b.x, b.z) + 0.12) return;
    b.vx -= dx * 0.36;
    b.vz -= dz * 0.36;
    b.vy += 0.14;
    foresee(b);
  }
}

/** A pop on a ramp, or over one, goes up more than out. The skater comes down in the park and not in the sea. */
function stayIn(b: Rider) {
  if (!onDeck(b.x, b.z) || onDeck(b.downX, b.downZ)) return;
  let ramp = false;
  for (let t = 0; t < 1 && !ramp; t += 0.1)
    ramp = parkHeight(b.x + (b.downX - b.x) * t, b.z + (b.downZ - b.z) * t) > 0.2;
  for (let i = 0; ramp && i < 12 && !onDeck(b.downX, b.downZ); i++) {
    b.vx *= 0.93;
    b.vz *= 0.93;
    foresee(b);
  }
}

// Reflect the incoming normal component and preserve tangential momentum.
// A glancing contact then rolls along a rail instead of pinning the board.
function deflect(b: Rider, nx: number, nz: number, depth: number) {
  b.x += nx * depth;
  b.z += nz * depth;
  const normal = b.vx * nx + b.vz * nz;
  if (normal >= 0) return;
  b.vx -= 1.52 * normal * nx;
  b.vz -= 1.52 * normal * nz;
  b.carve = 0;
  b.heading = Math.atan2(b.vx, b.vz);
  b.speed = Math.hypot(b.vx, b.vz);
  b.impact = Math.max(b.impact, Math.min(1, -normal / 10));
}
function avoid(b: Rider, x: number, z: number, r: number) {
  const dx = b.x - x,
    dz = b.z - z,
    d = Math.hypot(dx, dz);
  if (d >= r) return;
  deflect(b, d ? dx / d : 1, d ? dz / d : 0, r - d);
}
export interface PalmTrunk {
  x: number;
  z: number;
  height: number;
  width: number;
  leanX: number;
  leanZ: number;
}

// Both the mesh and the contact samples follow the same tapered centreline.
export function trunkBend(t: number) {
  return t * (1.62 - 0.62 * t);
}
export function trunkRadius(width: number, t: number) {
  return (
    width *
    (1.08 - 0.45 * t + 0.63 * Math.exp(-t * 23) + 0.33 * Math.exp((t - 1) * 17)) *
    (1 + 0.048 * Math.cos(t * 64 * Math.PI))
  );
}

// At deck height use the closest point on the board's long axis. Higher
// samples protect the legs, torso and head even when jumping past a lean.
function trunkContact(b: Rider, tree: PalmTrunk, y: number, radius: number, halfLength = 0) {
  if (y < 0 || y > tree.height) return;
  const t = y / tree.height;
  const bend = trunkBend(t);
  let x = tree.x + tree.leanX * bend;
  let z = tree.z + tree.leanZ * bend;
  if (halfLength) {
    const dx = Math.sin(b.facing),
      dz = Math.cos(b.facing);
    const along = clamp((x - b.x) * dx + (z - b.z) * dz, -halfLength, halfLength);
    x -= dx * along;
    z -= dz * along;
  }
  avoid(b, x, z, radius + trunkRadius(tree.width, t));
}

function integrate(b: Rider, input: Inputs, palms: readonly PalmTrunk[], step: number) {
  const down = b.bail > 0;
  const rode = b.grounded;
  const steering = down ? 0 : clamp(input.steer, -1, 1);
  settle(b, b.grounded, step);
  tip(b, input, b.grounded, step);
  b.turn += (steering - b.turn) * (1 - Math.exp(-10 * step));
  b.impact *= Math.exp(-8 * step);
  if (input.brake || steering || !b.grounded || b.grinding) b.carve = 0;
  if (b.carve) {
    const turn = clamp(b.carve, -3.9 * step, 3.9 * step);
    b.heading += turn;
    b.carve -= turn;
  } else if (!b.grinding && (b.grounded || (Math.abs(b.hold) < 0.12 && !b.grab)))
    b.heading += b.turn * step * (b.manual ? 1.2 : b.grounded ? 2.2 : 1.18);
  const dx = Math.sin(b.heading),
    dz = Math.cos(b.heading);
  const slope = b.grinding ? 0 : grade(b.x, b.z, dx, dz);
  if (b.grounded) {
    const incline = Math.sqrt(1 + slope * slope);
    // The arrows balance a manual. A fall slides to a halt, then the skater steps back on.
    const power = down
      ? b.speed > 1.4 ? -9 : 0
      : b.manual ? Math.max(0, 4.4 - b.speed)
      : input.brake ? -16 : input.push ? 8 : Math.max(0, 5.4 - b.speed) * 1.65;
    const acceleration = power - (gravity * slope) / incline - 0.22 * b.speed;
    b.speed = clamp(b.speed + acceleration * step, 0, 13.5);
    // Steer through the fall line as the rider stalls. Manual steering always wins.
    if (!b.carve && !input.brake && !steering && b.speed < 0.5 && slope > 0.45) {
      const cross = grade(b.x, b.z, dz, -dx);
      b.carve = Math.atan2(-cross, -slope);
    }
    const speed = b.speed / incline;
    b.vx = dx * speed;
    b.vz = dz * speed;
    b.vy = slope * speed;
    // A flip key on the ground pops the board first.
    if (!down && (b.buffer > 0 || b.chord)) {
      b.vy = popSpeed + clamp(b.vy, -1.8, 2.2);
      b.grounded = b.grinding = false;
      b.jumped = true;
      b.buffer = 0;
    }
  }
  if (!b.grounded) {
    foresee(b);
    if (b.jumped && b.air < 0.14) {
      if (b.chord) popOff(b, dx, dz);
      stayIn(b);
    }
    fly(b, input, b.air, step);
  } else if (!b.grinding)
    ride(b, input, b.speed > 1 && Math.abs(slope) < 0.3 && Math.abs(b.bank) < 0.3, step);
  b.buffer = down ? 0 : Math.max(0, b.buffer - step);
  const oldY = b.y;
  b.x += b.vx * step;
  b.z += b.vz * step;
  b.roll += (Math.hypot(b.vx, b.vz) * step) / wheelRadius;
  // Resolve contact before choosing the ground or water at the new position.
  for (const tree of palms) {
    if (
      Math.abs(b.x - tree.x) > 1.1 + Math.abs(tree.leanX) ||
      Math.abs(b.z - tree.z) > 1.1 + Math.abs(tree.leanZ)
    )
      continue;
    const y = b.y + b.vy * step;
    trunkContact(b, tree, y + 0.16, 0.23, 0.36);
    trunkContact(b, tree, y + 0.55, 0.32);
    trunkContact(b, tree, y + 1.12, 0.36);
    trunkContact(b, tree, y + 1.56, 0.24);
  }
  const overWater = !onDeck(b.x, b.z);
  let ground = overWater ? -Infinity : parkHeight(b.x, b.z);
  let rail = false;
  for (const r of rails) {
    const x = clamp(b.x, r.x - 2, r.x + 2);
    if (Math.abs(x - b.x) > 0.36 || Math.abs(b.z - r.z) > 0.36) continue;
    if (ground >= railTop) continue;
    const above = Math.abs(b.x - r.x) <= 2 && Math.abs(b.z - r.z) < 0.29;
    if (
      above &&
      (b.grinding ||
        (oldY >= railTop && b.vy < 0 && Math.abs(dx) > 0.6 && b.y + b.vy * step <= railTop && ready(b)))
    ) {
      if (!b.grinding) stepOn(b, input, Math.acos(Math.min(1, Math.abs(dx))));
      b.z = r.z;
      b.heading = (Math.sign(dx) * Math.PI) / 2;
      b.vz = 0;
      ground = railTop;
      rail = true;
    } else if (b.y < railTop - 0.01) avoid(b, x, r.z, 0.36);
  }
  if (b.grinding && !rail) b.grounded = false;
  if (b.grinding) ride(b, input, true, step);
  b.grinding = rail;

  // The vertical coordinate is absolute. A crest can launch the skater even
  // without an ollie; gravity continues independently of the ground below.
  b.vy -= gravity * step;
  b.y += b.vy * step;
  if (overWater && b.y <= seaLevel) {
    b.y = seaLevel;
    b.grounded = b.jumped = b.grinding = false;
    // Keep the contact point fixed while the rider, board and spray separate.
    b.entryX = b.vx;
    b.entryZ = b.vz;
    b.entrySpeed = -b.vy;
    b.splash = splashDuration;
    b.speed = b.vx = b.vy = b.vz = b.buffer = b.bail = 0;
    return;
  }
  if (b.y <= ground + (b.grounded ? 0.006 : 0)) {
    if (!b.grounded) {
      const incoming = b.vy;
      const forward = b.vx * dx + b.vz * dz;
      b.speed = clamp((forward + slope * incoming) / Math.sqrt(1 + slope * slope), 1, 13.5);
      b.impact = clamp((slope * forward - incoming) / 9, 0, 1);
      if (!rail) {
        const mark = land(b, b.jumped);
        if (mark !== 'clean') b.speed *= 0.78;
      }
    }
    b.y = ground;
    b.vy = 0;
    b.grounded = true;
    b.air = 0;
    b.jumped = false;
  } else {
    b.grounded = false;
    b.air += step;
  }
  if (rode && !b.grounded) leave(b, b.jumped);
  // An impact can reverse velocity immediately. The board and camera follow
  // separate arcs, never cutting through the rider to reach the opposite side.
  b.facing = followAngle(b.facing, b.heading, 10 * step);
  b.viewYaw = followAngle(b.viewYaw, b.facing, 4.2 * step);
  const fx = Math.sin(b.facing),
    fz = Math.cos(b.facing);
  let pitch = 0,
    roll = 0;
  if (!b.grounded) {
    // Rise with the nose up, then level the board with the ground it will meet.
    const near = clamp((0.45 - b.eta) / 0.36, 0, 1);
    pitch = clamp(-0.065 * b.vy, -0.42, 0.12) * (1 - near) * (1 - Math.min(1, Math.abs(b.nose) / dip));
    if (near && onDeck(b.downX, b.downZ)) {
      pitch -= near * Math.atan(grade(b.downX, b.downZ, fx, fz));
      roll = near * Math.atan(grade(b.downX, b.downZ, fz, -fx));
    }
    // The rider leans along with a board that is tipped.
    pitch -= leaning * b.nose;
  } else if (!rail) {
    pitch = -Math.atan(grade(b.x, b.z, fx, fz));
    roll = Math.atan(grade(b.x, b.z, fz, -fx));
  }
  b.pitch += (pitch - b.pitch) * (1 - Math.exp(-step * 16));
  b.bank += (roll - b.bank) * (1 - Math.exp(-step * 15));
}
function followAngle(from: number, to: number, most: number) {
  const delta = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return from + clamp(delta, -most, most);
}

/** With a `pace` under 1 time runs slower. The steps get shorter, not fewer, so that it still looks smooth. */
export function advance(b: Rider, input: Inputs, elapsed: number, palms: readonly PalmTrunk[] = [], pace = 1) {
  const step = tick * pace;
  let reset = false;
  b.remainder += clamp(elapsed, 0, 0.125);
  while (b.remainder + 1e-10 >= tick) {
    b.remainder -= tick;
    if (b.splash > 0) {
      b.splash -= step;
      if (b.splash <= 0) {
        const { remainder, score, award } = b;
        Object.assign(b, spawn(), { remainder, score, award });
        reset = true;
      }
    } else integrate(b, input, palms, step);
  }
  return reset;
}

// Integrate exponential water drag analytically, independent of draw frequency.
export function immersion(b: Rider) {
  const age = splashDuration - b.splash;
  const drift = (1 - Math.exp(-age * 6)) / 6;
  const depth = (Math.min(b.entrySpeed, 8) * (1 - Math.exp(-age * 1.9))) / 1.9 + 0.7 * age;
  return { age, drift, depth };
}
