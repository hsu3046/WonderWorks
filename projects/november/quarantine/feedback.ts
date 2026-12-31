// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { random, tex } from '../shared/studio';

export function debris(scene: T.Scene) {
  const particles = Array.from({ length: 240 }, () => ({
    position: new T.Vector3(),
    velocity: new T.Vector3(),
    life: 0,
    color: new T.Color(),
    size: 1,
    blood: false,
    stain: false,
  }));
  const dust = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 0),
    new T.MeshStandardMaterial({ roughness: 1 }),
    particles.length,
  );
  dust.frustumCulled = false;
  dust.visible = false;
  const transform = new T.Object3D(),
    rng = random(235);
  const powder = tex(128, 128, (c) => {
    const gradient = c.createRadialGradient(64, 64, 0, 64, 64, 62);
    gradient.addColorStop(0, '#e6dcd0ee');
    gradient.addColorStop(0.48, '#c1b29c78');
    gradient.addColorStop(1, '#aa998100');
    c.fillStyle = gradient;
    c.fillRect(0, 0, 128, 128);
  });
  const clouds = Array.from({ length: 8 }, () => {
    const sprite = new T.Sprite(new T.SpriteMaterial({ map: powder, depthWrite: false, transparent: true }));
    sprite.renderOrder = 3;
    sprite.visible = false;
    scene.add(sprite);
    return { sprite, life: 0, blood: false, drift: new T.Vector3() };
  });
  let cloudIndex = 0;
  const organic = [0x700c0c, 0xaa1811, 0x430909, 0x881715];
  const plaster = [0x756554, 0xe9d6bd, 0x473e35, 0xb4a492];
  const steel = [0xb0ada5, 0x5c5346, 0xf7c577, 0x383530];
  scene.add(dust);
  let cursor = 0;
  // Reuse a small set of floor marks even in long waves.
  const stains = new T.InstancedMesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({
    map: tex(128, 128, (c) => {
      c.fillStyle = '#500708';
      for (let i = 0; i < 85; i++) {
        const a = rng() * Math.PI * 2, r = rng() ** 2 * 58;
        c.beginPath();
        c.arc(64 + r * Math.cos(a), 64 + r * Math.sin(a), (1 - r / 64) * (1 + 10 * rng()), 0, Math.PI * 2);
        c.fill();
      }
    }),
    transparent: true, opacity: 0.78, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1,
  }), 48);
  stains.count = 0;
  stains.frustumCulled = false;
  scene.add(stains);
  let nextStain = 0;
  function clearStains() {
    nextStain = stains.count = 0;
    for (const p of particles) if (p.blood) p.life = 0;
    for (const c of clouds) if (c.blood) {
      c.life = 0;
      c.sprite.visible = false;
    }
  }
  function burst(point: T.Vector3, direction: T.Vector3, head: boolean, down: boolean, power: number, calm: boolean) {
    const force = (calm ? 0.48 : 1) * Math.sqrt(power);
    const cloud = clouds[cloudIndex++ % clouds.length]!;
    cloud.blood = true;
    cloud.life = calm ? 0.12 : 0.24;
    cloud.sprite.position.copy(point);
    cloud.drift.copy(direction).multiplyScalar(force * 0.85);
    cloud.sprite.material.color.setHex(0xa0060b);
    const count = calm ? 10 : head ? 54 : down ? 32 : 19;
    for (let j = 0; j < count; j++) {
      const p = particles[cursor]!;
      cursor = (cursor + 1) % particles.length;
      p.blood = true;
      p.stain = j < (head ? 4 : 2);
      p.life = p.stain ? 1.15 : 0.39 + rng() * 0.48;
      p.size = (head && j < 8 ? 1.65 : 0.26 + 0.55 * rng()) * Math.sqrt(power);
      p.color.setHex(organic[j % 4]!);
      // Some droplets rebound toward the shooter, the rest follow the shot.
      const speed = (j % 3 === 0 ? -1 : 1) * (0.75 + rng() * 2.6);
      p.velocity.set(rng() * 3 - 1.5, rng() * 3.5 - 1.15, rng() * 3 - 1.5);
      p.velocity.addScaledVector(direction, speed).multiplyScalar(force);
      p.position.copy(point);
    }
    dust.visible = true;
  }
  function scatter(point: T.Vector3, normal: T.Vector3, metal: boolean) {
    const cloud = clouds[cloudIndex++ % clouds.length]!;
    cloud.blood = false;
    cloud.sprite.material.color.setHex(0xffffff);
    cloud.sprite.visible = true;
    cloud.sprite.position.copy(point).addScaledVector(normal, 0.055);
    cloud.life = metal ? 0.17 : 0.39;
    for (let i = 0; i < 20; i++) {
      const p = particles[cursor]!;
      cursor = (cursor + 1) % particles.length;
      p.blood = p.stain = false;
      p.position.copy(point).addScaledVector(normal, 0.025);
      p.velocity.set((rng() - 0.5) * 3.5, rng() * 3.4 - 1.2, (rng() - 0.5) * 3.5);
      p.velocity.addScaledVector(normal, 0.38 + rng() * 1.9 - p.velocity.dot(normal));
      p.life = 0.32 + rng() * 0.43;
      p.size = (metal ? 0.65 : 1.1) * (0.52 + rng());
      p.color.setHex((metal ? steel : plaster)[i % 4]!);
    }
    dust.visible = true;
  }
  function clear() {
    clearStains();
    for (const p of particles) p.life = 0;
    dust.visible = false;
    for (const c of clouds) {
      c.life = 0;
      c.sprite.visible = false;
    }
  }
  function tick(dt: number) {
    for (const c of clouds) {
      if (c.life <= 0) continue;
      c.life = Math.max(0, c.life - dt);
      c.sprite.visible = c.life > 0;
      if (c.blood) {
        c.sprite.position.addScaledVector(c.drift, dt);
        c.sprite.scale.setScalar(0.74 - 2.16 * c.life);
        c.sprite.material.opacity = c.life * 3.5;
        continue;
      }
      c.sprite.position.y += dt * 0.21;
      c.sprite.scale.setScalar(0.79 - 1.47 * c.life);
      c.sprite.material.opacity = c.life * 1.76;
    }
    if (!dust.visible) return;
    let count = 0;
    for (const p of particles) {
      if (p.life <= 0) continue;
      p.life = Math.max(0, p.life - dt);
      p.velocity.y -= dt * 8;
      p.position.addScaledVector(p.velocity, dt);
      if (p.position.y < 0.018 && p.velocity.y < 0) {
        if (p.blood) {
          if (p.stain) {
            transform.position.set(p.position.x, 0.006, p.position.z);
            transform.rotation.set(-Math.PI / 2, 0, rng() * Math.PI);
            transform.scale.set(0.24 + rng() * 0.31, 0.19 + rng() * 0.21, 1);
            transform.updateMatrix();
            stains.setMatrixAt(nextStain, transform.matrix);
            nextStain = (nextStain + 1) % stains.instanceMatrix.count;
            stains.count = Math.min(stains.instanceMatrix.count, stains.count + 1);
            stains.instanceMatrix.needsUpdate = true;
          }
          p.life = 0;
          continue;
        }
        p.position.y = 0.018;
        p.velocity.y *= -0.32;
        p.velocity.x *= 0.66;
        p.velocity.z *= 0.66;
      }
      transform.position.copy(p.position);
      dust.setColorAt(count, p.color);
      transform.scale.set(0.025, 0.052, 0.024).multiplyScalar(p.life * p.size);
      transform.rotation.set(p.life * 16, p.velocity.z, p.velocity.x);
      transform.updateMatrix();
      dust.setMatrixAt(count++, transform.matrix);
    }
    dust.count = count;
    dust.visible = count > 0;
    dust.instanceMatrix.needsUpdate = true;
    if (dust.instanceColor) dust.instanceColor.needsUpdate = true;
  }
  return { burst, scatter, tick, clear, clearStains };
}
