// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { brass, paint, seed, solid } from './materials';
import { Batch, cylinder, half, mesh, pi, tube } from './model';

// Patterns are in millimetres. The seam follows both cut edges, including
// the small step where the shoulder of the lock meets the narrower handle.
function pattern(inset: number) {
  const edge = new T.Shape();
  const base = 31 - inset,
    arch = 27 - inset,
    opening = 16.8 + inset;
  edge.moveTo(-base, 5);
  edge.lineTo(-base, 30 - inset);
  edge.lineTo(-arch, 30 - inset);
  edge.absarc(0, 50, arch, pi, 0, true);
  edge.lineTo(arch, 30 - inset);
  edge.lineTo(base, 30 - inset);
  edge.lineTo(base, 5);
  edge.absarc(0, 5, base, 0, pi, true);
  const window = new T.Path();
  window.moveTo(-opening, 32 - inset);
  window.lineTo(opening, 32 - inset);
  window.absarc(0, 48, opening, 0, pi, false);
  window.closePath();
  edge.holes.push(window);
  const eye = new T.Path();
  eye.absarc(0, 70.8, 1.82, 0, 2 * pi, false);
  edge.holes.push(eye);
  return edge;
}

function leather() {
  const map = paint(768, 1152, (c) => {
    const random = seed(143);
    const grain = c.createImageData(768, 1152);
    for (let i = 0; i < grain.data.length; i += 4) {
      const pore = 243 + (random() - 0.5) * 20 - (random() < 0.067 ? 30 : 0);
      grain.data[i] = grain.data[i + 1] = grain.data[i + 2] = pore;
      grain.data[i + 3] = 255;
    }
    c.putImageData(grain, 0, 0);
    c.translate(384, 832);
    c.scale(10, -10);
    const seam = pattern(2.45);
    for (const contour of [seam, seam.holes[0]]) {
      const points = contour.getSpacedPoints(Math.round(contour.getLength() / 3.04));
      for (let i = 1; i < points.length; i++) {
        const a = points[i - 1],
          b = points[i];
        c.lineCap = 'round';
        c.strokeStyle = '#adb1b9';
        c.lineWidth = 0.61;
        c.beginPath();
        c.moveTo(a.x, a.y);
        c.lineTo(b.x, b.y);
        c.stroke();
        c.strokeStyle = '#ffffff';
        c.lineWidth = 0.36;
        c.stroke();
        c.fillStyle = '#727684';
        c.beginPath();
        c.arc(a.x, a.y, 0.38, 0, pi * 2);
        c.fill();
      }
    }
    c.scale(1, -1);
    c.fillStyle = '#c00527';
    c.textAlign = 'center';
    c.font = 'bold 4.6px Arial';
    c.fillText('LOCK IN YOUTH', 0, -14.2, 37);
  });
  // An independent relief map keeps the ink flat on the leather.
  const grain = paint(256, 256, (c) => {
    const random = seed(78);
    const a = c.createImageData(256, 256);
    for (let i = 0; i < a.data.length; i += 4) {
      a.data[i] = a.data[i + 1] = a.data[i + 2] = random() * 160 + 60;
      a.data[i + 3] = 255;
    }
    c.putImageData(a, 0, 0);
  });
  grain.colorSpace = T.NoColorSpace;
  grain.wrapS = grain.wrapT = T.RepeatWrapping;
  grain.repeat.set(2, 3);
  return new T.MeshPhysicalMaterial({
    name: 'Stitched white leather',
    color: 0xe4eeff,
    map,
    bumpMap: grain,
    bumpScale: 0.000124,
    roughness: 0.72,
    sheen: 0.19,
    sheenColor: 0xf7fbff,
  });
}

function cut(shape: T.Shape, depth: number, bevel: number) {
  const geo = new T.ExtrudeGeometry(shape, {
    depth,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 2,
    curveSegments: 16,
  });
  geo.translate(0, 0, -depth / 2).scale(0.001, 0.001, 0.001);
  return geo;
}

