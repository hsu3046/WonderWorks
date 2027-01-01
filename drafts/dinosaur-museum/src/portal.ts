// SPDX-License-Identifier: GPL-3.0-only
import * as T from 'three';
import type { Kit } from './hall';
import { file } from './files';

const teal = 0x153536,
  iron = 0x132027,
  gold = 0xc59858,
  bronze = 0x805a36;
const sandstone = [0xffe6c4, 0xffe4bf, 0xefbe8f, 0xffedd1, 0xebd3aa];
const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z);

// Lettering is drawn once at print resolution. The shell is a logarithmic
// spiral with septa, carried over from the museum's field guide.
function artwork(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d')!);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}
function shell(c: CanvasRenderingContext2D) {
  c.translate(512, 512);
  c.fillStyle = '#0d2829';
  c.fillRect(-512, -512, 1024, 1024);
  c.strokeStyle = '#ecbd73';
  for (const r of [465, 442, 392]) {
    c.beginPath();
    c.arc(0, 0, r, 0, 2 * Math.PI);
    c.lineWidth = r === 442 ? 4 : 12;
    c.stroke();
  }
  for (let j = 0; j < 96; j++) {
    c.rotate(Math.PI / 48);
    c.fillStyle = '#dbb276';
    c.fillRect(-3, 405, 6, j % 4 ? 14 : 24);
  }
  c.translate(-59, -46);
  const spiral = (u: number) => {
    const r = 416 * Math.exp(-u * 0.184);
    return [r * Math.cos(u), r * Math.sin(u)] as const;
  };
  c.beginPath();
  for (let t = 0; t < 21; t += 0.023) c.lineTo(...spiral(t));
  c.lineWidth = 19;
  c.stroke();
  c.lineWidth = 8;
  for (let t = 0.04; t < 14; t += 0.24) {
    const [x, y] = spiral(t),
      [a, b] = spiral(t + 2 * Math.PI);
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo((x + a) * 0.5 - (b - y) * 0.29, (y + b) * 0.5 + (a - x) * 0.29, a, b);
    c.stroke();
  }
}
function fascia(entry: boolean) {
  return artwork(2048, 320, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 320);
    g.addColorStop(0, '#051214');
    g.addColorStop(0.5, '#183435');
    g.addColorStop(1, '#0a1d20');
    c.fillStyle = g;
    c.fillRect(0, 0, 2048, 320);
    c.textAlign = 'center';
    c.fillStyle = '#ffe4a9';
    c.font = 'bold 130px "Noto Serif CJK KR",serif';
    c.fillText(entry ? '공 룡  발 굴 관' : '화 석  수 장 고', 1024, 166);
    c.fillStyle = '#e8ba75';
    c.font = 'bold 49px Georgia,serif';
    c.fillText(entry ? 'F O S S I L    V A L L E Y' : 'F O S S I L    A R C H I V E', 1024, 253);
    for (const side of [-1, 1]) {
      c.save();
      c.translate(1024, 121);
      c.scale(side, 1);
      c.fillRect(517, -2, 362, 4);
      c.fillRect(517, 12, 244, 2);
      c.translate(929, 0);
      c.rotate(Math.PI / 4);
      c.fillRect(-15, -15, 30, 30);
      c.restore();
    }
  });
}
function etchedGlass() {
  return artwork(512, 1024, (c) => {
    const g = c.createLinearGradient(0, 0, 140, 1024);
    for (const [p, col] of [
      [0, '#182729'],
      [0.45, '#405955'],
      [1, '#142f35'],
    ] as const)
      g.addColorStop(p, col);
    c.fillStyle = g;
    c.fillRect(0, 0, 512, 1024);
    for (let i = -1; i < 4; i++) {
      c.fillStyle = '#fef1c509';
      c.beginPath();
      c.moveTo(i * 340, 0);
      c.lineTo(i * 340 + 175, 0);
      c.lineTo(i * 340 - 385, 1024);
      c.lineTo(i * 340 - 560, 1024);
      c.fill();
    }
    c.strokeStyle = '#eece8f77';
    c.lineWidth = 3;
    c.strokeRect(26, 26, 460, 972);
    for (let k = 0; k < 14; k++) {
      c.beginPath();
      for (let i = 28; i <= 484; i += 4)
        c.lineTo(i, 656 + k * 22 + Math.sin(i * 0.016 + k * 0.19) * 19 + Math.sin(i * 0.03) * 8);
      c.stroke();
    }
  });
}

