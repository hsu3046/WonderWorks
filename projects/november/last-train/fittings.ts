// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { box, mesh, point, material, tex, random, smooth } from '../shared/studio';
import { finish } from './surfaces';
import { travel } from './signage';

export function tubing(path: T.Vector3[], radius = 0.018, loop = false) {
  return new T.TubeGeometry(new T.CatmullRomCurve3(path, loop), 36, radius, 10, loop);
}

function divider() {
  const frame = new T.Shape();
  frame.moveTo(-0.333, 0.36);
  frame.lineTo(0.333, 0.36);
  frame.lineTo(0.333, 1.57);
  frame.quadraticCurveTo(0.333, 1.64, 0.267, 1.61);
  frame.lineTo(-0.127, 1.419);
  frame.quadraticCurveTo(-0.21, 1.37, -0.217, 1.274);
  frame.lineTo(-0.333, 0.563);
  frame.closePath();
  const aperture = new T.Path();
  aperture.moveTo(-0.181, 0.792);
  aperture.lineTo(-0.116, 1.264);
  aperture.quadraticCurveTo(-0.105, 1.32, -0.062, 1.346);
  aperture.lineTo(0.19, 1.471);
  aperture.quadraticCurveTo(0.251, 1.493, 0.251, 1.419);
  aperture.lineTo(0.251, 0.808);
  aperture.quadraticCurveTo(0.251, 0.723, 0.18, 0.723);
  aperture.lineTo(-0.115, 0.723);
  aperture.quadraticCurveTo(-0.185, 0.723, -0.181, 0.792);
  frame.holes.push(aperture);
  return {
    plate: new T.ExtrudeGeometry(frame, {
      depth: 0.036,
      bevelSize: 0.012,
      bevelThickness: 0.011,
      bevelSegments: 2,
    }),
    insert: new T.ShapeGeometry(new T.Shape(aperture.getPoints(9))),
    grip: tubing(
      [
        point(-0.33, 0.372, 0),
        point(-0.322, 0.564, 0),
        point(-0.216, 1.309, 0),
        point(-0.147, 1.406, 0),
        point(0.252, 1.602, 0),
        point(0.328, 1.595, 0),
      ],
      0.016,
    ),
  };
}

function jacquard() {
  const map = tex(512, 512, (c) => {
    const rng = random(235);
    for (let x = 0; x < 32; x++)
      for (let y = 0; y < 32; y++) {
        c.fillStyle = (x + y) % 2 === 0 ? '#66aa38' : '#87c456';
        c.fillRect(16 * x, 16 * y, 16, 16);
        c.fillStyle = 'rgba(13,64,4,' + rng() * 0.28 + ')';
        c.fillRect(x * 16, y * 16, 16, 16);
      }
    c.fillStyle = '#17290a38';
    for (let i = 0; i < 512; i += 3) {
      c.fillRect(0, i, 512, 0.9);
      c.fillRect(i, 0, 0.7, 512);
    }
  });
  map.anisotropy = 4;
  return new T.MeshStandardMaterial({ map, bumpMap: map, bumpScale: 0.021, roughness: 0.92 });
}

type Anchor = { x: number; z: number; angle: number; high: boolean; accessible: boolean };
const pivotY = 2.518;

