// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import type { Fan } from '../src/heat-map';
import type { Setup, Sim } from './engine.mjs';
export const trial: Record<string, Fan[]>;
export function setup(fans?: Fan[], h?: number, kw?: number, mode?: string): Setup;
export function livingCells(sim: Sim): { studio: number[]; office: number[] };
