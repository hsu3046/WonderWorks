// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {CanvasTexture, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace, type Texture} from 'three';

export const TYPE = '"Jost","Avenir Next","Futura","Century Gothic","Apple SD Gothic Neo","Noto Sans KR","Hiragino Sans","Noto Sans JP",sans-serif';
export const DISPLAY = '"Bagel Fat One","Arial Rounded MT Bold","Arial Black","Apple SD Gothic Neo","Hiragino Sans",sans-serif';

/** Text drawn into textures needs its fonts first. Do not wait long for them. */
export async function fonts(): Promise<void> {
  const load = Promise.all(['400 40px "Bagel Fat One"', '500 40px Jost', '600 40px Jost', '700 40px Jost', 'italic 800 40px Jost'].map(f => document.fonts.load(f)));
  await Promise.race([load.catch(() => undefined), new Promise(resolve => setTimeout(resolve, 2500))]);
}

export function label(width: number, height: number, draw: (c: CanvasRenderingContext2D) => void): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  draw(canvas.getContext('2d')!);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

let soft: Texture | undefined;
/** The darkness where an object meets the surface it stands on. */
export function contact(width: number, depth: number, strength = .5): Mesh<PlaneGeometry, MeshBasicMaterial> {
  soft ??= label(128, 128, c => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (let i = 0; i <= 10; i++) { const t = i / 10; g.addColorStop(t, `rgba(60,42,34,${(1 - t * t * (3 - 2 * t)).toFixed(3)})`); }
    c.fillStyle = g; c.fillRect(0, 0, 128, 128);
  });
  const mesh = new Mesh(new PlaneGeometry(width, depth), new MeshBasicMaterial({map: soft, transparent: true, opacity: strength, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2}));
  mesh.rotation.x = -Math.PI / 2;
  mesh.renderOrder = 1;
  return mesh;
}
