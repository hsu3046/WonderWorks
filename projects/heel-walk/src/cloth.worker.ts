// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Works out cloth and hair beside the page and sends them in pieces, so that she can set out while the rest is still on its way.
import {early, solve, tuned, type Length} from './gait.ts';
import {Rig} from './rig.ts';
import {COUNT, simulate} from './soft.ts';

export interface Order {who: 'tuned' | 'early'; length: Length}
/** Frames from `from` on. */
export interface Piece {rate: number; frames: number; from: number; data: Float32Array<ArrayBuffer>}

/** Frames in a piece: a quarter of a second. */
const PIECE = 20;
addEventListener('message', ({data: {who, length}}: MessageEvent<Order>) => {
  const work = simulate(solve((who === 'tuned' ? tuned : early)(length)), new Rig());
  for (let sent = 0, step = work.next(); ; step = work.next()) {
    const {rate, frames, ready, data} = step.value;
    if (step.done || ready - sent >= PIECE) {
      const piece: Piece = {rate, frames, from: sent, data: data.slice(sent * COUNT * 3, ready * COUNT * 3)}; sent = ready;
      postMessage(piece, {transfer: [piece.data.buffer]});
    }
    if (step.done) return;
  }
});
