// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The rocks that shape the river, and the pebbles that it left on its banks. Each big rock is
// also pressed into the riverbed as a height map, so the water meets the shape that you see.
import {DynamicDrawUsage, GLSL3, InstancedMesh, Matrix4, Quaternion, ShaderMaterial, Vector3, type BufferGeometry, type IUniform, type Raycaster} from 'three';
import type {Assets, Skin} from './assets';
import {CELL, COLUMNS, ROWS, across, clamp, ground, half, middle, random, sandbar} from './land';
import {CASTER, lightGLSL} from './light';
import {riverGLSL} from './river';

const RELIEF = 72;
export interface Rock { shape: 'boulder' | 'dome'; x: number; z: number; size: number; turn: number; tall: number; sink: number; y: number }
const rock = (shape: Rock['shape'], x: number, z: number, size: number, turn: number, tall = 1, sink = .3): Rock => ({shape, x, z, size, turn, tall, sink, y: 0});

export const layout = (): Rock[] => [
  // The rapid.
  rock('dome', -8.8, -1.2, 1.15, .4, .92), rock('boulder', -7, 3.1, 1.25, 1.9, 1.05), rock('dome', -4.4, -4.6, 1.5, 2.2, .8), rock('boulder', -12.2, 4.8, .95, .6, 1),
  rock('dome', -6.6, 9.1, 2.35, 5.1, .95, .35), rock('boulder', -10.4, -5.6, .9, 3.6, 1), rock('dome', -3.1, 1.1, .7, 1.1, .8, .42),
  // Upstream.
  rock('boulder', -19.5, 1.4, 1.1, .2, 1), rock('dome', -23.5, 5, .95, 4, .9), rock('boulder', -16.4, -6.2, 1.5, 2.8, 1), rock('dome', -28.5, -1.2, 1.2, .9, .9), rock('dome', -15.2, .2, .62, 3, .9, .4),
  // Just under the surface further up, where they only show as white water.
  rock('dome', -21.5, -2.6, .9, 2.1, .8, .5), rock('boulder', -25.4, 2.2, 1, 4.6, .8, .5), rock('dome', -26.6, 7.2, .8, 1.2, .9, .4), rock('boulder', -31.5, 3.4, 1.05, 3.1, .85, .42), rock('dome', -18.2, 5.4, .8, 5.2, .85, .45),
  // The head of the sandbar.
  rock('dome', -1.4, -7.4, 1.05, .3, .9), rock('boulder', -2.9, -8.3, 1.2, 1.4, .9), rock('dome', -.2, -8.7, .7, 3.3, .9), rock('boulder', -4.6, -9.4, 1.1, 5, 1),
  // Downstream.
  rock('dome', 12.5, 4.2, 1.15, 2.6, .9), rock('boulder', 18.6, -.6, 1.25, .8, 1), rock('dome', 25.5, 5.6, 1.4, 5.6, .9), rock('boulder', 7.4, 2.2, .66, 4.4, 1, .42), rock('dome', 30, -3, 1, 2, .9),
];

export const stoneFragment = (wet: string): string => lightGLSL + riverGLSL + /* glsl */`
uniform sampler2D tColour,tNormal;
in vec3 vPlace,vNormal;in vec2 vUv;out vec4 result;
void main(){
  vec3 v=normalize(cameraPosition-vPlace),n=normalize(vNormal);
  vec3 dx=dFdx(vPlace),dy=dFdy(vPlace);vec2 ux=dFdx(vUv),uy=dFdy(vUv);
  vec3 a=cross(dy,n),b=cross(n,dx),t=a*ux.x+b*uy.x,s=a*ux.y+b*uy.y;
  float size=inversesqrt(max(max(dot(t,t),dot(s,s)),1e-12));
  vec3 bump=texture(tNormal,vUv).xyz*2.-1.;
  vec3 m=normalize(mat3(t*size,s*size,n)*vec3(bump.xy*1.25,bump.z));
  vec3 albedo=texture(tColour,vUv).rgb;
  float level=-99.,churn=0.;
  ${wet}
  float patchy=windNoise(vPlace.xz*3.+vPlace.y*2.);
  float wet=smoothstep(.16,-.05,vPlace.y-level-.12*patchy-.55*churn);
  // Moss keeps to the tops, clear of the water.
  float moss=smoothstep(.45,.85,n.y+.35*(patchy-.5))*smoothstep(.25,.7,vPlace.y-level)*.55;
  albedo=mix(mix(vec3(dot(albedo,vec3(.3,.5,.2))),albedo,.5)*vec3(.72,.74,.78),vec3(.035,.05,.018)*(.6+.8*patchy),moss);
  albedo*=mix(1.,.38,wet);
  float open=.45+.55*smoothstep(-.6,.7,n.y);
  result=vec4(solid(vPlace,m,v,albedo,wet*.9,.035,open),1.);
}`;
const stoneVertex = 'out vec3 vPlace,vNormal;out vec2 vUv;void main(){mat4 m=modelMatrix*instanceMatrix;vec4 p=m*vec4(position,1.);vPlace=p.xyz;vNormal=normalize(transpose(inverse(mat3(m)))*normal);vUv=uv;gl_Position=projectionMatrix*viewMatrix*p;}';

