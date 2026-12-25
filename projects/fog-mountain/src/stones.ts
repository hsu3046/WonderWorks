// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Crags and loose rock. The scans show one face of a cliff, so each one is set into the slope
// with that face pointing downhill.
import {DynamicDrawUsage, Frustum, GLSL3, InstancedMesh, Matrix4, Quaternion, ShaderMaterial, Sphere, Vector3, type BufferGeometry, type IUniform, type PerspectiveCamera} from 'three';
import type {Assets} from './assets';
import {HILL, noise, random, smooth, type Land} from './land';
import {lightGLSL} from './light';
import {SAME, depthOf, twice} from './twice';

type Shape = 'crag' | 'slab' | 'boulder';
export interface Rock { shape: Shape; x: number; z: number; size: number; turn: number; sink: number }
const rock = (shape: Shape, x: number, z: number, size: number, turn = 0, sink = .3): Rock => ({shape, x, z, size, turn, sink});

/** The rocks of the near hill, placed by hand. */
const CHOSEN: readonly Rock[] = [
  // The broken front of the hill, from left to right.
  rock('crag', 12.6, 13.6, 2.6, .2, .2), rock('crag', 11.4, 8.4, 3.2, 0, .2), rock('slab', 12.2, 2.4, 3.0, .2, .24), rock('crag', 14.4, -.6, 2.4, -.3, .24),
  rock('crag', 13.4, 18.8, 2.2, .4, .2), rock('slab', 14.8, 23.6, 1.8, .3, .3), rock('crag', 18.4, 1.2, 1.8, .2, .3), rock('crag', 22.6, -.6, 2.2, .1, .3),
  // Slabs that lie in the turf on top.
  rock('slab', 28.6, 3.4, 4.6, .5, .34), rock('slab', 33.8, .2, 3.4, -.3, .34), rock('crag', 31.6, 4.8, 2.6, .8, .3), rock('slab', 21.6, 13.6, 3.6, -.2, .30), rock('crag', 23.8, 11.4, 2.5, .5, .32), rock('slab', 18.6, 10.8, 2.6, .2, .3),
  rock('slab', 25.2, 6.2, 2.2, .7, .34), rock('crag', 18.6, 6.2, 2.2, -.5, .3), rock('slab', 30.4, 10.2, 2.4, .2, .36), rock('slab', 37.2, 7.4, 3.2, .9, .36), rock('crag', 26.2, -2.4, 2.6, -.2, .28), rock('crag', 17.2, 21.6, 2.2, .3, .3),
  rock('boulder', 21.9, 19.6, .62, .3), rock('boulder', 20.3, 20.4, .42, 1.9), rock('boulder', 25.3, 14.4, .7, 2.5), rock('boulder', 29.2, 14.2, .9, 4), rock('boulder', 26.4, 18.2, .5, 5.2),
  rock('boulder', 19.4, 17.4, .8, 3.3), rock('boulder', 27.4, 8.8, .75, 1.2), rock('boulder', 17.2, 16.4, .7, .8), rock('boulder', 23.4, 20.6, .45, 2.2),
  // The spur across the glen.
  rock('crag', 61, -140, 7, .2, .3), rock('slab', 70, -142, 6.4, -.2, .3), rock('crag', 77, -156, 9, .3, .26), rock('slab', 88, -150, 8, .1, .3), rock('crag', 97, -164, 10, -.3, .3),
];

type Group = InstancedMesh<BufferGeometry, ShaderMaterial>;
interface Seat { matrix: Matrix4; ball: Sphere; near: Group; far: Group }
/** A rock this many times its own size away is drawn from its coarse copy. */
const COARSE = 26;

export class Stones {
  readonly meshes: Group[] = [];
  private readonly seats: Seat[] = [];
  readonly rocks: Rock[] = [...CHOSEN];

