// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Dimensions are in centimetres. All contact surfaces are made here once, for
// the solver and for the model. Local origins of hinges stay on their axles.
export type XYZ = [number, number, number];
export type Surface =
  'beech' | 'brass' | 'steel' | 'pencil' | 'enamel' | 'tin' | 'rubber' | 'paper' | 'glass' | 'felt';
export interface Shell {
  vertices: number[];
  indices: number[];
}
export interface Part {
  name: string;
  at: XYZ;
  size: XYZ;
  angle: number;
  surface: Surface;
  shape: 'box' | 'sphere' | 'rod' | 'sheet' | 'wheel';
  mesh?: Shell;
  density?: number;
  bounce?: number;
  grip?: number;
  rolling?: number;
}
export interface Body {
  id: string;
  at: XYZ;
  angle: number;
  parts: Part[];
  motion: 'fixed' | 'free' | 'vertical' | 'slide' | 'pinned' | 'guide';
  hinge?: { parent: string; at: XYZ; axis: XYZ; limits?: [number, number] };
  air?: number;
  drag?: number;
  gravity?: number;
}
export const R = 1.65,
  START = -54,
  MID = -16,
  TURN = 24,
  BASIN = 38,
  RAIL = 58;
export const wheels = { centre: 4.8, tread: 2.17, flange: 2.48, inner: 3.22, lip: 0.34 };
export const tiles = 22;
export const pivot: XYZ = [-25, 51 + R, MID];
export const coil = { x: 74, z: -35, radius: 19, top: 74, pitch: 8, laps: 2.5 };
export const bend = { x: -102, z: 4, radius: 20, top: 45, pitch: 12, laps: 0.5 };
export const pulley = { pan: 50, y: 48, gate: 29, top: 82, stroke: 14 };
export const funnel = { x: -35, z: BASIN, r: 21, hole: 2.48, base: 21.3, depth: 8.9 };
export const rampY = (x: number) => 14 - (x + 44) * 0.073;
export const slope = -Math.atan(0.073);
export const pencils = { theta: -Math.atan(8 / 60), gap: 1.14, radius: 0.54 };
export const leadAxis = (x: number) =>
  90 + R - Math.sqrt((R + pencils.radius) ** 2 - pencils.gap ** 2) - ((x + 101) * 8) / 60;
const pi = Math.PI;
export function patch(rows: number, cols: number, fn: (i: number, j: number) => XYZ): Shell {
  const vertices: number[] = [],
    indices: number[] = [];
  for (let i = 0; i <= rows; i++)
    for (let j = 0; j <= cols; j++) {
      const a = vertices.length / 3,
        b = a + cols + 1;
      vertices.push(...fn(i / rows, j / cols));
      if (i < rows && j < cols) indices.push(a, a + 1, b, b, a + 1, b + 1);
    }
  return { vertices, indices };
}
export function spiral(a: typeof coil, u: number, lateral = 0, lift = 0): XYZ {
  const t = a.laps * 2 * pi * u,
    sign = a.x > 0 ? 1 : -1;
  return [
    a.x + sign * (a.radius + lateral) * Math.sin(t),
    a.top - (t * a.pitch) / (2 * pi) + lift,
    a.z - (a.radius + lateral) * Math.cos(t),
  ];
}
export function bowl(t: number, r: number): XYZ {
  const f = funnel;
  return [
    f.x + r * Math.cos(t),
    f.base + f.depth * Math.pow((r - f.hole) / (f.r - f.hole), 0.77),
    f.z + r * Math.sin(t),
  ];
}

