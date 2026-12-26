// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { contact } from './track.ts';
import { tiles } from './plan.ts';

// The cut, chapter menu, Foley and tests all refer to measured contacts.
// None of these times are inputs to the solver.
export const domino = [
  contact('poppy', 'tile0'),
  ...Array.from({ length: tiles - 1 }, (_, i) => contact('tile' + i, 'tile' + (i + 1))),
  contact('tile' + (tiles - 1), 'tide'),
];
export const pendulum = [
  contact('honey', 'bob0'),
  contact('bob0', 'bob1'),
  contact('bob1', 'bob2'),
  contact('bob2', 'bob3'),
  contact('bob3', 'jade'),
];
export const cue = {
  vane: contact('poppy', 'mill'),
  first: domino[0],
  blue: domino[tiles],
  coil: contact('coil', 'tide'),
  exit: contact('exit', 'tide'),
  pan: contact('tide', 'pan'),
  gate: contact('pan', 'travel-base'),
  strike: pendulum[0],
  green: pendulum[4],
  bend: contact('bend', 'jade'),
  jump: contact('jump', 'jade'),
  drum: contact('drum', 'jade'),
  rim: contact('bowl-lip', 'jade'),
  bowl: contact('funnel', 'jade'),
  scale: contact('jade', 'scale'),
  tag: contact('coach', 'tag0'),
  button: contact('coach', 'button'),
} as const;
