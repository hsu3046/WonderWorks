// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {BufferGeometry, CanvasTexture, Color, DoubleSide, Float32BufferAttribute, Group, LatheGeometry, Mesh, MeshPhysicalMaterial, SRGBColorSpace, Vector2} from 'three';
import {textured} from './glsl.ts';
import type {Wall} from './pile.ts';

export type ContainerID = 'waffle' | 'cake' | 'cocoa' | 'cup';
export type Container = {
  id: ContainerID; name: string;
  /** Inner radius at the rim, height, and how deep the first swirl goes. */
  rim: number; height: number; well: number;
  /** The inner wall that ice cream leans on. A cone is thick and uneven, and the paper of the cup is thin. */
  wall: Wall;
  /** Where the wire ring holds it, below the rim, and the radius there. */
  grip: number; hold: number;
  /** Outer radius at a height from the bottom. */
  outside: (y: number) => number;
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const ramp = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

const cone = (y: number, height: number, rim: number) => mix(.22, rim, clamp(y / height));
const cake = (y: number) => y < 4.3 ? mix(1.72, 2.12, y / 4.3) : y < 4.9 ? mix(2.12, 2.72, (y - 4.3) / .6) : mix(2.72, 2.86, (y - 4.9) / 2.5);

export const CONTAINERS: Record<ContainerID, Container> = {
  waffle: {id: 'waffle', name: 'Waffle', rim: 2.75, height: 12.4, well: 1.3, wall: {radius: 2.52, narrow: .213}, grip: 2.7, hold: 2.25, outside: y => cone(y, 12.4, 2.86)},
  cake: {id: 'cake', name: 'Wafer cup', rim: 2.6, height: 7.4, well: 1.3, wall: {radius: 2.37, narrow: .056}, grip: 2.75, hold: 2.3, outside: cake},
  cocoa: {id: 'cocoa', name: 'Cocoa', rim: 2.7, height: 12, well: 1.3, wall: {radius: 2.47, narrow: .217}, grip: 2.7, hold: 2.2, outside: y => cone(y, 12, 2.82)},
  cup: {id: 'cup', name: 'Paper cup', rim: 3.05, height: 5.4, well: 1.5, wall: {radius: 3.08, narrow: .173}, grip: .9, hold: 3.02, outside: y => mix(2.35, 3.2, clamp(y / 5.4))},
};

/** Height of the empty container under the ice cream, by distance from its axis. */
export const floorOf = ({rim, well}: Container) => (r: number): number => r < rim - .3 ? -well : r < rim + .25 ? 0 : -Infinity;

const hash = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
function noise(x: number, y: number): number {
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  return mix(mix(hash(i, j), hash(i + 1, j), a), mix(hash(i, j + 1), hash(i + 1, j + 1), a), b);
}

/** A sheet described by two directions, closed around its axis. */
function sheet(nu: number, nv: number, point: (u: number, v: number, out: {x: number; y: number; z: number; shade: number}) => void, base: Color, dark: Color): BufferGeometry {
  const at: number[] = [], color: number[] = [], index: number[] = [], out = {x: 0, y: 0, z: 0, shade: 0}, c = new Color();
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    point(i / nu, j / nv, out);
    at.push(out.x, out.y, out.z);
    c.copy(base).lerp(dark, clamp(out.shade));
    color.push(c.r, c.g, c.b);
    if (i < nu && j < nv) { const a = j * (nu + 1) + i, b = a + nu + 1; index.push(a, b, a + 1, b, b + 1, a + 1); }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(at, 3));
  g.setAttribute('color', new Float32BufferAttribute(color, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/**
 * A waffle disc rolled into a cone. The grid is straight on the flat disc, so it curves
 * around the cone exactly as it does on a real one.
 */
function rolled(height: number, rim: number, fine: number, base: string, dark: string): BufferGeometry {
  const slant = Math.hypot(height, rim), sin = rim / slant, turns = 1.13, CELL = .92;
  const line = (t: number) => { const d = Math.abs(t / CELL - Math.round(t / CELL)) * CELL; return 1 - ramp(.05, .23, d); };
  return sheet(Math.round(150 * fine), Math.round(170 * fine), (u, v, out) => {
    const a = u * Math.PI * 2 * turns - .35, wall = .2;
    // Up the outside, over the edge, then back down the inside.
    const outer = v < .7, edge = clamp((v - .7) / .04), down = clamp((v - .74) / .26);
    const lap = noise(Math.cos(a) * 1.4 + 5, Math.sin(a) * 1.4 + 5) * .3 + .32 * Math.exp(-(((u - .06) / .07) ** 2)) - .12;
    const run = outer ? v / .7 : mix(1, .62, down), full = slant + lap * ramp(.72, 1, run);
    const l = Math.max(.03, run * full), flat = a * sin;
    const x = l * Math.cos(flat), y = l * Math.sin(flat);
    const px = (x + y) * .7071, py = (y - x) * .7071;
    const ridge = Math.max(line(px), line(py));
    const rough = noise(x * 5, y * 5) * .5 + noise(x * 13 + 3, y * 13) * .3 + noise(x * 1.1 + 9, y * 1.1) * .5;
    const lift = (ridge * .13 + rough * .008) * ramp(.02, .1, run) * (outer ? 1 : .7 * down);
    const roll = u * .24 - .1;
    let r = l * sin + roll * ramp(0, .18, run);
    r += outer ? lift : -wall * edge - lift;
    const h = l * Math.sqrt(1 - sin * sin) + Math.sin(clamp((v - .7) / .04) * Math.PI) * .07;
    out.x = Math.cos(a) * r; out.y = h; out.z = Math.sin(a) * r;
    out.shade = ridge * .34 + (rough - .6) * .8 + ramp(.9, 1.02, run) * .22 + (outer ? 0 : .12) + ramp(.16, 0, run) * .5;
  }, new Color(base), new Color(dark));
}

/** The flat-bottomed wafer cone: thin, pale, pressed with a square pattern. */
function wafer(fine: number): BufferGeometry {
  const H = 7.4;
  return sheet(Math.round(200 * fine), Math.round(150 * fine), (u, v, out) => {
    const a = u * Math.PI * 2, outer = v < .72, y = outer ? v / .72 * H : v < .75 ? H : mix(H, 5.2, (v - .75) / .25);
    let r = cake(y);
    if (outer) {
      const around = Math.abs(((a / (Math.PI * 2) * 22) % 1) - .5) * 2, rows = Math.abs(((y / .72) % 1) - .5) * 2;
      const low = ramp(.12, .3, y) * (1 - ramp(3.9, 4.15, y));
      const rib = Math.abs(((a / (Math.PI * 2) * 44) % 1) - .5) * 2, high = ramp(5.2, 5.4, y) * (1 - ramp(6.6, 6.8, y));
      r -= .11 * ramp(.24, .44, 1 - Math.max(around, rows)) * low * 1.4;
      r += .05 * ramp(.3, .7, rib) * high + .09 * ramp(6.9, 7.05, y);
      out.shade = low * ramp(.7, .95, Math.max(around, rows)) * .22 + .18 * noise(a * 3, y * 2) + .35 * ramp(7, 7.4, y) + .25 * ramp(.3, 0, y);
    } else {
      r += .09 - .17 * clamp((v - .72) / .03);
      out.shade = .15 + .1 * noise(a * 3, y);
    }
    if (v === 0) r = 0;
    out.x = Math.cos(a) * r; out.y = y; out.z = Math.sin(a) * r;
  }, new Color('#efc184'), new Color('#b56f33'));
}

function paperCup(): Group {
  const canvas = document.createElement('canvas');
  canvas.width = 2048; canvas.height = 512;
  const c = canvas.getContext('2d')!;
  c.fillStyle = '#fbf5e9'; c.fillRect(0, 0, 2048, 512);
  // Drips of color run down from the rim, with a loose dot pattern below them.
  c.fillStyle = '#ff7a66';
  c.beginPath(); c.moveTo(0, 0); c.lineTo(0, 90);
  for (let i = 0; i < 16; i++) {
    const x = i * 128, deep = 120 + hash(i, 3) * 130;
    c.bezierCurveTo(x + 8, deep, x + 24, deep + 26, x + 42, deep + 26);
    c.bezierCurveTo(x + 62, deep + 26, x + 66, deep, x + 70, 110);
    c.bezierCurveTo(x + 76, 84, x + 118, 84, x + 128, 90);
  }
  c.lineTo(2048, 0); c.fill();
  c.fillStyle = '#2d6a6a';
  for (let i = 0; i < 44; i++) { c.beginPath(); c.arc((i % 22) * 93 + (i < 22 ? 20 : 66), i < 22 ? 350 : 428, 10, 0, 7); c.fill(); }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  const profile = [[0, 0], [2.3, 0], [2.35, .06], [3.2, 5.3], [3.3, 5.32], [3.34, 5.4], [3.3, 5.49], [3.2, 5.5], [3.12, 5.42], [2.6, 2.4], [0, 2.4]].map(([x, y]) => new Vector2(x, y));
  const geometry = new LatheGeometry(profile, 128), uv = geometry.attributes.uv, at = geometry.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setY(i, clamp(at.getY(i) / 5.3) * .998);
  const g = new Group();
  g.add(new Mesh(geometry, new MeshPhysicalMaterial({map, roughness: .42, clearcoat: .25, clearcoatRoughness: .4, side: DoubleSide})));
  return g;
}

const BAKED = {
  bump: 'return noise3(p*9.)*.5+noise3(p*23.)*.35+noise3(p*51.)*.15;', depth: .016,
  color: 'c*=.9+.2*fbm3(p*3.);c=mix(c,c*vec3(.72,.6,.5),smoothstep(.62,.8,noise3(p*9.))*.35);',
};
const wafers = new Map<string, MeshPhysicalMaterial>();
function baked(name: string, sugar: number): MeshPhysicalMaterial {
  let m = wafers.get(name);
  if (!m) {
    m = textured(new MeshPhysicalMaterial({vertexColors: true, roughness: .62, clearcoat: sugar, clearcoatRoughness: .45, side: DoubleSide}), 'soft-serve-baked', BAKED);
    wafers.set(name, m);
  }
  return m;
}
// Copies of the cup share one shape and one printed texture.
let cup: Group | undefined;
const shapes = new Map<string, BufferGeometry>();
const once = (key: string, make: () => BufferGeometry) => { let g = shapes.get(key); if (!g) shapes.set(key, g = make()); return g; };

/** The rim is at the origin, so the container hangs below it. */
export function buildContainer(id: ContainerID, fine = 1): Group {
  const {height} = CONTAINERS[id], group = new Group();
  let body: Group;
  if (id === 'cup') body = (cup ??= paperCup()).clone();
  else {
    body = new Group();
    const geometry = once(id + fine, () => id === 'cake' ? wafer(fine)
      : id === 'waffle' ? rolled(height, 2.75, fine, '#ecbd7c', '#a0591f') : rolled(height, 2.7, fine, '#6b3f26', '#2a140b'));
    body.add(new Mesh(geometry, baked(id, id === 'cocoa' ? .5 : .22)));
  }
  body.position.y = -height;
  body.traverse(o => { o.castShadow = o.receiveShadow = true; });
  group.add(body);
  group.userData.container = id;
  return group;
}
