// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {drawing} from './kit';
import {dice} from './place';

// Each window looks out on part of a single valley. Paint it when first needed.
let valley: ReturnType<typeof drawing> | undefined;
export function panorama() {
  if (valley) return valley;
  const random = dice(2712);
  valley = drawing(1024, 192, (g, w, h) => {
    const colours = ['#425d81', '#30486b', '#1d334e'];
    for (let row = 0; row < 3; row++) {
      g.fillStyle = colours[row]!;
      for (let x = 0; x < w; x++) {
        const y = 48 + row * 42 + 16 * Math.sin(x * .029 + row * 4) + 12 * Math.sin(x * .053 - row) + 7 * random();
        g.fillRect(x, y, 1, h);
      }
    }
    for (let x = -10; x < w; x += 8 + 16 * random()) {
      const y = 116 + 32 * random() + 16 * Math.sin(x * .032), r = 7 + 9 * random();
      g.fillStyle = '#142338';
      g.fillRect(x - r, y, 2 * r, h);
      g.beginPath(); g.moveTo(x - r, y); g.lineTo(x, y - r); g.lineTo(x + r, y); g.fill();
      g.strokeStyle = '#91a7c7'; g.lineWidth = 3; g.stroke();
      g.fillStyle = '#ffb966';
      if (random() < .7) g.fillRect(x - 5, y + 4, 4, 6);
      if (random() < .35) g.fillRect(x + 1, y + 4, 4, 6);
    }
  });
  return valley;
}

// Soften the distant painting before adding the closer roofs and window frames.
export const townGlsl = /* glsl */`
  uniform sampler2D townMap;
  vec3 valleyView(vec3 sky, vec2 uv) {
    vec4 town = textureLod(townMap, uv, 2.);
    return mix(sky, town.rgb, town.a * .83);
  }
`;
