// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {Color, DynamicDrawUsage, Group, InstancedMesh, Matrix4, MeshDepthMaterial, Quaternion, Vector3, type MeshPhysicalMaterial} from 'three';
import {DEFORM} from './deform.ts';
import {CELL, FAR, LOW, NX, NY, NZ, type Field, type Point} from './field.ts';
import {extend, swap} from './glsl.ts';
import {TOPPINGS, type ToppingID} from './menu.ts';
import {LYING, pieceGeometry, pieceMaterial} from './pieces.ts';
import type {Uniforms} from './strand.ts';

const EMPTY = 0, FALLING = 1, STUCK = 2, RESTING = 3;
const GRAVITY = 640;
/** How readily each kind stays where it first touches. Big, dry pieces roll. */
const STICKY: Record<ToppingID, number> = {sprinkles: .85, chips: .6, peanuts: .55, marshmallows: .42, stars: .5, cookies: .8, berries: .6, loops: .4};
const LIMIT: Record<ToppingID, number> = {sprinkles: 760, chips: 340, peanuts: 340, marshmallows: 200, stars: 300, cookies: 460, berries: 320, loops: 180};

/** Where the cone is, for pieces that miss the ice cream. */
export type Stand = {
  /** World position of the rim, and what it did since the last frame. */
  at: Vector3; angle: number; moved: Vector3; turned: number;
  rim: number; height: number; outside: (y: number) => number;
  /** Height of whatever is below a world position. */
  ground: (x: number, z: number) => number;
};

type Kind = {
  id: ToppingID; mesh: InstancedMesh; limit: number; size: number;
  at: Float32Array; speed: Float32Array; turn: Float32Array; spin: Float32Array; state: Uint8Array; touches: Uint8Array; scale: Float32Array;
  next: number; used: number; dirty: boolean; active: number;
};

const PLACE = /* glsl */`
  #ifdef USE_INSTANCING
  placed=instanceMatrix*placed;
  {vec3 c=instanceMatrix[3].xyz;placed.xyz+=deform(c)-c;}
  #endif`;

function bendPieces(material: MeshPhysicalMaterial, uniforms: Uniforms): MeshPhysicalMaterial {
  return extend(material, `soft-serve-piece-${material.flatShading}`, shader => {
    Object.assign(shader.uniforms, uniforms);
    let v = DEFORM + 'varying vec3 vRest;\n' + shader.vertexShader;
    v = swap(v, 'project_vertex', `vec4 placed=vec4(transformed,1.);
      #ifdef USE_INSTANCING
      vRest=(instanceMatrix*placed).xyz;
      #endif
      ${PLACE}
      vec4 mvPosition=modelViewMatrix*placed;gl_Position=projectionMatrix*mvPosition;`);
    v = swap(v, 'worldpos_vertex', 'vec4 worldPosition=modelMatrix*placed;');
    shader.vertexShader = v;
    shader.fragmentShader = swap(`precision highp sampler3D;uniform sampler3D uField;varying vec3 vRest;\n${shader.fragmentShader}`, 'aomap_fragment', `
      vec3 size=vec3(${[NX, NY, NZ].map(n => (n * CELL).toFixed(3)).join(',')});
      float near=(textureLod(uField,(vRest-vec3(${LOW.map(n => n.toFixed(3)).join(',')}))/size+vec3(.5/${NX}.,.5/${NY}.,.5/${NZ}.),0.).r*2.-1.)*${FAR.toFixed(2)};
      float open=mix(.45,1.,smoothstep(-.12,.32,near));
      reflectedLight.indirectDiffuse*=open;reflectedLight.indirectSpecular*=open;`);
  });
}

const m = new Matrix4(), q = new Quaternion(), q2 = new Quaternion(), p = new Vector3(), s = new Vector3(), up = new Vector3(0, 1, 0), n = new Vector3(), t = new Vector3();

export class Crumbs {
  readonly group = new Group();
  readonly kinds: Kind[];
  /** What touched down since the last frame, for the sound. */
  readonly heard = {soft: 0, hard: 0};
  /** How many pieces sit on the ice cream. */
  stuck = 0;
  private readonly field: Field;

  constructor(field: Field, uniforms: Uniforms) {
    this.field = field;
    this.kinds = TOPPINGS.map(({id, size}) => {
      const limit = LIMIT[id], mesh = new InstancedMesh(pieceGeometry(id), bendPieces(pieceMaterial(id), uniforms), limit);
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.count = 0;
      mesh.setColorAt(0, new Color());
      mesh.customDepthMaterial = extend(new MeshDepthMaterial(), 'soft-serve-piece-depth', shader => {
        Object.assign(shader.uniforms, uniforms);
        shader.vertexShader = DEFORM + swap(shader.vertexShader, 'project_vertex', `vec4 placed=vec4(transformed,1.);${PLACE}
          vec4 mvPosition=modelViewMatrix*placed;gl_Position=projectionMatrix*mvPosition;`);
      });
      this.group.add(mesh);
      return {id, mesh, limit, size, at: new Float32Array(limit * 3), speed: new Float32Array(limit * 3), turn: new Float32Array(limit * 4), spin: new Float32Array(limit * 3),
        state: new Uint8Array(limit), touches: new Uint8Array(limit), scale: new Float32Array(limit), next: 0, used: 0, dirty: false, active: 0};
    });
  }

