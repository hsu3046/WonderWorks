// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { MeshBasicNodeMaterial } from 'three/webgpu';
import {
  atan,
  cameraPosition,
  cameraProjectionMatrix,
  cameraViewMatrix,
  color,
  float,
  length,
  mix,
  normalize,
  positionWorld,
  positionLocal,
  reflect,
  reflector,
  smoothstep,
  texture,
  uniform,
  vec2,
  vec3,
  vec4,
  uv,
} from 'three/tsl';
import { halfDepth, halfWidth, splashDuration, type Rider } from './physics';

// A periodic wave field. Store both horizontal derivatives and the height,
// so each moving swell needs just one filtered sample per fragment.
function slopes() {
  const n = 256;
  const buffer = new Uint8Array(n * n * 4);
  const waves = Array.from({ length: 34 }, (_, i) => {
    const angle = i * 2.39996;
    const k = 4 + Math.floor(i * 0.86);
    const sine = Float32Array.from({ length: n }, (_, j) => Math.sin((j * 2 * Math.PI) / n + i * 17));
    return { x: Math.round(k * Math.cos(angle)), z: Math.round(k * Math.sin(angle) * 1.55), sine, k };
  });
  const encode = (v: number) => T.MathUtils.clamp(128 + v * 21, 0, 255);
  for (let z = 0; z < n; z++)
    for (let x = 0; x < n; x++) {
      let dx = 0,
        dz = 0,
        h = 0;
      for (const wave of waves) {
        const phase = (x * wave.x + z * wave.z) & 255;
        const slope = wave.sine[phase]! / wave.k;
        dx += slope * wave.x;
        dz += slope * wave.z;
        h += (wave.sine[(phase + 192) & 255]! * 9) / wave.k;
      }
      const j = (z * n + x) * 4;
      buffer[j] = encode(dx);
      buffer[j + 1] = encode(dz);
      buffer[j + 2] = encode(h);
      buffer[j + 3] = 255;
    }
  const map = new T.DataTexture(buffer, n, n);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.generateMipmaps = true;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.magFilter = T.LinearFilter;
  map.anisotropy = 4;
  map.needsUpdate = true;
  return map;
}

// Draws what stands over the sea once more, seen from below its surface.
// The painted shore is left out, because the water looks that up in one small texture.
// Where nothing stands the picture stays empty, so its alpha tells the two apart.
function likeness(shore: T.Object3D) {
  const picture = reflector({ resolutionScale: 0.5, generateMipmaps: true, bounces: false, samples: 4 });
  const { reflector: pass, target } = picture;
  // The shaders are translated before there is a picture, and a slow device goes without one.
  const shown = uniform(0);
  target.rotateX(-Math.PI / 2);
  shore.add(target);
  const draw = pass.updateBefore.bind(pass);
  pass.updateBefore = (frame) => {
    const { scene } = frame;
    if (!scene || !shown.value) return;
    const { background } = scene;
    shore.visible = false;
    scene.background = null;
    try {
      return draw(frame);
    } finally {
      scene.background = background;
      shore.visible = true;
    }
  };
  return { picture, shown };
}

