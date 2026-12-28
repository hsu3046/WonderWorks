// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { random, tex } from '../shared/studio';
import type { Sight } from './pose';

/** A crater: the coat gone around it, broken plaster sloping in, a hole and a few cracks. */
function crater() {
  const rng = random(271);
  const texture = tex(256, 256, (c) => {
    c.translate(128, 128);
    const haze = c.createRadialGradient(0, 0, 20, 0, 0, 118);
    haze.addColorStop(0, '#1d191699');
    haze.addColorStop(1, '#1d191600');
    c.fillStyle = haze;
    c.fillRect(-128, -128, 256, 256);
    c.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      let a = i * 1.05 + rng() * 0.8,
        r = 40;
      c.strokeStyle = '#171310b0';
      c.lineWidth = 2.4;
      const reach = 70 + rng() * 45;
      while (r < reach) {
        c.beginPath();
        c.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        r += 7 + rng() * 9;
        a += (rng() - 0.5) * 0.24;
        c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        c.stroke();
        c.lineWidth *= 0.8;
      }
    }
    // Broken edges: a few long bends and small nicks, not a row of petals.
    const outline = (radius: number, rough: number) => {
      const bends = [2, 3, 5].map((n) => [n, rng() * 6.3, (rough * (0.6 + rng())) / n] as const);
      c.beginPath();
      for (let j = 0; j < 72; j++) {
        const a = (j * Math.PI) / 36,
          bend = bends.reduce((sum, [n, phase, size]) => sum + size * Math.sin(n * a + phase), 1),
          r = radius * (bend + (rng() - 0.5) * 0.13);
        c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      c.closePath();
    };
    for (const [radius, color] of [
      [60, '#8f867a'],
      [52, '#a89f92'],
      [43, '#7d7468'],
      [33, '#4a443d'],
      [23, '#1c1917'],
      [17, '#070606'],
    ] as const) {
      outline(radius, 0.34);
      c.fillStyle = color;
      c.fill();
    }
    for (let j = 0; j < 420; j++) {
      const a = rng() * Math.PI * 2,
        r = 20 + 74 * rng() ** 1.6;
      c.fillStyle = j % 2 ? '#2a2521a0' : '#b5ab9c70';
      c.fillRect(Math.cos(a) * r, Math.sin(a) * r, 1 + 3 * rng(), 1 + 3 * rng());
    }
  });
  texture.anisotropy = 4;
  return texture;
}

/** How long a stretch of wall is that a shot looks through triangle by triangle, in metres. */
const STRETCH = 2;
/** The same mesh in short stretches. A shot passes most of them by, so ten pellets cost less than one did. */
function stretches(mesh: T.Mesh): T.Mesh[] {
  const { geometry } = mesh,
    at = geometry.getAttribute('position'),
    corners = geometry.index?.array ?? Uint32Array.from({ length: at.count }, (_, i) => i);
  if (corners.length < 3000 || Array.isArray(mesh.material)) return [mesh];
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox!,
    size = max.clone().sub(min),
    axis = (['x', 'y', 'z'] as const).reduce((long, one) => (size[one] > size[long] ? one : long)),
    parts = new Map<number, number[]>(),
    p = new T.Vector3();
  for (let i = 0; i < corners.length; i += 3) {
    const cell = Math.floor((p.fromBufferAttribute(at, corners[i]!)[axis] - min[axis]) / STRETCH),
      part = parts.get(cell);
    if (part) part.push(corners[i]!, corners[i + 1]!, corners[i + 2]!);
    else parts.set(cell, [corners[i]!, corners[i + 1]!, corners[i + 2]!]);
  }
  mesh.updateMatrixWorld();
  return [...parts.values()].map((part) => {
    const piece = new T.BufferGeometry();
    for (const [name, attribute] of Object.entries(geometry.attributes)) piece.setAttribute(name, attribute);
    piece.setIndex(part);
    // Around these triangles only. The corners belong to the whole mesh.
    piece.boundingBox = new T.Box3();
    for (const corner of part) piece.boundingBox.expandByPoint(p.fromBufferAttribute(at, corner));
    piece.boundingSphere = piece.boundingBox.getBoundingSphere(new T.Sphere());
    const stretch = new T.Mesh(piece, mesh.material);
    stretch.userData = mesh.userData;
    stretch.matrixWorld.copy(mesh.matrixWorld);
    return stretch;
  });
}

export function surfaces(
  scene: T.Scene,
  burst: (position: T.Vector3, normal: T.Vector3, metal: boolean) => void,
  /** Solid things that are drawn in another way. */
  more: T.Mesh[],
) {
  // Snapshot only the solid set. Reflections, actors and old marks are never
  // candidates for another mark.
  const solids = scene.children.filter(
    (o): o is T.Mesh =>
      o instanceof T.Mesh && !(o instanceof T.InstancedMesh) && !(o instanceof T.BatchedMesh) && !o.material.transparent,
  )
    .flatMap(stretches)
    .concat(more);
  // Round a bed a box fits far closer than a ball, and most shots go over it.
  for (const { geometry } of solids) if (!geometry.boundingBox) geometry.computeBoundingBox();
  const ray = new T.Raycaster(),
    rotation = new T.Euler(0, 0, 0, 'YXZ');
  const matrix = new T.Matrix3(),
    normal = new T.Vector3(),
    front = new T.Vector3(0, 0, 1);
  const marks = new T.InstancedMesh(
    new T.PlaneGeometry(),
    // Lit like the wall it is in, so that it does not shine in the dark.
    new T.MeshLambertMaterial({
      map: crater(),
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
    192,
  );
  const stamp = new T.Object3D(),
    tone = new T.Color();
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
    // A mark would stay behind in the air when a door swings on.
    if (object.userData.moves) {
      burst(point, normal, metal);
      return;
    }
    stamp.position.copy(point).addScaledVector(normal, 0.001);
    stamp.quaternion.setFromUnitVectors(front, normal);
    stamp.rotateZ(cursor * 2.39996);
    stamp.scale.setScalar(((object.userData.hole as number | undefined) ?? (metal ? 0.15 : 0.24)) * (1 + 0.14 * Math.sin(cursor * 9.6)));
    stamp.updateMatrix();
    marks.setMatrixAt(cursor, stamp.matrix);
    // Bare steel is darker than broken plaster.
    marks.setColorAt(cursor, tone.setScalar(metal ? 0.42 : 1));
    marks.instanceColor!.needsUpdate = true;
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
