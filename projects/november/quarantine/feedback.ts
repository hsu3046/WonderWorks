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
    organic: false,
    spin: 0,
    width: 1,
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
  // Deform matching vertices together so the torn edge stays closed as it tumbles.
  const tissue = new T.IcosahedronGeometry(1, 1);
  const vertices = tissue.getAttribute('position'), tones = [];
  for (let i = 0; i < vertices.count; i++) {
    const x = vertices.getX(i), y = vertices.getY(i), z = vertices.getZ(i);
    const radius = 0.84 + 0.25 * Math.sin(15 * x + 11 * y + 7 * z);
    vertices.setXYZ(i, x * radius * (1 - y * 0.38), y * radius, z * radius + y * y * 0.33);
    const grain = Math.sin(8 * x - 5 * y + 9 * z);
    const tone = 0.62 + x * 0.24 - y * 0.16 + grain * 0.19;
    tones.push(tone, tone * (0.75 + grain * 0.21), tone * (0.72 - grain * 0.13));
  }
  tissue.setAttribute('color', new T.Float32BufferAttribute(tones, 3));
  tissue.computeVertexNormals();
  const fragments = new T.InstancedMesh(tissue,
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.94 }), particles.length);
  fragments.frustumCulled = false;
  fragments.visible = false;
  scene.add(fragments);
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
    return { sprite, life: 0 };
  });
  let cloudIndex = 0;
  const flesh = [0xa66049, 0x682629, 0x924434, 0x78312a, 0xb3775e];
  const flecks = [0x642825, 0x42191d, 0x853e2a];
  const plaster = [0x756554, 0xe9d6bd, 0x473e35, 0xb4a492];
  const steel = [0xb0ada5, 0x5c5346, 0xf7c577, 0x383530];
  scene.add(dust);
  let cursor = 0;
  // Reuse a small set of floor marks even in long waves.
  const stains = new T.InstancedMesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({
    map: tex(128, 128, (c) => {
      const dry = c.createRadialGradient(57, 61, 1, 65, 65, 63);
      dry.addColorStop(0, '#33131a');
      dry.addColorStop(0.36, '#60211b');
      dry.addColorStop(1, '#803b29');
      for (let i = 0; i < 85; i++) {
        const a = rng() * Math.PI * 2, r = rng() ** 2 * 58;
        c.fillStyle = i % 3 ? dry : rng() < 0.5 ? '#44121782' : '#9b482b6b';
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
    for (const p of particles) if (p.organic) p.life = 0;
    fragments.visible = false;
  }
  function burst(point: T.Vector3, direction: T.Vector3, head: boolean, down: boolean, shotgunPower: number | undefined, calm: boolean) {
    const shotgun = shotgunPower !== undefined;
    const scale = shotgun ? Math.sqrt(shotgunPower) : 0.67;
    const force = (calm ? 0.48 : 1) * scale;
    const count = shotgun ? (calm ? 5 : head ? 26 : down ? 16 : 9) : (calm ? 2 : head ? 7 : down ? 5 : 3);
    for (let j = 0; j < count; j++) {
      const p = particles[cursor]!;
      cursor = (cursor + 1) % particles.length;
      p.organic = true;
      p.stain = shotgun ? j === 0 || (head && j === 1) : down && j === 0;
      p.life = 1.15;
      const large = shotgun && j < (calm ? 1 : head ? 9 : down ? 5 : 3);
      p.size = (large ? 0.021 + 0.022 * rng() : 0.005 + 0.012 * rng()) * scale;
      p.width = 0.36 + 0.59 * rng();
      p.spin = (rng() < 0.5 ? -1 : 1) * (6 + 16 * rng());
      const palette = large ? flesh : flecks;
      p.color.setHex(palette[Math.floor(rng() * palette.length)]!);
      // Heavier pieces separate slowly from the impact and fall close to the body.
      const speed = (j % 3 === 0 ? -1 : 1) * (0.45 + rng() * 2.5);
      p.velocity.set(rng() * 4.2 - 2.1, rng() * 3.8 - 1.15, rng() * 3 - 1.5);
      p.velocity.addScaledVector(direction, speed).multiplyScalar(force * (large ? 0.74 : 1.1));
      p.position.copy(point);
    }
    fragments.visible = true;
  }
  function scatter(point: T.Vector3, normal: T.Vector3, metal: boolean) {
    const cloud = clouds[cloudIndex++ % clouds.length]!;
    cloud.sprite.visible = true;
    cloud.sprite.position.copy(point).addScaledVector(normal, 0.055);
    cloud.life = metal ? 0.17 : 0.39;
    for (let i = 0; i < 20; i++) {
      const p = particles[cursor]!;
      cursor = (cursor + 1) % particles.length;
      p.organic = p.stain = false;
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
      c.sprite.position.y += dt * 0.21;
      c.sprite.scale.setScalar(0.79 - 1.47 * c.life);
      c.sprite.material.opacity = c.life * 1.76;
    }
    if (!dust.visible && !fragments.visible) return;
    let count = 0, pieces = 0;
    for (const p of particles) {
      if (p.life <= 0) continue;
      p.life = Math.max(0, p.life - dt);
      p.velocity.y -= dt * (p.organic ? 9.81 : 8);
      p.position.addScaledVector(p.velocity, dt);
      if (p.position.y < 0.018 && p.velocity.y < 0) {
        if (p.organic) {
          if (p.stain) {
            transform.position.set(p.position.x, 0.006, p.position.z);
            transform.rotation.set(-Math.PI / 2, 0, rng() * Math.PI);
            transform.scale.set(0.12 + rng() * 0.15, 0.09 + rng() * 0.12, 1).multiplyScalar(Math.min(1, p.size / 0.02));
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
      if (p.organic) {
        fragments.setColorAt(pieces, p.color);
        transform.scale.set(p.width, 1, 0.29 + 0.27 * p.width).multiplyScalar(p.size);
        transform.rotation.set(p.life * p.spin, p.spin + p.life * 5, p.life * p.spin * 0.61);
        transform.updateMatrix();
        fragments.setMatrixAt(pieces++, transform.matrix);
        continue;
      }
      dust.setColorAt(count, p.color);
      transform.scale.set(0.025, 0.052, 0.024).multiplyScalar(p.life * p.size);
      transform.rotation.set(p.life * 16, p.velocity.z, p.velocity.x);
      transform.updateMatrix();
      dust.setMatrixAt(count++, transform.matrix);
    }
    fragments.count = pieces;
    fragments.visible = pieces > 0;
    if (pieces) {
      fragments.instanceMatrix.needsUpdate = true;
      fragments.instanceColor!.needsUpdate = true;
    }
    dust.count = count;
    dust.visible = count > 0;
    dust.instanceMatrix.needsUpdate = true;
    if (dust.instanceColor) dust.instanceColor.needsUpdate = true;
  }
  return { burst, scatter, tick, clear, clearStains };
}