  constructor(assets: Assets, private readonly land: Land, uniforms: Record<string, IUniform>) {
    this.scatter();
    for (const shape of ['crag', 'slab', 'boulder'] as const) {
      const list = this.rocks.filter(r => r.shape === shape), skin = assets[shape];
      const material = new ShaderMaterial({
        glslVersion: GLSL3, uniforms: {...uniforms, tColour: {value: skin.colour}, tNormal: {value: skin.normal}}, side: shape === 'boulder' ? 0 : 2,
        vertexShader: SAME + 'out vec3 vPlace,vNormal;out vec2 vUv;void main(){vec4 p=instanceMatrix*vec4(position,1.);vPlace=p.xyz;vNormal=normalize(transpose(inverse(mat3(instanceMatrix)))*normal);vUv=uv;gl_Position=projectionMatrix*viewMatrix*p;}',
        fragmentShader: lightGLSL + /* glsl */`
        uniform sampler2D tColour,tNormal;
        in vec3 vPlace,vNormal;in vec2 vUv;out vec4 result;
        void main(){
          vec3 v=normalize(cameraPosition-vPlace),n=normalize(vNormal);
          vec3 dx=dFdx(vPlace),dy=dFdy(vPlace);vec2 ux=dFdx(vUv),uy=dFdy(vUv);
          vec3 a=cross(dy,n),b=cross(n,dx),t=a*ux.x+b*uy.x,s=a*ux.y+b*uy.y;
          float size=inversesqrt(max(max(dot(t,t),dot(s,s)),1e-12));
          vec3 bump=texture(tNormal,vUv).xyz*2.-1.;
          vec3 m=normalize(mat3(t*size,s*size,n)*vec3(bump.xy*1.2,bump.z));
          vec3 albedo=texture(tColour,vUv).rgb;
          float grey=dot(albedo,vec3(.3,.5,.2)),patchy=windNoise(vPlace.xz*1.7+vPlace.y)*.6+windNoise(vPlace.xz*6.1-vPlace.y*3.)*.4;
          albedo=mix(vec3(grey),albedo,.3)*vec3(1.22,1.30,1.42)*(.7+.6*patchy);
          // Moss lies on the ledges and pale lichen dots the faces.
          float moss=smoothstep(.55,.9,m.y+.55*(patchy-.5));
          albedo=mix(albedo,vec3(.060,.066,.024)*(.5+patchy),moss*.8);
          albedo+=vec3(.10,.105,.09)*smoothstep(.72,.8,windNoise(vPlace.xy*7.+vPlace.z*5.))*(1.-moss)*.6;
          float open=.35+.6*smoothstep(-.5,.8,n.y);
          result=vec4(solid(vPlace,m,v,albedo,.55*(1.-moss*.7),open),1.);
        }`,
      }), depth = depthOf(material);
      const [near, far] = [shape, `${shape}-far`].map(name => {
        const geometry = assets.rocks.get(name)!, mesh: Group = new InstancedMesh(geometry, material, list.length), first: Group = new InstancedMesh(geometry, depth, list.length);
        mesh.instanceMatrix.setUsage(DynamicDrawUsage);
        first.instanceMatrix = mesh.instanceMatrix;
        // The choice below already leaves out what cannot be seen.
        mesh.frustumCulled = first.frustumCulled = false;
        this.meshes.push(twice(mesh, first, depth, depth));
        return mesh;
      }) as [Group, Group];
      for (const r of list) {
        const matrix = this.seat(r);
        this.seats.push({matrix, ball: new Sphere(new Vector3().setFromMatrixPosition(matrix), r.size * 1.75), near, far});
      }
    }
  }
  /** Choose the rocks to draw: those in view, or all of them near a place that casts shadows. */
  see(camera: PerspectiveCamera | null): void {
    for (const mesh of this.meshes) mesh.count = 0;
    if (camera) this.view.setFromProjectionMatrix(this.matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (const {matrix, ball, near, far} of this.seats) {
      if (camera && !this.view.intersectsSphere(ball)) continue;
      const mesh = (camera ? camera.position.distanceTo(ball.center) > ball.radius * COARSE : Math.hypot(ball.center.x - HILL.x, ball.center.z - HILL.z) > 90) ? far : near;
      mesh.setMatrixAt(mesh.count++, matrix);
    }
    for (const mesh of this.meshes) {
      (mesh.children[0] as Group).count = mesh.count;
      mesh.visible = mesh.count > 0;
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
  private readonly view = new Frustum();
  private readonly matrix = new Matrix4();

  private seat(r: Rock): Matrix4 {
    const [gx, gz] = this.land.slope(r.x, r.z, Math.max(1, r.size * .6)), steep = Math.hypot(gx, gz);
    const lean = new Vector3(-gx, 1, -gz).normalize().lerp(new Vector3(0, 1, 0), .45).normalize();
    const turn = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), lean);
    const down = steep > .05 && r.shape !== 'boulder' ? Math.atan2(-gx, -gz) : 0;
    turn.multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), down + r.turn));
    return new Matrix4().compose(new Vector3(r.x, this.land.ground(r.x, r.z) - r.sink * r.size * .5, r.z), turn, new Vector3(r.size, r.size, r.size));
  }

  private scatter(): void {
    const next = random(40), {land, rocks} = this;
    const free = (x: number, z: number, size: number) => rocks.every(r => Math.hypot(r.x - x, r.z - z) > (r.size + size) * .8);
    // Loose rock in patches on the near hill.
    for (let tries = 0, kept = 0; tries < 20000 && kept < 210; tries++) {
      const a = next() * 6.283, r = 6 + next() ** .7 * 74, x = HILL.x + Math.cos(a) * r, z = HILL.z + 6 + Math.sin(a) * r;
      const steep = Math.hypot(...land.slope(x, z)), patch = smooth(.55, .8, noise(x * .13 + 3, z * .13));
      if (next() > patch * .5 + smooth(.4, 1, steep) * .35) continue;
      const size = .16 + .75 * next() ** 3;
      if (!free(x, z, size)) continue;
      rocks.push(rock(size > .5 && steep > .4 ? 'crag' : 'boulder', x, z, size, steep > .4 && size > .5 ? next() - .5 : next() * 6.283, .35));
      kept++;
    }
    // Crags where the slopes are steepest, larger further away so that they still read.
    for (let tries = 0, kept = 0; tries < 30000 && kept < 190; tries++) {
      const a = next() * 6.283, r = 80 + next() ** .8 * 560, x = Math.cos(a) * r, z = -40 + Math.sin(a) * r, steep = Math.hypot(...land.slope(x, z, 6));
      // The shelf with the round pines stays soft: from the side a scan is only a shell.
      if (z > 300 || Math.hypot(x + 92, z + 216) < 95 || next() > smooth(.55, 1.1, steep) * (.25 + .75 * smooth(.45, .7, noise(x * .02, z * .02 + 8)))) continue;
      const size = (1.2 + 4.6 * next() ** 2) * (1 + r / 420);
      if (!free(x, z, size)) continue;
      rocks.push(rock(next() < .5 ? 'crag' : 'slab', x, z, size, (next() - .5) * .9, .34));
      kept++;
    }
  }
}
