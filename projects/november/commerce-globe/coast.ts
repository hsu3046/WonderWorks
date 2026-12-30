// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { seaLevel, type Rider } from './physics';
import { ocean } from './ocean';
import riviera from './riviera.webp';
import windward from './windward.webp';
import offing from './offing.webp';
import beacon from './beacon.webp';

const quarter = Math.PI / 2;
const overlap = 0.055;
const arc = quarter + overlap;
const start = 2.23 + quarter / 2;
const radius = 128;
const views = [
  { url: riviera, horizon: 428 },
  { url: windward, horizon: 483 },
  { url: offing, horizon: 473 },
  { url: beacon, horizon: 467 },
];

// Align each view's open-water line and feather alternating edges.
function panorama(map: T.Texture, i: number) {
  const horizon = 1 - views[i]!.horizon / 724;
  const strip = new T.PlaneGeometry(1, 1, 192, 16);
  const uv = strip.attributes.uv!;
  const colors = [];
  const blend = i % 2 === 1;
  for (let j = 0; j < uv.count; j++) {
    const u = uv.getX(j);
    // Crossfade the clear sky more gradually than the boats at the waterline.
    const edge = Math.min(u, 1 - u);
    const extra = 0.078 * T.MathUtils.smoothstep(uv.getY(j) - horizon, 0.06, 0.33);
    const extension = extra * (1 - T.MathUtils.smoothstep(edge, 0, 0.12));
    const angle = start + overlap / 2 - i * quarter - u * arc + (u < 0.5 ? extension : -extension);
    strip.attributes.position!.setXYZ(
      j,
      radius * Math.sin(angle),
      (((uv.getY(j) - horizon) * arc) / 3 + 0.16 * T.MathUtils.smoothstep(uv.getY(j), 0.79, 1)) * radius,
      radius * Math.cos(angle),
    );
    if (blend)
      colors.push(1, 1, 1, T.MathUtils.smoothstep(edge * arc + extra - extension, 0, overlap + 2 * extra));
  }
  if (blend) strip.setAttribute('color', new T.Float32BufferAttribute(colors, 4));
  const sky = new T.Mesh(
    strip,
    new T.MeshBasicMaterial({
      map,
      vertexColors: blend,
      transparent: blend,
      fog: false,
      toneMapped: false,
      depthWrite: false,
    }),
  );
  sky.renderOrder = -6;
  return sky;
}

export async function coastalBackdrop(scene: T.Scene) {
  const loader = new T.TextureLoader();
  const maps = await Promise.all(views.map(({ url }) => loader.loadAsync(url)));
  const coast = new T.Group();
  // A small angular lookup gives ripples the actual shoreline colours, so the
  // reflected scene leaves the shore out. Only the upper hemisphere is sampled.
  const lookup = document.createElement('canvas');
  lookup.width = 2048;
  lookup.height = 160;
  const ctx = lookup.getContext('2d')!;
  const crop = (2172 * overlap) / (2 * arc);
  maps.forEach((map, i) => {
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    coast.add(panorama(map, i));
    ctx.drawImage(map.image, crop, views[i]!.horizon - 400, 2172 - 2 * crop, 400, i * 512, 0, 512, 160);
  });
  const sky = new T.CanvasTexture(lookup);
  sky.colorSpace = T.SRGBColorSpace;
  sky.wrapS = T.RepeatWrapping;
  const water = ocean(sky, start, coast);
  coast.add(water.mesh);
  scene.add(coast);
  return {
    reflect: water.reflect,
    update(eye: T.Vector3, dt: number, rider: Rider) {
      coast.position.set(eye.x, seaLevel, eye.z);
      water.update(eye.y - seaLevel, dt, rider);
    },
  };
}
