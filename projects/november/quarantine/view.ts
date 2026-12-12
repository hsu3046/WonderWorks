// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { daylight, lamp, material, mesh, random, tex } from '../shared/studio';

function finish(color: number, metal: number, roughness: number, grain: T.Texture) {
  const mat = material(color, roughness, metal);
  mat.map = mat.bumpMap = grain;
  mat.bumpScale = 0.0008;
  return mat;
}

function buildProp() {
  const prop = new T.Group(),
    rng = random(371);
  const scuffs = tex(512, 512, (c) => {
    c.fillStyle = '#d2d0cc';
    c.fillRect(0, 0, 512, 512);
    for (let j = 0; j < 52000; j++) {
      c.fillStyle = j % 3 ? '#3935341f' : '#ffffff69';
      c.fillRect(rng() * 512, rng() * 512, 1, 0.8 + rng() ** 8 * 11);
    }
    for (let j = 0; j < 95; j++) {
      const x = rng() * 512,
        y = rng() * 512;
      c.strokeStyle = j % 2 ? '#544f4e8a' : '#ffffff87';
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + rng() * 27 - 9, y + rng() * 42);
      c.stroke();
    }
  });
  scuffs.anisotropy = 4;
  const black = finish(0x26282a, 0.28, 0.5, scuffs),
    steel = finish(0x575d64, 0.61, 0.32, scuffs),
    edge = finish(0x82878a, 0.48, 0.38, scuffs),
    shadow = material(0x0f1113),
    glove = finish(0x48423b, 0.02, 0.86, scuffs),
    seam = finish(0x857966, 0.07, 0.7, scuffs),
    amber = finish(0xd68a37, 0.28, 0.42, scuffs),
    glow = new T.MeshBasicMaterial({ color: new T.Color(1.5, 0.82, 0.22) });
  // Group the cosmetic panels and the glove by finish, with one draw per finish.
  const batches = new Map<T.Material, T.BufferGeometry[]>();
  function bake(mat: T.Material, g: T.BufferGeometry) {
    if (!batches.has(mat)) batches.set(mat, []);
    batches.get(mat)!.push(g.index ? g.toNonIndexed() : g);
  }
  function panel(
    mat: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    r = 0.002,
    roll = 0,
    pitch = 0,
  ) {
    bake(mat, new RoundedBoxGeometry(w, h, d, 1, r).rotateX(pitch).rotateZ(roll).translate(x, y, z));
  }
  function pad(
    mat: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    roll = 0,
    pitch = 0,
  ) {
    bake(mat, new T.SphereGeometry(1, 16, 12).scale(w, h, d).rotateX(pitch).rotateZ(roll).translate(x, y, z));
  }
  // Original Q-17 silhouette. Broken planes and thin edge highlights keep
  // the dark prop legible as the hallway moves behind it.
  panel(black, 0, -0.03, -0.105, 0.102, 0.082, 0.355, 0.014);
  panel(black, 0, -0.105, 0.02, 0.088, 0.156, 0.107, 0.017, 0, -0.26);
  panel(steel, 0, 0.017, -0.119, 0.091, 0.082, 0.36, 0.013);
  panel(black, 0, 0.015, 0.062, 0.087, 0.074, 0.017, 0.009);
  panel(shadow, 0, 0.014, 0.071, 0.068, 0.051, 0.005, 0.006);
  panel(steel, 0, 0.01, 0.074, 0.056, 0.038, 0.006, 0.005);
  panel(black, 0, 0.012, 0.078, 0.041, 0.022, 0.004);
  panel(amber, 0, 0.012, 0.0805, 0.023, 0.004, 0.001);
  panel(black, 0, 0.018, -0.306, 0.084, 0.071, 0.039, 0.01);
  panel(black, 0, 0.055, -0.09, 0.055, 0.012, 0.218, 0.004);
  panel(steel, 0, 0.061, -0.095, 0.042, 0.004, 0.16);
  panel(shadow, 0, 0.064, -0.095, 0.01, 0.002, 0.154);
  panel(black, 0, 0.057, -0.277, 0.035, 0.009, 0.032);
  panel(glow, 0, 0.066, -0.267, 0.006, 0.009, 0.005);
  for (const s of [-1, 1]) {
    panel(black, s * 0.028, 0.062, 0.033, 0.023, 0.023, 0.047, 0.004, -s * 0.16);
    panel(glow, s * 0.027, 0.067, 0.057, 0.005, 0.004, 0.002);
    panel(edge, s * 0.038, 0.054, -0.116, 0.002, 0.002, 0.322);
    panel(shadow, s * 0.046, -0.013, -0.118, 0.004, 0.006, 0.332);
    panel(steel, s * 0.051, -0.035, -0.194, 0.006, 0.023, 0.165, 0.003);
    panel(amber, s * 0.046, 0.017, -0.244, 0.003, 0.04, 0.012);
    panel(black, s * 0.046, 0.017, -0.215, 0.003, 0.04, 0.004);
    for (let i = 0; i < 8; i++) {
      const z = 0.041 - i * 0.008;
      panel(black, s * 0.046, 0.02, z, 0.004, 0.044, 0.004, 0.001, 0, -0.21);
      panel(edge, s * 0.047, 0.02, z - 0.002, 0.001, 0.043, 0.001, 0, -0.21);
    }
    for (let j = 0; j < 5; j++)
      panel(shadow, s * 0.046, 0.026, -0.134 - j * 0.016, 0.004, 0.024, 0.009, 0.002, 0, -0.23);
    for (const z of [-0.257, -0.128, 0.035]) {
      pad(edge, s * 0.054, -0.034, z, 0.002, 0.005, 0.005);
      pad(shadow, s * 0.055, -0.034, z, 0.002, 0.0027, 0.0027);
    }
  }
  const badge = tex(512, 128, (c) => {
    c.fillStyle = '#c8c4b8';
    c.font = 'bold 52px monospace';
    c.fillText('Q–17  //  AIB', 18, 61);
    c.font = '26px monospace';
    c.fillText('QUARANTINE    025', 19, 101);
    for (let i = 0; i < 290; i++) c.clearRect(rng() * 512, rng() * 128, 1 + rng() * 6, 1 + rng() * 3);
  });
  badge.anisotropy = 4;
  const label = mesh(
    prop,
    new T.PlaneGeometry(0.091, 0.028),
    new T.MeshBasicMaterial({ map: badge, transparent: true, depthWrite: false }),
    -0.0458,
    0.019,
    -0.078,
  );
  label.rotation.y = -Math.PI / 2;
  // Gloved palm, overlapping finger pads and double-stitched cuff.
  pad(glove, 0.02, -0.134, 0.079, 0.081, 0.091, 0.104, -0.22, 0.16);
  pad(black, 0.034, -0.171, 0.166, 0.088, 0.083, 0.148, -0.15, 0.43);
  pad(glove, -0.045, -0.091, 0.019, 0.031, 0.044, 0.084, 0.32, 0.37);
  pad(black, -0.06, -0.072, -0.023, 0.022, 0.031, 0.052, 0.3, 0.46);
  for (let i = 0; i < 3; i++) {
    const y = -0.099 - i * 0.029;
    pad(glove, -0.027, y, -0.027 + 0.01 * i, 0.047, 0.021, 0.031, 0.16);
    pad(black, -0.053, y, -0.026 + 0.01 * i, 0.022, 0.017, 0.027, 0.12);
  }
  for (let i = 0; i < 2; i++) {
    panel(black, 0.032, -0.148 + i * 0.012, 0.137, 0.155, 0.042, 0.07, 0.019, 0.22, 0.52);
    panel(seam, 0.029, -0.126 + i * 0.012, 0.147, 0.122, 0.002, 0.002, 0.001, 0.22);
  }
  for (const [mat, geometries] of batches) mesh(prop, mergeGeometries(geometries), mat);
  return prop;
}

