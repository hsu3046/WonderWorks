// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {
  air,
  at,
  dropHeading,
  gateRadius,
  gates,
  halfDepth,
  halfWidth,
  hoop,
  hoopHeight,
  kickerLength,
  funboxHeight,
  landing,
  lip,
  locate,
  ridge,
  startX,
  startZ,
  tide,
} from './lines.ts';
import {
  rails,
  bridgeRails,
  airAngle,
  canCatch,
  catchReach,
  nearestRail,
  railEnds,
  railEntry,
  entryLength,
  type Rail,
} from './rails.ts';
import {
  pathAt,
  pointAt,
  circuitTarget,
  ramps,
  grindLane,
  railDirection,
  type Bridge,
  type Ramp,
} from './connections.ts';
import type { JumpPress } from './hands.ts';
import { dip, fly, land, leaning, leave, ready, ride, settle, stepOn, still, tip, type Hands } from './tricks.ts';

const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));
const tick = 1 / 120;
const gravity = 14;
/** Higher than anyone can jump: 2.2 m, for more than a second in the air. */
const popSpeed = 8;
export { halfDepth, halfWidth };
export const seaLevel = -0.61,
  splashDuration = 0.8;
export function onDeck(x: number, z: number) {
  return (Math.abs(x) <= halfWidth && Math.abs(z) <= halfDepth) || !!pathAt(x, z);
}
export { rails, railTop } from './rails.ts';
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
  // Extend the grade one wheelbase beyond the rim, never the actual collision surface.
  if (Math.abs(x) >= halfWidth || Math.abs(z) >= halfDepth) return pathAt(x, z, 0.35)?.y ?? 0;
  const ramp = rampHeight(x, z);
  if (z < -11 && x > 0) return Math.max(ramp, pathAt(x, z, 0.35)?.y ?? 0);
  return Math.max(ramp, funboxHeight(x, z), rollerHeight(x, z), bankHeight(x, z), launchHeight(x, z));
}
export function grade(x: number, z: number, dx: number, dz: number) {
  const a = parkHeight(x + 0.32 * dx, z + 0.32 * dz);
  const b = parkHeight(x - 0.32 * dx, z - 0.32 * dz);
  return (a - b) / 0.64;
}
export function spawn() {
  const x = startX,
    z = startZ,
    heading = dropHeading;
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
    circuit: 0,
    dropIn: false,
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
    pendingJump: undefined as JumpPress | undefined,
    ollie: undefined as JumpPress | undefined,
    ollieRelease: 0,
    grinding: false,
    track: undefined as Rail | undefined,
    railPrep: 0,
    runIn: undefined as ReturnType<typeof startRailHop> | undefined,
    roll: 0,
    splash: 0,
    throughHoop: false,
    transfer: undefined as Ramp['target'],
    slalom: 0,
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
  const dx = Math.sin(b.heading),
    dz = Math.cos(b.heading);
  // Short strides at first: the crest of a ramp is narrow.
  for (let t = stride; t < 2.6; t += stride) {
    const x = b.x + b.vx * t,
      z = b.z + b.vz * t,
      y = b.y + b.vy * t - 0.5 * gravity * t * t;
    let floor = last >= -0.05 && onDeck(x, z) ? parkHeight(x, z) : seaLevel;
    let target;
    for (const r of rails) {
      const hit = nearestRail(r, x, z);
      if (!hit || hit.y <= floor || !canCatch(hit, dx * hit.dx + dz * hit.dz, b.ollieRelease)) continue;
      // Compare both samples to the sloping rail at their own positions.
      const rise = hit.slope * (b.vx * hit.dx + b.vz * hit.dz) * stride;
      if (last >= hit.y - rise && y < last + rise) {
        target = hit;
        floor = hit.y;
      }
    }
    // A crest that is only just cleared counts as touched.
    const above = y - floor - (t > 0.1 && floor > start ? 0.05 : 0);
    if (above <= 0) {
      b.eta = Number.isFinite(gap) ? t - (stride * above) / (above - gap) : 0;
      b.downX = x;
      b.downZ = z;
      return target;
    }
    gap = above;
    last = y;
    if (t > 0.6) stride = 0.04;
  }
  b.eta = 2.6;
}

