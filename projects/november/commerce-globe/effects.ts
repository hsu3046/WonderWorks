// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { funbox, funboxHeight, paintDepth } from './lines.ts';
import { pathAt } from './connections.ts';
import {
  bankPad,
  bankHeight,
  launchHeight,
  onDeck,
  parkHeight,
  rollerHeight,
  seaLevel,
  immersion,
  splashDuration,
  type Rider,
} from './physics.ts';

/** Paint and tile layers sit a little above the physical surface. */
export function surfaceHeight(x: number, z: number) {
  let y = 0.0125;
  if (z >= -16.6 && z <= -13) y = 0.031;
  if (x >= -1.5 && x <= 17.5 && z >= -10 && z <= -4.6) y = 0.034;
  if (x >= 12.11 && x <= 12.99 && Math.abs(z + 0.7) <= 10.2) y = 0.028;
  const drop = launchHeight(x, z);
  if (drop > 0) y = Math.max(y, drop + 0.045);
  if (Math.abs(x - bankPad.x) <= bankPad.halfX && Math.abs(z - bankPad.z) <= bankPad.halfZ) y = Math.max(y, bankHeight(x, z) + 0.035);
  const roller = rollerHeight(x, z);
  if (roller > 0) y = Math.max(y, roller + 0.025);
  if (Math.abs(x - funbox.x) <= funbox.half && Math.abs(z - funbox.z) <= funbox.width)
    y = funboxHeight(x, z) + 0.04;
  const pier = pathAt(x, z);
  if (pier) y = Math.max(y, pier.y + paintDepth(pier.line));
  return Math.max(y, parkHeight(x, z));
}

