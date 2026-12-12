// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
export const period = 26;
export const stressAt = 17;
export const bundles = 7;
export const anchorY = 2.35;
const hz = 120;
const gravity = 8.6;
const stiffness = 40;
const inertia = 0.21;

export function attachment(i: number) {
  const x = (i - 3) * 0.119;
  return { x, y: 0.807 - x * x * 1.65 };
}

// Solve the suspension once. The same motion can be scrubbed, replayed or
// sampled on a slow frame without changing the order in which the silk tears.
export function suspend(seed: number) {
  const ropes = Array.from({ length: bundles }, (_, i) => {
    const { x, y } = attachment(i);
    const length = Math.hypot(x, anchorY - y);
    return {
      x,
      y,
      rest: length - gravity / (stiffness * bundles),
      strength: 0.59 + 0.83 * (0.5 + 0.5 * Math.sin(i * 1.9 + seed)) + i * 0.045,
      fatigue: 0,
      broken: Infinity,
    };
  });
  const frames: { x: number; y: number; angle: number }[] = [];
  let x = 0,
    y = 0,
    angle = 0,
    vx = 0.075 * Math.cos(seed),
    vy = 0,
    spin = 0;
  for (let frame = 0; frame <= 5 * hz; frame++) {
    frames.push({ x, y, angle });
    let ax = 0,
      ay = -gravity,
      torque = 0;
    const c = Math.cos(angle),
      s = Math.sin(angle);
    for (const rope of ropes) {
      if (rope.broken !== Infinity) continue;
      const rx = c * rope.x - s * rope.y,
        ry = s * rope.x + c * rope.y;
      const dx = -x - rx,
        dy = anchorY - y - ry;
      const length = Math.hypot(dx, dy);
      const speed = ((vx - ry * spin) * dx + (vy + rx * spin) * dy) / length;
      const pull = Math.max(0, (length - rope.rest) * stiffness - speed * 1.5);
      rope.fatigue += ((pull * bundles) / gravity) ** 1.6 / hz;
      if (rope.fatigue >= rope.strength) {
        rope.broken = frame / hz;
        continue;
      }
      ax += (pull * dx) / length;
      ay += (pull * dy) / length;
      torque += ((rx * dy - ry * dx) * pull) / length;
    }
    vx += (ax - 0.13 * vx) / hz;
    vy += (ay - 0.09 * vy) / hz;
    spin += (torque / inertia - 0.35 * spin) / hz;
    x += vx / hz;
    y += vy / hz;
    angle += spin / hz;
  }
  const tears = ropes.map((r) => r.broken);
  return {
    tears,
    first: Math.min(...tears),
    release: Math.max(...tears),
    pose(seconds: number) {
      return frames[Math.min(frames.length - 1, Math.max(0, Math.round(seconds * hz)))]!;
    },
  };
}

// An early release is local to one cycle. A freshly lowered cocoon can
// return on a new thread, while an older one waits for its next entrance.
export function phaseAt(natural: number, sinceTap: number, tappedAt: number) {
  if (sinceTap < 4) return Math.max(tappedAt, stressAt - .83) + sinceTap;
  if (tappedAt + sinceTap >= period) return natural;
  if (tappedAt >= 8) return 23;
  if (sinceTap < 6.6) return sinceTap - 4;
  const u = Math.min(1, (sinceTap - 6.6) / 1.4);
  return sinceTap - 4 + (tappedAt + 4) * u * u * (3 - 2 * u);
}
