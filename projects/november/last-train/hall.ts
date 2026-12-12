// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { box, lamp, material, oval, point, random, rod, smooth } from './runtime/studio';
import { downlight, shaft } from './runtime/film';
import { batch, finish } from './surfaces';
import { carriage } from './carriage';
import { flood } from './reflections';
import { platform } from './platform';

// One depth-tested batch. A fixed seed and film time keep the storm seekable.
function downpour(hall: T.Group) {
  const rng = random(1717);
  const count = 16000;
  const seeds = new Float32Array(count * 4);
  for (let i = 0; i < seeds.length; i++) seeds[i] = rng();
  const quad = new T.PlaneGeometry();
  const geometry = new T.InstancedBufferGeometry();
  geometry.setIndex(quad.index);
  geometry.setAttribute('position', quad.getAttribute('position'));
  geometry.setAttribute('seed', new T.InstancedBufferAttribute(seeds, 4));
  const rain = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { clock: { value: 0 }, storm: { value: 0 }, dropCount: { value: count } },
    vertexShader: `
      attribute vec4 seed;
      uniform float clock, storm, dropCount;
      varying vec2 streak;
      varying float opacity;
      void main(){
        float speed = 8. + 5. * seed.w;
        float h = 16. * fract(seed.y - speed * clock / 16.);
        float wind = .052 + .035 * sin(clock * 1.8 + seed.x * 3.);
        vec3 drop = vec3(9.5 + 23. * seed.x, h, (seed.z - .5) * 20. + (6. - h) * wind);
        float beam = exp(-abs(drop.z) * .23 - abs(drop.x - 22.) * .09);
        float size = fract(seed.w * 83.);
        float activeDrop = smoothstep(0., .13, storm * 1.13 - float(gl_InstanceID) / dropCount);
        opacity = activeDrop * (.055 + .18 * size * size) * (.54 + .95 * beam);
        vec4 eye = modelViewMatrix * vec4(drop, 1.);
        // Limit the projected width during the snap zoom. Longer drops catch more light.
        float scale = -eye.z / projectionMatrix[1][1];
        float trail = min(speed * (.019 + .023 * size), .29 * scale);
        eye.xyz += mat3(modelViewMatrix) * vec3(0., 1., -wind) * position.y * trail;
        eye.x += position.x * clamp(.009 + .009 * size, .003 * scale, .009 * scale);
        streak = position.xy * 2.;
        gl_Position = projectionMatrix * eye;
      }`,
    fragmentShader: `
      varying vec2 streak;
      varying float opacity;
      void main(){
        float edge = 1. - smoothstep(.03, 1., abs(streak.x));
        float tail = (1. - smoothstep(-.8, 1., streak.y)) * smoothstep(-1., -.72, streak.y);
        gl_FragColor = vec4(.48,.65,.79,opacity * edge * tail);
      }`,
  });
  const curtain = new T.Mesh(geometry, rain);
  curtain.frustumCulled = false;
  curtain.layers.set(1);
  hall.add(curtain);
  return (t: number, storm: number) => {
    curtain.visible = storm > 0;
    // Seeds are spatially random, so the active prefix still covers the whole hall.
    geometry.instanceCount = Math.min(count, Math.ceil(count * storm * 1.13));
    rain.uniforms.clock!.value = t;
    rain.uniforms.storm!.value = storm;
  };
}

