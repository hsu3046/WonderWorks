// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { mesh, random, tex } from '../shared/studio';
import { blocks, curb, edge, spacing, iceRadius, type Game } from './physics';

export const flat = new T.PlaneGeometry(1, 1);
export function plane(
  parent: T.Object3D,
  mat: T.Material,
  x: number,
  y: number,
  z: number,
  w: number,
  h = w,
) {
  const p = mesh(parent, flat, mat, x, y, z);
  p.scale.set(w, h, 1);
  p.rotation.x = -Math.PI / 2;
  return p;
}
export function glowMap() {
  return tex(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [r, a] of [
      [0, 1],
      [0.16, 0.82],
      [0.36, 0.43],
      [0.65, 0.11],
      [1, 0],
    ])
      g.addColorStop(r, 'rgba(255,255,255,' + a + ')');
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
}
export function wash(map: T.Texture, color: string, opacity = 1, additive = true) {
  return new T.MeshBasicMaterial({
    map,
    color,
    transparent: true,
    opacity,
    depthWrite: false,
    blending: additive ? T.AdditiveBlending : T.NormalBlending,
  });
}

const rng = random(404);
function grain(c: CanvasRenderingContext2D, size: number, amplitude: number) {
  const image = c.getImageData(0, 0, size, size);
  for (let i = 0; i < image.data.length; i += 4) {
    const n = (rng() - 0.5) * amplitude;
    for (let j = 0; j < 3; j++) image.data[i + j] += n;
  }
  c.putImageData(image, 0, 0);
}

function snowfield() {
  const size = 1536,
    tile = spacing * 2;
  const map = tex(size, size, (c) => {
    c.fillStyle = '#565f7b';
    c.fillRect(0, 0, size, size);
    c.scale(size / tile, size / tile);
    // Wrap the soft wind-blown patches at the joins of the four-block tile.
    for (let i = 0; i < 1700; i++) {
      const x = rng() * tile,
        z = rng() * tile,
        r = 0.1 + rng() ** 3 * 3.8;
      for (const u of [x, x + tile, x - tile])
        for (const v of [z, z + tile, z - tile]) {
          if (u + r < 0 || v + r < 0 || u - r > tile || v - r > tile) continue;
          const g = c.createRadialGradient(u, v, 0, u, v, r);
          g.addColorStop(0, i % 2 ? '#b5c3e218' : '#1420401f');
          g.addColorStop(1, '#68739600');
          c.fillStyle = g;
          c.fillRect(u - r, v - r, 2 * r, 2 * r);
        }
    }
    for (const x of [0, spacing])
      for (const z of [0, spacing]) {
        const w = spacing - curb * 2;
        c.shadowColor = '#10182fcb';
        c.shadowBlur = 34;
        c.fillStyle = '#2a324d';
        c.fillRect(x + curb, z + curb, w, w);
        c.shadowBlur = 0;
        c.fillStyle = '#69718b';
        c.fillRect(x + curb + 0.08, z + curb + 0.08, w - 0.16, w - 0.16);
        c.fillStyle = '#b2bdd95a';
        c.fillRect(x + curb + 0.11, z + curb + 0.08, w - 0.22, 0.04);
        for (let n = 1; n < 7; n++) {
          c.fillStyle = '#18254638';
          c.fillRect(x + curb + (w * n) / 7, z + curb, 0.024, w);
          c.fillRect(x + curb, z + curb + (w * n) / 7, w, 0.024);
        }
        c.shadowColor = '#0a1028';
        c.shadowBlur = 41;
        c.fillStyle = '#505b75';
        c.fillRect(x + curb + 1.12, z + curb + 1.12, w - 2.24, w - 2.24);
        c.shadowBlur = 0;
        for (let n = 0; n < 240; n++) {
          const a = curb + rng() * w,
            b = curb + (rng() - 0.55) * 0.4;
          c.fillStyle = '#c4d3f12a';
          c.fillRect(x + a, z + b, 0.05 + rng() * 0.19, 0.03 + rng() * 0.08);
          c.fillRect(x + b, z + a, 0.03 + rng() * 0.08, 0.05 + rng() * 0.19);
        }
      }
    // Threshold several scales of noise to expose slush with broken, crusted edges.
    const noise = tex(64, 64, (ctx) => {
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, 64, 64);
      grain(ctx, 64, 255);
    });
    const crust = tex(256, 426, (ctx) => {
      for (let i = 0; i < 5; i++) {
        ctx.globalAlpha = i === 0 ? 1 : 0.36;
        ctx.drawImage(noise.image, 0, 0, 4 * 2 ** i, 4 * 2 ** i, 0, 0, 256, 426);
      }
      const field = ctx.getImageData(0, 0, 256, 426);
      for (let v = 0; v < 426; v++)
        for (let u = 0; u < 256; u++) {
          const k = (v * 256 + u) * 4;
          const x = (u - 128 + 17 * Math.sin(v * 0.03)) / 106,
            z = (v - 213) / 209;
          const mask = field.data[k] - 103 - 60 * (x * x + z * z) + rng() * 8;
          const frost = mask < 5;
          field.data.set(
            frost ? [177, 195, 223, mask < 0 ? 0 : 65] : [21, 38, 69, Math.min(160, 77 + mask)],
            k,
          );
        }
      ctx.putImageData(field, 0, 0);
    });
    for (const [x, z, angle] of [
      [17.65, 10, 0.19],
      [9.1, 17.5, 1.61],
      [19.2, 27, -0.24],
    ]) {
      c.save();
      c.translate(x, z);
      c.rotate(angle);
      c.drawImage(crust.image, -2.8, -4.6, 5.6, 9.2);
      c.restore();
    }
    noise.dispose();
    crust.dispose();
    grain(c, size, 12);
  });
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.set(6, 6);
  return map;
}

