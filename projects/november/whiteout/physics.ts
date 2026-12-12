// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
export const spacing = 18,
  blocks = 3,
  curb = 3.65,
  edge = spacing * blocks + curb;
export const step = 1 / 120;
const radius = 0.52,
  axles = [-0.43, 0.43];
const clamp = (v: number, limit: number) => Math.max(-limit, Math.min(limit, v));
const lane = (v: number) => Math.round(v / spacing) * spacing;
const road = (v: number) => Math.abs(v - lane(v));
export type Input = { turn: number; brake: boolean; drift: boolean };

export function vehicle(x: number, z: number, angle: number, speed: number) {
  return {
    x,
    z,
    angle,
    vx: Math.sin(angle) * speed,
    vz: Math.cos(angle) * speed,
    yaw: 0,
    slip: 0,
    charge: 0,
    boost: 0,
    spin: 0,
    impact: 0,
    onIce: false,
  };
}
export type Car = ReturnType<typeof vehicle>;

export function drive(c: Car, turn: number, speed: number, sliding: boolean) {
  c.impact = Math.max(0, c.impact - step * 3);
  if (c.spin > 0) {
    c.spin = Math.max(0, c.spin - step);
    c.yaw *= Math.exp(-step * 1.3);
    c.vx *= Math.exp(-step * 0.95);
    c.vz *= Math.exp(-step * 0.95);
  } else {
    const target = clamp(turn, 1) * (sliding ? 3.7 : 2.25);
    c.yaw += (target - c.yaw) * (1 - Math.exp(-step * (sliding ? 9 : 13)));
  }
  c.angle += c.yaw * step;
  const sin = Math.sin(c.angle),
    cos = Math.cos(c.angle);
  const forward = sin * c.vx + cos * c.vz;
  const lateral = cos * c.vx - sin * c.vz;
  c.slip = Math.abs(lateral);
  if (!c.spin) {
    // Only lateral sliding on a moving axle stores a boost.
    if (sliding) c.charge = Math.min(1, c.charge + step * Math.min(1, c.slip * 0.23));
    else if (c.charge > 0) {
      if (c.charge > 0.09) c.boost = c.charge;
      c.charge = 0;
    }
    c.boost = Math.max(0, c.boost - step);
    const grip = c.onIce ? 1.25 : sliding ? 2.1 : 7.6;
    const thrust = clamp((speed + 5.5 * Math.min(1, c.boost * 5) - forward) * 4.5, c.boost ? 26 : 15);
    const side = lateral * (1 - Math.exp(-grip * step));
    c.vx += sin * thrust * step - cos * side;
    c.vz += cos * thrust * step + sin * side;
  }
  c.x += c.vx * step;
  c.z += c.vz * step;
}

// Two overlapping hull circles keep the bumpers and rear quarter panels solid during a spin.
function push(c: Car, nx: number, nz: number, depth: number, lever: number, impulse: number) {
  c.x += nx * depth;
  c.z += nz * depth;
  c.vx += nx * impulse;
  c.vz += nz * impulse;
  c.yaw += clamp(lever * (Math.cos(c.angle) * nx - Math.sin(c.angle) * nz) * impulse, 3);
  c.impact = Math.max(c.impact, Math.min(1, impulse * 0.13));
}

export function walls(c: Car) {
  for (const lever of axles) {
    const x = c.x + Math.sin(c.angle) * lever,
      z = c.z + Math.cos(c.angle) * lever;
    let dx = clamp(x, edge - radius) - x,
      dz = clamp(z, edge - radius) - z;
    if (dx === 0 && dz === 0) {
      const sx = x - lane(x),
        sz = z - lane(z);
      if (Math.abs(sx) < curb - radius || Math.abs(sz) < curb - radius) continue;
      // Vector from the closest point on the block. Resolve corners radially.
      dx = Math.abs(sx) < curb ? sx - Math.sign(sx) * curb : 0;
      dz = Math.abs(sz) < curb ? sz - Math.sign(sz) * curb : 0;
      const d = Math.hypot(dx, dz);
      if (d >= radius) continue;
      if (d > 0) {
        dx *= (radius - d) / d;
        dz *= (radius - d) / d;
      } else if (Math.abs(sx) < Math.abs(sz)) dx = Math.sign(sx) * (curb - radius) - sx;
      else dz = Math.sign(sz) * (curb - radius) - sz;
    }
    const depth = Math.hypot(dx, dz),
      nx = dx / depth,
      nz = dz / depth;
    push(c, nx, nz, depth, lever, Math.max(0, -1.3 * (c.vx * nx + c.vz * nz)));
  }
}