// Two narrow ribbons with feathered edges share a fixed-size circular buffer.
export function skidMarks(scene: T.Scene) {
  const capacity = 768,
    stride = 12;
  const geometry = new T.BufferGeometry();
  // WebGPURenderer re-uploads DynamicDrawUsage even with no change.
  // Use explicit versions and ranges so stationary wheels cost no uploads.
  const positions = new T.BufferAttribute(new Float32Array(capacity * stride * 3), 3);
  const colors = new T.BufferAttribute(new Float32Array(capacity * stride * 4), 4);
  const indices: number[] = [];
  for (let i = 0; i < capacity * stride; i += 6) {
    for (let j = i; j < i + 2; j++) indices.push(j, j + 3, j + 1, j + 1, j + 3, j + 4);
  }
  geometry.setIndex(indices);
  geometry.setAttribute('position', positions);
  geometry.setAttribute('color', colors);
  geometry.setDrawRange(0, 0);
  const marks = new T.Mesh(
    geometry,
    new T.MeshBasicMaterial({
      transparent: true,
      vertexColors: true,
      side: T.DoubleSide,
      depthWrite: false,
      forceSinglePass: true,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  marks.visible = false;
  marks.frustumCulled = false;
  scene.add(marks);
  const born = new Float64Array(capacity),
    strength = new Float32Array(capacity);
  const previous = [new T.Vector3(), new T.Vector3()];
  let count = 0,
    head = 0,
    linked = false;
  function clear() {
    marks.visible = false;
    count = head = 0;
    linked = false;
    geometry.setDrawRange(0, 0);
  }
  function update(r: Rider, wheels: readonly T.Vector3[], braking: boolean, now: number) {
    const moving = r.grounded && !r.grinding && r.speed > 0.18 && wheels.every((w) => onDeck(w.x, w.z));
    if (!moving) linked = false;
    else {
      const distance = previous[0]!.distanceTo(wheels[0]!);
      if (!linked || distance > 1.85 || distance >= 0.095) {
        if (linked && distance <= 1.85) {
          const intensity = 0.15 + Math.abs(r.turn) * 0.095 + (braking ? 0.13 : 0);
          const across = wheels[1]!,
            from = wheels[0]!;
          const dx = (across.x - from.x) * 0.11,
            dz = (across.z - from.z) * 0.11;
          for (let i = 0; i < 2; i++) {
            for (let end = 0; end < 2; end++) {
              const p = (end ? wheels : previous)[i]!;
              for (let side = -1; side <= 1; side++) {
                const x = p.x + dx * side,
                  z = p.z + dz * side;
                positions.setXYZ(head * stride + i * 6 + end * 3 + side + 1, x, surfaceHeight(x, z) + 0.008, z);
              }
            }
          }
          // Only one ribbon segment changes position on each accepted sample.
          positions.clearUpdateRanges();
          positions.addUpdateRange(head * stride * 3, stride * 3);
          born[head] = now;
          strength[head] = intensity;
          head = (head + 1) % capacity;
          count = Math.min(capacity, count + 1);
          marks.visible = true;
          geometry.setDrawRange(0, count * 24);
          positions.needsUpdate = true;
        }
        previous[0]!.copy(wheels[0]!);
        previous[1]!.copy(wheels[1]!);
        linked = true;
      }
    }
    let live = false, first = count, last = -1;
    for (let i = 0; i < count; i++) {
      const fade = 1 - T.MathUtils.smoothstep(now - born[i]!, 2, 7);
      const alpha = Math.fround(fade * strength[i]!);
      if (alpha > 0) live = true;
      if (colors.getW(i * stride + 1) === alpha) continue;
      first = Math.min(first, i);
      last = i;
      for (let j = 1; j < stride; j += 3) colors.setXYZW(i * stride + j, 0.065, 0.042, 0.052, alpha);
    }
    if (!live && count) clear();
    else if (last >= first) {
      colors.clearUpdateRanges();
      colors.addUpdateRange(first * stride * 4, (last - first + 1) * stride * 4);
      colors.needsUpdate = true;
    }
  }
  return { clear, update };
}

export function splashEffect(scene: T.Scene) {
  // The flared sheet follows the first displacement of water. Its rim
  // breaks up unevenly, leaving the smaller ballistic droplets behind.
  const segments = 112;
  const bands = 5;
  const sheet = new T.PlaneGeometry(1, 1, segments, bands);
  const vertices = sheet.attributes.position!;
  if (vertices instanceof T.BufferAttribute) vertices.setUsage(T.DynamicDrawUsage);
  const tint = new T.BufferAttribute(new Float32Array(vertices.count * 4), 4).setUsage(T.DynamicDrawUsage);
  sheet.setAttribute('color', tint);
  const crown = new T.Mesh(
    sheet,
    new T.MeshBasicMaterial({
      transparent: true,
      vertexColors: true,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
      toneMapped: false,
    }),
  );
  const foam = new T.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false });
  const drops = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), foam, 560);
  drops.frustumCulled = crown.frustumCulled = false;
  const particle = new T.Object3D();
  const up = new T.Vector3(0, 1, 0),
    velocity = new T.Vector3();
  let seed = 302;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const spray = Array.from({ length: drops.count }, (_, i) => {
    const a = rand() * 2 * Math.PI;
    const mist = i < 365;
    drops.setColorAt(i, new T.Color().setRGB(0.49 + rand() * 0.5, 0.88 + rand() * 0.12, 1));
    return {
      x: Math.cos(a),
      z: Math.sin(a),
      delay: rand() * (mist ? 0.21 : 0.085),
      speed: 0.65 + rand() * 2.8,
      lift: 1.25 + rand() * (mist ? 4.25 : 3.05),
      size: mist ? 0.006 + rand() * 0.016 : 0.016 + rand() * 0.026,
    };
  });
  scene.add(crown, drops);
  crown.visible = drops.visible = false;
  return (r: Rider) => {
    drops.visible = r.splash > 0;
    if (!drops.visible) {
      crown.visible = false;
      return;
    }
    const { age: t } = immersion(r);
    const force = T.MathUtils.clamp((r.entrySpeed + 0.22 * Math.hypot(r.entryX, r.entryZ)) / 5, 0.78, 1.33);
    const linger = 1 - T.MathUtils.smoothstep(t, 0.37, splashDuration);
    crown.visible = t < 0.52;
    if (crown.visible) {
      const drift = 0.085 * (1 - Math.exp(-t * 9));
      crown.position.set(r.x + r.entryX * drift, seaLevel, r.z + r.entryZ * drift);
      const lift = force * t * 8.4 * Math.exp(-5.9 * t) * (1 - T.MathUtils.smoothstep(t, 0.25, 0.52));
      for (let i = 0; i <= segments; i++) {
        const a = (i * 2 * Math.PI) / segments;
        const ridge =
          0.82 +
          0.27 * Math.sin(9 * a + 1) +
          0.19 * Math.sin(16 * a) +
          0.15 * Math.cos(25 * a + 0.6) +
          0.12 * Math.cos(39 * a);
        for (let k = 0; k <= bands; k++) {
          const u = k / bands;
          const spread = 0.18 + t * 1.37 + (0.14 + 0.48 * t) * u * u * ridge;
          const j = i + k * (segments + 1);
          vertices.setXYZ(j, Math.cos(a) * spread, lift * u * ridge - 0.025, Math.sin(a) * spread);
          const alpha =
            (0.35 + 0.28 * u) *
            (1 - T.MathUtils.smoothstep(u, 0.48, 1)) *
            T.MathUtils.smoothstep(ridge, 0.09 + u * t, 0.7 + u * t) *
            linger;
          tint.setXYZW(j, 0.09 + 0.81 * u, 0.69 + 0.31 * u, 0.86 + 0.14 * u, alpha);
        }
      }
      tint.needsUpdate = vertices.needsUpdate = true;
    }
    foam.opacity = 0.78 * linger;
    for (let i = 0; i < spray.length; i++) {
      const drop = spray[i]!;
      const age = t - drop.delay;
      const y = age * (drop.lift * force - 7.9 * age);
      if (age < 0 || y < 0) {
        particle.scale.setScalar(0);
      } else {
        const path = (1 - Math.exp(-age * 1.8)) / 1.8;
        const radius = 0.21 + path * drop.speed;
        const drift = 0.32 * path + drop.delay * 0.42;
        particle.position.set(
          r.x + radius * drop.x + drift * r.entryX,
          seaLevel + y,
          r.z + radius * drop.z + drift * r.entryZ,
        );
        velocity.set(
          drop.x * drop.speed + 0.32 * r.entryX,
          drop.lift * force - age * 15.8,
          drop.z * drop.speed + 0.32 * r.entryZ,
        );
        const size = drop.size * (1 - age * 0.62);
        particle.scale.set(size, size * (1 + velocity.length() * 0.29), size);
        particle.quaternion.setFromUnitVectors(up, velocity.normalize());
      }
      particle.updateMatrix();
      drops.setMatrixAt(i, particle.matrix);
    }
    drops.instanceMatrix.needsUpdate = true;
  };
}

