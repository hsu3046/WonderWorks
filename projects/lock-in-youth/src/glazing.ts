// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';

// Dimensions in metres. The two opaque piers span the spaces between the bays.
export const bays = [
  [-9.4, -7.08],
  [-6.57, -3.68],
  [-2.95, -0.6],
] as const;
export const entry = {
  left: bays[0][0],
  right: bays[2][1],
  height: 1.92,
  z: -0.182,
  centre: (bays[1][0] + bays[1][1]) * 0.5,
};

// One off-axis view through the complete opening. +Z faces the street so
// camera-right points towards -X. The material inverts U exactly once.
export function reflectThroughGlass(camera: T.PerspectiveCamera, eye: T.Vector3) {
  const { x, y, z } = eye;
  const d = z - entry.z;
  if (d <= 0) return false;
  camera.position.set(x, y, entry.z - d);
  camera.rotation.y = Math.PI;
  camera.near = d;
  camera.far = d + 206;
  camera.projectionMatrix.makePerspective(x - entry.right, x - entry.left, entry.height - y, -y, d, camera.far);
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  camera.updateMatrixWorld();
  return true;
}
