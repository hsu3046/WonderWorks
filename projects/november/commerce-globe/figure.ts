// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import model from './skater.glb?url';
import { fabric } from './finish';
import type { Rider } from './physics';
import { mix, type Above, type Footing, type stance } from './stance';

type Stance = ReturnType<ReturnType<typeof stance>>;
const { clamp, smoothstep } = T.MathUtils;
/** From the wrist to the skin of the palm. */
const palmDepth = 0.046;
const X = new T.Vector3(1, 0, 0),
  Y = new T.Vector3(0, 1, 0),
  Z = new T.Vector3(0, 0, 1);

/** A damped spring for the cloth and cords that trail the body. */
class Spring {
  value = 0;
  private speed = 0;
  constructor(
    private readonly hertz: number,
    private readonly damping: number,
  ) {}
  step(target: number, dt: number) {
    const w = this.hertz * 2 * Math.PI;
    const n = Math.ceil(dt * 120);
    for (let i = 0; i < n; i++) {
      this.speed += ((target - this.value) * w * w - 2 * this.damping * w * this.speed) * (dt / n);
      this.value += this.speed * (dt / n);
    }
    return this.value;
  }
  reset(value = 0) {
    this.value = value;
    this.speed = 0;
  }
}

/** Loads the skinned rider. Every bone rests unrotated, directly under the figure. */
export async function loadFigure() {
  const { scene: figure } = await new GLTFLoader().loadAsync(model).catch((cause: unknown) => {
    throw new Error('The skater could not be loaded. Reload the page to try again.', { cause });
  });
  const bones = new Map<string, T.Object3D>();
  const rest = new Map<string, T.Vector3>();
  let lids: T.Object3D | undefined;
  figure.traverse((o) => {
    if (o instanceof T.Bone) {
      bones.set(o.name, o);
      rest.set(o.name, o.position.clone());
    } else if (o instanceof T.SkinnedMesh) {
      o.frustumCulled = false;
      if (o.name === 'lids') lids = o;
      else {
        o.castShadow = o.receiveShadow = true;
        if (o.material instanceof T.MeshStandardMaterial) o.material = fabric(o.material);
      }
    }
  });
  const bone = (name: string) => bones.get(name)!;
  const origin = (name: string) => rest.get(name)!;
  /** Carry a joint along with the bone it hangs from. */
  function attach(name: string, parent: string) {
    const { position, quaternion } = bone(parent);
    return bone(name)
      .position.subVectors(origin(name), origin(parent))
      .applyQuaternion(quaternion)
      .add(position);
  }

  const basis = new T.Matrix4(),
    side = new T.Vector3(),
    front = new T.Vector3(),
    up = new T.Vector3();
  /** Orientation of a limb that points along `down` and flexes toward `toward`. */
  function frame(out: T.Quaternion, down: T.Vector3, toward: T.Vector3) {
    up.copy(down).negate().normalize();
    front.copy(toward).addScaledVector(up, -up.dot(toward)).normalize();
    side.crossVectors(up, front);
    return out.setFromRotationMatrix(basis.makeBasis(side, up, front));
  }
  /** Orientation of a hand with its fingers along `ahead` and its back along `back`. */
  function palm(out: T.Quaternion, ahead: T.Vector3, back: T.Vector3) {
    up.copy(back).normalize();
    front.copy(ahead).addScaledVector(up, -up.dot(ahead)).normalize();
    side.crossVectors(up, front);
    return out.setFromRotationMatrix(basis.makeBasis(side, up, front));
  }
  const between = (from: string, to: string) => origin(to).clone().sub(origin(from));
  const legs = (['L', 'R'] as const).map((s) => {
    const thigh = between(`thigh${s}`, `shin${s}`),
      shin = between(`shin${s}`, `foot${s}`);
    return {
      s,
      thigh: thigh.length(),
      shin: shin.length(),
      thighRest: frame(new T.Quaternion(), thigh, Z).invert(),
      shinRest: frame(new T.Quaternion(), shin, Z).invert(),
    };
  });
  const arms = (['R', 'L'] as const).map((s) => ({
    s,
    sign: s === 'L' ? 1 : -1,
    upper: between(`arm${s}`, `fore${s}`).normalize(),
    fore: between(`fore${s}`, `hand${s}`).normalize(),
    long: between(`arm${s}`, `fore${s}`).length(),
    rest: between(`fore${s}`, `hand${s}`).length(),
    /** The palm looks down and in on the model, with the fingers away from the wrist. */
    flat: palm(new T.Quaternion(), between(`hand${s}`, `fing${s}`), new T.Vector3(s === 'L' ? 0.66 : -0.66, 0.75, 0)).invert(),
  }));

  const euler = new T.Euler(),
    waist = new T.Quaternion(),
    chest = new T.Quaternion(),
    turn = new T.Quaternion(),
    swing = new T.Quaternion(),
    lift = new T.Quaternion(),
    still = new T.Quaternion();
  const ankle = new T.Vector3(),
    toe = new T.Vector3(),
    axis = new T.Vector3(),
    bend = new T.Vector3(),
    knee = new T.Vector3(),
    aim = new T.Vector3(),
    was = new T.Vector3(),
    pace = new T.Vector3(),
    last = new T.Vector3(),
    pull = new T.Vector3(),
    drift = new T.Vector3();
  const cords = [new Spring(1.9, 0.42), new Spring(1.5, 0.38)],
    sway = [new Spring(1.7, 0.42), new Spring(1.35, 0.38)],
    hood = new Spring(3.1, 0.24),
    hem = [new Spring(3.4, 0.3), new Spring(2.8, 0.26), new Spring(2.8, 0.26)];
  let blink = 0,
    coil = 0;
  const edge = new T.Vector3(),
    straight = new T.Quaternion();
  /** The point on the board that a grab holds, and the hand that takes it. */
  function holds(b: Rider, deck: Footing) {
    const { lead } = b;
    if (b.grab === 'nose' || b.grab === 'tail') edge.set(0, 0.052, (b.grab === 'nose' ? lead : -lead) * 0.5);
    else edge.set(b.grab === 'melon' ? -0.15 : 0.15, 0.004, b.grab === 'mute' ? lead * 0.07 : b.grab === 'melon' ? lead * 0.03 : 0);
    edge.y += deck.sole;
    edge.applyQuaternion(deck.quaternion).add(deck.position);
    return (b.grab === 'indy' || b.grab === 'tail') === lead > 0 ? 'L' : 'R';
  }

  function pose(b: Rider, s: Stance, body: T.Object3D, deck: Footing, above: Above, plunge: number, dt: number, reset: boolean) {
    const { hips, lean, crouch, tuck, stroke, push, switched, fall } = s;
    // Riding switch is the mirror image: the same bend, with the other shoulder ahead.
    const way = 1 - 2 * switched;
    const mirror = (yaw: number) => mix(yaw, Math.PI - yaw, switched);
    const reach = b.reach * b.reach * (3 - 2 * b.reach);
    // A hand only finds the board when the chest comes down to it.
    const [fold, twist, dip] =
      b.grab === 'melon' ? [0.2, -0.35, -0.42] : b.grab === 'nose' ? [0.3, -0.5, -0.3] : b.grab === 'tail' ? [0.3, 0.75, 0.25] : [0.42, b.grab === 'mute' ? -0.12 : 0.3, 0];
    // Counter the deck tilt at the waist while the shoulders open toward
    // the line of travel. Keep the gaze steady through a carve or landing.
    const cos = Math.cos(b.spin),
      sin = Math.sin(b.spin);
    const pitch = b.pitch * cos - b.bank * sin,
      bank = b.pitch * sin + b.bank * cos;
    const shake = s.flail * Math.sin(s.time * 13);
    // Someone who has fallen lies along the slope.
    const upright = 1 - 0.75 * fall;
    waist.setFromEuler(euler.set(-pitch * 0.76 * upright, 0, -bank * 0.82 * upright - lean * 0.16 + 0.12 * shake, 'ZXY'));
    // The shoulders lead a spin and the legs follow.
    coil += (clamp(b.twirl * 0.05, -0.42, 0.42) - coil) * (reset ? 1 : 1 - Math.exp(-16 * dt));
    const open = mirror(mix(0.82 + lean * 0.16 - push * 0.54 + stroke * 0.12 + reach * twist, 0.25, fall)) + coil;
    chest
      .setFromEuler(
        euler.set(
          mix(0.13 + crouch * 0.93 + push * 0.13 + reach * fold, -0.5, fall),
          open,
          way * (-0.065 - 0.17 * push + reach * dip),
          'YXZ',
        ),
      )
      .premultiply(waist);
    const pelvis = bone('pelvis'),
      spine = bone('spine'),
      neck = bone('neck'),
      head = bone('head');
    // The pelvis faces between the shoulders and the feet, and tips into a squat.
    const facing = 0.5 * open + 0.25 * (s.legs[0]!.yaw + s.legs[1]!.yaw);
    pelvis.quaternion
      .setFromEuler(euler.set(mix(0.03 + crouch * 0.95, -0.75, fall), facing, -0.05 * push * way, 'YXZ'))
      .premultiply(waist);
    pelvis.position.copy(hips);

    // Lower the hips until both legs can reach, then bend the knees over the toes.
    let drop = 0;
    for (let i = 0; i < 2; i++) {
      const { s: l, thigh, shin } = legs[i]!;
      const { foot, yaw, tilt } = s.legs[i]!;
      const hip = attach(`thigh${l}`, 'pelvis');
      toe.set(Math.sin(yaw), 0, Math.cos(yaw)).applyQuaternion(tilt);
      const place = bone(`foot${l}`).position.copy(foot).addScaledVector(toe, -0.04);
      place.y -= 0.006;
      const reach = thigh + shin - 0.004;
      const flat = (hip.x - place.x) ** 2 + (hip.z - place.z) ** 2;
      drop = Math.max(drop, hip.y - place.y - Math.sqrt(Math.max(0, reach * reach - flat)));
    }
    pelvis.position.y -= drop;
    for (let i = 0; i < 2; i++) {
      const leg = legs[i]!,
        l = leg.s;
      const { foot, yaw, flex, tilt, side: rear } = s.legs[i]!;
      const hip = attach(`thigh${l}`, 'pelvis'),
        shoe = bone(`foot${l}`);
      ankle.copy(shoe.position);
      axis.subVectors(ankle, hip);
      const d = Math.min(axis.length(), leg.thigh + leg.shin - 0.0005);
      axis.normalize();
      const along = (d * d + leg.thigh ** 2 - leg.shin ** 2) / (2 * d);
      bend.set(Math.sin(yaw), 2.4 * fall, Math.cos(yaw) + rear * 0.27);
      bend.addScaledVector(axis, -axis.dot(bend)).normalize();
      knee
        .copy(hip)
        .addScaledVector(axis, along)
        .addScaledVector(bend, Math.sqrt(Math.max(0, leg.thigh ** 2 - along ** 2)));
      const thigh = bone(`thigh${l}`),
        shin = bone(`shin${l}`);
      frame(thigh.quaternion, aim.subVectors(knee, hip), bend).multiply(leg.thighRest);
      frame(shin.quaternion, aim.subVectors(ankle, knee), bend).multiply(leg.shinRest);
      shin.position.copy(knee);
      // The rear heel peels off the pavement at the end of each stroke.
      const airborne = smoothstep(foot.y, 0.115, 0.2) * smoothstep(foot.x, 0, 0.14);
      shoe.quaternion
        .setFromEuler(euler.set(flex + 0.6 * Math.max(0, -stroke) * airborne, yaw, 0, 'YXZ'))
        .premultiply(tilt);
      const hipHalf = bone(`hipH${l}`),
        kneeHalf = bone(`kneeH${l}`);
      hipHalf.position.copy(hip);
      hipHalf.quaternion.slerpQuaternions(pelvis.quaternion, thigh.quaternion, 0.5);
      kneeHalf.position.copy(knee);
      kneeHalf.quaternion.slerpQuaternions(thigh.quaternion, shin.quaternion, 0.5);
    }

    attach('spine', 'pelvis');
    spine.quaternion.slerpQuaternions(pelvis.quaternion, chest, 0.5);
    attach('chest', 'spine');
    bone('chest').quaternion.copy(chest);
    // Look along the line of travel, into the turn, and down at the landing.
    head.quaternion
      .setFromEuler(
        euler.set(
          mix(-0.095 - 0.66 * crouch + 0.16 * tuck + 0.3 * s.clear - 0.3 * reach, 0.35, fall),
          mirror(lean * 0.44) - open,
          way * (0.08 + lean * 0.09),
          'YXZ',
        ),
      )
      .premultiply(chest);
    attach('neck', 'chest');
    neck.quaternion.slerpQuaternions(chest, head.quaternion, 0.5);
    attach('head', 'neck');

    const balance = Math.max(plunge, tuck, s.balance, Math.abs(lean) * 0.58);
    const grip = b.reach ? holds(b, deck) : '';
    for (const { s: l, sign, upper, fore, long, rest: short, flat } of arms) {
      // The trailing hand needs more room beside the hip, and both open out on a slope.
      const trail = sign * way;
      const raise =
        0.545 + 0.075 * trail + 0.26 * Math.abs(b.pitch) + plunge * 0.79 + balance * 0.69 + 0.55 * crouch +
        // The free arm swings up against the grab.
        (grip && grip !== l ? 0.55 * reach : 0) +
        s.flail * (0.45 + 0.5 * Math.sin(s.time * 15 + sign * 1.3));
      turn.setFromEuler(
        euler.set(
          mix(0.25 - trail * 0.19 + trail * stroke * 0.52 + 0.2 * crouch + 0.27 * tuck, 0.95, fall),
          0,
          sign * mix(raise, 0.5, fall) + lean * 0.23,
          'ZXY',
        ),
      );
      // Swing each bone the shortest way, which leaves no twist in the sleeve.
      swing.setFromUnitVectors(upper, aim.copy(Y).negate().applyQuaternion(turn));
      const clavicle = bone(`clav${l}`),
        arm = bone(`arm${l}`),
        elbow = bone(`fore${l}`),
        hand = bone(`hand${l}`),
        fingers = bone(`fing${l}`);
      attach(`clav${l}`, 'chest');
      clavicle.quaternion.copy(chest).multiply(lift.slerpQuaternions(still, swing, 0.24));
      attach(`arm${l}`, `clav${l}`);
      arm.quaternion.multiplyQuaternions(chest, swing);
      if (grip === l) {
        // Two bones to the edge of the board, with the elbow out to the side.
        const rest = short + 0.075;
        aim.subVectors(edge, arm.position);
        const d = clamp(aim.length(), 0.1, long + rest - 0.004);
        aim.normalize();
        const along = (d * d + long * long - rest * rest) / (2 * d);
        bend.set(sign, 0.25, -0.35).applyQuaternion(chest);
        bend.addScaledVector(aim, -aim.dot(bend)).normalize();
        knee.copy(aim).multiplyScalar(along).addScaledVector(bend, Math.sqrt(Math.max(0, long * long - along * along)));
        axis.copy(upper).applyQuaternion(chest);
        straight.setFromUnitVectors(axis, knee.normalize()).multiply(chest);
        arm.quaternion.slerp(straight, reach);
      }
      attach(`fore${l}`, `arm${l}`);
      swing.setFromEuler(
        euler.set(
          mix(-0.56 - 0.46 * push - 0.38 * crouch - 0.32 * tuck + trail * 0.18 * stroke, -0.12, fall),
          0,
          sign * (0.11 + balance * 0.12),
        ),
      );
      aim.copy(Y).negate().applyQuaternion(swing).applyQuaternion(turn).applyQuaternion(chest);
      swing.setFromUnitVectors(axis.copy(fore).applyQuaternion(arm.quaternion), aim);
      elbow.quaternion.multiplyQuaternions(swing, arm.quaternion);
      if (grip === l) {
        aim.subVectors(edge, elbow.position).normalize();
        axis.copy(fore).applyQuaternion(arm.quaternion);
        straight.setFromUnitVectors(axis, aim).multiply(arm.quaternion);
        elbow.quaternion.slerp(straight, reach);
      }
      attach(`hand${l}`, `fore${l}`);
      // Hands break a fall. They press on the ground that is there, and never go through it.
      const gap = grip === l ? Infinity : above(hand.position);
      const pressed = fall * (1 - smoothstep(gap, 0.4, 0.7));
      const wrist = mix(Math.max(gap, palmDepth), palmDepth, pressed);
      if (Number.isFinite(gap) && Math.abs(wrist - gap) > 1e-5) {
        aim.copy(hand.position).addScaledVector(Y, wrist - gap).sub(arm.position);
        const d = clamp(aim.length(), 0.1, long + short - 0.004);
        aim.normalize();
        // Keep the elbow on the side where it is.
        bend.subVectors(elbow.position, arm.position);
        bend.addScaledVector(aim, -aim.dot(bend));
        if (bend.lengthSq() < 1e-6) bend.set(sign, 0, -1).addScaledVector(aim, -aim.x * sign + aim.z);
        bend.normalize();
        const along = (d * d + long * long - short * short) / (2 * d);
        knee.copy(aim).multiplyScalar(along).addScaledVector(bend, Math.sqrt(Math.max(0, long * long - along * along)));
        aim.multiplyScalar(d).add(arm.position);
        axis.copy(upper).applyQuaternion(arm.quaternion);
        arm.quaternion.premultiply(straight.setFromUnitVectors(axis, knee.normalize()));
        attach(`fore${l}`, `arm${l}`);
        axis.copy(fore).applyQuaternion(elbow.quaternion);
        elbow.quaternion.premultiply(straight.setFromUnitVectors(axis, aim.sub(elbow.position).normalize()));
        attach(`hand${l}`, `fore${l}`);
      }
      const folded = bone(`shouH${l}`),
        half = bone(`elbowH${l}`);
      folded.position.copy(arm.position);
      folded.quaternion.slerpQuaternions(clavicle.quaternion, arm.quaternion, 0.5);
      half.position.copy(elbow.position);
      half.quaternion.slerpQuaternions(arm.quaternion, elbow.quaternion, 0.5);
      hand.quaternion
        .copy(elbow.quaternion)
        .multiply(turn.setFromEuler(euler.set(0.1 + 0.1 * tuck, 0, sign * (0.16 * balance - 0.12))));
      // The palm lies flat with the fingers away from the body.
      const spread = Number.isFinite(gap) ? 1 - smoothstep(wrist, palmDepth + 0.02, palmDepth + 0.16) : 0;
      if (spread) {
        aim.subVectors(hand.position, arm.position).setY(0);
        aim.x += sign * 0.12;
        aim.setLength(0.11);
        // The fingertips follow the ground, which may rise behind the wrist.
        const tip = above(axis.copy(hand.position).add(aim));
        if (Number.isFinite(tip)) aim.y = clamp(wrist - tip, -0.09, 0.2);
        aim.normalize();
        hand.quaternion.slerp(palm(straight, aim, axis.copy(Y).addScaledVector(aim, -aim.y)).multiply(flat), spread);
      }
      attach(`fing${l}`, `hand${l}`);
      const curl = (0.42 - 0.3 * balance) * (1 - spread) + (grip === l ? 0.95 * reach : 0);
      fingers.quaternion.copy(hand.quaternion).multiply(turn.setFromAxisAngle(Z, -sign * curl));
    }

    // Everything that hangs feels gravity and the acceleration of the body.
    // A respawn is not a movement, and a paused frame changes nothing.
    if (reset || was.distanceTo(body.position) > Math.max(1, 60 * dt)) {
      last.set(0, 0, 0);
      pace.set(0, 0, 0);
    } else if (dt > 0) {
      drift.subVectors(body.position, was).divideScalar(dt);
      pull.subVectors(drift, last).divideScalar(dt).clampLength(0, 55);
      pace.lerp(pull, 1 - Math.exp(-28 * dt));
      last.copy(drift);
    }
    was.copy(body.position);
    turn.multiplyQuaternions(body.quaternion, chest).invert();
    drift.copy(pace).applyQuaternion(turn);
    pull.set(0, -9.8, 0).addScaledVector(pace, -0.16).applyQuaternion(turn);
    const settle = reset ? 0 : Math.min(dt, 1 / 20);
    const ahead = clamp(Math.atan2(pull.z, Math.max(5, -pull.y)), 0, 0.5),
      across = clamp(Math.atan2(pull.x, Math.max(5, -pull.y)), -0.2, 0.2);
    if (reset) {
      for (const spring of cords) spring.reset(ahead);
      for (const spring of [...sway, hood, ...hem]) spring.reset();
    }
    const near = Math.max(0, cords[0]!.step(ahead, settle)),
      far = Math.max(0, cords[1]!.step(ahead * 1.1, settle));
    const nearSway = sway[0]!.step(across, settle),
      farSway = sway[1]!.step(across * 1.1, settle);
    for (const l of ['L', 'R']) {
      attach(`cord${l}`, 'chest');
      bone(`cord${l}`).quaternion.setFromEuler(euler.set(-near, 0, nearSway, 'ZXY')).premultiply(chest);
      attach(`cordb${l}`, `cord${l}`);
      bone(`cordb${l}`).quaternion.setFromEuler(euler.set(-far, 0, farSway, 'ZXY')).premultiply(chest);
    }
    attach('hood', 'chest');
    bone('hood')
      .quaternion.copy(chest)
      .multiply(turn.setFromAxisAngle(X, hood.step(clamp(-drift.y * 0.011, -0.2, 0.16), settle)));
    const skirt = bone('hem');
    attach('hem', 'pelvis');
    skirt.quaternion.slerpQuaternions(pelvis.quaternion, spine.quaternion, 0.5);
    drift.set(
      hem[1]!.step(clamp(-drift.x * 0.0011, -0.016, 0.016), settle),
      hem[0]!.step(clamp(-drift.y * 0.0009, -0.014, 0.02), settle),
      hem[2]!.step(clamp(-drift.z * 0.0011, -0.016, 0.016), settle),
    );
    skirt.position.add(drift.applyQuaternion(chest));

    // Blink every few seconds, and once on a hard landing.
    blink = reset ? 1.4 : blink - dt;
    if (blink < -0.13) blink = 2.1 + 2.7 * Math.abs(Math.sin(was.x * 12.9 + was.z * 78.2));
    if (b.impact > 0.8 && blink > 0.4) blink = 0;
    if (lids) lids.visible = blink < 0;
  }
  return { figure, pose };
}
export type Figure = Awaited<ReturnType<typeof loadFigure>>;