export function station(scene: T.Scene, camera: T.PerspectiveCamera, halo: T.Texture) {
  const hall = new T.Group();
  scene.add(hall);
  const rust = finish('#593723', 61, 'steel'),
    metal = finish('#555b63', 11, 'steel'),
    concrete = finish('#44444a', 93, 'concrete'),
    black = material('#131519'),
    steel = material('#929ca4', 0.28, 0.72);
  const warm = new T.MeshBasicMaterial({ color: new T.Color(5, 2.48, 0.81) });
  const lampHalo = new T.SpriteMaterial({
    map: halo,
    transparent: true,
    depthWrite: false,
    color: 0xff9b48,
    blending: T.AdditiveBlending,
    opacity: 0.63,
  });
  function light(x: number, z: number, y: number, size: number) {
    box(hall, black, x, y - 0.36, z, 0.084, y + 0.85, 0.084);
    box(hall, metal, x - 0.23, y + 0.17, z, 0.59, 0.095, 0.135);
    oval(hall, warm, x - 0.471, y + 0.084, z, 0.117, 0.077, 0.104);
    const flare = new T.Sprite(lampHalo);
    flare.position.set(x - 0.631, y + 0.06, z);
    flare.scale.set(size, size * 1.22, 1);
    hall.add(flare);
  }

  const gates = platform(hall);
  box(hall, steel, 2, -0.013, 0, 0.32, 0.031, 1.823);
  // Service rail and pipe collars frame the edge as the camera steps outside.
  for (const z of [-1.309, -5.2]) {
    rod(hall, metal, point(7.51, -0.064, z), point(7.51, 11, z), 0.061, 0.061, 14);
    for (const h of [0.26, 0.92, 2.09, 3.6]) box(hall, rust, 7.51, h, z, 0.183, 0.091, 0.183);
  }
  for (const y of [0.34, 0.97]) box(hall, black, 7.51, y, -4.717, 0.063, 0.063, 6.826);
  const barrier = box(hall, metal, 15, 0.021, -4.132, 6.6, 0.536, 0.189);
  barrier.rotation.z = 0.119;
  barrier.rotation.y = -0.42;
  for (const side of [-1, 1]) {
    for (let j = 0; j < 5; j++) {
      const x = 13 + j * 8.3,
        z = side * (8.32 + j * 0.266);
      box(hall, concrete, x, 10, z, 2.693, 21, 2.67);
      box(hall, metal, x, 0.4, z, 2.95, 0.951, 2.872);
      for (let i = -2; i <= 2; i++) {
        box(hall, i === 0 ? black : concrete, x + i * 0.533, 10, z - side * 1.352, 0.092, 20, 0.14);
        box(hall, metal, x - 1.358, 10, z + i * 0.566, 0.064, 20, 0.048);
      }
      box(hall, concrete, x + 2.4, 10, z + side * 3.95, 8.31, 21, 0.634);
      const postX = x - 1.43,
        postZ = z - side * 1.91;
      box(hall, metal, postX, 0.13, postZ, 1.879, 0.45, 1.99);
      light(postX, postZ, 3.04, 3.01);
      if (j < 3) lamp(hall, 0xff9646, 19, 9.8, postX - 0.75, 3.15, postZ);
    }
  }
  box(hall, concrete, 45, 12, 0, 1, 27, 23);
  for (const side of [-1, 1]) {
    for (const x of [16.7, 25.4, 33.74]) {
      box(hall, concrete, x, 9.9, side * 6.72, 0.948, 21, 0.84);
      box(hall, metal, x - 0.446, 10, side * 6.292, 0.087, 21, 0.079);
    }
    const cold = downlight(hall, 0x9cd7f6, 324, 18.4, 15, side * 5.2, 0.416);
    cold.target.position.z = side * 6.86;
  }
  for (const z of [-5.58, -1.3, 1.3, 5.58]) box(hall, concrete, 40, 10, z, 1.89, 21, 1.81);
  batch(hall);

  lamp(hall, 0xffc387, 6.2, 6.3, 4.313, 3.41, -2.77);
  const lost = carriage(hall, halo);
  downlight(hall, 0xc6e7ff, 284, 22.16, 13, -0.2, 0.66);
  lamp(hall, 0xcceafa, 23, 9, 21.64, 7.86, 0.29);
  lamp(hall, 0xaed8ff, 42, 16, 25, 2, -0.63);
  lamp(hall, 0xaedaff, 135, 20, 35, 8, -0.12);
  const overhead = new T.Sprite(
    new T.SpriteMaterial({
      map: halo,
      color: 0xd5efff,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      opacity: 0.68,
    }),
  );
  overhead.position.set(22.055, 6.66, 0.07);
  overhead.scale.set(4.3, 1.19, 1);
  hall.add(overhead);
  const rng = random(711);
  const beams: { power: T.IUniform<number>; strength: number }[] = [];
  for (const [x, z, r, strength] of [
    [27, 0, 6.92, 0.347],
    [22.1, 0.2, 2.67, 0.122],
    [23.1, -1.14, 0.886, 0.113],
    [22.6, 1, 0.689, 0.091],
    [36, 0, 7.291, 0.49],
    [21, 6.7, 3.12, 0.184],
    [21, -6.7, 3.12, 0.184],
  ] as const) {
    const ray = shaft(hall, r, 21, 0xb5deff, strength);
    ray.position.set(x, 10.4, z);
    beams.push({ power: ray.material.uniforms.strength!, strength });
  }
  const haze = new T.MeshBasicMaterial({
    map: halo,
    transparent: true,
    depthWrite: false,
    color: 0x90b2cb,
    opacity: 0.158,
    blending: T.AdditiveBlending,
  });
  // Offset in view space so one batch faces both the main and reflected cameras.
  const drift = { value: 0 };
  haze.onBeforeCompile = (shader) => {
    shader.uniforms.drift = drift;
    shader.vertexShader = 'uniform float drift;\n' + shader.vertexShader.replace(
      '#include <project_vertex>',
      `vec4 centre = instanceMatrix[3];
       centre.z += sin(float(gl_InstanceID) + drift) * 1.369;
       vec4 mvPosition = modelViewMatrix * centre;
       mvPosition.xy += position.xy * vec2(instanceMatrix[0].x, instanceMatrix[1].y);
       gl_Position = projectionMatrix * mvPosition;`,
    );
  };
  const mist = new T.InstancedMesh(new T.PlaneGeometry(), haze, 21);
  const transform = new T.Matrix4();
  for (let i = 0; i < mist.count; i++) {
    transform.makeScale(6 + rng() * 10, 0.67 + rng() * 1.14, 1);
    const z = rng() * 17 - 8.5;
    transform.setPosition(12 + rng() * 25, 0.15 + rng() * 0.46, z);
    mist.setMatrixAt(i, transform);
  }
  hall.add(mist);
  const lamps: { light: T.Light; intensity: number }[] = [];
  hall.traverse((o) => {
    o.layers.set(2);
    if (o instanceof T.Light) lamps.push({ light: o, intensity: o.intensity });
  });
  const rain = downpour(hall);
  const water = flood(hall, camera);
  // A compile alone leaves platform geometry and textures unallocated until the
  // doors come into view. Prime them once using a tiny viewport in the flood target.
  const before = scene.onBeforeRender;
  scene.onBeforeRender = (renderer) => {
    scene.onBeforeRender = before;
    const visible = hall.visible;
    const previous = renderer.getRenderTarget();
    const viewport = water.target.viewport.clone();
    hall.visible = true;
    try {
      renderer.compile(scene, camera);
      const preview = new T.PerspectiveCamera(110, 2, 0.05, 105);
      preview.layers.set(2); // Reflection lighting, without either mirror.
      preview.position.set(-5, 1.6, 0);
      preview.lookAt(24, 3, 0);
      water.target.viewport.set(0, 0, 1, 1);
      renderer.setRenderTarget(water.target);
      renderer.render(scene, preview);
      // The view through the doors combines both sets of lights.
      preview.layers.enable(0);
      renderer.render(scene, preview);
    } finally {
      water.target.viewport.copy(viewport);
      renderer.setRenderTarget(previous);
      hall.visible = visible;
    }
  };
  return (t: number, storm: number) => {
    hall.visible = t > 17;
    if (!hall.visible) return;
    // The train slows relative to the platform before the doors unlock.
    hall.position.z = -6.8 * (1 - smooth(18, 25.3, t));
    gates(t);
    // Dim the hall independently, leaving the carriage windows and red markers lit.
    for (const { light, intensity } of lamps) light.intensity = intensity * (1 - 0.92 * storm);
    for (const { power, strength } of beams) power.value = strength * (1 - 0.87 * storm);
    overhead.material.opacity = 0.68 * (1 - 0.83 * storm);
    lampHalo.opacity = 0.63 * (1 - 0.82 * storm);
    haze.opacity = 0.158 * (1 - 0.48 * storm);
    rain(t, storm);
    water.update(t, lost(t), storm);
    drift.value = t * 0.28;
  };
}
