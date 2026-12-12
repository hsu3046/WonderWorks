// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { box, material, mesh, oval, point, rod } from '../shared/studio';
import { immersion, parkHeight, type Rider, type Inputs } from './physics';

import { stance } from './stance';

export function skater(scene: T.Scene) {
  const body = new T.Group();
  const deckRig = new T.Group();
  scene.add(deckRig);
  body.rotation.order = 'YXZ';
  scene.add(body);
  const rubber = material('#161e35'),
    denim = material('#2e4190'),
    blue = material('#2356c6'),
    skin = material('#a56643'),
    cream = material('#fff0da'),
    coral = material('#f46039'),
    chrome = material('#93a4ba', 0.32, 0.48);
  const deck = new T.BoxGeometry(0.42, 0.054, 1.12, 4, 1, 16);
  const vertices = deck.attributes.position!;
  for (let i = 0; i < vertices.count; i++) {
    const z = vertices.getZ(i),
      end = Math.max(0, (Math.abs(z) - 0.37) / 0.19);
    vertices.setY(i, vertices.getY(i) + 0.102 * end * end + 0.22 * vertices.getX(i) ** 2);
    vertices.setX(i, vertices.getX(i) * (1 - 0.32 * end ** 4));
  }
  deck.computeVertexNormals();
  mesh(deckRig, deck, coral, 0, 0.174, 0);
  mesh(deckRig, deck, rubber, 0, 0.193, 0).scale.set(0.985, 0.66, 0.99);
  const wheels: T.Group[] = [];
  const wheel = new T.CylinderGeometry(0.087, 0.087, 0.071, 16).rotateZ(Math.PI / 2);
  for (const s of [-1, 1]) {
    rod(deckRig, chrome, point(-0.212, 0.089, s * 0.34), point(0.212, 0.089, s * 0.34), 0.028);
    box(deckRig, chrome, 0, 0.135, s * 0.34, 0.092, 0.098, 0.09);
    for (const d of [-1, 1]) {
      const pivot = new T.Group();
      pivot.position.set(d * 0.19, 0.087, s * 0.34);
      deckRig.add(pivot);
      wheels.push(pivot);
      mesh(pivot, wheel, cream);
      oval(pivot, rubber, 0.036 * d, 0, 0, 0.009, 0.04, 0.04);
      oval(pivot, coral, 0.037 * d, 0.055, 0, 0.008, 0.017, 0.016);
    }
  }
  const animateStance = stance();
  const waist = new T.Group(),
    torso = new T.Group(),
    head = new T.Group();
  body.add(waist);
  waist.add(torso);
  torso.add(head);
  oval(waist, denim, 0, 0, 0, 0.14, 0.114, 0.19);
  oval(torso, blue, 0, 0.195, 0, 0.223, 0.312, 0.165);
  oval(torso, blue, 0, 0.345, 0, 0.254, 0.142, 0.154);
  oval(torso, blue, 0, 0.433, -0.087, 0.193, 0.093, 0.137);
  oval(torso, skin, 0, 0.477, 0, 0.084, 0.102, 0.081);
  head.position.set(0, 0.504, 0.022);
  oval(head, skin, 0, 0.112, 0.021, 0.144, 0.178, 0.15);
  oval(head, rubber, 0, 0.196, 0, 0.169, 0.15, 0.171);
  oval(head, blue, 0, 0.204, 0.143, 0.14, 0.023, 0.106);
  for (const s of [-1, 1]) {
    oval(head, coral, s * 0.152, 0.121, 0, 0.036, 0.076, 0.064);
    oval(head, rubber, s * 0.06, 0.117, 0.16, 0.014, 0.02, 0.014);
  }
  const up = point(0, 1, 0),
    axis = point(0, 0, 0);
  function connect(part: T.Mesh, from: T.Vector3, to: T.Vector3) {
    axis.subVectors(to, from);
    part.position.lerpVectors(from, to, 0.5);
    part.scale.y = axis.length();
    part.quaternion.setFromUnitVectors(up, axis.normalize());
  }
  const limbs = [-1, 1].map((s) => {
    const shoe = new T.Group();
    body.add(shoe);
    box(shoe, cream, 0, -0.076, 0.038, 0.152, 0.042, 0.276);
    box(shoe, rubber, 0, -0.022, 0.04, 0.152, 0.093, 0.275);
    box(shoe, coral, 0, -0.01, 0.108, 0.155, 0.042, 0.04);
    const shoulder = new T.Group(),
      elbow = new T.Group(),
      wrist = new T.Group();
    torso.add(shoulder);
    shoulder.position.set(0.203 * s, 0.352, 0);
    shoulder.add(elbow);
    elbow.position.y = -0.284;
    elbow.add(wrist);
    wrist.position.y = -0.254;
    oval(shoulder, blue, 0, 0, 0, 0.096, 0.1, 0.094);
    mesh(shoulder, new T.CylinderGeometry(0.096, 0.08, 0.282, 12), blue, 0, -0.14, 0);
    oval(elbow, blue, 0, 0, 0, 0.08, 0.079, 0.08);
    mesh(elbow, new T.CylinderGeometry(0.077, 0.061, 0.163, 12), blue, 0, -0.08, 0);
    mesh(elbow, new T.CylinderGeometry(0.056, 0.047, 0.099, 12), skin, 0, -0.205, 0);
    oval(wrist, rubber, 0, -0.039, 0.009, 0.055, 0.078, 0.064);
    const thigh = mesh(body, new T.CylinderGeometry(0.106, 0.094, 1, 10), denim);
    const calf = mesh(body, new T.CylinderGeometry(0.094, 0.079, 1, 10), denim);
    const joint = oval(body, denim, 0, 0, 0, 0.099, 0.105, 0.099);
    return { shoe, s, thigh, calf, joint, shoulder, elbow, wrist };
  });
  for (const rig of [body, deckRig])
    rig.traverse((o) => {
      if (o instanceof T.Mesh && !o.material.transparent) o.castShadow = true;
    });
  const rear = [point(0, 0, 0), point(0, 0, 0)];
  const wheelPosition = point(0, 0, 0);
  return (b: Rider, time: number, dt: number, input: Inputs) => {
    body.position.set(b.x, b.y + 0.024, b.z);
    body.rotation.set(b.pitch, b.facing, b.bank, 'YXZ');
    // Solve the contact offset at the wheels, including cross-slope banking.
    let rise = 0;
    for (const w of wheels) {
      w.rotation.x = b.roll;
      if (!b.grounded || b.grinding) continue;
      wheelPosition.copy(w.position).applyQuaternion(body.quaternion).add(body.position);
      const floor = parkHeight(wheelPosition.x, wheelPosition.z);
      rise = Math.max(rise, floor + 0.13 - wheelPosition.y);
    }
    body.position.y += rise;
    deckRig.position.copy(body.position);
    deckRig.rotation.copy(body.rotation);
    let plunge = 0;
    if (b.splash > 0) {
      const { age, drift, depth } = immersion(b);
      plunge = T.MathUtils.smoothstep(age, 0, 0.32);
      body.position.x += b.entryX * drift;
      body.position.z += b.entryZ * drift;
      body.position.y -= depth;
      body.rotation.x += plunge * 0.52;
      body.rotation.z -= plunge * 0.18;
      // The light deck dives under the surface, then bobs up behind the rider.
      const drag = (1 - Math.exp(-age * 12)) / 12;
      deckRig.position.x += b.entryX * drag;
      deckRig.position.z += b.entryZ * drag;
      deckRig.position.y -= 0.21 * (1 - Math.exp(-age * 17)) + 0.35 * Math.sin(age * 10) * Math.exp(-age * 4);
      deckRig.rotation.x = b.pitch * Math.exp(-age * 6) - 0.33 * Math.sin(age * 12) * Math.exp(-age * 3);
      deckRig.rotation.y += age * 0.87;
      deckRig.rotation.z += Math.sin(age * 15) * 0.43 * Math.exp(-age * 2);
    }
    for (let i = 0; i < 2; i++)
      rear[i]!.copy(wheels[i]!.position).applyQuaternion(body.quaternion).add(body.position);
    const { hips, legs, lean, crouch, tuck, stroke, push } = animateStance(b, input, dt, time === 0);
    waist.position.copy(hips);
    // Counter the deck tilt at the waist while the shoulders open toward
    // the line of travel. Keep the gaze steady through a carve or landing.
    waist.rotation.set(-b.pitch * 0.76, 0, -b.bank * 0.82 - lean * 0.16, 'ZXY');
    torso.rotation.set(
      0.13 + crouch * 0.93 + push * 0.13,
      0.82 + lean * 0.16 - push * 0.54 + stroke * 0.12,
      -0.065 - 0.17 * push,
      'YXZ',
    );
    head.rotation.set(-0.095 - 0.66 * crouch, -torso.rotation.y + lean * 0.36, 0.08 + lean * 0.09, 'YXZ');
    const balance = Math.max(plunge, tuck, b.grinding ? 1 : 0, Math.abs(lean) * 0.58);
    for (let i = 0; i < limbs.length; i++) {
      const { shoe, s, thigh, calf, joint, shoulder, elbow, wrist } = limbs[i]!;
      const { hip, knee, foot, yaw } = legs[i]!;
      shoe.position.copy(foot);
      shoe.rotation.y = yaw;
      joint.position.copy(knee);
      connect(thigh, hip, knee);
      connect(calf, knee, foot);
      shoulder.rotation.set(
        0.25 - s * 0.19 + s * stroke * 0.52 + 0.2 * crouch + 0.27 * tuck,
        0,
        s * (0.39 + plunge * 0.83 + balance * 0.77 + 0.55 * crouch) + lean * 0.23,
        'ZXY',
      );
      elbow.rotation.set(
        -0.56 - 0.46 * push - 0.38 * crouch - 0.32 * tuck + s * 0.18 * stroke,
        0,
        s * (0.11 + balance * 0.12),
      );
      wrist.rotation.set(0.12 + 0.14 * tuck, 0, -s * 0.2);
    }
    return rear;
  };
}
