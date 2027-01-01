// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Works out cloth and hair beside the page and sends them in pieces, so that she can set out while the rest is still on its way.
import {solve, tuned} from './gait.ts';
import {Rig} from './rig.ts';
import type {Cut} from './sheets.ts';
import {hangs, justBefore, simulate} from './soft.ts';

/** The cloth of the whole show, or from the moment `at` on. Then it only hangs at first, and goes on once it is worn: any other message says so. */
export interface Order {cut: Cut; at?: number}
/** Frames from `from` on. `first` is where the work began. */
export interface Piece {rate: number; frames: number; first: number; from: number; count: number; data: Float32Array<ArrayBuffer>}

/** Frames in a piece: a quarter of a second. */
const PIECE = 20;
const message = <T>(): Promise<T> => new Promise(resolve => { addEventListener('message', ({data}: MessageEvent<T>) => { resolve(data); }, {once: true}); });
async function sew(): Promise<void> {
  const {cut, at} = await message<Order>(), worn = at === undefined ? undefined : message(), work = simulate(solve(tuned('full')), new Rig(), cut, at === undefined ? 0 : justBefore(at));
  for (let sent = -1, hung = at === undefined, step = work.next(); ; step = work.next()) {
    const soft = step.value, {rate, frames, first, ready, count, data} = soft, now = !hung && hangs(soft, at! + .25); if (sent < 0) sent = first;
    if (step.done || now || hung && ready - sent >= PIECE) {
      const piece: Piece = {rate, frames, first, from: sent, count, data: data.slice((sent - first) * count * 3, (ready - first) * count * 3)}; sent = ready;
      postMessage(piece, {transfer: [piece.data.buffer]});
    }
    if (step.done) return;
    if (now) { hung = true; await worn; }
  }
}
void sew();