const around = /* glsl */`
  for(int i=0;i<3;i++){
    vec2 q=vPlace.xz+normalize(n.xz+1e-4)*(.12+.28*float(i));
    vec4 w=texture(tWater,riverUv(q));
    if(w.w>.03){level=w.x;churn=texture(tChurn,riverUv(q)).r;break;}
  }`;

/** The top of a rock seen from above, on a square two units wide. */
function relief(geometry: BufferGeometry): Float32Array {
  const map = new Float32Array(RELIEF * RELIEF).fill(-1), p = geometry.getAttribute('position'), index = geometry.getIndex()!;
  const at = (v: number) => (v + 1) / 2 * RELIEF - .5;
  for (let t = 0; t < index.count; t += 3) {
    const [a, b, c] = [index.getX(t), index.getX(t + 1), index.getX(t + 2)];
    const ax = at(p.getX(a)), az = at(p.getZ(a)), bx = at(p.getX(b)), bz = at(p.getZ(b)), cx = at(p.getX(c)), cz = at(p.getZ(c));
    const area = (bx - ax) * (cz - az) - (cx - ax) * (bz - az);
    if (Math.abs(area) < 1e-9) continue;
    const x1 = Math.min(RELIEF - 1, Math.ceil(Math.max(ax, bx, cx))), z1 = Math.min(RELIEF - 1, Math.ceil(Math.max(az, bz, cz)));
    for (let j = Math.max(0, Math.floor(Math.min(az, bz, cz))); j <= z1; j++) for (let i = Math.max(0, Math.floor(Math.min(ax, bx, cx))); i <= x1; i++) {
      const u = ((bx - i) * (cz - j) - (cx - i) * (bz - j)) / area, v = ((cx - i) * (az - j) - (ax - i) * (cz - j)) / area, w = 1 - u - v;
      if (u < -.02 || v < -.02 || w < -.02) continue;
      map[j * RELIEF + i] = Math.max(map[j * RELIEF + i]!, u * p.getY(a) + v * p.getY(b) + w * p.getY(c));
    }
  }
  return map;
}

export class Stones {
  rocks = layout();
  readonly meshes: InstancedMesh[] = [];
  readonly heights = new Float32Array(COLUMNS * ROWS).fill(-Infinity);
  private readonly big = new Map<Rock['shape'], {mesh: InstancedMesh; relief: Float32Array}>();
  private readonly shadow = new ShaderMaterial({
    glslVersion: GLSL3, vertexShader: 'void main(){gl_Position=projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.);}',
    fragmentShader: 'precision highp float;out vec4 r;void main(){r=vec4(1.);}',
  });

  constructor(assets: Assets, uniforms: Record<string, IUniform>) {
    const make = (geometry: BufferGeometry, skin: Skin, count: number, wet: string): InstancedMesh => {
      const material = new ShaderMaterial({
        glslVersion: GLSL3, uniforms: {...uniforms, tColour: {value: skin.colour}, tNormal: {value: skin.normal}},
        vertexShader: stoneVertex, fragmentShader: stoneFragment(wet),
      });
      const mesh = new InstancedMesh(geometry, material, count);
      mesh.frustumCulled = false;
      mesh.layers.enable(CASTER);
      mesh.userData.shadow = this.shadow;
      this.meshes.push(mesh);
      return mesh;
    };
    for (const shape of ['boulder', 'dome'] as const) {
      const geometry = assets.rocks.get(shape)!, mesh = make(geometry, assets[shape], this.rocks.filter(r => r.shape === shape).length, around);
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      this.big.set(shape, {mesh, relief: relief(geometry)});
    }
    this.scatter(assets, make);
    this.settle();
  }