// If a tap would land at the foot of an incoming rail, keep just enough
// of the pop to descend onto its tip. Solve once at release, before the
// apex, so the board never has to climb back up or pass through a post.
function clearRailTip(b: Rider, step: number) {
  const speed = Math.hypot(b.vx, b.vz);
  if (speed < 1 || b.vy <= 0) return;
  for (const { end, tx, tz } of railEnds) {
    const along = tx * b.vx + tz * b.vz;
    if (along < speed * airAngle) continue;
    const x = end.x - b.x, z = end.z - b.z;
    // Aim just past the cap. Use the same gravity step as the integrator.
    const t = (x * tx + z * tz) / along + 0.08 / speed;
    if (t <= b.vy / gravity || t > 1.2) continue;
    const miss = (x - t * b.vx) * tz - (z - t * b.vz) * tx;
    if (Math.abs(miss) > catchReach(b.ollieRelease)) continue;
    const height = b.y + t * (b.vy - (gravity * (t + step)) / 2);
    if (height < end.base - 0.35 || height >= end.y) continue;
    const lift = (end.y - height) / t;
    if (lift > 1.55 * b.ollieRelease || b.vy + lift >= gravity * t) continue;
    b.vy += lift;
    return;
  }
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

// Let the camber carry a coasting board around the bend. Steering always takes priority.
function carveBend(b: Rider, step: number) {
  const path = pathAt(b.x, b.z);
  if (!path) {
    b.circuit = 0;
    return;
  }
  const { line, s } = path;
  const ahead = pointAt(line, s + 0.1),
    here = pointAt(line, s);
  const alignment = Math.cos(b.heading - Math.atan2(ahead.x - here.x, ahead.z - here.z));
  if ('nodes' in line) {
    if (Math.abs(alignment) > 0.4) b.circuit = Math.sign(alignment);
    if (!b.circuit) return;
  } else {
    const edge = Math.min(s, line.length - s);
    if (!b.circuit && (edge < line.straight - 1 || Math.abs(alignment) < 0.75)) return;
  }
  // A long sight line rounds the intersections, but cuts across the split
  // kickers on an S bend. Look closer on the approach to each ramp.
  const onBridge = 'nodes' in line && (b.circuit > 0 ? line.length - s : s) > 8;
  const grindRamp =
    onBridge &&
    b.circuit === railDirection(line.id) &&
    path.offset < grindLane &&
    ramps.find(
      (r) => r.id === line.id && !r.target && (r.s - s) * b.circuit > 0 && Math.abs(s - r.s) < r.run + 0.7,
    );
  const split =
    onBridge &&
    b.circuit > 0 &&
    ramps.find(
      (r) =>
        r.id === line.id && r.target && s < r.s && s > r.s - r.run - 1 && path.offset * Math.sign(r.offset) > 0.68,
    );
  const look = grindRamp
    ? pointAt(line, grindRamp.s + 0.7 * b.circuit, -1.05)
    : split
      ? pointAt(line, split.s + 0.7, split.offset)
      : b.circuit
        ? circuitTarget(line, s, b.circuit, onBridge ? 3.6 : Math.max(4, b.speed * 0.54))
        : pointAt(line, s + Math.sign(alignment) * 3.6);
  b.heading = followAngle(b.heading, Math.atan2(look.x - b.x, look.z - b.z), 2.2 * step);
}

function crossed(from: number, to: number, marker: number) {
  return from < marker !== to < marker;
}

// Cross a gate plane only once. A ring needs a landing, and the buoys must be taken in order.
function challenge(b: Rider, fromX: number, fromZ: number) {
  if (b.bail) {
    b.slalom = 0;
    return;
  }
  if (!b.grounded && b.z < -halfDepth) {
    const p = locate(air, b.x, b.z),
      prev = locate(air, fromX, fromZ);
    if (p && prev && crossed(prev.s, p.s, hoop) && Math.hypot(p.offset, b.y + 0.85 - hoopHeight) <= 2.05)
      b.throughHoop = true;
  }
  const path = b.z >= halfDepth ? locate(tide, b.x, b.z) : undefined;
  if (!path) {
    b.slalom = 0;
    return;
  }
  const prev = locate(tide, fromX, fromZ);
  if (!prev) return;
  for (const [i, gate] of gates.entries()) {
    if (!crossed(prev.s, path.s, gate.s)) continue;
    const order = path.s > prev.s ? i : gates.length - 1 - i;
    const direction = Math.sign(path.s - prev.s);
    if (
      Math.abs(path.offset - gate.offset) > gateRadius ||
      b.y > path.y + 2.2 ||
      (order && b.slalom !== order * direction)
    ) {
      b.slalom = 0;
      continue;
    }
    b.slalom = (order + 1) * direction;
    const complete = order === gates.length - 1;
    const points = complete ? 400 : 100;
    b.score += points;
    b.award = {
      id: (b.award?.id ?? 0) + 1,
      name: 'Tide ' + (order + 1) + '/' + gates.length,
      points,
      combo: 0,
      mark: 'clean',
      challenge: complete,
    };
  }
}

// The launch pad aims once, at take-off. From there use the same gravity,
// trick timing, collision and landing checks as a free ollie.
function launchPad(b: Rider, line: Bridge, s: number, offset: number, step: number) {
  for (const ramp of ramps) {
    if (ramp.id !== line.id || Math.abs(s - ramp.s) > ramp.run) continue;
    const a = pointAt(line, s),
      next = pointAt(line, s + 0.1);
    const alignment = Math.cos(b.heading - Math.atan2(next.x - a.x, next.z - a.z));
    const dir = Math.sign(alignment);
    const left = (ramp.s - s) * dir;
    if (Math.abs(alignment) < 0.52 || (ramp.target && dir < 0) || left < 0) continue;
    const toRail = !ramp.target && dir === railDirection(line.id) && offset < grindLane;
    const centered = Math.abs(ramp.offset - offset) < (toRail ? 0.88 : 0.74) * ramp.width;
    if (!centered) continue;
    // At speed the raised side of the GAP wedge lifts a diagonal approach
    // before the flat crest. Catch that take-off while the wheels still touch.
    const outward = Math.sin(Math.atan2(next.x - a.x, next.z - a.z) - b.heading) * Math.sign(ramp.offset);
    const lipZone = ramp.target ? 0.23 + Math.max(0, outward) * 0.16 * b.speed : 0.23;
    if (left > lipZone) {
      // Maintain enough approach speed to clear the lip on the uphill.
      b.speed = Math.min(13.5, b.speed + step * 9);
      continue;
    }
    const target = ramp.target;
    const range = line.id === 'skip' ? 5.2 : line.id === 'cape' ? 7.2 : 9;
    const end = toRail
      ? bridgeRails[line.id].points.at(dir > 0 ? 5 : -6)!
      : target
        ? at(target.line, target.s, 0)
        : pointAt(line, s + dir * range * (0.68 + (0.32 * b.speed) / 13.5));
    const distance = Math.hypot(end.x - b.x, end.z - b.z);
    const flight = target || toRail ? distance / 12.6 : Math.max(0.57, distance / Math.max(9, b.speed));
    b.vx = (end.x - b.x) / flight;
    b.vz = (end.z - b.z) / flight;
    b.vy = (end.y - b.y) / flight + (gravity * (flight + step)) / 2;
    b.heading = Math.atan2(b.vx, b.vz);
    b.grounded = false;
    b.transfer = target;
    return;
  }
}

// Enter the slide with a compact ollie. The peak is 16 cm above the
// higher end, even on an uphill bar, and both feet turn before contact.
function startRailHop(
  entry: NonNullable<ReturnType<typeof railEntry>>,
  speed: number,
  spin: number,
  aim: number,
  direction: number,
) {
  const { end, dx, dz, rail } = entry;
  const x = end.x + 0.2 * dx, z = end.z + 0.2 * dz;
  const landing = nearestRail(rail, x, z)!;
  const rise = landing.y - entry.y;
  const peak = Math.max(0, rise) + 0.16;
  const duration = clamp((entry.length + 0.2) / speed, 0.28, 0.4);
  return {
    ...entry,
    landing,
    rise,
    duration,
    arc: (Math.sqrt(peak) + Math.sqrt(peak - rise)) ** 2,
    from: spin,
    to: aim + (direction * Math.PI) / 2,
  };
}

function integrate(b: Rider, input: Inputs, palms: readonly PalmTrunk[], step: number) {
  const down = b.bail > 0;
  const rode = b.grounded;
  const steering = down ? 0 : clamp(input.steer, -1, 1);
  // A straight drop-in previews the sea circuit. Steering on a fork
  // releases the assist so the rider can also coast back to the plaza.
  if (b.grounded && launchHeight(b.x, b.z) > 5) b.dropIn = true;
  if (steering) {
    b.dropIn = false;
    b.circuit = 0;
  }
  settle(b, b.grounded, step);
  tip(b, input, b.grounded || !!b.runIn, step);
  b.turn += (steering - b.turn) * (1 - Math.exp(-10 * step));
  b.impact *= Math.exp(-8 * step);
  // Let an intentional line to a rail override the automatic bend assist.
  let approach;
  if (
    b.grounded &&
    !b.grinding &&
    !b.runIn &&
    !down &&
    b.speed > 1 &&
    !input.brake &&
    !b.manual &&
    !input.manual &&
    !b.buffer &&
    !b.chord
  ) {
    approach = railEntry(b.x, b.y, b.z, Math.sin(b.heading), Math.cos(b.heading));
    if (approach && approach.length <= entryLength(b.speed)) {
      const direction = Math.abs(steering) > 0.35 ? Math.sign(steering) : -b.lead;
      b.runIn = startRailHop(approach, b.speed, b.spin, b.aim, direction);
      b.grounded = false;
    }
  }
  // Load the knees while steering, braking and manual jumps still take priority.
  const loading = approach && !b.runIn && approach.length < entryLength(b.speed) + 0.12 * b.speed;
  b.railPrep += ((loading ? 1 : 0) - b.railPrep) * (1 - Math.exp(-22 * step));
  if (input.brake || steering || !b.grounded || b.grinding || b.runIn) b.carve = 0;
  if (b.runIn) {
    b.heading = Math.atan2(b.runIn.dx, b.runIn.dz);
  } else if (b.carve) {
    const turn = clamp(b.carve, -3.9 * step, 3.9 * step);
    b.heading += turn;
    b.carve -= turn;
  } else if (!b.grinding && (b.grounded || (Math.abs(b.hold) < 0.12 && !b.grab)))
    b.heading += b.turn * step * (b.manual ? 1.2 : b.grounded ? 2.2 : 1.18);
  if (b.grounded && !approach && !steering && !b.carve && !b.grinding && !b.runIn && !down && b.speed > 1)
    carveBend(b, step);
  // Line up the trucks with the landing during descent. Momentum across
  // the gap stays ballistic and the player can still steer or spin.
  if (b.transfer && !b.grounded && !steering && b.vy < 0 && b.eta < 0.55) {
    const { line, s } = b.transfer;
    const p = at(line, s, 0),
      q = at(line, s + 2, 0);
    b.heading = followAngle(b.heading, Math.atan2(q.x - p.x, q.z - p.z), step * 2.5);
  }
  const dx = Math.sin(b.heading),
    dz = Math.cos(b.heading);
  const track = b.track;
  const riding = track && nearestRail(track, b.x, b.z);
  const slope = b.runIn
    ? 0
    : riding
      ? riding.slope * Math.sign(dx * riding.dx + dz * riding.dz)
      : grade(b.x, b.z, dx, dz);
  if (b.grounded) {
    const incline = Math.sqrt(1 + slope * slope);
    // The arrows balance a manual. A fall slides to a halt, then the skater steps back on.
    const power = down
      ? b.speed > 1.4
        ? -9
        : 0
      : b.manual
        ? Math.max(0, 4.4 - b.speed)
        : input.brake
          ? -16
          : input.push
            ? 8
            : Math.max(0, 5.4 - b.speed) * 1.65;
    const acceleration = power - (gravity * slope) / incline - 0.22 * b.speed;
    b.speed = clamp(b.speed + acceleration * step, 0, 13.5);
    // Steer through the fall line as the rider stalls. Manual steering always wins.
    if (!b.carve && !input.brake && !steering && b.speed < 0.5 && slope > 0.45) {
      const cross = grade(b.x, b.z, dz, -dx);
      b.carve = Math.atan2(-cross, -slope);
    }
    // The run-in helps with speed only. The curved lip redirects that
    // speed upwards and gravity takes over when the deck ends.
    const path = !input.brake && !down && !b.grinding && !b.runIn ? pathAt(b.x, b.z) : undefined;
    const travel = dx * air.fx + dz * air.fz;
    const toLip =
      path?.line === air && Math.abs(path.offset) <= 2.05 && Math.abs(travel) > 0.8
        ? travel > 0
          ? lip - path.s
          : path.s - landing
        : Infinity;
    const pad = toLip >= 0 && toLip < kickerLength;
    if (pad) b.speed = Math.min(13.5, b.speed + 18 * step);
    // The purple chevrons give touch riders enough momentum to climb the lookout.
    if (path?.line === ridge && dx < -0.8 && Math.abs(path.offset) < 1.5) {
      const distance = Math.min(path.s, ridge.length - path.s);
      if (distance >= 2 && distance <= 4.35) b.speed = Math.min(13.5, b.speed + 22 * step);
    }
    const speed = b.speed / incline;
    b.vx = dx * speed;
    b.vz = dz * speed;
    b.vy = slope * speed;
    // A flip key on the ground pops the board first.
    if (!down && (b.buffer > 0 || b.chord)) {
      b.ollie = b.buffer > 0 ? b.pendingJump : undefined;
      b.vy = popSpeed + clamp(b.vy, -1.8, 2.2);
      b.grounded = b.grinding = false;
      b.jumped = true;
      b.buffer = 0;
    } else if (path && 'nodes' in path.line && !b.manual) launchPad(b, path.line, path.s, path.offset, step);
  }
  if (!b.grounded && !b.runIn) {
    // A quick release cuts the upward impulse once. The board keeps its
    // horizontal momentum. Automatic ramps and flip-key pops are independent.
    if (b.ollie?.duration !== undefined) {
      // Concentrate the extra reduction near taps, keeping the full pop at 300 ms.
      const release = clamp((300 - b.ollie.duration) / 250, 0, 1);
      if (b.vy > 0) b.vy = Math.max(0, b.vy - release * (1.5 + 0.85 * release));
      b.ollieRelease = release;
      if (release > 0) clearRailTip(b, step);
      b.ollie = undefined;
    }
    const target = foresee(b);
    if (b.jumped && b.air < 0.14) {
      if (b.chord) popOff(b, dx, dz);
      stayIn(b);
    }
    fly(b, input, b.air, step);
    // A low ollie can meet an uphill rail near its apex. Start aligning
    // before descent and spread any gap to the leading tip over the same arc.
    if (target && (b.vy < 0 || b.ollieRelease > 0) && b.eta < 0.16 + 0.1 * b.ollieRelease && ready(b)) {
      const gapX = target.x - b.downX, gapZ = target.z - b.downZ;
      const limit = 4 + 1.2 * b.ollieRelease;
      const fraction = step / Math.max(step, b.eta, Math.hypot(gapX, gapZ) / limit);
      b.x += gapX * fraction;
      b.z += gapZ * fraction;
    }
  } else if (!b.grinding && !b.runIn)
    ride(b, input, b.speed > 1 && Math.abs(slope) < 0.3 && Math.abs(b.bank) < 0.3, step);
  b.buffer = down ? 0 : Math.max(0, b.buffer - step);
  if (!b.buffer) b.pendingJump = undefined;
  const oldY = b.y,
    oldX = b.x,
    oldZ = b.z;
  b.x += b.vx * step;
  b.z += b.vz * step;
  b.roll += (Math.hypot(b.vx, b.vz) * step) / wheelRadius;
  // Follow the short arc without starting a trick, a lesson or slow motion.
  const entry = b.runIn;
  let hopHeight;
  if (entry) {
    const { landing, duration, rise, arc } = entry;
    const t = Math.min(1, (b.air + step) / duration);
    const turn = clamp((t - 0.13) / 0.8, 0, 1);
    b.spin = entry.from + (entry.to - entry.from) * turn * turn * (3 - 2 * turn);
    b.x = entry.x + (landing.x - entry.x) * t;
    b.z = entry.z + (landing.z - entry.z) * t;
    b.vx = (b.x - oldX) / step;
    b.vz = (b.z - oldZ) / step;
    hopHeight = entry.y + t * (rise + arc * (1 - t));
    b.vy = (rise + arc * (1 - 2 * t)) / duration;
    b.eta = duration * (1 - t);
    b.downX = landing.x;
    b.downZ = landing.z;
    if (t === 1) b.runIn = undefined;
  }
  // Resolve contact before choosing the ground or water at the new position.
  for (const tree of palms) {
    if (Math.abs(b.x - tree.x) > 1.1 + Math.abs(tree.leanX) || Math.abs(b.z - tree.z) > 1.1 + Math.abs(tree.leanZ))
      continue;
    const y = b.y + b.vy * step;
    trunkContact(b, tree, y + 0.16, 0.23, 0.36);
    trunkContact(b, tree, y + 0.55, 0.32);
    trunkContact(b, tree, y + 1.12, 0.36);
    trunkContact(b, tree, y + 1.56, 0.24);
  }
  // Strike the fascia if the wheels arrive below the far lip. Keep the
  // splash on the water side of the edge, even on a glancing approach.
  if (!rode && onDeck(b.x, b.z) && b.y < parkHeight(b.x, b.z) - 0.05 && !onDeck(oldX, oldZ)) {
    b.x = oldX;
    b.z = oldZ;
    b.vx *= -0.15;
    b.vz *= -0.15;
    b.vy = Math.min(0, b.vy);
  }
  let contact;
  b.track = undefined;
  for (const r of rails) {
    if (entry?.rail === r && b.runIn) continue;
    const p = nearestRail(r, b.x, b.z);
    if (!p) continue;
    const along = p.dx * dx + p.dz * dz;
    const sign = along >= 0 ? 1 : -1;
    const descending = b.vy - p.slope * (b.vx * p.dx + b.vz * p.dz) < 0;
    const landing = !rode && oldY >= p.y - 0.04 && descending && b.y + b.vy * step - gravity * step * step <= p.y;
    const rollOn = entry?.rail === r;
    if (rollOn || (b.grinding && r === track && !p.beyond) || (landing && canCatch(p, along, b.ollieRelease) && ready(b))) {
      if (!b.grinding)
        stepOn(b, input, Math.acos(Math.min(1, Math.abs(along))), rollOn ? entry.to : undefined);
      b.track = r;
      b.x = p.x;
      b.z = p.z;
      b.heading = Math.atan2(sign * p.dx, sign * p.dz);
      const velocity = b.speed / Math.hypot(1, p.slope);
      b.vx = sign * p.dx * velocity;
      b.vz = sign * p.dz * velocity;
      contact = p;
      break;
    }
    // Leave a rail freely above its end. Otherwise resolve the full width
    // of the rider and the projected nose/tail, even on a failed catch.
    if (b.y + b.vy * step - gravity * step * step >= p.y || (track === r && p.beyond)) continue;
    const nx = -p.dz,
      nz = p.dx;
    const side = (b.x - p.x) * nx + (b.z - p.z) * nz;
    const facing = b.facing + b.spin;
    const span = p.beyond ? 0.56 : 0.39 + 0.22 * Math.abs(Math.sin(facing) * nx + Math.cos(facing) * nz);
    if (p.distance >= span) continue;
    if (p.beyond && p.distance > 1e-7) avoid(b, p.x, p.z, span);
    else {
      // Exactly on the axis there is no radial normal. Choose a perpendicular
      // from the approach side, never a hard-coded world X push along the bar.
      const oldSide = (oldX - p.x) * nx + (oldZ - p.z) * nz;
      const away = Math.sign(oldSide || side) || 1;
      deflect(b, nx * away, nz * away, span - side * away);
    }
  }
  challenge(b, oldX, oldZ);
  const overWater = !onDeck(b.x, b.z);
  const rail = !!contact;
  const ground = contact?.y ?? (overWater || b.runIn ? -Infinity : parkHeight(b.x, b.z));
  if (b.grinding && !rail) b.grounded = false;
  if (b.grinding) ride(b, input, true, step);
  b.grinding = rail;
  if (contact) {
    b.y = ground;
    b.vy = 0;
  }

  // The vertical coordinate is absolute. A crest can launch the skater even
  // without an ollie; gravity continues independently of the ground below.
  if (hopHeight !== undefined && !contact) b.y = hopHeight;
  else {
    b.vy -= gravity * step;
    b.y += b.vy * step;
  }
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
      b.impact = entry && rail ? 0.38 : clamp((slope * forward - incoming) / 9, 0, 1);
      if (!rail) {
        const previous = b.award;
        const mark = land(b, b.jumped);
        const transfer = b.transfer && locate(b.transfer.line, b.x, b.z);
        if (mark === 'clean' && (b.throughHoop || transfer)) {
          if (transfer) b.circuit = 1;
          if (b.dropIn) b.circuit = 1;
          b.dropIn = false;
          const trick = previous !== b.award ? b.award : undefined;
          const bonus = transfer ? 750 : 500;
          const name = transfer ? 'Sea Transfer' : 'Sky Ring';
          b.score += bonus;
          b.award = {
            id: (previous?.id ?? 0) + 1,
            mark,
            name: trick ? name + ' + ' + trick.name : name,
            challenge: true,
            points: bonus + (trick?.points ?? 0),
            combo: trick?.combo ?? 0,
          };
        }
        if (mark !== 'clean') b.speed *= 0.78;
      }
    }
    b.transfer = undefined;
    b.throughHoop = false;
    b.y = ground;
    b.vy = 0;
    b.grounded = true;
    b.air = 0;
    b.jumped = false;
    b.ollieRelease = 0;
    b.ollie = undefined;
  } else {
    b.grounded = false;
    b.air += step;
  }
  if (rode && !b.grounded) {
    const longGrind = b.grind && track?.highLine && b.ridden >= 0.5;
    leave(b, b.jumped);
    if (longGrind && b.award) {
      b.award.challenge = true;
      b.award.name = 'High Line + ' + b.award.name;
      b.award.points += 300;
      b.score += 300;
    }
  }
  // An impact can reverse velocity immediately. The board and camera follow
  // separate arcs, never cutting through the rider to reach the opposite side.
  b.facing = followAngle(b.facing, b.heading, 10 * step);
  b.viewYaw = followAngle(b.viewYaw, b.facing, 4.2 * step);
  const fx = Math.sin(b.facing),
    fz = Math.cos(b.facing);
  let pitch = 0,
    roll = 0;
  if (b.runIn) {
    const { landing, dx, dz } = b.runIn;
    pitch = -Math.atan(landing.slope * (dx * landing.dx + dz * landing.dz)) * (1 - b.eta / b.runIn.duration);
  } else if (!b.grounded) {
    // Rise with the nose up, then level the board with the ground it will meet.
    const near = clamp((0.45 - b.eta) / 0.36, 0, 1);
    pitch = clamp(-0.065 * b.vy, -0.42, 0.12) * (1 - near) * (1 - Math.min(1, Math.abs(b.nose) / dip));
    if (near && onDeck(b.downX, b.downZ)) {
      pitch -= near * Math.atan(grade(b.downX, b.downZ, fx, fz));
      roll = near * Math.atan(grade(b.downX, b.downZ, fz, -fx));
    }
    // The rider leans along with a board that is tipped.
    pitch -= leaning * b.nose;
  } else if (contact) {
    pitch = -Math.atan(contact.slope * Math.sign(fx * contact.dx + fz * contact.dz));
  } else {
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
