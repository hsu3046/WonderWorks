// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { paint, seed } from './materials';
import { Batch, logoPaths, pi } from './model';

export const sides = 64,
  radius = 0.024;
type Profile = [number, number][];
const columns = 22;
const arc = (columns * 2 * pi) / sides;

// Print the brand's vector outlines and the two distinct product legends at
// their physical heights. The small relief at the foot has no coloured ink.
function artwork(small: boolean, height: number) {
  const width = 768;
  const px = width / (radius * arc);
  const rows = Math.round(px * height);
  return paint(width, rows, (c) => {
    c.translate(width / 2, rows);
    c.save();
    const h = small ? 0.008 : 0.0136;
    c.translate(0, -px * ((small ? 0.041 : 0.105) - h / 2));
    c.scale(h * px * (small ? 1.06 : 1.09), -h * px);
    c.translate(-1.18, 0);
    c.fillStyle = '#b90c1d';
    for (const path of logoPaths()) {
      c.beginPath();
      for (const pt of path.getPoints(30)) c.lineTo(pt.x, pt.y);
      c.closePath();
      c.fill();
    }
    c.restore();
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = small ? '#5a4533' : '#302d2d';
    c.font = (small ? 0.00265 : 0.0031) * px + 'px Arial';
    c.letterSpacing = (small ? 0.00023 : 0.00035) * px + 'px';
    const lines = small ? ['FACIAL TREATMENT', 'SERUM'] : ['FACIAL', 'TREATMENT', 'ESSENCE'];
    lines.forEach((s, i) => c.fillText(s, 0, -px * (small ? 0.0338 - i * 0.00325 : 0.0936 - i * 0.00384)));
    if (!small) {
      const r = px * 0.00355,
        y = -px * 0.0744;
      const bubble = c.createRadialGradient(-0.15 * r, y + 0.14 * r, 0, 0, y, r);
      bubble.addColorStop(0, 'rgba(248,244,237,.1)');
      bubble.addColorStop(0.69, 'rgba(253,251,249,.05)');
      bubble.addColorStop(0.89, 'rgba(255,255,255,.52)');
      bubble.addColorStop(1, 'rgba(133,116,101,.14)');
      c.fillStyle = bubble;
      c.beginPath();
      c.arc(0, y, r, 0, 2 * pi);
      c.fill();
    }
    c.font = (small ? 0.0042 : 0.0065) * px + 'px Arial';
    c.letterSpacing = 0.00047 * px + 'px';
    const y = -px * (small ? 0.0186 : 0.026);
    c.scale(((small ? 0.019 : 0.037) * px) / c.measureText('PITERA').width, 1);
    c.fillStyle = 'rgba(99,69,32,.34)';
    c.fillText('PITERA', 0, y + 2);
    c.fillStyle = 'rgba(255,255,251,.83)';
    c.fillText('PITERA', 0, y - 2);
    c.globalCompositeOperation = 'destination-out';
    c.globalAlpha = 0.73;
    c.fillText('PITERA', 0, y);
  });
}

// Share meridians with the glass and follow the rounded heel too. The 25 µm
// offset is solely for depth separation when viewed close to the surface.
export function makePrintBatch(profile: Profile, small: boolean) {
  const height = profile[profile.length - 1][1];
  const ink = new T.MeshBasicMaterial({
    name: small ? 'Facial Treatment Serum print' : 'Facial Treatment Essence print',
    map: artwork(small, height),
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2,
  });
  const line = profile.filter(([r]) => r > 0).map(([r, y]) => new T.Vector2(r + 0.000025, y));
  const geo = new T.LatheGeometry(line, columns, -arc / 2, arc);
  const { uv, position } = geo.attributes;
  for (let i = 0; i < position.count; i++) uv.setY(i, position.getY(i) / height);
  // Each room has its own instances but reuses the curved mesh and atlas.
  return () => new Batch(geo, ink);
}

// Fine suspended particles belong inside the serum. Use a mipmapped map
// so the flecks soften on the distant shelf and do not sparkle with motion.
export function serumPearls() {
  const random = seed(524);
  const map = paint(1024, 384, (c) => {
    const data = c.createImageData(1024, 384);
    for (let i = 0; i < data.data.length; i += 4) {
      const v = 161 + 93 * Math.pow(random(), 0.43);
      data.data[i] = v;
      data.data[i + 1] = v - 5;
      data.data[i + 2] = v - 13;
      data.data[i + 3] = 255;
    }
    c.putImageData(data, 0, 0);
    // Rasterize a pearl only once. Its bright upper edge and warm shadow
    // remain visible on the nearest bottles, even with the grain filtered.
    const pearl = document.createElement('canvas');
    pearl.width = pearl.height = 24;
    const brush = pearl.getContext('2d')!;
    const shell = brush.createRadialGradient(9, 9, 1, 12, 12, 12);
    shell.addColorStop(0, '#fffef7');
    shell.addColorStop(0.29, 'rgba(255,253,225,.8)');
    shell.addColorStop(0.65, 'rgba(255,232,166,.2)');
    shell.addColorStop(0.85, 'rgba(172,92,34,.68)');
    shell.addColorStop(1, 'rgba(220,164,91,0)');
    brush.fillStyle = shell;
    brush.fillRect(0, 0, 24, 24);
    for (let i = 0; i < 16900; i++) {
      const x = random() * 1024,
        y = random() * 384,
        r = 1.2 + random() * 2.95;
      c.drawImage(pearl, x - r, y - r, 2 * r, 2 * r);
      if (x < r || x > 1024 - r) c.drawImage(pearl, x - r + (x < r ? 1024 : -1024), y - r, 2 * r, 2 * r);
    }
  });
  map.wrapS = T.RepeatWrapping;
  return map;
}
