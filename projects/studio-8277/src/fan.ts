// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import type { Fan } from './heat-map';

// Markers live outside the architectural model so exports keep the original furniture.
export function previewFans(group: T.Group, fans: Fan[], guide = true) {
  group.traverse((o) => {
    if (o instanceof T.Mesh) {
      o.geometry.dispose();
      o.material.dispose();
    }
  });
  group.clear();
  for (const { x, z, height, dir, D } of fans) {
    const body = new T.Group();
    body.position.set(x, 0, z);
    group.add(body);
    const shell = new T.MeshStandardMaterial({ color: 0xf6f4e8 });
    const dark = new T.MeshStandardMaterial({ color: 0x174f49 });
    const mint = new T.MeshBasicMaterial({ color: 0x008479 });
    function disc(parent: T.Group, r: number, h: number, y: number, m: T.Material, top = r) {
      const mesh = new T.Mesh(new T.CylinderGeometry(top, r, h, 32), m);
      mesh.position.y = y;
      parent.add(mesh);
      return mesh;
    }
    disc(body, 0.185, 0.045, 0.023, dark, 0.16);
    disc(body, 0.031, height - 0.09, height / 2, shell);
    const head = new T.Group();
    head.position.y = height;
    body.add(head);
    head.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(dir[0], dir[1], dir[2]));
    disc(head, D * 0.47, 0.21, 0, shell, D * 0.6);
    disc(head, D * 0.55, 0.012, 0.108, dark);
    disc(head, D * 0.12, 0.022, 0.116, shell);
    for (let i = 0; i < 12; i++) {
      const spoke = new T.Mesh(new T.BoxGeometry(0.006, 0.008, D * 1.13), shell);
      spoke.position.y = 0.119;
      spoke.rotation.y = (i * Math.PI) / 12;
      head.add(spoke);
    }
    // Dashed guide shows just the outlet axis, not the solved air trajectories.
    // The live view leaves it out because the dust shows where the air really goes.
    if (guide) {
      for (let i = 0; i < 5; i++) disc(head, 0.038, 0.185, 0.33 + i * 0.277, mint);
      disc(head, 0.16, 0.34, 1.73, mint, 0);
    }
    disc(body, 0.27, 0.01, 0.009, mint);
  }
}
