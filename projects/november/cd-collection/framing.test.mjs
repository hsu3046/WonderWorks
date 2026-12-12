// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Euler, Group, PerspectiveCamera, Quaternion, Vector3 } from 'three';
import { createCaseFraming } from './framing.ts';

test('tray and lid fit inside the viewport when opened, shut or turned', () => {
  const camera = new PerspectiveCamera(37, 1, 0.1, 80);
  camera.position.z = 9;
  camera.updateMatrixWorld();
  const frame = createCaseFraming(camera);
  const lid = new Group();
  lid.position.set(-0.73, 0, 0.155);
  const position = new Vector3();
  for (const aspect of [320 / 844, 390 / 844, 1, 16 / 9]) {
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    for (const hinge of [0, -Math.PI / 3, -Math.PI / 2, -Math.PI]) {
      lid.rotation.y = hinge;
      for (const turn of [-0.29, Math.PI / 2, Math.PI, -2.45]) {
        const orientation = new Quaternion().setFromEuler(new Euler(-0.12, turn, 0.055));
        frame(lid, orientation, position);
        for (const hinged of [false, true]) {
          for (const signX of [-1, 1])
            for (const signY of [-1, 1])
              for (const signZ of [-1, 1]) {
                const corner = hinged
                  ? new Vector3(0.735 + signX * 0.745, signY * 0.675, signZ * 0.045)
                      .applyQuaternion(lid.quaternion)
                      .add(lid.position)
                  : new Vector3(signX * 0.77, signY * 0.68, 0.045 + signZ * 0.095);
                corner.applyQuaternion(orientation).add(position).project(camera);
                assert.ok(
                  Math.max(Math.abs(corner.x), Math.abs(corner.y)) < 0.9,
                  'Clipped case at aspect ' + aspect + ', hinge ' + hinge + ', rotation ' + turn,
                );
              }
        }
      }
    }
  }
});
