// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { box, mesh, material, smooth, tex } from '../shared/studio';
import { downlight } from '../shared/film';
import { batch, finish } from './surfaces';
import { exitSign, pillarName, platformGuide, stationBoard } from './signage';

// The foreground retains the Tokyo island platform. Beyond the broken edge of
// track 3 the flooded hall takes over, leaving the suspended car in view.
export function platform(hall: T.Group) {
  const front = new T.Group();
  hall.add(front);
  const paint = finish('#cfcebf', 131, 'paint'),
    alloy = finish('#858e92', 132, 'steel'),
    black = material('#182027', 0.45, 0.41);
  const green = material('#8bbb3a'),
    blue = material('#1689be');
  const tube = new T.MeshBasicMaterial({ color: new T.Color(1.35, 1.52, 1.48) });
  const glazing = new T.MeshPhysicalMaterial({
    color: 0x91bbb2,
    transparent: true,
    opacity: 0.19,
    metalness: 0.14,
    roughness: 0.25,
    depthWrite: false,
  });
  const tokyo = stationBoard(),
    name = pillarName();
  const stripe = tex(256, 128, (c) => {
    c.fillStyle = '#c69231';
    c.fillRect(0, 0, 256, 128);
    for (let x = 0; x < 256; x += 32)
      for (let y = 0; y < 128; y += 32) {
        c.beginPath();
        c.arc(x + 17, y + 18, 10, 0, Math.PI * 2);
        c.fillStyle = '#795321';
        c.fill();
        c.beginPath();
        c.arc(x + 16, y + 15, 9, 0, Math.PI * 2);
        c.fillStyle = '#efbb4f';
        c.fill();
      }
  });
  stripe.wrapS = T.RepeatWrapping;
  stripe.repeat.x = 48;
  stripe.anisotropy = 8;
  const tactile = new T.MeshStandardMaterial({
    map: stripe,
    bumpMap: stripe,
    bumpScale: 0.043,
    roughness: 0.57,
  });
  const glassPanel = new T.PlaneGeometry(1.06, 0.735);
  const leaves: T.Group[] = [];
  for (const x of [2.79, 8.627]) {
    const mat = mesh(front, new T.PlaneGeometry(34, 0.344), tactile, x, -0.028, -5);
    mat.rotation.order = 'YXZ';
    mat.rotation.set(-Math.PI / 2, Math.PI / 2, 0);
    for (const offset of [-0.181, 0.181]) box(front, alloy, x + offset, -0.042, -5, 0.023, 0.024, 34);
    for (let j = -155; j <= 85; j++) box(front, black, x - 0.299, -0.036, j * 0.14, 0.146, 0.016, 0.036);
  }
  // Overhead beams, cable ladders, slim strip lighting and suspended lightboxes.
  box(front, alloy, 5.63, 4.81, 0, 7.33, 0.091, 25);
  for (let j = -13; j <= 13; j++) box(front, paint, 5.67, 4.741, j * 0.942, 7.29, 0.085, 0.049);
  for (const x of [2.63, 5.41, 8.62]) {
    box(front, black, x, 4.514, 0, 0.23, 0.372, 25);
    box(front, alloy, x, 4.323, 0, 0.333, 0.042, 25);
    for (const offset of [-0.151, 0.151]) box(front, alloy, x + 0.425 + offset, 4.215, 0, 0.036, 0.096, 25);
    for (let j = -36; j <= 36; j++) box(front, alloy, x + 0.425, 4.178, j * 0.345, 0.303, 0.032, 0.047);
    for (let j = -4; j <= 4; j++) {
      box(front, paint, x, 4.157, j * 2.71, 0.208, 0.142, 2.68);
      box(front, tube, x, 4.072, j * 2.71, 0.099, 0.055, 2.542);
    }
  }
  // The camera glances down the platform. Recede into a covered passage instead of
  // terminating the canopy at the last station sign.
  box(front, black, 5.53, 2.312, -23, 7.22, 4.96, 0.24);
  // The far pair of lamps and mullions give the dark end of the canopy depth.
  for (let i = 0; i < 6; i++) {
    box(front, alloy, 2.913 + i * 1.073, 1.715, -22.86, 0.072, 3.46, 0.123);
    box(front, tube, 2.913 + i * 1.073, 3.509, -22.86, 0.82, 0.041, 0.069);
  }
  box(front, alloy, 5.48, 4.428, -17.722, 7.1, 0.143, 10.63);
  for (const x of [2.26, 8.894]) {
    box(front, alloy, x, 0.552, -17.813, 0.213, 1.221, 11.196);
    box(front, black, x, 2.147, -17.813, 0.114, 4.573, 11.151);
    for (let j = 0; j < 5; j++) {
      const at = -13.48 - j * 2.141;
      box(front, paint, x, 1.99, at, 0.299, 4.156, 0.269);
      box(front, tube, x + (x > 5 ? -1.067 : 1.067), 4.019, at, 0.093, 0.057, 1.966);
      box(front, paint, 5.57, 4.226, at, 6.954, 0.233, 0.168);
    }
  }
  for (const z of [-13.465, -17.64, -21.822]) {
    box(front, paint, 5.414, 2.108, z, 0.431, 4.417, 0.443);
    box(front, green, 5.414, 2.397, z, 0.461, 0.075, 0.473);
  }
  const exits = exitSign();
  box(front, black, 4.075, 2.824, -6.721, 2.75, 0.56, 0.116);
  mesh(front, new T.PlaneGeometry(2.698, 0.506), exits, 4.075, 2.826, -6.655);
  for (const x of [3.022, 5.186]) box(front, alloy, x, 3.69, -6.721, 0.036, 1.19, 0.036);
  // Stainless bench slats, return feet and arm rests.
  for (const z of [-6.407, 6.731]) {
    for (let i = 0; i < 6; i++) {
      box(front, alloy, 5.582 + i * 0.082, 0.42, z, 0.072, 0.052, 2.091);
      box(front, alloy, 6.021 + i * 0.012, 0.502 + i * 0.078, z, 0.054, 0.068, 2.091);
    }
    for (const end of [-1, 1]) {
      box(front, black, 5.809, 0.17, z + end * 0.872, 0.132, 0.476, 0.122);
      box(front, alloy, 5.809, 0.651, z + end * 1.015, 0.502, 0.062, 0.046);
      box(front, alloy, 5.574, 0.536, z + end * 1.015, 0.055, 0.233, 0.046);
    }
  }
  downlight(front, 0xcee4ee, 18.05, 4.376, 3.997, -8.593, 1.289);
  downlight(front, 0xc3d8de, 14.24, 4.854, 3.925, -15.847, 1.244);
  const placard = new T.PlaneGeometry(0.265, 1.589);
  for (const z of [-9.73, -3.641, 3.117, 9.76]) {
    box(front, paint, 5.417, 2.184, z, 0.491, 4.481, 0.491);
    box(front, alloy, 5.417, 0.369, z, 0.519, 0.841, 0.519);
    box(front, green, 5.417, 2.621, z, 0.499, 0.086, 0.499);
    for (const y of [0.793, 2.705, 3.643]) box(front, black, 5.417, y, z, 0.497, 0.017, 0.498);
    mesh(front, placard, name, 5.162, 1.723, z).rotation.y = -Math.PI / 2;
    mesh(front, placard, name, 5.417, 1.723, z - Math.sign(z) * 0.252).rotation.y = z < 0 ? 0 : Math.PI;
    box(front, paint, 5.61, 4.424, z, 7.263, 0.252, 0.176);
    for (const side of [-1, 1]) {
      const knee = box(front, paint, 5.417 + side * 0.658, 4.017, z, 1.447, 0.13, 0.158);
      knee.rotation.z = side * 0.47;
      box(front, black, 5.417 + side * 0.248, 2.967, z, 0.04, 0.053, 0.512);
    }
  }
  const signPlane = new T.PlaneGeometry(2.344, 0.674);
  for (const z of [-1.577, 5.292, -7.9]) {
    box(front, black, 5.041, 2.564, z, 0.182, 0.785, 2.455);
    mesh(front, signPlane, tokyo, 4.942, 2.564, z).rotation.y = -Math.PI / 2;
    for (const edge of [-1, 1]) {
      box(front, black, 5.041, 3.707, z + edge * 0.971, 0.067, 1.547, 0.065);
      box(front, alloy, 5.041, 4.451, z + edge * 0.971, 0.46, 0.09, 0.093);
      box(front, alloy, 5.041, 2.98, z + edge * 0.971, 0.124, 0.172, 0.108);
    }
  }
  const guide = new T.PlaneGeometry(2.959, 0.442);
  for (const z of [-4.65, 4.913]) {
    box(front, black, 3.86, 2.971, z, 3.063, 0.526, 0.156);
    mesh(front, guide, platformGuide(z < 0), 3.86, 2.971, z - Math.sign(z) * 0.087).rotation.y =
      z < 0 ? 0 : Math.PI;
    for (const side of [-1, 1]) box(front, black, 3.86 + side * 1.143, 3.823, z, 0.051, 1.19, 0.051);
  }
  // The sliding glass gates are independent of the car doors and stop in side pockets.
  for (const x of [2.27, 8.99]) {
    const near = x < 5;
    for (let i = -2; i <= 2; i++) {
      const z = i * 5.25;
      if (!near && i === 0) continue;
      for (const edge of [-1, 1]) {
        const at = z + edge * 1.834;
        box(front, paint, x, 0.557, at, 0.279, 1.213, 1.536);
        box(front, alloy, x, 0.093, at, 0.293, 0.274, 1.539);
        box(front, alloy, x, 1.184, at, 0.302, 0.056, 1.54);
        for (const y of [0.999, 1.097]) box(front, near ? green : blue, x, y, at, 0.286, 0.044, 1.533);
        box(front, black, x - 0.146, 0.802, at - edge * 0.603, 0.016, 0.116, 0.154);
        box(front, tube, x - 0.157, 0.8, at - edge * 0.603, 0.009, 0.031, 0.052);
        const pane = near && i === 0 ? new T.Group() : front;
        if (pane !== front) {
          leaves.push(pane);
          front.add(pane);
        }
        const center = pane === front ? z + edge * 0.53 : 0;
        mesh(pane, glassPanel, glazing, x, 0.567, center).rotation.y = -Math.PI / 2;
        for (const y of [0.17, 0.968]) box(pane, paint, x, y, center, 0.098, 0.105, 1.06);
        box(pane, black, x, 0.571, center - edge * 0.513, 0.082, 0.81, 0.035);
        box(pane, alloy, x, 0.579, center + edge * 0.489, 0.081, 0.808, 0.067);
      }
    }
  }
  downlight(front, 0xe0eee5, 9.84, 3.563, 4.012, 0.363, 1.186);
  downlight(front, 0xbfd6e7, 10.71, 7.216, 3.994, 2.419, 1.12);
  batch(front, glazing);
  return (t: number) => {
    const travel = smooth(26.39, 30.25, t);
    leaves.forEach((leaf, i) => {
      leaf.position.z = (i ? 1 : -1) * (0.53 + travel * 1.086);
    });
  };
}