function plume(fire: boolean) {
  const rng = random(fire ? 458 : 28);
  const map = tex(256, 256, (c) => {
    c.translate(128, 128);
    function puff(x: number, y: number, r: number, hot: boolean) {
      const gradient = c.createRadialGradient(x, y, 0, x, y, r);
      gradient.addColorStop(0, hot ? '#ffffed' : '#c3b6aa66');
      gradient.addColorStop(0.26, hot ? '#ffdc86cc' : '#a7a4a241');
      gradient.addColorStop(1, hot ? '#ff631000' : '#a19d9900');
      c.fillStyle = gradient;
      c.fillRect(x - r, y - r, r * 2, r * 2);
    }
    if (fire) {
      c.globalAlpha = 0.47;
      puff(0, 0, 126, true);
      c.globalAlpha = 1;
      // The centre is hotter than the halo. Break up the edge with short,
      // asymmetric tongues so repeated flashes do not look like a lens flare.
      for (let j = 0; j < 36; j++) {
        const a = rng() * Math.PI * 2,
          d = rng() ** 2 * 54;
        puff(Math.sin(a) * d, Math.cos(a) * d, 5 + rng() * 22, true);
      }
      for (let j = 0; j < 20; j++) {
        c.rotate(rng() * Math.PI);
        c.save();
        c.scale(0.03 + rng() * 0.14, 1);
        puff(0, -24, 32 + rng() * 65, true);
        c.restore();
      }
      puff(0, 0, 52, true);
    } else
      for (let i = 0; i < 95; i++) {
        const angle = rng() * Math.PI * 2,
          d = 75 * rng();
        puff(Math.cos(angle) * d, Math.sin(angle) * d, 12 + rng() * 40, false);
      }
  });
  const sprite = new T.Sprite(
    new T.SpriteMaterial({
      map,
      blending: fire ? T.AdditiveBlending : T.NormalBlending,
      transparent: true,
      depthWrite: false,
      depthTest: !fire,
    }),
  );
  sprite.visible = false;
  return sprite;
}

