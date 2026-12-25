// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// One live run of the study in docs/HEATING.md, stepped as the page asks for it.
import { createSim, type Sim, type Unit } from '../thermal/engine.mjs';
import { livingCells, setup, trial } from '../thermal/studio.mjs';
import { warmUp, type Grid } from './air.ts';

export interface Room extends Grid {
  solid: Uint8Array;
  units: Unit[]; // heaters, metres from the window and cyclorama corner
}
export interface Frame {
  time: number;
  studio: number;
  office: number;
  temperature: Float32Array<ArrayBuffer>;
  velocity: Float32Array<ArrayBuffer>;
}
function centreVelocity({ nx, ny, nz, U, V, W }: Sim) {
  const out = new Float32Array(nx * ny * nz * 3);
  let o = 0;
  for (let k = 0; k < nz; k++)
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        const a = i + (nx + 1) * (j + ny * k),
          b = i + nx * (j + (ny + 1) * k),
          c = i + nx * (j + ny * k);
        out[o++] = (U[a] + U[a + 1]) / 2;
        out[o++] = (V[b] + V[b + nx]) / 2;
        out[o++] = (W[c] + W[c + nx * ny]) / 2;
      }
  return out;
}
export function airRun(id: string, spacing: number) {
  if (!Object.hasOwn(trial, id)) throw Error('Unknown layout: ' + id);
  const cfg = setup(trial[id], spacing, 5.9, id),
    sim = createSim(cfg),
    cells = livingCells(sim);
  const { nx, ny, nz, hx, hy, hz, solid } = sim;
  const mean = (list: number[]) => list.reduce((sum, c) => sum + sim.T[c], 0) / list.length;
  const room: Room = {
    nx,
    ny,
    nz,
    hx,
    hy,
    hz,
    solid,
    units: cfg.units.map(({ x, y, z, wall }) => ({ x: x + cfg.W / 2, y, z: z + cfg.L / 2, wall })),
  };
  return {
    room,
    dt: cfg.dt,
    get time() {
      return sim.time;
    },
    get finished() {
      return sim.time >= warmUp;
    },
    step() {
      sim.step();
    },
    frame(): Frame {
      const studio = mean(cells.studio),
        office = mean(cells.office);
      if (!Number.isFinite(studio) || !Number.isFinite(office)) throw Error('The airflow solution diverged');
      return { time: sim.time, studio, office, temperature: new Float32Array(sim.T), velocity: centreVelocity(sim) };
    },
  };
}