function rooftop(pitched = false) {
  return tex(384, 384, (c) => {
    c.fillStyle = '#68748c';
    c.fillRect(0, 0, 384, 384);
    for (let i = 0; i < 150; i++) {
      const x = rng() * 384,
        y = rng() * 384,
        r = rng() * 75;
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, i % 2 ? '#c9d6ed29' : '#11193725');
      g.addColorStop(1, '#41496500');
      c.fillStyle = g;
      c.fillRect(x - r, y - r, r * 2, r * 2);
    }
    if (pitched) {
      // Standing seams run down both slopes of each metal roof.
      for (let x = 24; x < 384; x += 48) {
        c.fillStyle = '#141c3148';
        c.fillRect(x, 0, 3, 384);
        c.fillStyle = '#c1cde443';
        c.fillRect(x + 3, 0, 2, 384);
      }
    }
    c.lineWidth = 5;
    c.strokeStyle = '#171d35';
    c.strokeRect(2, 2, 380, 380);
    c.strokeStyle = '#495571';
    c.lineWidth = 2;
    c.strokeRect(6, 6, 372, 372);
    grain(c, 384, 10);
  });
}

function frost() {
  return tex(256, 256, (c) => {
    c.translate(128, 128);
    c.beginPath();
    for (let i = 0; i < 120; i++) {
      const a = (i * Math.PI) / 60,
        r = 109 + Math.sin(a * 7) * 6 + Math.cos(a * 11) * 6 + rng() * 7;
      c.lineTo(Math.sin(a) * r, Math.cos(a) * r);
    }
    c.closePath();
    const g = c.createRadialGradient(8, -22, 0, 0, 0, 121);
    g.addColorStop(0, '#243d65');
    g.addColorStop(0.8, '#355984');
    g.addColorStop(1, '#c4ebff');
    c.fillStyle = g;
    c.fill();
    c.clip();
    for (let i = 0; i < 100; i++) {
      c.rotate(0.52 + rng());
      c.strokeStyle = '#ccecff64';
      c.beginPath();
      c.moveTo(0, 115);
      c.lineTo(rng() * 22 - 11, 85);
      c.lineTo(rng() * 44 - 22, rng() * 90);
      c.stroke();
    }
  });
}

