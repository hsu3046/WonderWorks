// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The swing doors at the end of every passage. They only give way from the service corridor behind
// them, so the player finds them shut, and a red sign lights up above the ones that are pushed open.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { tex } from '../shared/studio';
import { FLAP, ROOM, ways } from './ward.ts';

interface Spot {
  x: number;
  z: number;
}
const WIDE = FLAP.half - 0.012,
  HIGH = FLAP.height - 0.05,
  THICK = 0.05,
  /** How far they are pushed open, in radians. */
  OPEN = 1.42,
  /** The middle of the wall that they hang in. */
  LINE = ROOM + 0.08;

/** One wing: from the hinge at the origin along x. */
function wing() {
  const piece = (x: number, y: number, z: number, w: number, h: number, d: number) => new T.BoxGeometry(w, h, d).translate(x, y, z),
    middle = WIDE / 2,
    both = [-1, 1];
  return {
    enamel: mergeGeometries([piece(middle, HIGH / 2 + 0.02, 0, WIDE, HIGH, THICK)]),
    metal: mergeGeometries([
      // A plate against kicks, a rail, the edges and the frame of the window.
      piece(middle, 0.19, 0, WIDE - 0.03, 0.32, THICK + 0.02),
      piece(middle, 1.04, 0, WIDE - 0.03, 0.1, THICK + 0.02),
      ...[0.03, WIDE - 0.03].map((x) => piece(x, HIGH / 2 + 0.02, 0, 0.05, HIGH - 0.02, THICK + 0.012)),
      ...both.map((s) => piece(middle + s * 0.2, 1.62, 0, 0.04, 0.66, THICK + 0.03)),
      ...both.map((s) => piece(middle, 1.62 + s * 0.31, 0, 0.44, 0.04, THICK + 0.03)),
      ...[-0.1, 0, 0.1].map((x) => piece(middle + x, 1.62, 0, 0.005, 0.6, THICK + 0.014)),
      ...[-0.2, -0.1, 0, 0.1, 0.2].map((y) => piece(middle, 1.62 + y, 0, 0.38, 0.005, THICK + 0.014)),
    ]),
    wired: mergeGeometries([piece(middle, 1.62, 0, 0.38, 0.6, THICK + 0.01)]),
  };
}

export function swingDoors(scene: T.Scene, materials: Record<'enamel' | 'metal' | 'wired', T.Material>) {
  const parts = wing(),
    drawn = (Object.keys(parts) as (keyof typeof parts)[]).map((name) => {
      const mesh = new T.InstancedMesh(parts[name], materials[name], ways.length * 2);
      mesh.frustumCulled = false;
      scene.add(mesh);
      return mesh;
    });
  const sign = tex(512, 128, (c) => {
    c.fillStyle = '#200403';
    c.fillRect(0, 0, 512, 128);
    c.fillStyle = '#ff4a30';
    c.font = '700 74px Helvetica, Arial, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.letterSpacing = '6px';
    c.fillText('STAFF ONLY', 259, 70);
  });
  const signs = new T.InstancedMesh(new T.PlaneGeometry(1.04, 0.26), new T.MeshBasicMaterial({ map: sign }), ways.length),
    glow = new T.Color(),
    place = new T.Matrix4();
  ways.forEach((door, i) => {
    signs.setMatrixAt(i, place.makeRotationY(-Math.PI / 2).setPosition(ROOM - 0.045, FLAP.height + 0.32, door));
    signs.setColorAt(i, glow.setScalar(0.5));
  });
  signs.frustumCulled = false;
  scene.add(signs);

  // Only a shot looks for these.
  const plate = new T.MeshStandardMaterial({ metalness: 0.5 });
  plate.userData.sound = 'metal';
  const pairs = ways.map((door, i) => ({
    door,
    open: 0,
    speed: 0,
    lit: 0,
    pushed: false,
    wings: [-1, 1].map((side, j) => {
      const solid = new T.Mesh(new T.BoxGeometry(WIDE, HIGH, THICK).translate(WIDE / 2, HIGH / 2 + 0.02, 0), plate);
      solid.userData.moves = true;
      return { side, at: i * 2 + j, solid };
    }),
  }));
  function put({ door, open, lit, wings }: (typeof pairs)[number], i: number) {
    for (const { side, at, solid } of wings) {
      solid.matrixWorld.makeRotationY(side * (Math.PI / 2 + open)).setPosition(LINE, 0, door + side * FLAP.half);
      for (const mesh of drawn) mesh.setMatrixAt(at, solid.matrixWorld);
    }
    signs.setColorAt(i, glow.setScalar(0.5 + 1.9 * lit));
  }
  function changed() {
    for (const mesh of drawn) mesh.instanceMatrix.needsUpdate = true;
    signs.instanceColor!.needsUpdate = true;
  }
  pairs.forEach(put);
  changed();
  return {
    /** What a bullet can hit. */
    solids: pairs.flatMap(({ wings }) => wings.map(({ solid }) => solid)),
    /** Whoever stands in front of one pushes it open. Calls `banged` for a pair that starts to move. */
    step(dt: number, people: Iterable<Spot>, banged: (at: Spot) => void) {
      const near = new Set<number>();
      for (const { x, z } of people)
        if (x > ROOM - 0.85 && x < ROOM + 1.05) for (const { door } of pairs) if (Math.abs(z - door) < 0.95) near.add(door);
      let any = false;
      pairs.forEach((pair, i) => {
        const pushed = near.has(pair.door);
        if (pushed && !pair.pushed && pair.open < 0.4) banged({ x: ROOM, z: pair.door });
        pair.pushed = pushed;
        if (!pushed && !pair.open && !pair.speed && pair.lit < 0.01) return;
        any = true;
        // Pushed open at once. Let go, they swing through a few times before they hang still.
        const goal = pushed ? OPEN : 0,
          [spring, drag] = pushed ? [90, 13] : [22, 2.1];
        for (let left = Math.min(dt, 0.1); left > 0; left -= 1 / 120) {
          const step = Math.min(left, 1 / 120);
          pair.speed += (spring * (goal - pair.open) - drag * pair.speed) * step;
          pair.open += pair.speed * step;
        }
        pair.lit += ((pushed ? 1 : 0) - pair.lit) * (1 - Math.exp(-dt * (pushed ? 18 : 1.6)));
        if (!pushed && Math.abs(pair.open) < 0.002 && Math.abs(pair.speed) < 0.01) pair.open = pair.speed = 0;
        put(pair, i);
      });
      if (any) changed();
    },
    /** All of them hang still again. */
    settle() {
      pairs.forEach((pair, i) => {
        pair.open = pair.speed = pair.lit = 0;
        pair.pushed = false;
        put(pair, i);
      });
      changed();
    },
  };
}