function hangingStraps(car: T.Group, anchors: Anchor[]) {
  // Soft polymer keeps a broad highlight as the tunnel lamps pass at grazing angles.
  const resin = new T.MeshPhysicalMaterial({ roughness: 0.76, specularIntensity: 0.14 });
  const lime = new T.Color('#8bd342'), orange = new T.Color('#df9f26');
  const handle = tubing(
    [
      point(0, 0.088, 0),
      point(-0.058, 0.016, 0),
      point(-0.08, -0.059, 0),
      point(-0.066, -0.078, 0),
      point(0, -0.079, 0),
      point(0.068, -0.078, 0),
      point(0.08, -0.059, 0),
      point(0.058, 0.016, 0),
    ],
    0.015,
    true,
  );
  // Keep each strap, socket and ring rigid about the rail. Only two draw calls per view.
  const rows = [false, true].map((high) => {
    const mounts = anchors.filter((a) => a.high === high);
    const drop = pivotY - (high ? 2.247 : 2.074);
    const belt = drop - 0.19;
    const geometry = mergeGeometries([
      handle.clone().translate(0, -drop, 0),
      new T.CylinderGeometry(0.022, 0.024, 0.106, 16).translate(0, 0.146 - drop, 0),
      new T.BoxGeometry(0.035, belt, 0.021).translate(0, -belt / 2, 0),
    ]);
    const grips = new T.InstancedMesh(geometry, resin, mounts.length);
    grips.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mounts.forEach((a, i) => grips.setColorAt(i, a.accessible ? orange : lime));
    car.add(grips);
    return { mounts, grips, frequency: Math.sqrt(9.81 / drop) };
  });
  const rotation = new T.Euler(0, 0, 0, 'ZXY');
  const pose = new T.Matrix4();
  let resting = false;
  return (time: number, reduced: boolean) => {
    // Film time also runs through negative pre-roll. Scrubbing must reproduce the same pose.
    const running = reduced ? 0 : 1 - smooth(16, 23.8, time);
    if (resting && running === 0) return;
    resting = running === 0;
    const brake = smooth(18, 21, time) * 0.032;
    const roll = 0.023 * Math.sin(3.76 * time) + 0.009 * Math.sin(2.11 * time + 1);
    for (const { mounts, grips, frequency } of rows) {
      const beat = frequency * time;
      for (let i = 0; i < mounts.length; i++) {
        const { x, z, angle } = mounts[i]!;
        const phase = beat - z * 0.19 + x * 0.23 + 0.22 * Math.sin(i * 7);
        const pitch = brake + 0.017 * Math.sin(phase + 0.7) + 0.006 * Math.sin(3.1 * time);
        rotation.set(running * pitch, angle, running * (roll + 0.014 * Math.sin(phase)));
        grips.setMatrixAt(i, pose.makeRotationFromEuler(rotation).setPosition(x, pivotY, z));
      }
      grips.instanceMatrix.needsUpdate = true;
    }
  };
}