export async function portals(
  scene: T.Scene,
  beam: Kit,
  rod: Kit,
  lamps: Kit,
  stone: Kit,
  glow: (x: number, y: number, z: number, size: number) => void,
) {
  const plaque = new T.MeshBasicMaterial({ map: artwork(1024, 1024, shell), toneMapped: false });
  const glass = new T.MeshPhongMaterial({
    map: etchedGlass(),
    emissive: 0x081113,
    specular: 0x777777,
    shininess: 65,
  });
  const panels = await Promise.all(
    ['rex', 'trike', 'stego', 'diplo'].map(async (id) => {
      const image = new Image();
      image.src = file('models/' + id + '.png');
      await image.decode();
      const map = artwork(1024, 512, (c) => {
        if (id === 'trike') {
          c.translate(1024, 0);
          c.scale(-1, 1);
        }
        const s = Math.min(938 / image.width, 394 / image.height);
        c.drawImage(
          image,
          512 - s * image.width * 0.5,
          251 - s * image.height * 0.5,
          s * image.width,
          s * image.height,
        );
      });
      return new T.MeshBasicMaterial({
        map,
        color: 0xffda9b,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      });
    }),
  );
  for (const end of [-1, 1]) {
    const z = (depth: number) => end * (58.48 - depth);
    const at = (x: number, y: number, d: number) => v(x, y, z(d));
    const box = (x: number, y: number, d: number, w: number, h: number, t: number, col: number) =>
      beam.box(x, y, z(d), w, h, t, col);
    function face(x: number, y: number, d: number, w: number, h: number, m: T.Material, round = false) {
      const mesh = new T.Mesh(round ? new T.CircleGeometry(w / 2, 72) : new T.PlaneGeometry(w, h), m);
      mesh.position.copy(at(x, y, d));
      mesh.rotation.y = end === 1 ? Math.PI : 0;
      scene.add(mesh);
    }
    // Recessed entrance with a bronze fanlight, radial masonry and a shell keystone.
    const sill = 4.8;
    box(0, sill / 2, -0.12, 8.42, sill, 0.42, iron);
    const disk = new T.Mesh(
      new T.CircleGeometry(5.23, 76, 0, Math.PI),
      new T.MeshPhongMaterial({ color: teal, emissive: 0x031518 }),
    );
    disk.position.copy(at(0, sill, 0.014));
    disk.rotation.y = end === 1 ? Math.PI : 0;
    scene.add(disk);
    const arc = (r: number, a: number, d: number) => at(r * Math.cos(a), sill + r * Math.sin(a), d);
    for (let i = 0; i < 35; i++) {
      const a = ((i + 0.5) * Math.PI) / 35;
      const rot = new T.Quaternion().setFromAxisAngle(v(0, 0, 1), a);
      stone.place(arc(4.76, a, 0.18), v(i === 17 ? 1.16 : 0.95, 0.393, 0.86), sandstone[(i * 3) % 5], rot);
      if (i % 2 === 0) rod.rod(arc(1.08, a, 0.152), arc(4.22, a, 0.152), 0.056, bronze);
    }
    for (const [r, d, w, color] of [
      [4.24, 0.62, 0.14, bronze],
      [5.23, 0.6, 0.08, bronze],
      [4.06, 0.26, 0.062, gold],
      [3.1, 0.12, 0.055, bronze],
      [2.94, 0.12, 0.036, gold],
      [1.39, 0.22, 0.066, gold],
    ]) {
      for (let j = 0; j < 56; j++)
        rod.rod(arc(r, (j * Math.PI) / 56, d), arc(r, ((j + 1) * Math.PI) / 56, d), w, color);
    }
    face(0, 5.93, 0.38, 2.12, 2.12, plaque, true);
    for (let j = 0; j < 48; j++) {
      const p = (i: number) =>
        at(1.1 * Math.cos((i * Math.PI) / 24), 5.93 + 1.1 * Math.sin((i * Math.PI) / 24), 0.374);
      rod.rod(p(j), p(j + 1), 0.09, gold);
    }
    // A stepped lintel, two human-scale pairs of doors, kick plates and pull bars.
    box(0, 4.015, 0.47, 8.48, 1.53, 0.4, teal);
    face(0, 4.02, 0.681, 8.04, 1.256, new T.MeshBasicMaterial({ map: fascia(end > 0), toneMapped: false }));
    for (const y of [3.32, 4.72]) {
      box(0, y, 0.49, 8.91, 0.124, 0.64, bronze);
      box(0, y + 0.038, 0.813, 8.96, 0.04, 0.042, gold);
    }
    box(0, 3.15, 0.44, 8.36, 0.16, 0.76, iron);
    lamps.box(0, 3.06, z(0.668), 7.96, 0.038, 0.084, 0xffedbc);
    box(0, 0.033, 0.72, 5.59, 0.064, 1.38, bronze);
    box(0, 0.068, 0.67, 5.51, 0.014, 1.22, iron);
    for (let i = 0; i < 7; i++) box(0, 0.078, 0.36 + 0.132 * i, 5.37, 0.008, 0.017, bronze);
    for (const side of [-1, 1]) {
      box(side * 4.76, 2.4, -0.04, 0.95, 4.8, 0.45, iron);
      for (let j = 0; j < 9; j++)
        stone.box(side * 4.76, 0.262 + j * 0.533, z(0.185), 0.96, 0.519, 0.862, sandstone[(j + 2) % 5]);
      box(side * 4.23, 2.34, 0.58, 0.135, 4.72, 0.22, bronze);
      for (const y of [0.21, 4.69]) box(side * 4.76, y, 0.25, 1.28, 0.4, 1.08, iron);
      for (const y of [0.42, 4.465, 4.88]) box(side * 4.76, y, 0.26, 1.3, 0.076, 1.09, gold);
      // Lanterns, mirrored transom panels and two leaves per bay.
      for (const x of [side * 4.74, side * 2.97]) {
        const y = 2.21;
        box(x, y, 0.722, 0.435, 1.59, 0.23, iron);
        lamps.box(x, y, z(0.899), 0.25, 1.19, 0.18, 0xffe0af);
        for (const j of [-1, 1]) {
          box(x + j * 0.117, y, 1, 0.022, 1.32, 0.035, bronze);
          box(x, y + j * 0.62, 0.87, 0.392, 0.102, 0.334, gold);
        }
        glow(x, y, z(1.03), 1.72);
      }
      for (const x of [side * 0.64, side * 1.91]) {
        box(x, 1.57, 0.192, 1.236, 2.94, 0.21, teal);
        face(x, 1.828, 0.315, 1.067, 2.19, glass);
        for (const edge of [-1, 1]) box(x + edge * 0.574, 1.56, 0.308, 0.042, 2.925, 0.045, bronze);
        for (const y of [0.21, 0.699, 2.962]) box(x, y, 0.313, 1.15, 0.071, 0.047, gold);
        box(x, 0.434, 0.296, 1.04, 0.31, 0.034, bronze);
        const hx = x + side * (Math.abs(x) < 1 ? 0.47 : -0.47);
        rod.rod(at(hx, 0.84, 0.495), at(hx, 1.67, 0.495), 0.048, gold);
        for (const h of [0.92, 1.59]) rod.rod(at(hx, h, 0.286), at(hx, h, 0.498), 0.058, gold);
      }
      // Alternating slats form a reveal around the doors.
      for (let j = 0; j < 10; j++)
        box(side * (2.63 + j * 0.158), 1.54, 0.248, 0.081, 3.02, 0.27, j % 3 ? bronze : gold);
      const x = side * 6.66;
      box(x, 3.31, -0.11, 2.79, 6.6, 0.43, teal);
      for (let j = 0; j < 4; j++) {
        if (j < 3) box(x, 4.71 + j * 0.29, 0.125, 2.62, 0.053, 0.053, bronze);
        box(side * (5.36 + j * 0.838), 3.3, 0.15, 0.095, 6.6, 0.1, bronze);
      }
      // Fossil reliefs flank the central arch.
      box(side * 6.61, 2.62, 0.203, 2.78, 1.56, 0.14, iron);
      face(side * 6.61, 2.62, 0.297, 2.7, 1.35, panels[(end > 0 ? 0 : 2) + (side * end === 1 ? 0 : 1)]);
      for (const y of [1.86, 3.38]) box(side * 6.61, y, 0.277, 2.78, 0.048, 0.038, gold);
      for (let j = 0; j < 5; j++)
        stone.box(side * 6.65, 0.16 + j * 0.326, z(0.17), 2.73, 0.312, 0.52, sandstone[j]);
    }
  }
}
