// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {BackSide, BufferAttribute, Group, Mesh, MeshPhysicalMaterial, SphereGeometry, Vector3, type Vector4} from 'three';
import {DEFORM} from './deform.ts';
import {CELL, FAR, LOW, NX, NY, NZ, type Point} from './field.ts';
import {extend, NOISE, swap} from './glsl.ts';
import {STRIDE, type Pile} from './pile.ts';
import {BITES, BITTEN, type Strand} from './strand.ts';

const SIZE = 1.75;

/** Cuts pieces out of the ice cream and shows the frozen inside. */
export class Bites {
  readonly group = new Group();
  count = 0;
  private readonly pile: Pile;
  private readonly strand: Strand;

  /** Keeps the shader ready, so the first bite does not stall. */
  private readonly warm: Mesh;

  constructor(pile: Pile, strand: Strand) {
    this.pile = pile; this.strand = strand;
    this.warm = new Mesh(new SphereGeometry(1, 3, 2), this.material(0));
    this.warm.geometry.setAttribute('color', new BufferAttribute(new Float32Array(this.warm.geometry.attributes.position.count * 3), 3));
    this.warm.visible = false;
    this.warm.receiveShadow = true;
    this.group.add(this.warm);
  }

  get full(): boolean { return this.count >= BITES; }

  /** Returns the ball that was removed, in the upright shape. */
  take(at: Point, normal: Point): {x: number; y: number; z: number; radius: number} | undefined {
    if (this.full) return;
    const {uniforms} = this.strand, i = this.count++, radius = SIZE * (.94 + Math.random() * .12);
    const axis = new Vector3(normal.x, normal.y * .4, normal.z).normalize(), c = new Vector3(at.x, at.y, at.z).addScaledVector(axis, radius * .22);
    (uniforms.uBites.value as Vector4[])[i].set(c.x, c.y, c.z, radius);
    (uniforms.uBiteAxis.value as Vector3[])[i].copy(axis);
    uniforms.uBiteCount.value = this.count;
    this.pile.field.carve(c.x, c.y, c.z, radius);
    this.group.add(this.inside(i, c, axis, radius));
    return {x: c.x, y: c.y, z: c.z, radius};
  }

  private inside(which: number, c: Vector3, axis: Vector3, radius: number): Mesh {
    const g = new SphereGeometry(1, 72, 48), at = g.attributes.position, color = new Float32Array(at.count * 3), p = new Vector3();
    const s = new Vector3().crossVectors(axis, new Vector3(0, 1, 0)).normalize(), t = new Vector3().crossVectors(s, axis);
    const {rings, tints, count} = this.pile, near: number[] = [];
    for (let n = 0; n < count; n++) if (rings[n * STRIDE + 3] > .1 && Math.hypot(rings[n * STRIDE] - c.x, rings[n * STRIDE + 1] - c.y, rings[n * STRIDE + 2] - c.z) < radius + 1.6) near.push(n);
    for (let i = 0; i < at.count; i++) {
      p.fromBufferAttribute(at, i);
      const along = p.dot(axis), round = Math.sqrt(Math.max(0, 1 - along * along));
      const r = radius * (1 + .085 * round * (Math.abs(Math.cos(Math.atan2(p.dot(t), p.dot(s)) * 4.5)) - .5));
      p.multiplyScalar(r).add(c);
      at.setXYZ(i, p.x, p.y, p.z);
      // The two flavors run through the strand, so the cut shows them as swirls.
      let best = Infinity, ring = near[0] ?? 0;
      for (const n of near) {
        const o = n * STRIDE, d = (rings[o] - p.x) ** 2 + (rings[o + 1] - p.y) ** 2 + (rings[o + 2] - p.z) ** 2;
        if (d < best) { best = d; ring = n; }
      }
      const o = ring * STRIDE, h = rings[o + 4], out = (p.x - rings[o]) * -Math.sin(h) + (p.z - rings[o + 2]) * Math.cos(h), rise = p.y - rings[o + 1];
      const m = Math.atan2(rise, out) + h + Math.PI / 2 - rings[o + 6], half = .5 + .5 * Math.max(-1, Math.min(1, Math.sin(m - Math.PI / 8) * 7));
      const row = tints.length / 2;
      for (let k = 0; k < 3; k++) color[i * 3 + k] = Math.pow((tints[ring * 4 + k] * (1 - half) + tints[row + ring * 4 + k] * half) / 255, 2.2);
    }
    g.setAttribute('color', new BufferAttribute(color, 3));
    g.computeVertexNormals();
    const mesh = new Mesh(g, this.material(which));
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    return mesh;
  }