// A pair of paper sprays just ahead of the board. Use one draw and the simulation clock.
export function celebration(scene: T.Scene) {
  const bits = new T.InstancedMesh(
    new T.PlaneGeometry(0.075, 0.16),
    new T.MeshBasicMaterial({ side: T.DoubleSide }),
    86,
  );
  bits.visible = bits.frustumCulled = false;
  const palette = [0xff5335, 0xffbc22, 0x17e7d8, 0xfffbea, 0x354bba].map(n => new T.Color(n));
  for (let i = 0; i < bits.count; i++) bits.setColorAt(i, palette[i % palette.length]!);
  scene.add(bits);
  let seen = 0, age = 2, dx = 0, dz = 0;
  const piece = new T.Object3D();
  return (b: Rider, dt: number, mission = false) => {
    if (!b.award && !mission) {
      seen = 0;
      age = 2;
    }
    if (mission || (b.award?.challenge && b.award.id !== seen)) {
      seen = b.award?.id ?? 0;
      age = 0;
      dx = Math.sin(b.heading);
      dz = Math.cos(b.heading);
      const ahead = Math.min(6, 0.45 * b.speed);
      bits.position.set(b.x + dx * ahead, b.y, b.z + dz * ahead);
    }
    age += dt;
    bits.visible = age < 1.22 && !b.splash;
    if (!bits.visible) return;
    for (let i = 0; i < bits.count; i++) {
      const side = (i % 2 ? 1 : -1) * (2.2 - age * (2.7 + 2.5 * Math.sin(i * 11)));
      const forward = age * 3 * Math.sin(i * 3.4);
      piece.position.set(side * dz + forward * dx, 0.5 + age * (6 + 3 * Math.cos(i * 13) - 5 * age), forward * dz - side * dx);
      piece.rotation.set(age * 13 + i, i * 5 + age * 7, age * 8 + i);
      piece.scale.setScalar(Math.min(1, (1.22 - age) * 4));
      piece.updateMatrix();
      bits.setMatrixAt(i, piece.matrix);
    }
    bits.instanceMatrix.needsUpdate = true;
  };
}
