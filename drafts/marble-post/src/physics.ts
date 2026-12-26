// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import R from '@dimforge/rapier3d-compat';
import { layout, pulley, type Body, type Part, type XYZ } from './plan.ts';

// cm, g, s. Solve independently of refresh rate. The browser can then go
// both ways through the simulation without reversing the sign of friction.
export const Hz = 720,
  samples = Hz,
  G = 980.665;
export const subdivisions = 16;
const travelLimit = 0.02; // cm per refined step along a closing normal
export const actors = layout()
  .slice(1)
  .map(b => b.id);
export type Hit = [seconds: number, a: string, b: string, closingSpeed: number, point: XYZ | null];
const vector = ([x, y, z]: XYZ) => ({ x, y, z });
const rotation = (a: number, x = false) => ({
  x: x ? Math.sin(a / 2) : 0,
  y: 0,
  z: x ? 0 : Math.sin(a / 2),
  w: Math.cos(a / 2),
});
function collider(p: Part) {
  const [a, b, c] = p.size;
  const shape =
    p.shape === 'sheet'
      ? R.ColliderDesc.trimesh(new Float32Array(p.mesh!.vertices), new Uint32Array(p.mesh!.indices))
      : p.shape === 'sphere'
        ? R.ColliderDesc.ball(a)
        : p.shape === 'rod' || p.shape === 'wheel'
          ? R.ColliderDesc.cylinder(b / 2, a)
          : R.ColliderDesc.cuboid(a / 2, b / 2, c / 2);
  const q =
    p.shape === 'wheel' ? rotation(Math.PI / 2, true) : rotation(p.angle + (p.shape === 'rod' ? -Math.PI / 2 : 0));
  shape
    .setTranslation(...p.at)
    .setRotation(q)
    .setDensity(p.density ?? 1)
    .setFriction(p.grip ?? (p.surface === 'rubber' ? 0.82 : p.surface === 'glass' ? 0.24 : 0.37))
    .setRestitution(p.bounce ?? (p.surface === 'glass' ? 0.24 : p.surface === 'felt' ? 0 : 0.06));
  if (p.bounce) shape.setRestitutionCombineRule(R.CoefficientCombineRule.Max);
  return shape;
}