export function collide(a: Car, b: Car) {
  if (Math.abs(a.x - b.x) > 2 || Math.abs(a.z - b.z) > 2) return false;
  let gap = radius * 2,
    dx = 0,
    dz = 0,
    front = 0,
    rear = 0;
  const sa = Math.sin(a.angle),
    ca = Math.cos(a.angle),
    sb = Math.sin(b.angle),
    cb = Math.cos(b.angle);
  for (const i of axles)
    for (const j of axles) {
      const x = a.x + sa * i - b.x - sb * j,
        z = a.z + ca * i - b.z - cb * j;
      const d = Math.hypot(x, z);
      if (d < gap) {
        gap = d;
        dx = x;
        dz = z;
        front = i;
        rear = j;
      }
    }
  if (gap >= radius * 2) return false;
  const nx = gap ? dx / gap : ca,
    nz = gap ? dz / gap : -sa;
  const closing = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz;
  const impulse = Math.max(0, closing * 0.67),
    depth = (radius * 2 - gap) * 0.5;
  push(a, nx, nz, depth, front, impulse);
  push(b, -nx, -nz, depth, rear, impulse);
  return true;
}

function pursue(c: Car, p: Car, id: number) {
  const distance = Math.hypot(p.x - c.x, p.z - c.z);
  const lead = Math.min(0.45, distance / 25) * (id % 2 ? 0.45 : 1);
  const offset = Math.min(1, distance / 8) * (id % 2 ? 0.7 : -0.7);
  let x = clamp(p.x + p.vx * lead + offset * Math.cos(p.angle), edge - 1);
  let z = clamp(p.z + p.vz * lead - offset * Math.sin(p.angle), edge - 1);
  // Aim down the street to the next usable intersection when the target is behind a building.
  const samples = Math.ceil(distance / 1.25);
  for (let n = 1; n < samples; n++) {
    const q = n / samples;
    if (Math.min(road(c.x + (x - c.x) * q), road(c.z + (z - c.z) * q)) < curb - 0.95) continue;
    const cx = lane(c.x),
      cz = lane(c.z);
    const tx = lane(x),
      tz = lane(z);
    if (cx === tx && cz === tz) break;
    // Stay in the current lane until the perpendicular street opens up.
    if (road(c.z) > 2.5 || (road(c.x) < 2.5 && Math.abs(z - c.z) > Math.abs(x - c.x))) {
      x = cx;
      z = tz;
    } else {
      x = tx;
      z = cz;
    }
    break;
  }
  const diff = Math.atan2(x - c.x, z - c.z) - c.angle;
  const angle = Math.atan2(Math.sin(diff), Math.cos(diff));
  const speed = Math.min(10.6, 8.35 + id * 0.13 + distance * 0.054);
  drive(c, angle * 1.65, speed / (1 + angle * angle * 0.38), false);
}

export function chase() {
  const player = vehicle(0.74, -2.9, -0.14, 5);
  const cars = [player, vehicle(-1.15, -7, 0.42, 6), vehicle(-5.4, 0.3, 1.94, 6)];
  const hydrants = [],
    cones = [];
  for (let i = -blocks; i < blocks; i++)
    for (let j = -blocks; j < blocks; j++) {
      const x = i * spacing,
        z = j * spacing;
      hydrants.push({
        x: x + spacing - curb + 0.14,
        z: z + spacing - curb - 1.05,
        iceX: 0,
        iceZ: 0,
        timer: 0,
      });
      for (let n = 0; n < 6; n++) {
        const a = curb - 0.27 - (n % 2) * 0.46,
          b = 5.6 + (Math.abs(i - j) % 3) * 1.52 + Math.floor(n / 2) * 0.58;
        const vertical = (i + j) % 2 === 0;
        cones.push({
          x: x + (vertical ? a : b),
          z: z + (vertical ? b : a),
          vx: 0,
          vz: 0,
          y: 0,
          vy: 0,
          hit: false,
          tilt: 0,
        });
      }
    }
  return { cars, hydrants, cones, ticks: 0, distance: 0, pressure: 0, traps: 0, hits: 0 };
}
export type Game = ReturnType<typeof chase>;

