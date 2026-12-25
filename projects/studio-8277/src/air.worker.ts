// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { airRun, type Frame, type Room } from './air-run';

export type Command = { type: 'start'; id: string; spacing: number; speed: number } | { type: 'run'; on: boolean };
export type Report = { type: 'room'; room: Room } | { type: 'frame'; frame: Frame; finished: boolean };

let run: ReturnType<typeof airRun>;
let speed = 1,
  on = false,
  timer = 0,
  began = 0, // wall clock and solved time where the current stretch began
  from = 0,
  shown = 0;
const report = (message: Report, transfer: Transferable[] = []) => postMessage(message, { transfer });
function show() {
  const frame = run.frame();
  shown = performance.now();
  report({ type: 'frame', frame, finished: run.finished }, [frame.temperature.buffer, frame.velocity.buffer]);
}
function resume() {
  clearTimeout(timer);
  began = performance.now();
  from = run.time;
  work();
}
function work() {
  if (!on || run.finished) return;
  const start = performance.now();
  const goal = from + ((start - began) / 1000) * speed;
  while (run.time < goal && !run.finished && performance.now() - start < 40) run.step();
  const behind = goal - run.time;
  // A slow device follows its own pace instead of building up a debt.
  if (behind > speed * 0.1) {
    began = performance.now();
    from = run.time;
  }
  if (run.finished || performance.now() - shown > 110) show();
  timer = setTimeout(work, behind > 0 ? 0 : 8);
}
onmessage = ({ data }: MessageEvent<Command>) => {
  if (data.type === 'start') {
    run = airRun(data.id, data.spacing);
    speed = data.speed;
    on = true;
    report({ type: 'room', room: run.room });
    show();
  } else on = data.on;
  resume();
};
