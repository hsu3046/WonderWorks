// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { cupParts, jellyCentre, jellyShape, knotPick } from './cup';
import { paint, seed, shadow } from './materials';
import { Batch, cards, group, half, logoPaths, pi } from './model';

function paperSleeve() {
  const random = seed(29);
  const map = paint(2048, 608, (c) => {
    const pixels = c.createImageData(2048, 608);
    for (let i = 0; i < pixels.data.length; i += 4) {
      const fibre = 248 + 12 * (random() - 0.5);
      pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = fibre;
      pixels.data[i + 3] = 255;
    }
    c.putImageData(pixels, 0, 0);
    // Measure the two lines at their actual radii on the tapered paper.
    c.translate(1024, 608);
    c.save();
    c.scale(2048 / (2 * pi * 46.6), -608 / 85);
    c.translate(0, 40.3);
    c.scale(14.6, 13.9);
    c.translate(-1.18, 0);
    c.fillStyle = '#dd082d';
    for (const path of logoPaths()) {
      c.beginPath();
      for (const point of path.getPoints(24)) c.lineTo(point.x, point.y);
      c.closePath();
      c.fill();
    }
    c.restore();
    c.fillStyle = '#322432';
    c.font = '500 52px Arial';
    c.letterSpacing = '1px';
    c.textAlign = 'center';
    c.scale(420 / c.measureText('LOCK IN YOUTH').width, 1);
    c.lineWidth = 1.45;
    c.strokeStyle = c.fillStyle;
    c.strokeText('LOCK IN YOUTH', 0, (-608 * 31) / 85);
    c.fillText('LOCK IN YOUTH', 0, (-608 * 31) / 85);
  });
  return new T.MeshStandardMaterial({
    name: 'Printed white paper sleeve',
    color: 0xf1f3f7,
    map,
    roughness: 0.83,
    emissiveMap: map,
    emissive: 0xfff5ef,
    emissiveIntensity: 0.18,
  });
}

function plastic() {
  // The liner and lid are thin enough for alpha blending. Preserve specular
  // glints independently of alpha, including the reflection of the tall windows.
  const sheet = new T.MeshPhysicalMaterial({
    name: 'Clear moulded cup and lid',
    color: 0xc5ced4,
    roughness: 0.115,
    ior: 1.55,
    transparent: true,
    opacity: 0.165,
    depthWrite: false,
    side: T.DoubleSide,
  });
  sheet.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
        vec3 view=normalize(vViewPosition);
        float rim=pow(1.-clamp(abs(dot(normal,view)),0.,1.),2.6);
        vec3 r=transformDirectionByInverseViewMatrix(reflect(-view,normal),viewMatrix);
        float panel=smoothstep(.62,.94,r.z)*(1.-smoothstep(.42,.68,abs(r.y)));
        float frame=1.-smoothstep(.014,.045,abs(r.x+.26));
        float stripe=panel*(.56+.44*smoothstep(-.46,-.36,r.x))*(1.-frame);
        float edge=smoothstep(.5,.82,abs(r.x))*(1.-smoothstep(.018,.072,abs(r.z+.55)));
        diffuseColor.a = .103 + .55*rim + .066*panel;
        vec3 gloss=totalSpecular*.71+vec3(.159,.184,.205)*stripe+vec3(.074,.071,.067)*edge;
        outgoingLight = totalDiffuse*(.34-.21*rim)+gloss/diffuseColor.a;
        #include <opaque_fragment>
      `,
    );
  };
  return sheet;
}

function jelly() {
  const random = seed(823);
  const map = paint(512, 256, (c) => {
    c.fillStyle = '#c9a570';
    c.fillRect(0, 0, 512, 256);
    // Uneven pale inclusions embedded in a warm, glossy surface.
    for (let i = 0; i < 570; i++) {
      const x = random() * 512,
        y = 17 + random() * 222;
      const r = 0.9 + 6.5 * Math.pow(random(), 3);
      c.fillStyle = random() < 0.23 ? '#af6e32' : '#fff9d9';
      c.globalAlpha = 0.1 + random() * 0.36;
      c.beginPath();
      for (let j = 0; j < 7; j++) {
        const a = (j * 2 * pi) / 7,
          d = r * (0.55 + random() * 0.67);
        c.lineTo(x + (Math.cos(a) * d) / Math.sin((y * pi) / 256), y + Math.sin(a) * d);
      }
      c.closePath();
      c.fill();
    }
  });
  return new T.MeshPhysicalMaterial({
    name: 'Honey-coloured jelly',
    map,
    vertexColors: true,
    roughness: 0.46,
    clearcoat: 0.44,
    clearcoatRoughness: 0.126,
    emissiveMap: map,
    emissive: 0xffefca,
    emissiveIntensity: 0.13,
  });
}

export function desserts(bar: T.Group) {
  // The rounded counter bevel adds 9 mm above the top of the slab.
  const g = group(bar, 'Ritual desserts', 0, 1.171, 0);
  const { drink, cup, liner, sleeve } = cupParts();
  const tea = new Batch(
    drink,
    new T.MeshPhysicalMaterial({
      name: 'Ruby drink',
      vertexColors: true,
      roughness: 0.23,
      clearcoat: 0.76,
      clearcoatRoughness: 0.18,
      emissive: 0x7b0405,
      emissiveIntensity: 0.16,
    }),
  );
  const sheet = plastic();
  const cups = new Batch(cup, sheet);
  const liners = new Batch(liner, sheet);
  const labels = new Batch(sleeve, paperSleeve());
  const sweets = new Batch(jellyShape(seed(927)), jelly());
  const picks = new Batch(
    knotPick(),
    new T.MeshStandardMaterial({
      name: 'Knotted bamboo pick',
      color: 0xf0d18b,
      vertexColors: true,
      roughness: 0.55,
    }),
  );
  const feet = cards(shadow);
  const random = seed(809);
  function serve(x: number, z: number) {
    tea.put(x, 0, z, 1);
    cups.put(x, 0, z, 1);
    liners.put(x, 0, z, 1, 1, 1, 0, (random() - 0.5) * 0.38);
    labels.put(x, 0, z, 1);
    sweets.put(x + jellyCentre.x, jellyCentre.y, z, 1, 1, 1, 0, 2 * pi * random());
    picks.put(
      x + jellyCentre.x,
      jellyCentre.y,
      z,
      1,
      1,
      1,
      0,
      0.86 * (random() - 0.5),
      0.059 * (random() - 0.5),
    );
    feet.put(x, 0.0002, z, 0.145, 0.145, 1, -half);
  }
  for (let i = -2; i <= 2; i++) serve(i * 0.147, -0.768);
  for (const side of [-1, 1]) serve(1.61 * side, -1.52);
  for (const part of [tea, labels, sweets, picks, feet, liners, cups]) part.finish(g);
}