export function fittings(car: T.Group, enamel: T.Material, chrome: T.Material, rubber: T.Material) {
  const seat = finish('#626674', 12, 'cloth'),
    green = jacquard(),
    priority = finish('#a44950', 81, 'cloth');
  const seatPad = new RoundedBoxGeometry(0.699, 0.163, 0.459, 3, 0.071);
  const back = new RoundedBoxGeometry(0.17, 0.437, 0.461, 3, 0.049);
  const { plate, insert, grip } = divider();
  const frost = new T.MeshStandardMaterial({
    color: 0xa2aaaf,
    roughness: 0.48,
    transparent: true,
    opacity: 0.55,
    side: T.DoubleSide,
    forceSinglePass: true,
    depthWrite: false,
  });
  const rail = tubing(
    [
      point(1.437, 0.334, 0),
      point(1.108, 0.348, 0),
      point(1.029, 0.434, 0),
      point(1.083, 1.49, 0),
      point(1.19, 2.164, 0),
      point(1.283, 2.233, 0),
      point(1.76, 2.233, 0),
    ],
    0.019,
  );
  const leaflet = travel(0, false), flyer = new T.PlaneGeometry(0.244, 0.132);
  const satin = material('#bfc6c7', 0.41, 0.63);
  satin.envMapIntensity = 1.78;
  const poster = [travel(0, false), travel(1, false), travel(2, false), travel(3, false)];
  const lcd = [travel(0), travel(1), travel(2)];
  const print = new T.PlaneGeometry(0.537, 0.311),
    screen = new T.PlaneGeometry(0.505, 0.274);
  const darkGlass = material('#121d22', 0.28, 0.26);
  const glazing = new RoundedBoxGeometry(0.04, 1.12, 2.077, 3, 0.019);
  const anchors: Anchor[] = [];
  function strap(x: number, z: number, angle: number, high: boolean, accessible = false) {
    anchors.push({ x, z, angle, high, accessible });
    box(car, chrome, x, pivotY, z, 0.054, 0.046, 0.046);
  }
  for (const side of [-1, 1]) {
    const dir = (side * Math.PI) / 2;
    box(car, chrome, side * 0.969, 2.531, 2.625, 0.03, 0.032, 20.89);
    for (const [index, z] of [-6.88, -2.625, 2.625, 7.875, 12.13].entries()) {
      const outer = index === 0 || index === 4,
        n = outer ? 3 : 7;
      const span = n * 0.46,
        half = span / 2,
        windowWidth = outer ? 0.82 : 2.108;
      box(car, enamel, side * 1.939, 0.516, z, 0.119, 1.033, span + 0.24);
      box(car, enamel, side * 1.916, 2.24, z, 0.141, 0.199, span + 0.25);
      mesh(car, glazing, darkGlass, side * 1.991, 1.582, z).scale.z = windowWidth / 2.077;
      box(car, chrome, side * 1.861, 1.027, z, 0.135, 0.037, windowWidth + 0.066);
      box(car, chrome, side * 1.861, 2.139, z, 0.135, 0.037, windowWidth + 0.066);
      if (!outer) box(car, rubber, side * 1.875, 1.58, z + side * 0.37, 0.145, 1.108, 0.063);
      box(car, rubber, side * 1.555, 0.301, z, 0.482, 0.279, span);
      for (let i = -3; i <= 3; i++) box(car, satin, side * 1.298, 0.248 + i * 0.021, z, 0.028, 0.008, span);
      for (let j = 0; j < n; j++) {
        const at = z + (j - (n - 1) / 2) * 0.46;
        mesh(car, seatPad, seat, side * 1.452, 0.471, at);
        mesh(car, back, outer ? priority : green, side * 1.716, 0.754, at).rotation.z = -side * 0.276;
      }
      if (!outer)
        for (const direction of [-1, 1]) {
          mesh(car, rail, satin, 0, 0, z + direction * 0.69).rotation.y = side > 0 ? 0 : Math.PI;
        }
      for (const end of [-1, 1]) {
        const at = z + end * (half + 0.039);
        mesh(car, plate, enamel, side * 1.447, 0, at - side * 0.018).rotation.y = side > 0 ? 0 : Math.PI;
        mesh(car, insert, frost, side * 1.447, 0, at).rotation.y = side > 0 ? 0 : Math.PI;
        mesh(car, grip, satin, side * 1.447, 0, at).rotation.y = side > 0 ? 0 : Math.PI;
        const border = z + end * (windowWidth / 2 + (half - windowWidth / 2 + 0.114) / 2);
        box(car, enamel, side * 1.835, 1.595, border, 0.137, 1.399, half - windowWidth / 2 + 0.135);
        if (!outer) {
          mesh(
            car,
            print,
            poster[(index + (end === 1 ? 2 : 0)) % 4]!,
            side * 1.761,
            1.931,
            border,
          ).rotation.y = -dir;
        }
        if (!outer && end === 1)
          mesh(
            car,
            flyer,
            leaflet,
            side * 1.76,
            1.647,
            border + 0.066,
          ).rotation.y = -dir;
        box(car, enamel, side * 1.478, 2.227, at, 0.695, 0.066, 0.053);
        box(car, chrome, side * 0.969, 2.622, at, 0.032, 0.19, 0.034);
      }
      for (let i = 0; i < 5; i++)
        box(car, chrome, side * (1.174 + i * 0.14), 2.221, z, 0.029, 0.025, span + 0.13);
      box(car, chrome, side * 1.129, 2.233, z, 0.044, 0.037, span + 0.147);
      box(car, enamel, side * 1.732, 2.466, z, 0.193, 0.391, span + 0.157);
      box(car, enamel, side * 1.581, 2.486, z, 0.134, 0.472, span + 0.163).rotation.z = -side * 0.28;
      if (!outer)
        for (let j = -1; j <= 1; j++) {
          const at = z + j * 0.553;
          box(car, rubber, side * 1.501, 2.468, at, 0.022, 0.303, 0.537).rotation.z = -side * 0.28;
          mesh(car, screen, lcd[j + 1]!, side * 1.486, 2.468, at).rotation.set(0, -dir, -side * 0.28, 'ZXY');
        }
      const count = outer ? 4 : 10;
      for (let j = 0; j < count; j++)
        strap(side * 0.969, z + (j - (count - 1) / 2) * 0.321, -side * 1.16, false, outer);
    }
  }
  // Crossbars span the four vestibules. The high grips leave a clear sight line to the LCDs.
  for (const z of [-5.25, 0, 5.25, 10.5]) {
    box(car, chrome, 0, 2.531, z, 1.974, 0.032, 0.032);
    for (const x of [-0.64, 0, 0.64]) strap(x, z, 0, true);
    for (const side of [-1, 1]) {
      strap(side * 0.969, z - 0.481, Math.PI * 0.5, true);
      strap(side * 0.969, z + 0.481, Math.PI * 0.5, true);
    }
  }
  for (const [i, z] of [-4.07, 1.19, 6.44, 11.69].entries()) {
    box(car, chrome, 0, 2.693, z, 1.232, 0.038, 0.031);
    mesh(car, new T.PlaneGeometry(1.172, 0.359), poster[i]!, 0, 2.493, z).rotation.y = Math.PI;
  }
  return { dividers: frost, swing: hangingStraps(car, anchors) };
}