function reinforce(cars: Car[]) {
  const p = cars[0],
    vertical = road(p.x) < road(p.z);
  for (const offset of [-12, 12, -19, 19, -26, 26]) {
    const x = vertical ? lane(p.x) : p.x + offset,
      z = vertical ? p.z + offset : lane(p.z);
    if (Math.max(Math.abs(x), Math.abs(z)) > edge - 1 || cars.some((c) => Math.hypot(c.x - x, c.z - z) < 2.3))
      continue;
    cars.push(vehicle(x, z, Math.atan2(p.x - x, p.z - z), 7));
    break;
  }
}

export const iceRadius = (timer: number) => 1.65 * Math.min(1, timer * 2, (7 - timer) * 3);

export function tick(game: Game, input: Input) {
  const { cars, hydrants, cones } = game,
    p = cars[0];
  const x = p.x,
    z = p.z;
  game.ticks++;
  if (game.ticks % 1200 === 0 && cars.length < 11) reinforce(cars);
  for (const h of hydrants) {
    if (h.timer > 0) h.timer = Math.max(0, h.timer - step);
    else if (Math.hypot(h.x - p.x, h.z - p.z) < 1.06) {
      h.timer = 7;
      h.iceX = h.x + 1.38;
      h.iceZ = h.z;
      game.traps++;
    }
  }
  for (const [id, c] of cars.entries()) {
    const ice = hydrants.some(
      (h) => h.timer > 0 && Math.hypot(c.x - h.iceX, c.z - h.iceZ) < iceRadius(h.timer),
    );
    if (id && ice && !c.onIce && !c.spin) {
      c.spin = 1.12;
      c.yaw = id % 2 ? 8 : -8;
    }
    c.onIce = ice;
    if (id) pursue(c, p, id);
    else drive(p, input.turn, input.brake ? 3.1 : 9.3, input.drift);
  }
  let contact = false;
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < cars.length; i++) {
      for (let j = i + 1; j < cars.length; j++) {
        if (collide(cars[i], cars[j]) && !i && !cars[j].spin) contact = true;
      }
    }
    for (const c of cars) walls(c);
  }
  game.distance += Math.hypot(p.x - x, p.z - z);
  for (const cone of cones) {
    if (cone.hit && !cone.vx && !cone.vz) continue;
    if (!cone.hit) {
      if (Math.abs(cone.x - p.x) > 1.1 || Math.abs(cone.z - p.z) > 1.1) continue;
      const dx = cone.x - p.x,
        dz = cone.z - p.z;
      if (axles.every((d) => Math.hypot(dx - Math.sin(p.angle) * d, dz - Math.cos(p.angle) * d) > 0.71))
        continue;
      cone.hit = true;
      game.hits++;
      cone.vx = p.vx * 0.55 + dx * 3;
      cone.vz = p.vz * 0.55 + dz * 3;
      cone.vy = 2.6;
    }
    cone.y += cone.vy * step;
    cone.vy -= step * 13;
    if (cone.y < 0) {
      cone.y = 0;
      cone.vy = Math.abs(cone.vy) > 1 ? -cone.vy * 0.32 : 0;
      cone.vx *= 0.93;
      cone.vz *= 0.93;
      if (!cone.vy && Math.hypot(cone.vx, cone.vz) < 0.05) cone.vx = cone.vz = 0;
    }
    cone.x += cone.vx * step;
    cone.z += cone.vz * step;
    cone.tilt = Math.min(1.38, cone.tilt + step * 8);
  }
  game.pressure = Math.max(0, Math.min(1, game.pressure + step * (contact ? 0.72 : -0.19)));
}