export function ocean(sky: T.Texture, start: number, shore: T.Object3D) {
  const material = new MeshBasicNodeMaterial({ transparent: true, fog: false, toneMapped: false });
  const clock = uniform(0),
    hit = uniform(new T.Vector2()),
    age = uniform(0),
    strength = uniform(0);
  // Raise the waterline itself at the pier and along the outgoing pressure wave.
  const reach = uniform(30);
  const base = positionLocal.xz.mul(reach);
  const world = base.add(cameraPosition.xz);
  const crest = length(world.sub(hit)).sub(age.mul(2.65));
  const heave = world
    .dot(vec2(1.5, 2.5))
    .sub(clock.mul(2.1))
    .sin()
    .mul(0.022)
    .add(world.dot(vec2(3.3, -1.4)).add(clock.mul(2.8)).sin().mul(0.013));
  const surge = crest.mul(9).cos().mul(crest.mul(crest).mul(-4).exp()).mul(strength).mul(0.095);
  material.positionNode = vec3(base.x, heave.add(surge), base.y);
  const field = slopes();
  const p = positionWorld.xz;
  const eye = normalize(cameraPosition.sub(positionWorld));
  const swell = texture(field, p.mul(0.055).add(vec2(0.027, 0.047).mul(clock))).rgb.sub(0.5);
  const chop = texture(field, p.yx.mul(0.167).add(vec2(-0.069, 0.021).mul(clock))).grb.sub(0.5);
  const fine = texture(field, p.mul(0.72).add(clock.mul(0.13))).rgb.sub(0.5);
  const noise = swell.add(chop.mul(0.38)).add(fine.mul(0.115));
  const delta = p.sub(hit);
  const distance = length(delta);
  const phase = distance.sub(age.mul(2.65)).add(noise.z.mul(0.16));
  const wake = phase.mul(16).sin().mul(phase.mul(phase).mul(-2.2).exp()).mul(strength);
  const slope = noise.xy.mul(0.145).add(delta.div(distance.max(0.05)).mul(wake.mul(0.31)));
  const normal = normalize(vec3(slope.x, 1, slope.y));
  const mirror = reflect(eye.negate(), normal);
  const azimuth = float(start)
    .sub(atan(mirror.x, mirror.z))
    .div(2 * Math.PI);
  const cosine = normal.dot(eye).saturate();
  // Resolve more of the shoreline at grazing angles. Choppy water
  // broadens the reflection through the existing mip chain.
  const blur = cosine.mul(0.86).add(noise.z.abs().mul(0.64)).add(1.78);
  const horizon = texture(sky, vec2(azimuth, mirror.y.abs().mul(2.7).clamp(0.028, 0.96))).level(blur).rgb;
  // Follow the bent ray for a few metres and look up where it ends in the mirrored picture.
  // So a ripple nearby pulls the reflection far apart, and one far away hardly moves it.
  const { picture: image, shown } = likeness(shore);
  const end = positionWorld.add(vec3(mirror.x, mirror.y.max(0.02).negate(), mirror.z).mul(3));
  const clip = cameraProjectionMatrix.mul(cameraViewMatrix).mul(vec4(end, 1));
  image.uvNode = vec2(clip.x.negate(), clip.y.negate()).div(clip.w).mul(0.5).add(0.5);
  image.levelNode = blur.sub(1.2).max(0);
  const reflection = horizon.mul(image.a.mul(shown).oneMinus()).add(image.rgb.mul(shown));
  const fresnel = cosine.oneMinus().pow(4).mul(0.72).add(0.065);
  const sun = mirror.dot(normalize(vec3(-22, 38, 18))).saturate();
  const gleam = sun.pow(480).mul(2).add(sun.pow(48).mul(0.085));
  const rim = p.abs().sub(vec2(halfWidth, halfDepth)).max(0);
  const edge = length(rim);
  const deep = mix(color(0x005478), color(0x009c9f), smoothstep(0.08, 0.85, eye.y));
  const water = mix(deep.mul(noise.z.mul(0.37).add(1)), reflection, fresnel)
    .add(gleam)
    .mul(smoothstep(0, 1.5, edge).mul(0.39).add(0.61));
  const froth = smoothstep(-0.08, 0.55, noise.z.add(chop.x).add(fine.r)).mul(
    smoothstep(0.04, 0.41, phase.abs())
      .oneMinus()
      .add(smoothstep(0.1, 1.05, distance).oneMinus())
      .mul(strength),
  );
  material.colorNode = mix(water, color(0xdffaff), froth.saturate());
  material.opacityNode = smoothstep(0.54, 1, length(uv().sub(0.5)).mul(2)).oneMinus();
  const disk = new T.RingGeometry(0, 1, 160, 68).rotateX(-Math.PI / 2);
  // Concentrate samples beneath the camera and keep the fade in radial UV space.
  const vertices = disk.attributes.position!;
  for (let i = 0; i < vertices.count; i++) {
    const x = vertices.getX(i),
      z = vertices.getZ(i);
    const radius = Math.hypot(x, z);
    vertices.setXYZ(i, x * radius, 0, z * radius);
    disk.attributes.uv!.setXY(i, 0.5 + (x * radius) / 2, 0.5 - (z * radius) / 2);
  }
  const mesh = new T.Mesh(disk, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -4;
  return {
    mesh,
    /** Whether the sea also reflects the piers, the ring and the skater. */
    reflect(on: boolean) {
      shown.value = on ? 1 : 0;
    },
    update(height: number, dt: number, b: Rider) {
      reach.value = Math.max(30, height * 13);
      clock.value += dt;
      if (b.splash > 0) {
        age.value = splashDuration - b.splash;
        strength.value =
          (1 - T.MathUtils.smoothstep(age.value, 0.3, splashDuration)) * Math.min(1.4, b.entrySpeed / 4);
        hit.value.set(b.x, b.z);
      } else strength.value = 0;
    },
  };
}
