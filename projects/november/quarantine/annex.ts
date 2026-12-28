// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// What lies around the corridor: the rooms, the passages between them with a service corridor behind,
// and a hall behind the wide gate at each end.
import * as T from 'three';
import { box, tex } from '../shared/studio';
import { lockers, pieces } from './furniture.ts';
import { BACK, BEHIND, DOOR, doors, END, FLAP, GATE, HALL, halfOf, panels, partitions, ROOM, rooms, spaces, ways } from './ward.ts';

const CEILING = 3.8,
  /** The rooms are lower than the corridor. */
  LOW = 3.1;

/** Builds it all and returns the pieces of the long wall between the doorways, from end to end. */
export function annex(scene: T.Scene, { wall, slab, tiles, metal, enamel, wired }: Record<'wall' | 'slab' | 'tiles' | 'metal' | 'enamel' | 'wired', T.Material>): T.Mesh[] {
  const middle = (a: number, b: number) => (a + b) / 2;

  // The long wall, what is above its doorways, and their steel frames.
  const long = panels.map(({ x0, x1, z0, z1 }) => box(scene, wall, middle(x0, x1), CEILING / 2 - 0.02, middle(z0, z1), x1 - x0, CEILING - 0.04, z1 - z0));
  for (const door of doors) {
    const half = halfOf(door);
    box(scene, wall, 2.6, middle(DOOR.height, CEILING), door, 0.2, CEILING - DOOR.height, half * 2);
    for (const s of [-1, 1]) box(scene, metal, 2.6, DOOR.height / 2, door + s * (half - 0.02), 0.27, DOOR.height, 0.06);
    box(scene, metal, 2.6, DOOR.height - 0.03, door, 0.27, 0.07, half * 2);
  }

  // One floor and one ceiling for the rooms, the passages and the service corridor.
  const first = -END,
    last = spaces.at(-1)!.z1 + 0.14,
    length = last - first,
    centre = middle(first, last),
    wide = BACK - BEHIND;
  box(scene, tiles, middle(BEHIND, BACK), -0.13, centre, wide, 0.26, length);
  box(scene, slab, middle(BEHIND, BACK), LOW + 0.05, centre, wide, 0.1, length);
  box(scene, wall, BACK + 0.08, LOW / 2, centre, 0.16, LOW, length);
  for (const z of [first - 0.07, last + 0.07]) box(scene, wall, middle(ROOM, BACK), LOW / 2, z, BACK - ROOM + 0.3, LOW, 0.14);
  for (const { x0, x1, z0, z1 } of partitions) box(scene, wall, middle(x0, x1), LOW / 2, middle(z0, z1), x1 - x0, LOW, z1 - z0);
  // Above and around the swing doors.
  for (const door of ways) {
    box(scene, wall, ROOM + 0.08, middle(FLAP.height, LOW), door, 0.16, LOW - FLAP.height, FLAP.half * 2);
    for (const s of [-1, 1]) box(scene, metal, ROOM + 0.08, FLAP.height / 2, door + s * (FLAP.half + 0.02), 0.21, FLAP.height, 0.05);
    box(scene, metal, ROOM + 0.08, FLAP.height + 0.02, door, 0.21, 0.06, FLAP.half * 2 + 0.08);
    box(scene, metal, ROOM - 0.02, FLAP.height + 0.32, door, 0.04, 0.32, 1.12);
  }
  // Dim panes high in the back wall of the rooms, so that whoever stands there stands against some light.
  const pane = new T.MeshBasicMaterial({ color: new T.Color(0.3, 0.33, 0.31) });
  pane.userData.sound = 'glass';
  for (const { doors: own } of rooms)
    for (const door of own) {
      box(scene, pane, ROOM - 0.02, 2.12, door, 0.06, 0.72, 1.7);
      for (const s of [-1, 0, 1]) box(scene, metal, ROOM - 0.05, 2.12, door + s * 0.84, 0.08, 0.8, 0.05);
      for (const s of [-1, 1]) box(scene, metal, ROOM - 0.05, 2.12 + s * 0.38, door, 0.08, 0.05, 1.74);
    }
  // The rails of the curtains, and the lockers.
  for (const { x, z } of pieces.filter(({ kind }) => kind === 'curtain')) box(scene, metal, x - 0.1, 2.82, z, 2.3, 0.03, 0.03);
  for (const { x, z, turn } of lockers) box(scene, metal, x, 0.92, z, 0.5, 1.84, 0.52).rotation.y = turn;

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
  lit.userData.sound = daylight.userData.sound = 'glass';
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
      const across = GATE.half - 0.05,
        high = GATE.height - 0.1;
      piece(enamel, across / 2, high / 2 + 0.02, 0, across, high, 0.055);
      // Raised rails, a plate against kicks and a bar to push.
      for (const y of [0.16, 1.02, high - 0.1]) piece(metal, across / 2, y, 0, across - 0.04, y < 0.2 ? 0.3 : 0.16, 0.08);
      for (const x of [0.09, across - 0.09]) piece(metal, x, high / 2, 0, 0.16, high - 0.06, 0.08);
      for (const z of [-0.09, 0.09]) piece(metal, across / 2, 1.02, z, across - 0.3, 0.05, 0.04);
      piece(wired, across / 2, 1.95, 0, 0.5, 0.8, 0.066);
      for (const x of [-0.27, 0.27]) piece(metal, across / 2 + x, 1.95, 0, 0.05, 0.9, 0.085);
      for (const y of [-0.43, 0.43]) piece(metal, across / 2, 1.95 + y, 0, 0.58, 0.05, 0.085);
      for (const x of [-0.12, 0, 0.12]) piece(metal, across / 2 + x, 1.95, 0, 0.006, 0.8, 0.07);
      for (const y of [-0.27, -0.135, 0, 0.135, 0.27]) piece(metal, across / 2, 1.95 + y, 0, 0.5, 0.006, 0.07);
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