  /** Pebbles and cobbles where the river drops them: along both edges and on the bar. */
  private scatter(assets: Assets, make: (geometry: BufferGeometry, skin: Skin, count: number, wet: string) => InstancedMesh): void {
    const next = random(12), matrix = new Matrix4(), turn = new Quaternion(), up = new Vector3(), names = ['stone-a', 'stone-b', 'stone-c', 'stone-d'];
    const lists: Matrix4[][] = names.map(() => []);
    for (let tries = 0, kept = 0; tries < 60000 && kept < 1500; tries++) {
      const x = -36 + 72 * next(), z = -20 + 36 * next(), d = across(x, z), edge = (Math.abs(d) - 1) * half(x), bar = d < 0 ? sandbar(x, z) : 0;
      const likely = Math.exp(-((edge + .3) ** 2) * .55) * (1 - bar * .9) + bar * .035 + (edge < -1.5 ? .05 : 0);
      if (next() > likely) continue;
      const size = (.05 + .42 * next() ** 5) * (bar > .3 ? .5 : 1), y = ground(x, z);
      turn.setFromAxisAngle(up.set(next() - .5, 2, next() - .5).normalize(), next() * 6.28);
      lists[Math.floor(next() * 4)]!.push(matrix.compose(up.set(x, y - size * .28, z), turn, new Vector3(size, size * (.8 + .4 * next()), size)).clone());
      kept++;
    }
    names.forEach((name, i) => {
      const mesh = make(assets.rocks.get(name)!, assets.stone, lists[i]!.length, 'vec4 w=texture(tWater,riverUv(vPlace.xz));level=w.x;churn=0.;');
      lists[i]!.forEach((m, k) => mesh.setMatrixAt(k, m));
    });
  }

  /** The rock that a ray meets first, and how far along the ray. */
  strike(ray: Raycaster): {rock: Rock; far: number} | null {
    let best: {rock: Rock; far: number} | null = null;
    for (const [shape, {mesh}] of this.big) {
      const hit = ray.intersectObject(mesh, false)[0], rock = hit && this.rocks.filter(r => r.shape === shape)[hit.instanceId!];
      if (rock && (!best || hit.distance < best.far)) best = {rock, far: hit.distance};
    }
    return best;
  }
  /** Slide a rock towards a place, but not through its neighbours or up the bank. */
  move(rock: Rock, x: number, z: number): boolean {
    x = clamp(x, -33, 32);
    const reach = half(x) * (sandbar(x, z) > .1 ? 1.5 : 1.12);
    z = clamp(z, middle(x) - reach, middle(x) + half(x) * 1.12);
    for (const other of this.rocks) {
      if (other === rock) continue;
      const dx = x - other.x, dz = z - other.z, near = (rock.size + other.size) * .78, far = Math.hypot(dx, dz) || 1e-3;
      if (far < near) { x = other.x + dx / far * near; z = other.z + dz / far * near; }
    }
    if (Math.hypot(x - rock.x, z - rock.z) < .004) return false;
    rock.x = x;
    rock.z = z;
    return true;
  }
  reset(): void { this.rocks = layout(); }

  /** Put every rock on the bed and work out what the water has to go round. */
  settle(): void {
    this.heights.fill(-Infinity);
    const matrix = new Matrix4(), turn = new Quaternion(), up = new Vector3(0, 1, 0), count = {boulder: 0, dome: 0};
    for (const r of this.rocks) {
      r.y = ground(r.x, r.z) - r.sink * r.size;
      const {mesh, relief} = this.big.get(r.shape)!;
      turn.setFromAxisAngle(up, r.turn);
      mesh.setMatrixAt(count[r.shape]++, matrix.compose(new Vector3(r.x, r.y, r.z), turn, new Vector3(r.size, r.size * r.tall, r.size)));
      mesh.instanceMatrix.needsUpdate = true;
      mesh.boundingSphere = null;
      const c = Math.cos(r.turn), s = Math.sin(r.turn), reach = r.size * 1.42;
      const i0 = Math.max(0, Math.floor((r.x - reach) / CELL + COLUMNS / 2)), i1 = Math.min(COLUMNS - 1, Math.ceil((r.x + reach) / CELL + COLUMNS / 2));
      const j0 = Math.max(0, Math.floor((r.z - reach) / CELL + ROWS / 2)), j1 = Math.min(ROWS - 1, Math.ceil((r.z + reach) / CELL + ROWS / 2));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const x = ((i + .5 - COLUMNS / 2) * CELL - r.x) / r.size, z = ((j + .5 - ROWS / 2) * CELL - r.z) / r.size;
        const u = (c * x - s * z + 1) / 2 * RELIEF - .5, v = (s * x + c * z + 1) / 2 * RELIEF - .5;
        const a = Math.floor(u), b = Math.floor(v);
        if (a < 0 || b < 0 || a > RELIEF - 2 || b > RELIEF - 2) continue;
        const f = clamp(u - a), g = clamp(v - b), k = b * RELIEF + a;
        const corners = [relief[k]!, relief[k + 1]!, relief[k + RELIEF]!, relief[k + RELIEF + 1]!];
        if (Math.min(...corners) < 0) continue;
        const top = (corners[0]! * (1 - f) + corners[1]! * f) * (1 - g) + (corners[2]! * (1 - f) + corners[3]! * f) * g;
        this.heights[j * COLUMNS + i] = Math.max(this.heights[j * COLUMNS + i]!, r.y + top * r.size * r.tall);
      }
    }
  }
}