export function city(scene: T.Scene, game: Game, light: T.Texture) {
  plane(scene, new T.MeshBasicMaterial({ map: snowfield() }), 0, 0, 0, spacing * 12);
  const roof = new T.MeshBasicMaterial({ map: rooftop() });
  const metalRoof = new T.MeshBasicMaterial({ map: rooftop(true) });
  const solid = new T.MeshBasicMaterial();
  const lamp = wash(light, '#ffa663', 0.78),
    halo = wash(light, '#ffe5ad', 0.7);
  const cube = new T.BoxGeometry();
  const stamp = new T.Object3D();
  // Static geometry shares a handful of draw calls, including the individually lit windows.
  const round = new T.MeshLambertMaterial({ flatShading: true });
  const pine = new T.MeshLambertMaterial({ flatShading: true });
  const shapes = new Map<T.Material, T.BufferGeometry>([
    [solid, cube],
    [round, new T.CylinderGeometry(0.5, 0.5, 1, 14)],
    [pine, new T.ConeGeometry(0.5, 1, 8)],
  ]);
  const batches = new Map<T.Material, { matrices: T.Matrix4[]; colors: T.Color[] }>();
  function add(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: string,
    mat: T.Material = solid,
    pitch = 0,
  ) {
    let batch = batches.get(mat);
    if (!batch) {
      batch = { matrices: [], colors: [] };
      batches.set(mat, batch);
    }
    const surface = !shapes.has(mat);
    stamp.position.set(x, y, z);
    stamp.rotation.x = pitch - (surface ? Math.PI / 2 : 0);
    stamp.scale.set(w, surface ? d : h, surface ? 1 : d);
    stamp.updateMatrix();
    batch.matrices.push(stamp.matrix.clone());
    batch.colors.push(new T.Color(color));
  }
  const shade = wash(light, '#090e22', 0.85, false);
  const windowGlow = wash(light, '#ffba72', 0.25);
  const stone = ['#25263d', '#151f34', '#382634', '#202940'];
  const slate = ['#8189ae', '#8c9bb1', '#b19ab0', '#bcc3d4'];
  function building(x: number, z: number, w: number, d: number, h: number, style: number, base = 0) {
    const y = base + h,
      front = z - d / 2;
    add(x + 0.1, base + 0.012, z - 0.16, w + 0.26, 0.018, d + 0.34, '#303952');
    add(x, y - h / 2, z, w, h, d, stone[style]);
    add(x, y, z, w + 0.11, 0.1, d + 0.11, '#151b32');
    add(x, y + 0.06, z, w + 0.1, 0, d + 0.1, slate[style], roof);
    const bays = Math.max(2, Math.floor(w / [0.73, 1.12, 0.64, 0.87][style]));
    const bay = w / bays;
    for (let floor = base + 0.49; floor < y - 0.2; floor += 0.83) {
      const lit = rng() < 0.34 ? 0.2 : 0.61;
      const warm = style !== 1 || rng() < 0.32;
      if (style === 1) add(x, floor - 0.34, front - 0.04, w, 0.11, 0.1, '#3c4763');
      for (let n = 0; n < bays; n++) {
        const u = x - w / 2 + (n + 0.5) * bay;
        const color = rng() > lit ? '#11182d' : warm ? (rng() < 0.52 ? '#b98257' : '#ffd197') : '#90b5d0';
        add(
          u,
          floor,
          front - 0.02,
          bay * (style === 1 ? 0.87 : 0.53),
          style === 2 ? 0.55 : 0.44,
          0.04,
          color,
        );
      }
    }
    // Snow collects on the windward parapet and in short drifts at its corners.
    add(x, y + 0.1, z + d / 2, w + 0.1, 0.09, 0.09, '#74819e');
    add(x - w * 0.31, y + 0.12, front, w * 0.37, 0.08, 0.105, '#69748e');
    return y;
  }
  function gable(x: number, z: number, w: number, d: number, h: number, style: number) {
    building(x, z, w, d, h, style);
    const run = d / 2 + 0.14,
      rise = run * 0.52;
    for (const s of [-1, 1]) {
      const pitch = s * Math.atan2(rise, run);
      add(
        x,
        h + 0.12 + rise / 2,
        z + (s * run) / 2,
        w + 0.24,
        0,
        Math.hypot(run, rise),
        s > 0 ? '#e1e6fa' : style === 2 ? '#a68b9c' : '#7b89a8',
        metalRoof,
        pitch,
      );
    }
    add(x, h + rise + 0.13, z, w + 0.22, 0.09, 0.1, '#a1aec4');
    const chimney = x + (rng() < 0.5 ? -1 : 1) * (w / 2 - 0.47);
    add(chimney, h + rise, z + 0.25, 0.33, 0.96, 0.38, '#442f3e');
    add(chimney, h + rise + 0.5, z + 0.25, 0.39, 0.08, 0.43, '#9da8bf');
    add(chimney, h + rise + 0.55, z + 0.25, 0.22, 0.04, 0.25, '#151927');
  }
  function skylight(x: number, z: number, y: number, n: number) {
    const width = n * 0.48;
    add(x + 0.09, y + 0.08, z - 0.13, width + 0.4, 0.02, 1.56, '#20273d');
    add(x, y + 0.18, z, width + 0.2, 0.22, 1.47, '#151e32');
    for (let i = 0; i < n; i++)
      for (const s of [-1, 1])
        add(
          x + (i - (n - 1) / 2) * 0.48,
          y + 0.31,
          z + s * 0.32,
          0.405,
          0.05,
          0.56,
          rng() < 0.25 ? '#6b798d' : s > 0 ? '#dfb681' : '#98735c',
        );
    add(x, y + 0.35, z, width * 2, 0, 3, '#ffffff', windowGlow);
  }
  function tank(x: number, z: number, y: number) {
    add(x + 0.33, y + 0.08, z - 0.33, 2.05, 0.03, 2.05, '#20263b', round);
    add(x, y + 0.86, z, 1.56, 1.44, 1.56, '#5e4143', round);
    for (const h of [0.41, 1.22, 1.53]) add(x, y + h, z, 1.65, 0.08, 1.65, '#1c2438', round);
    add(x, y + 1.84, z, 1.93, 0.61, 1.93, '#8793ac', pine);
    add(x, y + 2.14, z, 0.21, 0.1, 0.21, '#273249', round);
  }
  function tree(x: number, z: number, h: number) {
    add(x + 0.18, 0.03, z - 0.14, h * 1.4, 0, h * 1.3, '#ffffff', shade);
    for (let n = 0; n < 3; n++) {
      const width = (0.82 - n * 0.16) * h;
      add(x, h * (0.33 + n * 0.21), z, width, h * 0.52, width, '#162e3d', pine);
      add(x, h * (0.42 + n * 0.21), z, width * 0.82, h * 0.39, width * 0.82, '#8396ae', pine);
    }
  }
  function block(x: number, z: number, kind: number) {
    const s = rng() < 0.5 ? 1 : -1;
    switch (kind) {
      case 0: {
        // Setback office tower
        const y = building(x, z, 8.4, 8.25, 1.45, 1);
        const top = building(x + s * 0.96, z - 0.47, 5.58, 5.82, 2.72, 1, y + 0.07);
        skylight(x + s * 0.96, z - 1.22, top, 7);
        add(x + s * 0.92, top + 0.31, z + 1.04, 2.44, 0.46, 0.9, '#202940');
        add(x + s * 0.92, top + 0.56, z + 1.04, 2.47, 0.07, 0.96, '#697694');
        for (const side of [-1, 1]) {
          const u = x + s * 0.92 + side * 0.58;
          add(u, top + 0.61, z + 1.04, 0.73, 0.04, 0.73, '#202a40', round);
          add(u, top + 0.65, z + 1.04, 0.27, 0.06, 0.27, '#596680', round);
        }
        break;
      }
      case 1: // Two attached homes and a rear terrace
        for (const side of [-1, 1])
          gable(x + side * 2.19, z - 2.15, 3.99, 3.81, 1.4 + rng(), side === s ? 2 : 0);
        gable(x, z + 2.16, 8.33, 3.76, 1.67, 0);
        break;
      case 2: {
        // L-shaped brick mill
        const y = building(x, z - 2.31, 8.46, 3.94, 2.79, 2);
        tank(x + s * 2.62, z - 2.21, y);
        skylight(x - s * 1.21, z - 2.42, y, 7);
        building(x + s * 2.46, z + 2.08, 3.53, 4.45, 2.44, 2);
        tree(x - s * 2.85, z + 1.56, 2.43);
        tree(x - s * 1.55, z + 2.95, 1.76);
        break;
      }
      case 3: // Apartments around a snowy courtyard
        building(x, z + 2.73, 8.32, 2.83, 2.31, 0);
        for (const side of [-1, 1]) {
          building(x + side * 2.86, z - 1.54, 2.58, 5.21, 2.9 + side * 0.62 * s, 3);
          tree(x + side * 0.65, z - 1.76 + side * 1.61, 1.64 + rng() * 0.65);
        }
        break;
      case 4: {
        // Market hall with long glazed roof lanterns
        const y = building(x, z, 7.84, 7.32, 1.68, 0);
        for (const dz of [-1.56, 1.56]) skylight(x, z + dz, y, 11);
        for (let i = -4; i <= 4; i++)
          add(x + i * 0.76, 0.92, z - 4.04, 0.76, 0.1, 0.87, i % 2 ? '#96505a' : '#b8aec1', solid, -0.2);
        break;
      }
      default: {
        const y = building(x - s * 2.46, z, 3.44, 8.16, 2.76, 2);
        tank(x - s * 2.46, z + 1.61, y);
        gable(x + s * 1.93, z - 2.25, 4.21, 3.71, 1.46, 0);
        building(x + s * 1.93, z + 2.06, 4.21, 4.05, 2.46, 1);
      }
    }
  }
  for (let i = -blocks - 1; i <= blocks; i++)
    for (let j = -blocks - 1; j <= blocks; j++) {
      const x = (i + 0.5) * spacing,
        z = (j + 0.5) * spacing;
      // Alternate even and odd sets so all four corners at a junction are distinct.
      const row = j + blocks + 1;
      const column = i + blocks + 1 + Math.floor(row / 2);
      block(x, z, (column * 2 + row * 3) % 6);
      const side = (i + j) % 2 ? 1 : -1;
      for (const end of [-1, 1]) {
        const u = x + end * side * 5.06,
          v = z + end * (5.19 - rng() * 0.39);
        add(u, 1.14, v, 0.084, 2.28, 0.084, '#17162c');
        add(u, 0.16, v, 0.18, 0.32, 0.18, '#262337');
        add(u, 2.33, v, 0.24, 0.29, 0.24, '#fff3cd');
        add(u, 0.024, v, 8.8, 0, 8.8, '#ffffff', lamp);
        add(u, 2.5, v, 1.4, 0, 1.4, '#ffffff', halo);
      }
    }
  for (const s of [-1, 1])
    for (let k = -57; k <= 57; k++) {
      const tint = k % 3 ? '#8c9bb5' : '#ec7052';
      add(k, 0.24, s * (edge + 0.22), 0.96, 0.48, 0.43, tint);
      add(s * (edge + 0.22), 0.24, k, 0.43, 0.48, 0.96, tint);
    }
  const iceMat = wash(frost(), '#ffffff', 0.88, false);
  const patches = game.hydrants.map(({ x, z }) => {
    add(x, 0.1, z, 0.39, 0.2, 0.38, '#521d38');
    add(x, 0.35, z, 0.29, 0.7, 0.3, '#af273a');
    add(x, 0.44, z, 0.54, 0.17, 0.18, '#f4453f');
    add(x, 0.71, z, 0.32, 0.11, 0.33, '#ff6956');
    add(x, 0.78, z, 0.16, 0.04, 0.15, '#ffd2b2');
    return plane(scene, iceMat, x, 0.009, z, 3.4);
  });
  for (const [mat, batch] of batches) {
    const instances = new T.InstancedMesh(shapes.get(mat) ?? flat, mat, batch.matrices.length);
    batch.matrices.forEach((m, i) => {
      instances.setMatrixAt(i, m);
      instances.setColorAt(i, batch.colors[i]);
    });
    scene.add(instances);
  }
  const coneParts = [
    [new T.BoxGeometry(0.36, 0.07, 0.36), '#562c29', 0.04],
    [new T.CylinderGeometry(0.07, 0.16, 0.43, 8), '#f77423', 0.275],
    [new T.CylinderGeometry(0.095, 0.125, 0.11, 8), '#fff6cd', 0.32],
  ] as const;
  const cones = coneParts.map(([geometry, color, y]) => {
    const batch = new T.InstancedMesh(geometry, new T.MeshLambertMaterial({ color }), game.cones.length);
    scene.add(batch);
    return { batch, offset: new T.Matrix4().makeTranslation(0, y, 0) };
  });
  const newMatrix = new T.Matrix4();
  let previous: Game | undefined;
  return (state: Game) => {
    state.hydrants.forEach((h, i) => {
      const patch = patches[i];
      patch.visible = h.timer > 0;
      if (!patch.visible) return;
      patch.position.set(h.iceX, 0.009, h.iceZ);
      const r = 2.26 * iceRadius(h.timer);
      patch.scale.set(r, r, 1);
    });
    const reset = previous !== state;
    previous = state;
    if (!reset && !state.hits) return;
    state.cones.forEach((c, i) => {
      if (!reset && !c.hit) return;
      stamp.position.set(c.x, c.y + c.tilt * 0.1, c.z);
      stamp.rotation.set(c.tilt, Math.atan2(c.vx, c.vz), 0, 'YXZ');
      stamp.scale.setScalar(1);
      stamp.updateMatrix();
      for (const { batch, offset } of cones)
        batch.setMatrixAt(i, newMatrix.multiplyMatrices(stamp.matrix, offset));
    });
    for (const { batch } of cones) batch.instanceMatrix.needsUpdate = true;
  };
}
