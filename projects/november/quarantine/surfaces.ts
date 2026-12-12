// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { random, tex } from '../shared/studio';
import type { Sight } from './room';

function chippedPaint() {
  const rng = random(271);
  const texture = tex(256, 256, (c) => {
    c.translate(128, 128);
    const haze = c.createRadialGradient(0, 0, 12, 0, 0, 101);
    haze.addColorStop(0, '#261910ad');
    haze.addColorStop(1, '#30221a00');
    c.fillStyle = haze;
    c.fillRect(-128, -128, 256, 256);
    for (let i = 0; i < 11; i++) {
      c.rotate(2.4);
      c.beginPath();
      c.moveTo(25, 0);
      for (let j = 1; j < 4 + rng() * 5; j++) c.lineTo(25 + j * 11, rng() * 16 - 8);
      c.strokeStyle = '#1b1411a1';
      c.lineWidth = 1 + rng() * 2;
      c.stroke();
    }
    for (const [radius, color] of [
      [60, '#e4d3bb'],
      [53, '#847263'],
      [39, '#44362c'],
      [29, '#100e0c'],
    ] as const) {
      c.beginPath();
      for (let j = 0; j < 36; j++) {
        const a = (j * Math.PI) / 18,
          r = radius * (0.74 + 0.48 * rng());
        c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      c.closePath();
      c.fillStyle = color;
      c.fill();
    }
    for (let j = 0; j < 180; j++) {
      const a = rng() * Math.PI * 2,
        r = 32 + 58 * rng() ** 2;
      c.fillStyle = j % 2 ? '#342a25b0' : '#dccab590';
      c.fillRect(Math.cos(a) * r, Math.sin(a) * r, 1 + 4 * rng(), 1 + 5 * rng());
    }
  });
  texture.anisotropy = 4;
  return texture;
}

export function surfaces(
  scene: T.Scene,
  burst: (position: T.Vector3, normal: T.Vector3, metal: boolean) => void,
) {
  // Snapshot only the solid set. Reflections, actors and old marks are never
  // candidates for another mark.
  const solids = scene.children.filter(
    (o): o is T.Mesh => o instanceof T.Mesh && !(o instanceof T.InstancedMesh) && !o.material.transparent,
  );
  const ray = new T.Raycaster(),
    rotation = new T.Euler(0, 0, 0, 'YXZ');
  const matrix = new T.Matrix3(),
    normal = new T.Vector3(),
    front = new T.Vector3(0, 0, 1);
  const marks = new T.InstancedMesh(
    new T.PlaneGeometry(),
    new T.MeshBasicMaterial({
      map: chippedPaint(),
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
    192,
  );
  const stamp = new T.Object3D();
  marks.count = 0;
  marks.renderOrder = 2;
  marks.frustumCulled = false;
  scene.add(marks);
  let cursor = 0;
  function trace(view: Sight) {
    ray.ray.origin.set(view.x, view.height, view.z);
    ray.ray.direction.set(0, 0, -1).applyEuler(rotation.set(view.pitch, view.angle, 0));
    return ray.intersectObjects(solids, false)[0];
  }
  function show(hit: T.Intersection | undefined) {
    if (!hit?.face || !(hit.object instanceof T.Mesh)) return;
    const { point, object, face } = hit;
    normal.copy(face.normal).applyNormalMatrix(matrix.getNormalMatrix(object.matrixWorld));
    const metal = object.material.metalness > 0.35;
    stamp.position.copy(point).addScaledVector(normal, 0.001);
    stamp.quaternion.setFromUnitVectors(front, normal);
    stamp.rotateZ(cursor * 2.39996);
    stamp.scale.setScalar((metal ? 0.15 : 0.24) * (1 + 0.14 * Math.sin(cursor * 9.6)));
    stamp.updateMatrix();
    marks.setMatrixAt(cursor, stamp.matrix);
    marks.instanceMatrix.needsUpdate = true;
    marks.count = Math.min(marks.count + 1, marks.instanceMatrix.count);
    cursor = (cursor + 1) % marks.instanceMatrix.count;
    burst(point, normal, metal);
  }
  function clear() {
    cursor = marks.count = 0;
  }
  return { trace, show, clear };
}