export function keychains(g: T.Group) {
  const tag = cut(pattern(0), 3.4, 0.6);
  const { position, uv } = tag.attributes;
  for (let i = 0; i < position.count; i++) {
    uv.setXY(i, 0.5 + position.getX(i) / 0.0768, (position.getY(i) + 0.032) / 0.1152);
  }
  const tags = new Batch(tag, leather());
  const rings = new Batch(new T.TorusGeometry(0.0193, 0.00128, 9, 48), brass);
  const ferrules = new Batch(new T.TorusGeometry(0.00256, 0.00076, 8, 22), brass);
  const links = new Batch(new T.TorusGeometry(0.0051, 0.00065, 7, 20), brass);
  const pins = new Batch(new T.CapsuleGeometry(0.00162, 0.018, 4, 12), solid(0xd9dee3, 0.43, 0.17));
  // Each pin catches the large ring, and a perpendicular link passes through
  // the punched eyelet. Keep the same proportions on the three display boards.
  function hang(x: number, y: number, z: number, yaw: number, s: number) {
    const dx = Math.sin(yaw) * s,
      dz = Math.cos(yaw) * s;
    tags.put(x, y, z, s, s, s, 0, yaw);
    ferrules.put(x + 0.00242 * dx, y + 0.0708 * s, z + 0.00242 * dz, s, s, s, 0, yaw);
    links.put(x, y + 0.0753 * s, z, s, 1.07 * s, s, 0, yaw + half);
    rings.put(x, y + 0.098 * s, z, s, s, s, 0, yaw);
    pins.put(x - 0.0026 * dx, y + 0.1142 * s, z - 0.0026 * dz, s, s, s, half, yaw);
  }
  for (let i = 0; i < 16; i++) {
    const angle = (i - 7.5) * 0.122;
    hang(Math.sin(angle) * 1.09, 0.981, Math.cos(angle) * 1.09, angle, 1);
  }
  const backing = solid(0xb9c0c8, 0.65);
  // A diffuse contact shadow on the rounded display, offset from the small
  // fastener. The colour and seam of the tag stay independent of its backing.
  const panel = backing.clone();
  panel.map = paint(512, 768, (c) => {
    c.fillStyle = 'white';
    c.fillRect(0, 0, 512, 768);
    c.translate(237, 629);
    c.scale(3.81, -3.81);
    c.filter = 'blur(14px)';
    c.fillStyle = '#999894';
    const outline = pattern(0);
    c.beginPath();
    for (const contour of [outline, outline.holes[0]]) {
      const [start, ...points] = contour.getPoints(20);
      c.moveTo(start.x, start.y);
      for (const point of points) c.lineTo(point.x, point.y);
      c.closePath();
    }
    c.fill('evenodd');
    c.strokeStyle = '#969594';
    c.lineWidth = 3.5;
    c.beginPath();
    c.arc(0, 98, 19.3, 0, 2 * pi);
    c.stroke();
  });
  const capsule = new T.Shape();
  capsule.absarc(0, 45, 79, 0, pi, false);
  capsule.absarc(0, -45, 79, pi, 2 * pi, false);
  capsule.closePath();
  const plate = cut(capsule, 4, 0.8);
  const coords = plate.attributes.position;
  for (let i = 0; i < coords.count; i++) {
    plate.attributes.uv.setXY(i, 0.5 + coords.getX(i) / 0.17, 0.5 + coords.getY(i) / 0.256);
  }
  const clasp = new T.TorusGeometry(0.0057, 0.00079, 7, 24);
  const tab = solid(0xd6dade);
  for (const [x, z, h] of [
    [-2.04, 0.48, 1.42],
    [-1.77, 0.743, 0.79],
    [-1.21, 0.49, 1.14],
  ]) {
    cylinder(g, backing, x, h * 0.5, z, 0.009, h);
    mesh(g, plate, panel, x, h, z + 0.011);
    // The little clasp and folded tab can be seen through the lock on the stands.
    const hook = mesh(g, clasp, brass, x - 0.009, h - 0.009, z + 0.021);
    hook.scale.y = 1.22;
    tube(
      g,
      brass,
      [
        [x - 0.006, h + 0.029, z + 0.029],
        [x - 0.012, h + 0.021, z + 0.021],
        [x - 0.01, h - 0.003, z + 0.021],
      ],
      0.00085,
    );
    tube(
      g,
      tab,
      [
        [x - 0.011, h - 0.037, z + 0.019],
        [x - 0.009, h - 0.014, z + 0.021],
        [x - 0.007, h - 0.037, z + 0.023],
      ],
      0.0021,
    );
    hang(x, h - 0.072, z + 0.029, 0, 1.27);
  }
  for (const batch of [tags, rings, ferrules, links, pins]) batch.finish(g);
}
