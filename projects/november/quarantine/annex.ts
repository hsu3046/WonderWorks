// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// What lies around the corridor: a room behind every doorway, and a hall behind the wide gate
// at each end. Nobody walks in there but those who come out.
import * as T from 'three';
import { box, random, tex } from '../shared/studio';
import { DOOR, doors, END, GATE, HALL, panels, ROOM, roomAt, solid } from './ward.ts';

const CEILING = 3.8,
  /** The rooms are lower than the corridor. */
  LOW = 3.1;

/** Builds it all and returns the pieces of the long wall between the doorways, from end to end. */
export function annex(scene: T.Scene, { wall, slab, tiles, metal, enamel, cloth }: Record<'wall' | 'slab' | 'tiles' | 'metal' | 'enamel' | 'cloth', T.Material>): T.Mesh[] {
  const rng = random(907);
  const middle = (a: number, b: number) => (a + b) / 2;

  // The long wall, what is above its doorways, and their steel frames.
  const long = panels.map(({ x0, x1, z0, z1 }) => box(scene, wall, middle(x0, x1), CEILING / 2 - 0.02, middle(z0, z1), x1 - x0, CEILING - 0.04, z1 - z0));
  for (const door of doors) {
    box(scene, wall, 2.6, middle(DOOR.height, CEILING), door, 0.2, CEILING - DOOR.height, DOOR.half * 2);
    for (const s of [-1, 1]) box(scene, metal, 2.6, DOOR.height / 2, door + s * (DOOR.half - 0.02), 0.27, DOOR.height, 0.06);
    box(scene, metal, 2.6, DOOR.height - 0.03, door, 0.27, 0.07, DOOR.half * 2);
  }

  // The rooms. The first and the last wall belong to the ends of the corridor.
  const first = roomAt(doors[0]!).z0 - 0.1,
    last = roomAt(doors.at(-1)!).z1 + 0.14,
    length = last - first,
    centre = middle(first, last);
  box(scene, tiles, 4.5, -0.13, centre, 3.6, 0.26, length);
  box(scene, slab, 4.5, LOW + 0.05, centre, 3.6, 0.1, length);
  box(scene, wall, ROOM + 0.08, LOW / 2, centre, 0.16, LOW, length);
  for (const { x0, x1, z0, z1 } of solid.slice(panels.length, panels.length + doors.length))
    box(scene, wall, middle(x0, x1), LOW / 2, middle(z0, z1), x1 - x0, LOW, z1 - z0);
  // A dim pane high in the back wall, so that whoever stands in the room stands against some light.
  const pane = new T.MeshBasicMaterial({ color: new T.Color(0.3, 0.33, 0.31) });
  pane.userData.sound = 'glass';
  doors.forEach((door, i) => {
    if (i % 3 !== 1) {
      box(scene, pane, ROOM - 0.02, 2.12, door, 0.06, 0.72, 1.7);
      for (const s of [-1, 0, 1]) box(scene, metal, ROOM - 0.05, 2.12, door + s * 0.84, 0.08, 0.8, 0.05);
      for (const s of [-1, 1]) box(scene, metal, ROOM - 0.05, 2.12 + s * 0.38, door, 0.08, 0.05, 1.74);
    }
    // A bed along the back wall, or what is left of one.
    if (door < doors[0]! + 1) return;
    const z = door + (rng() - 0.5) * 0.9,
      turn = (rng() - 0.5) * 0.2,
      bed = new T.Group();
    const piece = (mat: T.Material, x: number, y: number, along: number, w: number, h: number, d: number) => box(bed, mat, x, y, along, w, h, d);
    for (const s of [-1, 1]) {
      piece(metal, s * 0.42, 0.46, 0, 0.04, 0.06, 1.95);
      piece(metal, 0, s < 0 ? 0.86 : 0.7, s * 0.98, 0.86, 0.04, 0.04);
      for (const x of [-0.42, 0.42]) piece(metal, x, s < 0 ? 0.44 : 0.36, s * 0.98, 0.045, s < 0 ? 0.88 : 0.72, 0.045);
    }
    if (i % 4 !== 2) piece(cloth, 0, 0.56, 0.02, 0.8, 0.14, 1.86);
    else for (let k = -4; k <= 4; k++) piece(metal, 0, 0.47, k * 0.2, 0.82, 0.02, 0.03);
    bed.position.set(ROOM - 0.62, 0, z);
    bed.rotation.y = turn;
    // One of them has been thrown over.
    if (i % 4 === 3) {
      bed.rotation.z = 1.38;
      bed.position.set(ROOM - 0.75, 0.44, z);
    }
    bed.updateMatrixWorld(true);
    // Everything that a bullet can meet is a child of the scene.
    for (const part of [...bed.children]) scene.attach(part);
    // A locker in the corner.
    const side = i % 2 ? 1 : -1;
    box(scene, metal, ROOM - 0.3, 0.92, middle(door, door + side * 3.3), 0.5, 1.84, 0.52).rotation.y = (rng() - 0.5) * 0.3;
  });

  // The ends of the corridor: a wall with a wide gate, both of its wings pushed open.
  const sign = tex(512, 128, (c) => {
    c.fillStyle = '#1b0503';
    c.fillRect(0, 0, 512, 128);
    c.fillStyle = '#ff5a3a';
    c.font = '700 92px Helvetica, Arial, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.letterSpacing = '14px';
    c.fillText('EXIT', 262, 70);
  });
  const lit = new T.MeshBasicMaterial({ map: sign, color: new T.Color(1.5, 1.5, 1.5) }),
    daylight = new T.MeshBasicMaterial({ color: new T.Color(1.05, 1.08, 1.02) });
  // Wired glass with the dark of the ward behind it.
  const wired = new T.MeshStandardMaterial({ color: 0x1d2524, roughness: 0.22, metalness: 0 });
  lit.userData.sound = daylight.userData.sound = wired.userData.sound = 'glass';
  for (const end of [-1, 1]) {
    const face = end * (END + 0.1),
      back = end * HALL.back,
      deep = HALL.back - END - 0.2,
      inside = end * middle(END + 0.2, HALL.back);
    for (const side of [-1, 1])
      box(scene, wall, side * middle(GATE.half, HALL.side), CEILING / 2, face, HALL.side - GATE.half, CEILING + 0.05, 0.2);
    box(scene, wall, 0, middle(GATE.height, CEILING), face, GATE.half * 2, CEILING - GATE.height + 0.05, 0.2);
    // The hall runs across behind it, with one window to the day outside.
    box(scene, tiles, 0, -0.13, inside, HALL.side * 2, 0.26, deep);
    box(scene, slab, 0, CEILING - 0.3, inside, HALL.side * 2, 0.1, deep);
    box(scene, wall, 0, CEILING / 2, back + end * 0.1, HALL.side * 2, CEILING, 0.2);
    for (const side of [-1, 1]) box(scene, wall, side * (HALL.side + 0.1), CEILING / 2, inside, 0.2, CEILING, deep);
    box(scene, daylight, -0.25, 1.95, back - end * 0.02, 1.7, 1.5, 0.06);
    for (const x of [-1.13, -0.25, 0.63]) box(scene, metal, x, 1.95, back - end * 0.06, 0.07, 1.6, 0.09);
    for (const y of [1.18, 1.95, 2.72]) box(scene, metal, -0.25, y, back - end * 0.06, 1.8, 0.07, 0.09);
    // The frame of the gate and the sign above it.
    for (const side of [-1, 1]) box(scene, metal, side * (GATE.half - 0.03), GATE.height / 2, face, 0.11, GATE.height, 0.3);
    box(scene, metal, 0, GATE.height - 0.03, face, GATE.half * 2, 0.11, 0.3);
    const board = new T.Mesh(new T.PlaneGeometry(0.92, 0.23), lit);
    board.position.set(0, GATE.height + 0.38, end * (END - 0.07));
    if (end > 0) board.rotation.y = Math.PI;
    scene.add(board);
    box(scene, metal, 0, GATE.height + 0.38, end * (END - 0.03), 1, 0.3, 0.07);
    for (const side of [-1, 1]) {
      // Each wing leans against the side wall of the corridor.
      const wing = new T.Group();
      const piece = (mat: T.Material, x: number, y: number, z: number, w: number, h: number, d: number) => box(wing, mat, x, y, z, w, h, d);
      const wide = GATE.half - 0.05,
        high = GATE.height - 0.1;
      piece(enamel, wide / 2, high / 2 + 0.02, 0, wide, high, 0.055);
      // Raised rails, a plate against kicks and a bar to push.
      for (const y of [0.16, 1.02, high - 0.1]) piece(metal, wide / 2, y, 0, wide - 0.04, y < 0.2 ? 0.3 : 0.16, 0.08);
      for (const x of [0.09, wide - 0.09]) piece(metal, x, high / 2, 0, 0.16, high - 0.06, 0.08);
      for (const z of [-0.09, 0.09]) piece(metal, wide / 2, 1.02, z, wide - 0.3, 0.05, 0.04);
      piece(wired, wide / 2, 1.95, 0, 0.5, 0.8, 0.066);
      for (const x of [-0.27, 0.27]) piece(metal, wide / 2 + x, 1.95, 0, 0.05, 0.9, 0.085);
      for (const y of [-0.43, 0.43]) piece(metal, wide / 2, 1.95 + y, 0, 0.58, 0.05, 0.085);
      for (const x of [-0.12, 0, 0.12]) piece(metal, wide / 2 + x, 1.95, 0, 0.006, 0.8, 0.07);
      for (const y of [-0.27, -0.135, 0, 0.135, 0.27]) piece(metal, wide / 2, 1.95 + y, 0, 0.5, 0.006, 0.07);
      wing.position.set(side * (GATE.half - 0.02), 0, end * (END - 0.03));
      const swing = 0.78 + (side * end > 0 ? 0.06 : -0.05);
      // From the hinge towards the player and outwards.
      wing.rotation.y = Math.atan2(end * Math.sin(swing), side * Math.cos(swing));
      wing.updateMatrixWorld(true);
      for (const part of [...wing.children]) scene.attach(part);
    }
  }
  return long;
}
