// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Shapes that are written anew for every picture.
import {BufferAttribute, BufferGeometry, DynamicDrawUsage, Mesh, type Material, type Vector3} from 'three';

/** A mesh whose points are written anew for every picture. */
export class Living extends Mesh<BufferGeometry, Material> {
  readonly at: Float32Array;
  readonly facing: Float32Array;
  constructor(count: number, index: number[], uv: Float32Array | null, material: Material) {
    super(new BufferGeometry(), material);
    this.at = new Float32Array(count * 3); this.facing = new Float32Array(count * 3);
    for (const [name, array] of [['position', this.at], ['normal', this.facing]] as const) { const a = new BufferAttribute(array, 3); a.setUsage(DynamicDrawUsage); this.geometry.setAttribute(name, a); }
    if (uv) this.geometry.setAttribute('uv', new BufferAttribute(uv, 2));
    this.geometry.setIndex(index); this.castShadow = this.receiveShadow = true; this.frustumCulled = false;
  }
  written(): void { this.geometry.getAttribute('position').needsUpdate = true; this.geometry.getAttribute('normal').needsUpdate = true; }
}

/** A flat band through a line of points: four corners at each, a little rounded by its normals. */
export class Band {
  readonly mesh: Living;
  constructor(private readonly count: number, private readonly high: number, private readonly thick: number, along: number, material: Material) {
    const index: number[] = [];
    for (let k = 1; k < count; k++) for (let e = 0; e < 4; e++) { const a = (k - 1) * 4 + e, b = (k - 1) * 4 + (e + 1) % 4; index.push(a, b, a + 4, b, b + 4, a + 4); }
    index.push(0, 2, 1, 0, 3, 2); const e = (count - 1) * 4; index.push(e, e + 1, e + 2, e, e + 2, e + 3);
    // The front and the back of the band both show the whole height of the picture.
    const uv = new Float32Array(count * 8); for (let k = 0; k < count; k++) for (let e = 0; e < 4; e++) uv.set([k * along, e === 0 || e === 3 ? 1 : 0], (k * 4 + e) * 2);
    this.mesh = new Living(count * 4, index, uv, material);
  }
  /** `up` runs across the band, `out` away from the body. */
  put(k: number, p: Vector3, up: Vector3, out: Vector3): void {
    const {at, facing} = this.mesh;
    ([[1, 1], [-1, 1], [-1, -1], [1, -1]] as const).forEach(([u, o], e) => {
      const i = (k * 4 + e) * 3, a = u * this.high / 2, b = o * this.thick / 2;
      at[i] = p.x + up.x * a + out.x * b; at[i + 1] = p.y + up.y * a + out.y * b; at[i + 2] = p.z + up.z * a + out.z * b;
      const s = .32 * u, l = Math.hypot(1, s); facing[i] = (out.x * o + up.x * s) / l; facing[i + 1] = (out.y * o + up.y * s) / l; facing[i + 2] = (out.z * o + up.z * s) / l;
    });
  }
  get points(): number { return this.count; }
}
