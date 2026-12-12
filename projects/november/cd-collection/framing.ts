// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';

export function createCaseFraming(camera: T.PerspectiveCamera) {
  const bounds = new T.Box3(),
    corner = new T.Vector3(),
    size = new T.Vector3();
  const trayCorners = new T.BoxGeometry(1.54, 1.36, 0.19).translate(0, 0, 0.045).attributes.position!;
  const lidCorners = new T.BoxGeometry(1.49, 1.35, 0.09).translate(0.735, 0, 0).attributes.position!;
  return (lid: T.Group, orientation: T.Quaternion, dest: T.Vector3) => {
    bounds.makeEmpty();
    for (const corners of [trayCorners, lidCorners]) {
      for (let i = 0; i < corners.count; i++) {
        corner.fromBufferAttribute(corners, i);
        if (corners === lidCorners) corner.applyQuaternion(lid.quaternion).add(lid.position);
        bounds.expandByPoint(corner.applyQuaternion(orientation));
      }
    }
    // The centre follows the hinge through the turn. Leave room for the nearest corner in perspective.
    bounds.getCenter(dest).negate();
    bounds.getSize(size);
    const viewHeight = 2 * Math.tan(T.MathUtils.degToRad(camera.fov / 2));
    const distance = Math.max(
      3.9,
      size.z / 2 + Math.max(size.x / camera.aspect, size.y) / (0.86 * viewHeight),
    );
    dest.z += camera.position.z - distance;
  };
}
