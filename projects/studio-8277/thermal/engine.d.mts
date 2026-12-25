// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
export interface Unit {
  x: number;
  y: number;
  z: number;
  wall?: boolean;
}
export interface Setup {
  W: number;
  L: number;
  H: number;
  dt: number;
  units: Unit[];
}
export interface Sim {
  nx: number;
  ny: number;
  nz: number;
  hx: number;
  hy: number;
  hz: number;
  solid: Uint8Array;
  // Faces of a staggered grid: U has nx + 1 columns, V ny + 1 rows and W nz + 1 layers.
  readonly T: Float32Array;
  readonly U: Float32Array;
  readonly V: Float32Array;
  readonly W: Float32Array;
  readonly time: number;
  step(): void;
}
export function createSim(cfg: Setup): Sim;
