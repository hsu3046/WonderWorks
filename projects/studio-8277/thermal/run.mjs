import { run, trial } from './studio.mjs';
import { Worker, isMainThread, workerData } from 'node:worker_threads';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
const [time, spacing, power, ...selection] = process.argv.slice(2);
if (isMainThread) {
  if (
    ![time, spacing, power].every((v) => Number.isFinite(+v) && +v > 0) ||
    selection.some((id) => !Object.hasOwn(trial, id))
  )
    throw Error('Usage: node thermal/run.mjs seconds gridSpacingMetres kW [scenario ...]');
  const args = (selection.length ? selection : Object.keys(trial)).map((id) => [id, +time, +spacing, +power]);
  mkdirSync('.study/integrated', { recursive: true });
  async function next() {
    while (args.length) {
      const slot = args.shift(),
        name = '.study/integrated/' + slot.join('-') + '.json';
      if (existsSync(name) && process.env.RECALCULATE !== '1') continue;
      await new Promise((resolve, reject) => {
        const w = new Worker(new URL(import.meta.url), { workerData: { slot, name } });
        w.on('exit', (code) => (code ? reject(Error(slot[0])) : resolve()));
        w.on('error', reject);
      });
    }
  }
  await Promise.all(Array.from({ length: 7 }, next));
} else {
  const { slot, name } = workerData,
    r = run(...slot);
  writeFileSync(name, JSON.stringify(r));
  console.log(r.id, r.summary.all, r.summary.ankle, r.summary.top, r.summary.draft, r.elapsed);
}
