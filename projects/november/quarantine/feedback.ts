// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { btn, random, tex } from '../shared/studio';

// Render the transient, low tail and diffuse corridor echoes once on first input.
function sample(ctx: AudioContext, kind: 'shot' | 'hit' | 'down') {
  const shot = kind === 'shot',
    rate = ctx.sampleRate,
    rng = random(49);
  const buffer = ctx.createBuffer(1, Math.ceil(rate * (shot ? 0.86 : 0.46)), rate);
  const data = buffer.getChannelData(0);
  let low = 0,
    phase = 0;
  for (let j = 0; j < data.length; j++) {
    const t = j / rate,
      noise = rng() * 2 - 1;
    low += (noise - low) * (shot ? 0.15 : 0.066);
    phase += (2 * Math.PI * ((kind === 'down' ? 46 : 75) + (shot ? 152 : 90) * Math.exp(-t * 45))) / rate;
    const body = Math.sin(phase) * 0.32 * Math.exp(-t * (kind === 'down' ? 11 : 21));
    const crack = (noise - low) * Math.exp(-t * (shot ? 95 : 180)) * (shot ? 0.4 : 0.14);
    data[j] = (body + crack + low * 1.2 * Math.exp(-t * (shot ? 7 : 13))) * Math.min(1, t * 1600);
    if (shot)
      for (const delay of [0.063, 0.109, 0.166]) {
        const index = j - Math.floor(rate * delay);
        if (index >= 0) data[j] += data[index] * 0.18;
      }
  }
  return buffer;
}

export function soundscape() {
  let ctx: AudioContext | undefined,
    bus: GainNode | undefined,
    muted = false;
  let sounds: Record<'shot' | 'hit' | 'down', AudioBuffer> | undefined;
  const toggle = btn('Sound on', () => {
    muted = !muted;
    toggle.textContent = muted ? 'Sound off' : 'Sound on';
    if (!muted) unlock();
    if (ctx && bus) bus.gain.setTargetAtTime(muted ? 0 : 0.55, ctx.currentTime, 0.008);
  });
  function failed() {
    muted = true;
    toggle.textContent = 'Audio unavailable';
    toggle.disabled = true;
  }
  function unlock() {
    if (muted) return;
    try {
      if (!ctx) {
        ctx = new AudioContext();
        bus = ctx.createGain();
        bus.gain.value = 0.55;
        bus.connect(ctx.destination);
        sounds = { shot: sample(ctx, 'shot'), hit: sample(ctx, 'hit'), down: sample(ctx, 'down') };
      }
      if (ctx.state === 'suspended') void ctx.resume().catch(failed);
    } catch {
      failed();
    }
  }
  function play(kind: 'shot' | 'hit' | 'down') {
    if (muted || !ctx || !sounds || !bus) return;
    const voice = ctx.createBufferSource();
    voice.buffer = sounds[kind];
    voice.playbackRate.value = 0.94 + Math.random() * 0.12;
    voice.connect(bus);
    voice.start(ctx.currentTime + (kind === 'shot' ? 0 : 0.055));
  }
  return { play, unlock };
}

export function debris(scene: T.Scene) {
  const particles = Array.from({ length: 72 }, () => ({
    position: new T.Vector3(),
    velocity: new T.Vector3(),
    life: 0,
    color: new T.Color(),
    size: 1,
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
    return { sprite, life: 0 };
  });
  let cloudIndex = 0;
  const organic = [0x582e24, 0xaf906e, 0x453328, 0x67372f];
  const plaster = [0x756554, 0xe9d6bd, 0x473e35, 0xb4a492];
  const steel = [0xb0ada5, 0x5c5346, 0xf7c577, 0x383530];
  scene.add(dust);
  let cursor = 0;
  function burst(point: T.Vector3, down: boolean) {
    for (let j = 0; j < (down ? 24 : 14); j++) {
      const p = particles[cursor]!;
      cursor = (cursor + 1) % particles.length;
      p.life = 0.2 + rng() * 0.27;
      p.size = 1;
      p.color.setHex(organic[j % 4]!);
      p.velocity.set(rng() * 3 - 1.5, rng() * 2.7 - 0.3, rng() * 2 - 1);
      p.position.copy(point);
    }
    dust.visible = true;
  }
  function scatter(point: T.Vector3, normal: T.Vector3, metal: boolean) {
    const cloud = clouds[cloudIndex++ % clouds.length]!;
    cloud.sprite.visible = true;
    cloud.sprite.position.copy(point).addScaledVector(normal, 0.055);
    cloud.life = metal ? 0.17 : 0.39;
    for (let i = 0; i < 20; i++) {
      const p = particles[cursor]!;
      cursor = (cursor + 1) % particles.length;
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
    if (!dust.visible) return;
    let count = 0;
    for (const p of particles) {
      if (p.life <= 0) continue;
      p.life = Math.max(0, p.life - dt);
      p.velocity.y -= dt * 8;
      p.position.addScaledVector(p.velocity, dt);
      if (p.position.y < 0.018 && p.velocity.y < 0) {
        p.position.y = 0.018;
        p.velocity.y *= -0.32;
        p.velocity.x *= 0.66;
        p.velocity.z *= 0.66;
      }
      transform.position.copy(p.position);
      dust.setColorAt(count, p.color);
      transform.scale.set(0.025, 0.052, 0.024).multiplyScalar(p.life * p.size);
      transform.rotation.set(p.life * 16, count, p.velocity.x);
      transform.updateMatrix();
      dust.setMatrixAt(count++, transform.matrix);
    }
    dust.count = count;
    dust.visible = count > 0;
    dust.instanceMatrix.needsUpdate = true;
    if (dust.instanceColor) dust.instanceColor.needsUpdate = true;
  }
  return { burst, scatter, tick, clear };
}
