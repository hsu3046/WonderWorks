// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Solid envelopes shared by the moving-pair and static-room sweeps.
import { layout } from '../src/plan.ts';
export const mechanisms = layout()
  .slice(1)
  .filter(b => b.parts[0].shape === 'box');
for (const { id, parts } of mechanisms) {
  // The decorated cab is narrower between its wheels than its mass proxy.
  // The printed tags end just below the suspension rod.
  for (const p of parts) {
    if (id === 'coach' && p.name === 'body') {
      p.size = [19, 2.66, 5.75];
      p.at = [0, 0.43, 0];
    }
    if (p.name === 'ticket') {
      p.size = [0.29, 9.71, 6];
      p.at = [0, -5.145, 0];
    }
  }
  if (id === 'coach')
    parts.push(
      { name: 'deck', size: [19, 0.54, 11.8], at: [0, 2.01, 0], angle: 0 },
      { name: 'cab', size: [4.81, 2.1, 9], at: [6.24, 3.24, 0], angle: 0 },
      { name: 'load', size: [12.28, 1.37, 8.1], at: [-2.52, 2.965, 0], angle: 0 },
    );
  if (id === 'gate') parts.push({ name: 'crosspiece', size: [1, 0.68, 11.1], at: [0, 5.53, 0], angle: 0 });
  if (id === 'letter') parts.push({ name: 'bottom', size: [19.1, 0.25, 0.94], at: [0, -5.875, 0], angle: 0 });
}