  private material(which: number): MeshPhysicalMaterial {
    const material = extend(new MeshPhysicalMaterial({vertexColors: true, roughness: .62, clearcoat: .16, clearcoatRoughness: .35, side: BackSide}), 'soft-serve-bite', shader => {
      Object.assign(shader.uniforms, this.strand.uniforms, {uWhich: material.userData.which});
      shader.vertexShader = DEFORM + 'varying vec3 vRest;varying vec3 vRestN;\n' + swap(shader.vertexShader, 'begin_vertex', 'vRest=position;vRestN=-normal;vec3 transformed=deform(position);');
      let f = 'precision highp sampler3D;uniform sampler3D uField;uniform mat3 normalMatrix;uniform int uWhich;varying vec3 vRest;varying vec3 vRestN;\n' + shader.fragmentShader;
      f = swap(f, 'common', `#include <common>\n${NOISE}${BITTEN}
        vec2 field(vec3 p){return (textureLod(uField,(p-vec3(${LOW.map(v => v.toFixed(3)).join(',')}))/vec3(${[NX, NY, NZ].map(n => (n * CELL).toFixed(3)).join(',')})+vec3(.5/${NX}.,.5/${NY}.,.5/${NZ}.),0.).rg*2.-1.)*${FAR.toFixed(2)};}
        float crumb(vec3 p){return noise3(p*5.)*.5+noise3(p*11.)*.32+noise3(p*23.)*.18;}`);
      f = swap(f, 'clipping_planes_fragment', `
        float whole=field(vRest).r;
        // The swirl is hollow in the middle. A cut through it should still look solid.
        if(length(vRest.xz)<1.7&&vRest.y>-1.)whole=min(whole,field(vRest+vec3(0,1.1,0)).r);
        // Thin gaps between two turns of the strand were pressed shut by the bite.
        float shut=min(whole,min(field(vRest+vec3(0,.17,0)).r,field(vRest-vec3(0,.17,0)).r)+.05);
        if(shut>.12||bitten(vRest,uWhich))discard;`);
      f = swap(f, 'color_fragment', '#include <color_fragment>\n{float k=crumb(vRest);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.),.06)*(.9+.16*k);}');
      f = swap(f, 'normal_fragment_maps', `#include <normal_fragment_maps>
        {float e=.03,h=crumb(vRest);vec3 g=vec3(crumb(vRest+vec3(e,0,0))-h,crumb(vRest+vec3(0,e,0))-h,crumb(vRest+vec3(0,0,e))-h)/e;
        g-=vRestN*dot(g,vRestN);normal=normalize(normal-normalMatrix*g*.022);}`);
      f = swap(f, 'aomap_fragment', `
        // Darker the farther the teeth went in.
        float deep=smoothstep(.05,1.5,-field(vRest).r),open=1.-.62*deep;
        reflectedLight.directDiffuse=reflectedLight.directDiffuse*(1.-.3*deep)+pow(diffuseColor.rgb,vec3(1.3))*(.2-.08*deep);
        reflectedLight.indirectDiffuse*=open;reflectedLight.indirectSpecular*=open;`);
      shader.fragmentShader = f;
    });
    material.userData.which = {value: which};
    return material;
  }

  clear(): void {
    this.count = 0;
    this.strand.uniforms.uBiteCount.value = 0;
    for (const o of [...this.group.children] as Mesh<SphereGeometry, MeshPhysicalMaterial>[]) if (o !== this.warm) { o.geometry.dispose(); o.material.dispose(); this.group.remove(o); }
  }
}
