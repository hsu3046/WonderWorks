// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Read the lane that model/pack.py wrote: quantised vertices, split into byte planes and delta coded.
import { BufferAttribute, BufferGeometry, Sphere, Vector3 } from 'three';

export type Triple = [number, number, number];
interface Part {
  name: string;
  vertices: number;
  indices: number;
  origin: Triple;
  size: number;
  uv: number;
}
export interface Lamp {
  at: Triple;
  power: number;
  colour: Triple;
}
interface Head {
  chunks: Part[];
  panes: { kind: PaneKind; at: Triple[] }[];
  signs: { name: string; at: Triple[]; sky: Triple; lamp: Triple }[];
  wires: { r: number; at: Triple[] }[];
  lamps: Lamp[];
  walk: Grid;
}
export type PaneKind = 'sky' | 'dark' | 'frost' | 'warm' | 'cafe' | 'clear';
/** Where a visitor can stand: metres to the nearest obstacle, and the height of the ground. */
export interface Grid {
  x: number;
  z: number;
  cell: number;
  width: number;
  depth: number;
  low: number;
  step: number;
}
export interface Chunk {
  name: string;
  geometry: BufferGeometry;
  origin: Triple;
  size: number;
  uv: number;
}
export interface Lane extends Omit<Head, 'chunks' | 'walk'> {
  chunks: Chunk[];
  walk: Grid & { room: Uint8Array; height: Uint8Array };
}

const pause = () => new Promise<void>((resolve) => setTimeout(resolve));

/** Lets a caller take the next planes of the file in the order they were written. */
class Reader {
  readonly bytes: Uint8Array;
  at: number;
  constructor(bytes: Uint8Array, at: number) {
    this.bytes = bytes;
    this.at = at;
  }

  /** A byte per vertex, each the difference from the one before. */
  plane(count: number, out: Uint8Array | Int8Array, start: number, stride: number) {
    const { bytes } = this;
    let value = 0;
    for (let i = 0, at = this.at, o = start; i < count; i++, o += stride) out[o] = value = (value + bytes[at++]) & 255;
    this.at += count;
  }

  /** Zigzag coded 16-bit differences: all the low bytes, then all the high ones. */
  wide(count: number, out: Uint16Array | Int16Array, start: number, stride: number) {
    const { bytes } = this;
    let value = 0;
    for (let i = 0, low = this.at, high = this.at + count, o = start; i < count; i++, o += stride) {
      const code = bytes[low++] | (bytes[high++] << 8);
      out[o] = value = (value + ((code >>> 1) ^ -(code & 1))) & 65535;
    }
    this.at += count * 2;
  }

  /** Every index is stored as its distance below the next vertex that has not been used yet. */
  triangles(count: number, vertices: number) {
    const { bytes } = this;
    const out = vertices > 65535 ? new Uint32Array(count) : new Uint16Array(count);
    let next = 0;
    for (let i = 0, a = this.at, b = a + count, c = b + count; i < count; i++) {
      const index = next - (bytes[a++] | (bytes[b++] << 8) | (bytes[c++] << 16));
      out[i] = index;
      if (index === next) next++;
    }
    this.at += count * 3;
    return out;
  }

  raw(count: number) {
    this.at += count;
    return this.bytes.slice(this.at - count, this.at);
  }
}

/** Free the copy in memory once the graphics card has its own. */
function attribute(array: Uint16Array | Int16Array | Uint8Array | Int8Array, size: number) {
  const made = new BufferAttribute(array, size, true);
  made.onUpload(function (this: BufferAttribute) {
    this.array = new Uint8Array(0);
  });
  return made;
}

/**
 * The lamp light on a vertex has no direction of its own. Point it at the lamps around the
 * vertex, weighted by what each would add, so that relief and polish can answer to them.
 */