export function layout() {
  const bodies: Body[] = [];
  function body(id: string, at: XYZ = [0, 0, 0], motion: Body['motion'] = 'free', angle = 0): Body {
    const b: Body = { id, at, motion, angle, parts: [] };
    bodies.push(b);
    return b;
  }
  const base = body('desk', [0, 0, 0], 'fixed');
  function part(
    b: Body,
    name: string,
    surface: Surface,
    at: XYZ,
    size: XYZ,
    angle = 0,
    shape: Part['shape'] = 'box',
  ) {
    const p: Part = { name, at, size, angle, shape, surface };
    b.parts.push(p);
    return p;
  }
  const fixed = (name: string, surface: Surface, at: XYZ, size: XYZ, angle = 0) =>
    part(base, name, surface, at, size, angle);
  function sheet(name: string, surface: Surface, mesh: Shell) {
    const p = part(base, name, surface, [0, 0, 0], [0, 0, 0], 0, 'sheet');
    p.mesh = mesh;
    return p;
  }
  function marble(id: string, x: number, y: number, z: number) {
    const b = body(id, [x, y, z]);
    part(b, id, 'glass', [0, 0, 0], [R, R, R], 0, 'sphere').density = 2.5;
    b.air = 0.23;
    b.drag = 0.65;
    return b;
  }
  function beam(
    name: string,
    surface: Surface,
    z: number,
    x: number,
    y: number,
    x1: number,
    y1: number,
    w: number,
    h: number,
    edges = 0,
  ) {
    const theta = Math.atan((y1 - y) / (x1 - x)),
      length = Math.hypot(y1 - y, x1 - x);
    const mid = (up: number, side = 0): XYZ => [
      (x + x1) / 2 - Math.sin(theta) * up,
      (y + y1) / 2 + Math.cos(theta) * up,
      z + side,
    ];
    if (edges)
      for (const side of [-1, 1])
        fixed(name + '-lip', 'brass', mid(edges / 2 - 0.08, side * (w / 2 - 0.22)), [length, edges, 0.44], theta);
    return fixed(name, surface, mid(-h / 2), [length, h, w], theta);
  }
  function hinge(b: Body, at: XYZ, limits?: [number, number]) {
    b.motion = 'pinned';
    b.hinge = { parent: 'desk', at, axis: [0, 0, 1], limits };
  }
  function curve(name: string, a: typeof coil) {
    const n = Math.ceil(164 * a.laps);
    sheet(
      name,
      'beech',
      patch(n, 1, (t, u) => spiral(a, t, (u - 0.5) * 5.4)),
    );
    for (const side of [-1, 1]) {
      sheet(
        name + '-rim',
        'brass',
        patch(n, 1, (t, u) => spiral(a, t, 2.66 * side, u * 2.3 - 0.035)),
      );
    }
  }

  fixed('table', 'beech', [0, -2.4, 0], [294, 4.8, 158]);
  // Two oversized drawing pencils are parallel cylinders. Gravity and the
  // offset of both contacts determine the onset of rolling.
  const { theta, gap, radius } = pencils;
  for (const side of [-1, 1]) {
    part(
      base,
      'lead',
      'pencil',
      [-101, leadAxis(-101), START + side * gap],
      [radius, Math.hypot(60, 8), radius],
      theta,
      'rod',
    );
  }
  marble('poppy', -127, 86 + R + (56 * 8) / 60 + 0.025, START);
  // A six-vane windmill made with folded bus tickets hangs over the leads.
  const rotor = body('mill', [-97, 97.6, START]);
  hinge(rotor, rotor.at);
  rotor.drag = 1.55;
  for (let i = 0; i < 6; i++) {
    const a = (i * pi) / 3;
    part(rotor, 'vane' + i, 'paper', [3.6 * Math.sin(a), -3.6 * Math.cos(a), 0], [0.21, 5.45, 3.25], a).density =
      0.072;
  }
  // Seat the last domino on a separate landing block. Its hinge corner
  // remains on the long plinth, so the new impact has its own contact
  // manifold rather than reusing the pivot's zero-speed contact.
  beam('domino-plinth', 'beech', START, -71, 86, 1.4, 86, 9, 1.35);
  beam('landing', 'beech', START, 1.4, 86, 4.65, 86, 9, 1.35);
  for (const z of [START - 4.28, START + 4.28]) fixed('rail-end', 'brass', [-63, 86.91, z], [16, 1.82, 0.44]);
  for (let i = 0; i < tiles; i++) {
    const b = body('tile' + i, [-64 + i * 3, 89.05, START]);
    const block = part(b, b.id, 'beech', [0, 0, 0], [1.14, 6.1, 3.3]);
    block.density = 0.66;
    block.grip = 0.59;
  }
  marble('tide', 3.82, 86 + R, START);
  // Metal bars of an old toy glockenspiel form a shallow staircase.
  for (let i = 0; i < 8; i++) {
    const x = 4.65 + i * 7.82,
      y = 85.4 - i * 1.4;
    const bar = beam('key' + i, 'enamel', START, x, y, x + 7.73, y - 0.78, 13.2 - i * 0.74, 0.58);
    bar.bounce = 0.44;
  }
  for (const z of [START - 2.82, START + 2.82]) beam('guard', 'brass', z, 4.65, 88.4, 68, 76.7, 0.4, 2.8);
  beam('tongue', 'beech', START, 67.1, 74, 74, 74, 5.4, 0.65, 2.3);
  curve('coil', coil);
  beam('exit', 'beech', MID, 74, 54, 60, 53, 5.4, 0.66, 2.3);

  // An Atwood machine. Eliminate the second vertical coordinate by the
  // length constraint. The moving pan's inertia includes the opposing gate.
  const p = pulley;
  const pan = body('pan', [p.pan, p.y, MID], 'vertical');
  part(pan, 'base', 'tin', [0, -0.32, 0], [18, 0.64, 11.25]).density = 0.35;
  part(pan, 'stop', 'tin', [-8.65, 3.75, 0], [0.7, 7.5, 9]).density = 0.3;
  part(pan, 'end', 'tin', [8.65, 1.25, 0], [0.7, 2.5, 9]).density = 0.3;
  for (const z of [-4.32, 4.32]) part(pan, 'edge', 'tin', [0, 2.1, z], [18, 4.2, 0.36]).density = 0.35;
  pan.gravity = -0.128;
  pan.air = 2.8;
  // A narrow pad at one corner lets the bridle and taut line pass.
  fixed('travel-top', 'felt', [45.14, 48.33, MID + 5.12], [1.28, 0.65, 0.46]);
  fixed('travel-base', 'felt', [50, 33, MID], [18, 0.72, 9]);
  const gate = body('gate', [p.gate, 57.92, MID], 'guide');
  part(gate, 'latch', 'brass', [0, 2.75, 0], [0.64, 5.5, 4.36]);
  beam('rule', 'beech', MID, 36, 58.54, -21, 51, 5.5, 0.68, 1.46);
  marble('honey', 31.2, 57.91 + R + 0.02, MID);
  // The soft landing damps slow rolling after the marble has hit the cradle.
  beam('cradle-in', 'felt', MID, -21, 51, -23.25, 51, 5.5, 0.6).rolling = 0.024;
  // A stopped pendulum is free to swing after a strike. Twin wires meet
  // at one virtual pivot. Mass is concentrated in the bob.
  for (let i = 0; i < 4; i++) {
    const x = pivot[0] - i * 3.71,
      h = 16;
    const bob = body('bob' + i, [x, pivot[1] + h, MID]);
    hinge(bob, bob.at);
    const ball = part(bob, 'steel', 'steel', [0, -h, 0], [R, R, R], 0, 'sphere');
    ball.bounce = 0.985;
    ball.density = 2.45;
    ball.grip = 0.02;
    bob.drag = 0.4;
  }
  beam('cradle-out', 'beech', MID, -38.7, 51, -44, 51, 5.5, 0.65, 1.4);
  marble('jade', -41, 51 + R, MID);
  beam('mail-chute', 'paper', MID, -44, 51, -102, 45, 5.4, 0.6, 2.3);
  curve('bend', bend);
  beam('jump', 'beech', TURN, -102, 39, -70, 37.6, 5.4, 0.65, 2.3);

  // Keep the recorded 'drum' contact ID and the grip of the painted lid.
  const plate = fixed('drum', 'steel', [-61, 28.35, TURN], [15, 1.3, 15], -0.12);
  plate.grip = 0.82;
  plate.bounce = 0.93;
  sheet(
    'funnel',
    'enamel',
    patch(160, 24, (t, u) => bowl(t * 2 * pi, funnel.hole + (funnel.r - funnel.hole) * u)),
  );
  sheet(
    'bowl-lip',
    'enamel',
    patch(160, 1, (t, u) => {
      const [x, y, z] = bowl(t * 2 * pi, funnel.r);
      return [x, y + (1.5 + 2.35 * Math.min(1, Math.abs(t - 0.62) * 24)) * u, z];
    }),
  );

  // The funnel drops a marble onto the long arm of a scale. At the far
  // side of the axle a peg swings down, freeing the letter wagon.
  const spoon = body('scale', [-48, 11.5, BASIN]);
  hinge(spoon, spoon.at, [-0.54, 0]);
  part(spoon, 'beam', 'beech', [0, 0, 0], [37, 1.05, 3.6]).density = 0.31;
  const tray = part(spoon, 'tray', 'tin', [13, 0.85, 0], [10, 0.65, 10]);
  tray.density = 0.18;
  tray.rolling = 0.004;
  for (const sign of [-1, 1]) {
    part(spoon, 'rim', 'tin', [13 + 4.7 * sign, 2.7, 0], [0.6, 3, 10]).density = 0.1;
    part(spoon, 'rim', 'tin', [13, 2.7, 4.7 * sign], [9, 3, 0.6]).density = 0.1;
  }
  part(spoon, 'weight', 'brass', [-15, 1.55, 0], [5, 2, 4]).density = 1.14;
  part(spoon, 'axle', 'brass', [0, 0, 10], [0.9, 0.9, 20]).density = 0.18;
  part(spoon, 'catch', 'brass', [6, 3.2, RAIL - BASIN], [1.1, 6.5, 1.12]).density = 0.2;
  part(spoon, 'finger', 'brass', [3, 0, RAIL - BASIN], [6, 0.9, 1.12]).density = 0.2;
  // The narrow centre slot leaves the latch free to fall between the tracks.
  for (const side of [-1, 1]) beam('rail', 'steel', RAIL + side * 4.8, -81, rampY(-81), 99, rampY(99), 2.5, 1.35);
  const cartX = -53.3,
    cartY = rampY(cartX) + 3.05;
  const truck = body('coach', [cartX, cartY, RAIL], 'free', slope);
  part(truck, 'body', 'beech', [0, 0, 0], [19, 1.8, 11.8]).density = 0.5;
  part(truck, 'bumper', 'rubber', [0, -0.42, 0], [20.8, 1.45, 2.9]).density = 0.12;
  // A raised post on the cab strikes the hanging tags as the train runs under them.
  part(truck, 'post', 'beech', [5.8, 3.55, 0], [2.1, 5.55, 2.1]).density = 0.3;
  for (let i = 0; i < 5; i++) {
    const x = -3 + 15 * i;
    const flap = body('tag' + i, [x, rampY(x) + 18, RAIL]);
    hinge(flap, flap.at);
    flap.drag = 1.6;
    part(flap, 'ticket', 'paper', [0, -5, 0], [0.29, 10, 6]).density = 0.09;
  }
  // Axle pairs are rigid wheelsets with true revolute joints.
  for (const side of [-1, 1]) {
    const x = 6.35 * side,
      y = -0.87;
    const b = body(
      'wheels' + side,
      [cartX + x * Math.cos(slope) - y * Math.sin(slope), cartY + x * Math.sin(slope) + y * Math.cos(slope), RAIL],
      'pinned',
    );
    b.hinge = { parent: 'coach', at: [x, y, 0], axis: [0, 0, 1] };
    for (const sign of [-1, 1]) {
      const { centre, tread, flange, inner, lip } = wheels;
      part(b, 'wheel', 'rubber', [0, 0, sign * centre], [tread, 1.5, tread], 0, 'wheel').density = 0.42;
      // Inboard guide discs are separated from the rail by a 1.6 mm gap.
      part(b, 'flange', 'steel', [0, 0, sign * inner], [flange, lip, flange], 0, 'wheel').density = 0.11;
    }
  }
  const button = body('button', [94, 6.68, RAIL], 'slide');
  part(button, 'knob', 'brass', [0, 0, 0], [2.2, 4, 6]).density = 1.2;
  fixed('anvil', 'felt', [98, 6.68, RAIL], [2, 4, 7]);
  const letter = body('letter', [110, 7, RAIL], 'vertical');
  part(letter, 'paper', 'paper', [0, 0, 0], [19.2, 12, 0.56]).density = 0.35;
  fixed('socket', 'felt', [110, 0.5, RAIL], [21, 1, 2]);
  // The vertical outlet keeps the last marble within the enamel spout
  // after its centre drops below the lip of the central hole.
  sheet(
    'outlet',
    'enamel',
    patch(160, 1, (t, u) => [
      funnel.x + Math.cos(t * 2 * pi) * funnel.hole,
      funnel.base - u * 3.1,
      funnel.z + Math.sin(t * 2 * pi) * funnel.hole,
    ]),
  );
  return bodies;
}