export async function simulate(seconds: number, record: (time: number, objects: Map<string, R.RigidBody>) => void) {
  await R.init();
  const w = new R.World({ x: 0, y: -G, z: 0 });
  const queue = new R.EventQueue(true);
  w.timestep = 1 / Hz;
  w.numSolverIterations = 6;
  w.integrationParameters.maxCcdSubsteps = 3;
  w.integrationParameters.minIslandSize = 1;
  const objects = new Map<string, R.RigidBody>(),
    ids = new Map<number, string>();
  const hits: Hit[] = [];
  // Contact impulses alone miss transient contacts between CCD substeps.
  // Save each body's incoming velocity and evaluate it at the actual contact.
  const prior = new Map<number, { c: R.Vector; v: R.Vector; w: R.Vector }>();
  function incoming(body: R.RigidBody | null, p: R.Vector, n: R.Vector) {
    if (!body) return 0;
    const s = prior.get(body.handle);
    if (!s) return 0;
    const { c, v, w } = s;
    const x = p.x - c.x,
      y = p.y - c.y,
      z = p.z - c.z;
    return n.x * (v.x + w.y * z - w.z * y) + n.y * (v.y + w.z * x - w.x * z) + n.z * (v.z + w.x * y - w.y * x);
  }
  // Bound travel in the normal direction during a strike. At ordinary
  // rolling contacts the two velocities at the patch already match. Close
  // approaches are refined before impact, using geometry alone.
  const reach = new Map<number, number>();
  const prediction = w.integrationParameters.predictionDistance;
  const elastic: [R.Collider, R.Collider][] = [];
  // A falling block pivots on a corner already touching the plinth.
  // The nearest contact alone then reports almost no closing speed.
  const tiles = new Map<number, number>();
  function precision() {
    elastic.length = 0;
    let max = 0;
    for (const body of objects.values()) {
      const state = prior.get(body.handle);
      if (!state) continue;
      const { v, w: spin } = state;
      if (v.x * v.x + v.y * v.y + v.z * v.z < 36 && spin.x * spin.x + spin.y * spin.y + spin.z * spin.z < 0.16)
        continue;
      const height = tiles.get(body.handle);
      if (height) {
        // Project the tile's local length onto the vertical. Close to
        // flat, both ends can hit the same support in a single step.
        const q = body.rotation();
        const up = 1 - 2 * (q.x * q.x + q.z * q.z);
        const rate = 2 * (spin.z * (q.x * q.y - q.w * q.z) - spin.x * (q.y * q.z + q.w * q.x));
        if (Math.abs(up) * Hz <= Math.abs(rate) + 0.25)
          max = Math.max(max, Math.abs(v.y) + 0.5 * height * Math.abs(rate));
      }
      for (let i = 0; i < body.numColliders(); i++) {
        const a = body.collider(i),
          r = reach.get(a.handle)! + 0.58;
        w.collidersWithAabbIntersectingAabb(a.translation(), { x: r, y: r, z: r }, b => {
          const peer = b.parent();
          if (peer?.handle === body.handle) return true;
          const hit = a.contactCollider(b, 0.58);
          if (!hit || hit.distance < -0.003) return true;
          const closing = incoming(body, hit.point1, hit.normal1) - incoming(peer, hit.point2, hit.normal1);
          if (closing < 9 || hit.distance > (closing + 3) / Hz + 0.006) return true;
          max = Math.max(max, closing);
          if (Math.max(a.restitution(), b.restitution()) >= 0.9) elastic.push([a, b]);
          return true;
        });
      }
    }
    return Math.min(subdivisions, Math.max(1, 2 ** Math.ceil(Math.log2(max / (travelLimit * Hz)))));
  }
  const limitJoints: Array<{ body: R.RigidBody; limits: [number, number]; arm: number }> = [];
  const pads: Array<{ collider: R.Collider; rolling: number }> = [];
  const rolling: Array<{ body: R.RigidBody; radius: number; drag: number }> = [];
  function add(b: Body) {
    const d =
      b.motion === 'fixed'
        ? R.RigidBodyDesc.fixed()
        : b.motion === 'guide'
          ? R.RigidBodyDesc.kinematicPositionBased()
          : R.RigidBodyDesc.dynamic();
    d.setTranslation(...b.at)
      .setRotation(rotation(b.angle))
      .setLinearDamping(b.air ?? 0)
      .setAngularDamping(b.drag ?? 0.035)
      .setGravityScale(b.gravity ?? 1);
    if (b.motion === 'vertical' || b.motion === 'slide')
      d.lockRotations().enabledTranslations(b.motion === 'slide', b.motion === 'vertical', false);
    if (b.parts[0].shape === 'sphere') d.setCcdEnabled(true);
    // A latch or a taut strand can be removed without hitting the supported
    // object. Keep such islands active, or they can sleep through release.
    if (['honey', 'coach', 'jade'].includes(b.id) || b.id.startsWith('wheels')) d.setCanSleep(false);
    const body = w.createRigidBody(d);
    objects.set(b.id, body);
    if (b.id.startsWith('tile')) tiles.set(body.handle, b.parts[0].size[1]);
    for (const p of b.parts) {
      const desc = collider(p);
      if (b.motion !== 'fixed') desc.setActiveEvents(R.ActiveEvents.COLLISION_EVENTS);
      const c = w.createCollider(desc, body);
      if (!body.isFixed()) reach.set(c.handle, p.shape === 'sphere' ? p.size[0] : Math.hypot(...p.size) / 2);
      ids.set(c.handle, b.motion === 'fixed' ? p.name : b.id);
      if (p.rolling) pads.push({ collider: c, rolling: p.rolling });
      if (p.shape === 'sphere' && b.motion === 'free')
        rolling.push({ body, radius: p.size[0], drag: d.angularDamping });
    }
    if (b.hinge) {
      const h = b.hinge;
      const joint = w.createImpulseJoint(
        R.JointData.revolute(vector(h.at), vector([0, 0, 0]), vector(h.axis)),
        objects.get(h.parent)!,
        body,
        true,
      ) as R.RevoluteImpulseJoint;
      if (h.parent !== 'desk') joint.setContactsEnabled(false);
      if (h.limits) {
        joint.setLimits(...h.limits);
        const arm = Math.max(
          ...b.parts.map(p => Math.hypot(p.at[0], p.at[1]) + Math.hypot(p.size[0], p.size[1]) / 2),
        );
        limitJoints.push({ body, limits: h.limits, arm });
      }
    }
  }
  try {
    layout().forEach(add);
    const pan = objects.get('pan')!,
      gate = objects.get('gate')!,
      button = objects.get('button')!,
      letter = objects.get('letter')!;
    const rest = gate.translation();
    let sprung = false;
    // Binary fractions return exactly to the base clock after an impact.
    // Use the ordinary interval for rolling, resting and unconstrained flight.
    // A carrier can stop in the last microstep while its load still has
    // the original speed. Keep that impact resolution for the next interval
    // so the new relative velocity is resolved before the load crosses it.
    let steps = 1,
      transferred = 1;
    for (let i = 0; i <= Math.round(seconds * Hz); i += 1 / steps) {
      const t = i / Hz;
      record(t, objects);
      if (i === Math.round(seconds * Hz)) break;
      // The bolt must slide at least 7 mm to release the return spring.
      sprung ||= button.translation().x > 94.7;
      if (sprung) {
        // Damped spring around a static equilibrium with weight compensated.
        const y = letter.translation().y,
          vy = letter.linvel().y;
        letter.resetForces(false);
        letter.addForce({ x: 0, y: letter.mass() * (G + 320 * (26 - y) - 16 * vy), z: 0 }, true);
      }
      for (const b of objects.values())
        if (!b.isFixed()) {
          prior.set(b.handle, { c: b.worldCom(), v: b.linvel(), w: b.angvel() });
        }
      // Rolling resistance is distinct from Coulomb sliding friction.
      // Bound the viscous torque by mu*m*g*R, with I=2mR²/5.
      for (const { body, drag, radius } of rolling) {
        let extra = 0;
        if (!body.isSleeping())
          for (const pad of pads) {
            // Model creep on the felt and tray, fading to the rigid
            // contact law by one revolution per second. Fast skid / impact
            // friction is handled by the solver, never applied twice.
            const v = body.angvel(),
              vel = body.linvel(),
              spin = Math.hypot(v.x, v.z);
            const speed = Math.max(spin, Math.hypot(vel.x, vel.z) / radius);
            if (speed >= 2 * Math.PI || !body.collider(0).contactCollider(pad.collider, 0.003)) continue;
            const creep = (1 - speed / (2 * Math.PI)) ** 2;
            const limit = (2.5 * pad.rolling * G) / (radius * Math.max(0.001, spin));
            extra = Math.max(extra, creep * Math.min(16, limit));
          }
        body.setAngularDamping(drag + extra);
      }
      if (Number.isInteger(i)) {
        steps = Math.max(precision(), transferred);
        transferred = 1;
        // Joint stops do not produce a contact manifold. Resolve the
        // closing speed at the tray edge while approaching either stop.
        for (const { body, limits, arm } of limitJoints) {
          const v = body.angvel().z;
          if (Math.abs(v) * arm < travelLimit * Hz) continue;
          const q = body.rotation(),
            theta = 2 * Math.atan2(q.z, q.w);
          const remaining = v < 0 ? theta - limits[0] : limits[1] - theta;
          if (remaining * Hz > Math.abs(v) + 0.12) continue;
          steps = Math.max(
            steps,
            Math.min(subdivisions, 2 ** Math.ceil(Math.log2((Math.abs(v) * arm) / (travelLimit * Hz)))),
          );
          transferred = steps;
        }
        w.timestep = 1 / (steps * Hz);
      }
      // Predict the next endpoint along the cord, then project out the
      // integration error after solving this step's impacts on the pan.
      const top = rest.y + pulley.y;
      gate.setNextKinematicTranslation({
        x: rest.x,
        y: top - pan.translation().y - pan.linvel().y * w.timestep,
        z: rest.z,
      });
      // At a fast elastic impact, solving at a *positive* separation
      // can consume the rebound. Narrow the predictive skin only for
      // the single approach step that would otherwise trigger early.
      // Leave loaded, resting contacts and continuous detection in place.
      let skin = prediction;
      for (const [a, b] of elastic) {
        // The manifold used in the next solve is built at the end of
        // this one. Estimate the *next* gap, including an acceleration
        // and Float32 margin, before deciding whether to shrink the skin.
        const hit = a.contactCollider(b, 0.58);
        if (!hit || hit.distance <= 0) continue;
        const closing = incoming(a.parent(), hit.point1, hit.normal1) - incoming(b.parent(), hit.point2, hit.normal1);
        if (closing < 9) continue;
        const margin = G * w.timestep * w.timestep + 0.00002;
        const next = hit.distance - closing * w.timestep;
        if (next >= -margin && next <= skin + margin) skin = Math.max(0, next - margin);
      }
      w.integrationParameters.predictionDistance = skin;
      w.step(queue);
      gate.setTranslation({ x: rest.x, y: top - pan.translation().y, z: rest.z }, false);
      queue.drainCollisionEvents((x, y, began) => {
        if (!began) return;
        const a = ids.get(x)!,
          b = ids.get(y)!;
        if (a === b) return;
        const first = w.getCollider(x),
          second = w.getCollider(y);
        let speed = 0,
          point: XYZ | null = null;
        w.contactPair(first, second, manifold => {
          const n = manifold.normal();
          for (let j = 0; j < manifold.numSolverContacts(); j++) {
            const p = manifold.solverContactPoint(j);
            const normalSpeed = Math.abs(incoming(first.parent(), p, n) - incoming(second.parent(), p, n));
            if (normalSpeed > speed) {
              speed = normalSpeed;
              point = [p.x, p.y, p.z];
            }
          }
        });
        if ((a === 'pan' || b === 'pan') && (first.parent()?.isFixed() || second.parent()?.isFixed()))
          transferred = Math.max(transferred, steps);
        hits.push([(i + 1 / steps) / Hz, a, b, speed, point]);
      });
    }
  } finally {
    queue.free();
    w.free();
  }
  return hits;
}