export function firstPerson() {
  // A depth-only clear protects the first-person layer from wall intersections.
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(77, 1, 0.02, 3);
  const pass = new RenderPass(scene, camera);
  pass.clear = false;
  pass.clearDepth = true;
  daylight(scene, 0xe9f1ff, 0x958777, 2.1).position.set(-2, 3, 1);
  const rim = new T.DirectionalLight(0xfff0d5, 3.1);
  rim.position.set(-1, 1, -2);
  scene.add(rim);
  const prop = buildProp(),
    flare = plume(true),
    smoke = plume(false);
  scene.add(prop, smoke);
  prop.add(flare);
  flare.position.set(0, 0.022, -0.389);
  const light = lamp(prop, 0xff9e41, 0, 0.8, 0, 0.11, -0.37);
  flare.material.color.setScalar(3.6);
  const start = flare.position,
    origin = new T.Vector3();
  let age = 1,
    drift = 0,
    motion = 0;
  function shoot() {
    age = 0;
    drift = Math.random() - 0.5;
    flare.material.rotation = drift * 6;
    origin.copy(start).applyQuaternion(prop.quaternion).add(prop.position);
  }
  function update(dt: number, aspect: number, time: number, walking: number, reduced: boolean) {
    if (camera.aspect !== aspect) {
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
    }
    motion += (walking - motion) * (1 - Math.exp(-dt * 9));
    const narrow = T.MathUtils.smoothstep(aspect, 0.38, 1.15);
    const bob = reduced ? 0 : Math.sin(time * 2) * 0.002 + Math.sin(time * 9) * motion * 0.008;
    const impulse = Math.exp(-age * 14) * Math.cos(age * 24);
    const kick = impulse * (reduced ? 0.2 : 1);
    prop.position.set(
      0.111 + 0.119 * narrow + bob * 0.65 + drift * kick * 0.023,
      -0.225 + bob + 0.021 * kick,
      -0.599 + 0.127 * narrow + kick * 0.052,
    );
    prop.rotation.set(
      0.116 + 0.178 * kick + bob,
      0.142 + narrow * 0.104 + drift * kick * 0.06,
      -0.075 + bob * 2 + drift * kick * 0.18,
    );
    const flash = Math.max(0, 1 - age / 0.083) ** 2 * (reduced ? 0.33 : 1);
    flare.visible = flash > 0;
    flare.scale.setScalar(0.29 + Math.abs(drift) * 0.27 + age * 0.34);
    flare.material.opacity = flash;
    light.intensity = flash * 1.1;
    smoke.visible = age < 0.42;
    if (smoke.visible) {
      smoke.position.copy(origin);
      smoke.position.y += 0.033 + age * 0.31;
      smoke.position.x += age * drift * 0.26;
      smoke.position.z -= age * 0.33;
      smoke.scale.setScalar(0.096 + age * 0.66);
      smoke.material.rotation = drift + age * 1.44;
      smoke.material.opacity = Math.max(0, 0.46 - age * 1.1);
    }
    age = Math.min(1, age + dt);
    return { flash, kick };
  }
  return { pass, shoot, update };
}
