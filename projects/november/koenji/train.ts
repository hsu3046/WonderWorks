// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { nose, carLength } from './rail';
import { varnish } from './glazing';
import { finish } from './finishes';
import * as T from 'three';
import { DoorPair, Kit, art, light, rect, type, cream, coal, steel, orange } from './geometry';

const led = light(0xffefca, 3),
  alloy = finish(0xc0c4ca, 'steel'),
  dark = 0x23252a;
const route = art(450, 120, (c) => {
  rect(c, '#19161b', 0, 0, 450, 120);
  rect(c, '#e65014', 8, 9, 146, 102);
  type(c, '快速', 81, 62, 60, 'white');
  type(c, '高 尾', 307, 64, 79, '#ffe3b2');
});
const reflections = varnish(0.26, 0x416a81);
const sticker = art(
  360,
  108,
  (c) => {
    rect(c, '#fcf9ed', 0, 0, 360, 108);
    rect(c, '#f3bc24', 3, 3, 355, 48);
    type(c, '開くドアにご注意', 180, 29, 35, '#292320', 760);
    type(c, 'Please stand clear of the doors', 180, 79, 20, '#262431');
  },
  0.9,
);
const priority = art(410, 160, (c) => {
  rect(c, '#fffcec', 0, 0, 410, 160);
  rect(c, '#116eae', 8, 8, 394, 144);
  type(c, '優 先 席', 205, 54, 70, '#fff');
  type(c, 'PRIORITY SEATS', 205, 121, 31, '#fff');
});
const glazing = new T.MeshStandardMaterial({
  color: 0x183d4b,
  roughness: 0.14,
  transparent: true,
  opacity: 0.62,
  depthWrite: false,
});
function coach(k: Kit, z: number, doors: DoorPair) {
  k.box(0x907669, -5.915, 0.004, z, 2.87, 0.025, 19.89);
  k.box(dark, -5.915, -0.174, z, 2.78, 0.353, 19.89);
  k.box(alloy, -5.915, 2.666, z, 2.91, 0.244, 19.891);
  k.soft(steel, -5.915, 2.817, z, 2.67, 0.344, 19.891);
  k.soft(steel, -5.915, 3.019, z, 1.768, 0.292, 5.673);
  k.box(cream, -5.915, 2.509, z, 2.77, 0.06, 19.8);
  for (const side of [-1, 1]) {
    const x = -5.915 + 1.456 * side;
    k.box(led, x - side * 0.689, 2.468, z, 0.091, 0.025, 19.517);
    k.box(alloy, x, 2.331, z, 0.079, 0.472, 19.886);
    k.box(orange, x + side * 0.041, 2.442, z, 0.012, 0.066, 19.88);
    for (let i = 0; i < 4; i++) {
      const p = z - 7.5 + i * 5;
      // E233-style paired doors with recessed rubber seals.
      for (const sign of [-1, 1]) {
        const door = p + sign * 0.333;
        const leaf = side === 1 ? doors.leaf(sign) : k;
        leaf.box(steel, x, 1.054, door, 0.084, 2.096, 0.662);
        leaf.box(alloy, x + side * 0.042, 1.047, door, 0.014, 2.059, 0.636);
        leaf.box(coal, x + side * 0.051, 1.46, door, 0.018, 0.969, 0.486);
        leaf.box(0x1d303a, x + side * 0.063, 1.465, door, 0.012, 0.903, 0.435);
        if (side === 1) {
          leaf.face(reflections, x + 0.071, 1.465, door, 0.435, 0.903, Math.PI / 2);
          leaf.face(sticker, x + 0.074, 1.476, door, 0.326, 0.1, Math.PI / 2);
          leaf.box(dark, x + 0.057, 1.059, p + sign * 0.008, 0.018, 2.052, 0.016);
          leaf.box(steel, x + 0.066, 2.089, door, 0.012, 0.035, 0.649);
        }
        leaf.box(orange, x + side * 0.061, 0.644, door, 0.013, 0.249, 0.635);
        k.box(dark, x + side * 0.053, 1.041, p + sign * 0.661, 0.013, 2.065, 0.029);
      }
      for (const sign of [-1, 1]) {
        const b = p + sign * 1.582;
        k.box(alloy, x, 0.454, b, 0.079, 0.908, 1.823);
        k.box(orange, x + side * 0.043, 0.643, b, 0.009, 0.258, 1.823);
        k.box(dark, x, 1.515, p + sign * 0.822, 0.084, 1.222, 0.304);
        k.box(alloy, x + side * 0.042, 1.515, p + sign * 0.806, 0.013, 1.22, 0.265);
        k.box(coal, x, 1.515, p + sign * 2.431, 0.081, 1.215, 0.132);
        k.box(alloy, x + side * 0.041, 1.515, p + sign * 2.439, 0.011, 1.215, 0.091);
        for (const h of [0.937, 1.824, 2.065]) k.box(dark, x, h, p + sign * 1.672, 0.089, 0.061, 1.425);
        k.box(glazing, x, 1.5, p + sign * 1.672, 0.019, 1.115, 1.417);
        if (side === 1) {
          k.face(reflections, x + 0.031, 1.504, p + sign * 1.672, 1.379, 1.108, Math.PI / 2);
          if (i === 0 && sign === -1)
            k.face(priority, x + 0.052, 1.601, p + sign * 1.672, 0.53, 0.207, Math.PI / 2);
          k.box(steel, x + 0.043, 1.816, p + sign * 1.672, 0.027, 0.019, 1.397);
          k.box(cream, x + 0.047, 1.843, p + sign * 1.672, 0.021, 0.051, 0.221);
          k.dot(0xc45233, x + 0.06, 2.253, p + sign * 0.697, 0.049, 0.067, 0.065);
        }
        // Keep the leading vestibule clear for the arriving passenger.
        if (z === 10 && i === 0 && side === -1) continue;
        if (z !== 10 || i !== 0) k.soft(0xad6355, x - side * 0.29, 0.46, b, 0.524, 0.144, 1.672);
        k.bar(
          steel,
          [x - side * 0.64, 0.048, p + sign * 0.911],
          [x - side * 0.64, 2.432, p + sign * 0.911],
          0.024,
        );
        k.box(0xe9bf89, x - side * 0.143, 2.21, b, 0.033, 0.338, 1.092);
      }
      for (let a = -2; a <= 2; a++) {
        const b = p + a * 0.92;
        k.bar(cream, [x - side * 0.581, 2.412, b], [x - side * 0.581, 2.015, b], 0.014);
        k.bar(cream, [x - side * 0.58, 2.01, b - 0.085], [x - side * 0.58, 2.01, b + 0.085], 0.022);
      }
    }
    k.face(route, x + side * 0.05, 2.284, z, 1.046, 0.265, (side * Math.PI) / 2);
  }
  k.box(dark, -5.915, 1.207, z + 9.96, 2.39, 2.49, 0.074);
}
// Stand the passenger on the floor in the aisle, on the sight line through
// the opening. Near poles, the opposite wall and the sky have independent depth.
async function vestibule(k: Kit) {
  const loader = new T.TextureLoader();
  const [passenger, skyline] = await Promise.all([
    loader.loadAsync(new URL('./reunion-character.png', import.meta.url).href),
    loader.loadAsync(new URL('./reunion-sky.png', import.meta.url).href),
  ]);
  for (const map of [passenger, skyline]) {
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 8;
  }
  // Shallow, fixed relief in metres. The raised hand and front boot are closest,
  // while the ponytail and coat trail behind. Keep the heels on the floor.
  const height = 1.735;
  const relief = new T.PlaneGeometry((height * 2) / 3, height, 80, 120);
  const vertices = relief.getAttribute('position');
  const uv = relief.getAttribute('uv');
  for (let i = 0; i < vertices.count; i++) {
    const u = uv.getX(i),
      v = 1 - uv.getY(i);
    const oval = (x: number, y: number, w: number, h: number) =>
      Math.exp(-(((u - x) / w) ** 2 + ((v - y) / h) ** 2));
    const head = oval(0.47, 0.088, 0.092, 0.104);
    const hand = oval(0.278, 0.188, 0.071, 0.111);
    const body = oval(0.48, 0.34, 0.23, 0.32);
    const boot = oval(0.42, 0.936, 0.057, 0.154);
    const scarf = oval(0.735, 0.206, 0.11, 0.15);
    vertices.setZ(i, 0.094 * head + 0.176 * hand + 0.086 * body + 0.137 * boot - 0.067 * scarf);
  }
  const figure = new T.MeshBasicMaterial({
    map: passenger,
    alphaTest: 0.4,
    alphaToCoverage: true,
  });
  k.put(relief, figure, -6.07, 0.018 + height / 2, 2.075, 1, 1, 1, new T.Euler(0, 1.33, 0));
  // Floor contact and the soft pool of shade cast toward the threshold.
  const shadow = art(256, 256, (c) => {
    const fade = c.createRadialGradient(128, 128, 0, 128, 128, 125);
    fade.addColorStop(0, '#26142ee6');
    fade.addColorStop(0.44, '#321b4068');
    fade.addColorStop(1, '#24143300');
    c.fillStyle = fade;
    c.fillRect(0, 0, 256, 256);
  });
  shadow.transparent = true;
  shadow.depthWrite = false;
  k.face(shadow, -5.98, 0.023, 2.17, 0.49, 0.29, 0, -Math.PI / 2);
  k.face(shadow, -5.77, 0.021, 2.04, 1.37, 0.48, 0.31, -Math.PI / 2);
  k.box(steel, -4.52, 0.017, 2.5, 0.19, 0.023, 1.31);
  for (const dx of [-0.061, -0.025, 0.011, 0.047]) k.box(coal, -4.52 + dx, 0.03, 2.5, 0.009, 0.005, 1.31);
  const horizon = new T.MeshBasicMaterial({ map: skyline, color: new T.Color().setScalar(1.28) });
  k.face(horizon, -7.308, 1.5, 1.68, 3.29, 1.85, Math.PI / 2);
  const wall = finish(0xd6c7b5, 'enamel');
  k.box(wall, -7.235, 0.428, 1.65, 0.107, 0.83, 3.28);
  k.box(wall, -7.235, 2.249, 1.65, 0.107, 0.46, 3.28);
  for (const h of [0.844, 2.018]) {
    k.box(coal, -7.206, h, 1.65, 0.072, 0.05, 3.28);
    k.box(steel, -7.173, h, 1.65, 0.063, 0.019, 3.28);
  }
  k.box(steel, -7.166, 0.112, 1.65, 0.042, 0.189, 3.28);
  k.box(coal, -7.15, 0.044, 1.65, 0.04, 0.045, 3.28);
  k.box(wall, -7.216, 1.219, 3.42, 0.12, 2.396, 0.377);
  for (const z of [0.135, 1.036, 3.18]) {
    k.box(coal, -7.236, 1.43, z, 0.082, 1.18, 0.099);
    k.box(steel, -7.18, 1.43, z, 0.045, 1.24, 0.064);
    k.bar(steel, [-6.84, 0.024, z], [-6.84, 2.435, z], 0.021);
  }
  for (const z of [1.54, 2.85]) {
    k.bar(steel, [-5.84, 1.833, z], [-5.84, 2.438, z], 0.013);
    k.soft(cream, -5.84, 1.821, z, 0.05, 0.054, 0.075);
    for (const s of [-1, 1]) k.bar(cream, [-5.84, 1.815, z], [-5.84, 1.705, z + 0.062 * s], 0.012);
    k.bar(cream, [-5.84, 1.705, z - 0.062], [-5.84, 1.705, z + 0.062], 0.015);
  }
}