  /** Drop one piece. Positions are relative to the rim and turn with the cone. */
  drop(index: number, x: number, y: number, z: number, vx: number, vy: number, vz: number): void {
    const k = this.kinds[index], colors = TOPPINGS[index].colors;
    let i = k.next;
    // When the jar runs out, take back pieces that missed.
    for (let tries = 0; tries < k.limit && k.state[i] !== EMPTY && k.state[i] !== RESTING; tries++) i = (i + 1) % k.limit;
    if (k.state[i] === FALLING || k.state[i] === STUCK) return;
    k.next = (i + 1) % k.limit;
    k.used = Math.max(k.used, i + 1);
    k.at.set([x, y, z], i * 3);
    k.speed.set([vx, vy, vz], i * 3);
    q.random();
    k.turn.set([q.x, q.y, q.z, q.w], i * 4);
    k.spin.set([(Math.random() - .5) * 22, (Math.random() - .5) * 22, (Math.random() - .5) * 22], i * 3);
    k.state[i] = FALLING; k.touches[i] = 0;
    k.scale[i] = .86 + Math.random() * .28;
    k.mesh.setColorAt(i, new Color(colors[Math.floor(Math.random() * colors.length)]).multiplyScalar(.9 + Math.random() * .1));
    k.mesh.instanceColor!.needsUpdate = true;
  }

  /** Lay a piece on a surface the way that kind comes to rest. */
  private settle(k: Kind, i: number, normal: Point): void {
    n.set(normal.x, normal.y, normal.z);
    const way = LYING[k.id];
    if (way === 'any') return;
    if (way === 'long') {
      const a = Math.random() * Math.PI * 2;
      t.set(Math.cos(a), Math.random() * .5 - .25, Math.sin(a)).addScaledVector(n, -t.dot(n)).normalize();
      q.setFromUnitVectors(up, t);
    } else {
      q.setFromUnitVectors(up, n);
      q2.setFromAxisAngle(up, Math.random() * Math.PI * 2);
      q.multiply(q2);
      q2.setFromAxisAngle(t.set(Math.random() - .5, 0, Math.random() - .5).normalize(), Math.random() * .5);
      q.multiply(q2);
    }
    k.turn.set([q.x, q.y, q.z, q.w], i * 4);
    if (k.id === 'loops') { q2.setFromAxisAngle(t.set(1, 0, 0), Math.PI / 2); q.multiply(q2); k.turn.set([q.x, q.y, q.z, q.w], i * 4); }
  }

