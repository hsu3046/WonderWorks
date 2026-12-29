// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {
  Color,
  DataTexture,
  Float32BufferAttribute,
  LatheGeometry,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  MeshPhysicalMaterial,
  RepeatWrapping,
  Vector2,
} from 'three';

type Ring = [z: number, radius: number, colour: number];

// Local UVs keep the fibres attached to the tongue as it extends. The
// contact pad has a finer, less directional grain under the wet surface.
function tissue(pad: boolean) {
  const w = 128,
    h = pad ? 64 : 256;
  const pixels = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    const t = y / h;
    for (let x = 0; x < w; x++) {
      const a = (x / w) * Math.PI * 2;
      const i = y * w + x;
      const grain = Math.sin((i + 1) * 78.233) * 43758.5453;
      const pores = grain - Math.floor(grain);
      const fold = Math.sin(9 * a + 0.8 * Math.sin(t * 16 + a)) + 0.55 * Math.sin(17 * a + t * 12);
      const relief = pad ? 0.94 * pores + 0.1 * fold : 0.39 * pores + 0.38 * fold;
      // The red channel also supplies the height field for the small ridges.
      const shade = Math.round(24 + 26 * relief);
      pixels[4 * i] = 255 - shade;
      pixels[4 * i + 1] = 255 - 1.42 * shade;
      pixels[4 * i + 2] = 255 - 1.33 * shade;
      pixels[4 * i + 3] = 255;
    }
  }
  const map = new DataTexture(pixels, w, h);
  map.wrapS = RepeatWrapping;
  map.magFilter = LinearFilter;
  map.minFilter = LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}

function section(rings: Ring[], pad: boolean) {
  const geometry = new LatheGeometry(
    rings.map(([z, radius]) => new Vector2(radius, z)),
    40,
  );
  geometry.rotateX(Math.PI / 2);
  if (pad) geometry.scale(1, 0.93, 1);
  const colours = new Float32Array(geometry.attributes.position!.count * 3);
  const colour = new Color();
  for (let i = 0; i < colours.length / 3; i++) {
    colour.setHex(rings[i % rings.length]![2]).toArray(colours, i * 3);
  }
  geometry.setAttribute('color', new Float32BufferAttribute(colours, 3));
  const map = tissue(pad);
  const material = new MeshPhysicalMaterial({
    vertexColors: true,
    map,
    bumpMap: map,
    bumpScale: pad ? 1.35 : 0.96,
    roughness: pad ? 0.29 : 0.39,
    clearcoat: pad ? 0.68 : 0.32,
    clearcoatRoughness: pad ? 0.15 : 0.23,
  });
  const mesh = new Mesh(geometry, material);
  mesh.receiveShadow = true;
  return mesh;
}

export function createTongue() {
  // Root in shadow, then a lighter band of stretched tissue and a rosy neck.
  const shaft = section(
    [
      [-0.062, 0, 0x60251f],
      [-0.038, 0.011, 0x682720],
      [0, 0.0135, 0x782e2e],
      [0.055, 0.0118, 0x973c49],
      [0.16, 0.0097, 0xb96570],
      [0.34, 0.0087, 0xd38f90],
      [0.57, 0.0078, 0xd89591],
      [0.75, 0.0071, 0xd28a87],
      [0.89, 0.0067, 0xc5797a],
      [1, 0.0067, 0xc17674],
    ],
    false,
  );
  // A flared neck blends into a slightly dished contact surface.
  const pad = section(
    [
      [-0.042, 0.0047, 0xc98080],
      [-0.033, 0.0056, 0xc97f7e],
      [-0.025, 0.0066, 0xc67c7b],
      [-0.019, 0.0083, 0xc07171],
      [-0.012, 0.012, 0xc26a6a],
      [-0.004, 0.0162, 0xd6817b],
      [0.004, 0.018, 0xe29588],
      [0.012, 0.0178, 0xe8a18e],
      [0.019, 0.0155, 0xeab49c],
      [0.023, 0.011, 0xefbaa4],
      [0.024, 0.007, 0xe8ad98],
      [0.023, 0.0035, 0xde9587],
      [0.0225, 0, 0xd98b81],
    ],
    true,
  );
  return {
    shaft,
    pad,
    dispose() {
      // ChameleonRig disposes the attached geometry when traversing the model.
      for (const {material} of [shaft, pad]) {
        material.map?.dispose();
        material.dispose();
      }
    },
  };
}
