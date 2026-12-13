// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.

export interface Pose {
  x: number;
  z: number;
  angle: number;
}
export interface Sight extends Pose {
  height: number;
  pitch: number;
}