  update(dt: number, stand: Stand): void {
    const {field} = this, c = Math.cos(stand.turned), sn = Math.sin(stand.turned), carried = stand.turned !== 0 || stand.moved.lengthSq() > 1e-10;
    const cos = Math.cos(stand.angle), sin = Math.sin(stand.angle), normal = {x: 0, y: 1, z: 0};
    this.heard.soft = this.heard.hard = 0;
    // Movement of the stand, seen from the turning cone.
    const mx = stand.moved.x * cos - stand.moved.z * sin, mz = stand.moved.x * sin + stand.moved.z * cos;
    for (const k of this.kinds) {
      k.active = 0;
      for (let i = 0; i < k.used; i++) {
        const state = k.state[i], a = i * 3;
        if (state === EMPTY || state === STUCK || (state === RESTING && !carried)) continue;
        if (carried) {
          // Loose pieces do not turn with the cone.
          const x = k.at[a] - mx, z = k.at[a + 2] - mz;
          k.at[a] = x * c - z * sn; k.at[a + 2] = x * sn + z * c; k.at[a + 1] -= stand.moved.y;
          const vx = k.speed[a], vz = k.speed[a + 2];
          k.speed[a] = vx * c - vz * sn; k.speed[a + 2] = vx * sn + vz * c;
          q.fromArray(k.turn, i * 4);
          q2.setFromAxisAngle(up, -stand.turned);
          q2.multiply(q).toArray(k.turn, i * 4);
          k.dirty = true;
        }
        if (state === RESTING) continue;
        k.active++; k.dirty = true;
        const size = k.size * k.scale[i];
        const steps = Math.min(12, Math.max(1, Math.ceil(Math.hypot(k.speed[a], k.speed[a + 1], k.speed[a + 2]) * dt / .3))), h = dt / steps;
        for (let step = 0; step < steps && k.state[i] === FALLING; step++) {
          k.speed[a + 1] -= GRAVITY * h;
          p.set(k.at[a] + k.speed[a] * h, k.at[a + 1] + k.speed[a + 1] * h, k.at[a + 2] + k.speed[a + 2] * h);
          const r = Math.hypot(p.x, p.z);
          let deep = field.at(p.x, p.y, p.z) - size * .55, touch = false;
          if (deep < 0) { field.slope(p, normal); touch = true; }
          else if (p.y < .15 && p.y > -stand.height) {
            const wall = stand.outside(stand.height + p.y), inner = stand.rim - .1;
            if (r < inner - size) {
              if (p.y < -1.6) k.state[i] = EMPTY; // Swallowed by the empty cone.
            } else if (r < wall + size) {
              deep = r - wall - size; touch = true;
              normal.x = p.x / r * .96; normal.y = .28; normal.z = p.z / r * .96;
              if (p.y > -.15 && r < wall) { deep = p.y - .15; normal.x = 0; normal.y = 1; normal.z = 0; }
            }
          }
          if (touch) {
            p.x -= normal.x * deep; p.y -= normal.y * deep; p.z -= normal.z * deep;
            const into = k.speed[a] * normal.x + k.speed[a + 1] * normal.y + k.speed[a + 2] * normal.z;
            if (into < 0) for (let j = 0; j < 3; j++) k.speed[a + j] = (k.speed[a + j] - (j === 0 ? normal.x : j === 1 ? normal.y : normal.z) * into * 1.16) * (p.y > 0 ? .5 : .86);
            if (into < -30) this.heard.soft++;
            if (p.y > .2 || normal.y > .9) {
              // Cold cream catches a piece more easily each time it is hit.
              const grip = STICKY[k.id] * (normal.y > .4 ? 1 : normal.y > 0 ? .55 + normal.y : normal.y > -.4 ? .3 : .02) + k.touches[i] * .08;
              if (Math.random() < grip || ++k.touches[i] > 18) {
                k.state[i] = STUCK;
                p.x -= normal.x * size * .22; p.y -= normal.y * size * .22; p.z -= normal.z * size * .22;
                this.settle(k, i, normal);
                field.stick(p.x, p.y, p.z, size * .8);
                this.stuck++;
              }
            }
          }
          const wx = p.x * cos + p.z * sin + stand.at.x, wz = -p.x * sin + p.z * cos + stand.at.z, floor = stand.ground(wx, wz) - stand.at.y + size * .7;
          if (k.state[i] === FALLING && p.y < floor) {
            p.y = floor;
            if (k.speed[a + 1] < -60) {
              this.heard.hard++;
              k.speed[a + 1] *= -.32; k.speed[a] = k.speed[a] * .6 + (Math.random() - .5) * 26; k.speed[a + 2] = k.speed[a + 2] * .6 + (Math.random() - .5) * 26;
            } else { k.state[i] = RESTING; this.settle(k, i, {x: 0, y: 1, z: 0}); }
          }
          k.at[a] = p.x; k.at[a + 1] = p.y; k.at[a + 2] = p.z;
        }
        if (k.state[i] === FALLING) {
          q.fromArray(k.turn, i * 4);
          q2.set(k.spin[a] * dt * .5, k.spin[a + 1] * dt * .5, k.spin[a + 2] * dt * .5, 0).multiply(q);
          q.set(q.x + q2.x, q.y + q2.y, q.z + q2.z, q.w + q2.w).normalize().toArray(k.turn, i * 4);
        }
      }
      if (k.dirty) this.write(k);
    }
  }

  private write(k: Kind): void {
    k.dirty = false;
    for (let i = 0; i < k.used; i++) {
      const on = k.state[i] === EMPTY ? 0 : k.scale[i];
      k.mesh.setMatrixAt(i, m.compose(p.fromArray(k.at, i * 3), q.fromArray(k.turn, i * 4), s.setScalar(on)));
    }
    k.mesh.count = k.used;
    k.mesh.instanceMatrix.needsUpdate = true;
  }

  get busy(): boolean { return this.kinds.some(k => k.active > 0); }

  /** Take away what a bite removed. A few loose pieces at its edge fall. */
  bite(x: number, y: number, z: number, radius: number): void {
    for (const k of this.kinds) for (let i = 0; i < k.used; i++) {
      if (k.state[i] !== STUCK) continue;
      const a = i * 3, d = Math.hypot(k.at[a] - x, k.at[a + 1] - y, k.at[a + 2] - z);
      if (d > radius + k.size * .6) continue;
      this.stuck--;
      k.dirty = true;
      if (d > radius * .85 && Math.random() < .6) {
        k.state[i] = FALLING; k.touches[i] = 0;
        k.speed.set([(k.at[a] - x) * 8, 30, (k.at[a + 2] - z) * 8 + 20], a);
      } else k.state[i] = EMPTY;
    }
    for (const k of this.kinds) if (k.dirty) this.write(k);
  }

  /** Remove everything that is not on the ice cream. */
  sweep(): void {
    for (const k of this.kinds) {
      for (let i = 0; i < k.used; i++) if (k.state[i] === RESTING || k.state[i] === FALLING) k.state[i] = EMPTY;
      this.write(k);
    }
  }
  clear(): void {
    this.stuck = 0;
    for (const k of this.kinds) { k.state.fill(EMPTY); k.used = k.next = 0; this.write(k); }
  }
}
