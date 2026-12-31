// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Works out cloth and hair beside the page and sends them in pieces, so that she can set out while the rest is still on its way.
import {solve, tuned, type Length} from './gait.ts';
import {Rig} from './rig.ts';
import type {Cut} from './sheets.ts';
import {simulate} from './soft.ts';

export interface Order {length: Length; cut: Cut}
/** Frames from `from` on. */
export interface Piece {rate: number; frames: number; from: number; count: number; data: Float32Array<ArrayBuffer>}

/** Frames in a piece: a quarter of a second. */
const PIECE = 20;
addEventListener('message', ({data: {length, cut}}: MessageEvent<Order>) => {
  const work = simulate(solve(tuned(length)), new Rig(), cut);
  for (let sent = 0, step = work.next(); ; step = work.next()) {
    const {rate, frames, ready, count, data} = step.value;
    if (step.done || ready - sent >= PIECE) {
      const piece: Piece = {rate, frames, from: sent, count, data: data.slice(sent * count * 3, ready * count * 3)}; sent = ready;
      postMessage(piece, {transfer: [piece.data.buffer]});
    }
    if (step.done) return;
  }
});