export async function train(scene: T.Scene) {
  const root = new T.Group(),
    k = new Kit();
  scene.add(root);
  const doors = new DoorPair();
  for (let i = 0; i < 5; i++) coach(k, 10 + i * carLength, doors);
  await vestibule(k);
  const slide = doors.mount(root, 0.672, -0.137);
  k.soft(cream, -5.915, 1.284, 0.006, 2.925, 2.893, 0.442);
  k.soft(dark, -5.915, 1.749, -0.18, 2.881, 1.901, 0.198);
  k.soft(0x2f4751, -5.915, 1.692, -0.292, 2.701, 1.094, 0.059);
  k.box(orange, -5.915, 0.654, -0.254, 2.892, 0.343, 0.192);
  k.face(route, -5.915, 2.441, -0.305, 1.651, 0.319, Math.PI);
  for (const side of [-1, 1]) {
    k.box(led, -5.915 + 1.16 * side, 2.414, -0.311, 0.269, 0.124, 0.047);
    k.box(steel, -5.915 + side * 0.72, 1.411, -0.331, 0.042, 0.708, 0.035, 0.8);
  }
  k.build(root, false);
  // Westbound train enters the frame from the east and brakes at platform 3.
  return (t: number, open: number) => {
    slide(open);
    root.position.z = nose(t);
  };
}