function aim(part: Part, at: Uint16Array, face: Int8Array, rise: Uint8Array, lamps: Lamp[]) {
  const out = new Int8Array(part.vertices * 4);
  const middle = part.origin.map((o) => o + part.size / 2);
  const reach = part.size * 0.87 + 14;
  const close = lamps.filter((lamp) => Math.hypot(...lamp.at.map((v, k) => v - middle[k])) < reach);
  const scale = part.size / 65535;
  for (let i = 0; i < part.vertices * 4; i += 4) {
    const x = part.origin[0] + at[i] * scale,
      y = part.origin[1] + at[i + 1] * scale,
      z = part.origin[2] + at[i + 2] * scale;
    let u = 0,
      v = 0,
      w = 0,
      total = 1e-6;
    for (const lamp of close) {
      const dx = lamp.at[0] - x,
        dy = lamp.at[1] - y,
        dz = lamp.at[2] - z;
      const square = dx * dx + dy * dy + dz * dz + 0.01;
      const facing = dx * face[i] + dy * face[i + 1] + dz * face[i + 2];
      if (facing <= 0 || square > 200) continue;
      // Cosine over distance squared; the last two factors normalise the vectors.
      const weight = (lamp.power * facing) / (square * square);
      u += dx * weight;
      v += dy * weight;
      w += dz * weight;
      total += weight * Math.sqrt(square);
    }
    out[i] = Math.round((u / total) * 127);
    out[i + 1] = Math.round((v / total) * 127);
    out[i + 2] = Math.round((w / total) * 127);
    // The fourth number has nothing to do with lamps: height above the ground in steps of 2 cm.
    out[i + 3] = rise[i / 4];
  }
  return out;
}

export async function unpack(bytes: Uint8Array): Promise<Lane> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const length = view.getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(bytes.subarray(4, 4 + length))) as Head;
  const reader = new Reader(bytes, 4 + length);
  const chunks: Chunk[] = [];
  for (const part of head.chunks) {
    const n = part.vertices;
    const at = new Uint16Array(n * 4),
      face = new Int8Array(n * 4),
      uvs = new Int16Array(n * 2);
    const tint = new Uint8Array(n * 4),
      sky = new Uint8Array(n * 4),
      lamp = new Uint8Array(n * 4);
    for (let k = 0; k < 3; k++) reader.wide(n, at, k, 4);
    const layer = new Uint8Array(n);
    reader.plane(n, layer, 0, 1);
    for (let i = 0; i < n; i++) tint[i * 4 + 3] = layer[i];
    for (let k = 0; k < 4; k++) reader.plane(n, face, k, 4);
    for (let k = 0; k < 2; k++) reader.wide(n, uvs, k, 2);
    for (let k = 0; k < 3; k++) reader.plane(n, tint, k, 4);
    for (let k = 0; k < 3; k++) reader.plane(n, sky, k, 4);
    for (let k = 0; k < 4; k++) reader.plane(n, lamp, k, 4);
    const rise = new Uint8Array(n);
    reader.plane(n, rise, 0, 1);
    const geometry = new BufferGeometry();
    geometry.setIndex(new BufferAttribute(reader.triangles(part.indices, n), 1));
    const ray = aim(part, at, face, rise, head.lamps);
    const sphere = new Sphere();
    const low = new Vector3(1, 1, 1),
      high = new Vector3();
    for (let i = 0; i < n * 4; i += 4) {
      const x = at[i] / 65535,
        y = at[i + 1] / 65535,
        z = at[i + 2] / 65535;
      low.set(Math.min(low.x, x), Math.min(low.y, y), Math.min(low.z, z));
      high.set(Math.max(high.x, x), Math.max(high.y, y), Math.max(high.z, z));
    }
    sphere.center.addVectors(low, high).multiplyScalar(0.5);
    sphere.radius = low.distanceTo(high) / 2;
    geometry.boundingSphere = sphere;
    geometry
      .setAttribute('position', attribute(at, 4))
      .setAttribute('face', attribute(face, 4))
      .setAttribute('uv', attribute(uvs, 2))
      .setAttribute('tint', attribute(tint, 4))
      .setAttribute('sky', attribute(sky, 4))
      .setAttribute('lamp', attribute(lamp, 4))
      .setAttribute('ray', attribute(ray, 4));
    chunks.push({ name: part.name, geometry, origin: part.origin, size: part.size, uv: part.uv });
    await pause();
  }
  const cells = head.walk.width * head.walk.depth;
  const walk = { ...head.walk, room: reader.raw(cells), height: reader.raw(cells) };
  if (reader.at !== bytes.length) throw new Error('The lane file does not match this page.');
  return { chunks, panes: head.panes, signs: head.signs, wires: head.wires, lamps: head.lamps, walk };
}

export async function inflate(response: Response): Promise<Uint8Array> {
  if (!response.ok || !response.body) throw new Error(`The lane could not be loaded (${response.status}).`);
  const body = new Uint8Array(await response.arrayBuffer());
  // A server may already have undone the compression on the way.
  if (body[0] !== 0x1f || body[1] !== 0x8b) return body;
  const stream = new Blob([body]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}
