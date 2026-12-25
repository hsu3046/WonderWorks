// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The glen itself: six square rings of ground, each twice as coarse as the one inside it. Turf,
// heather and bare rock take their places by steepness and dampness.
import {Box3, BufferAttribute, BufferGeometry, DataTexture, DataUtils, GLSL3, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, Mesh, RGBAFormat, ShaderMaterial, Sphere, Vector3, type IUniform} from 'three';
import type {Assets} from './assets';
import {CELL, CELLS, EAST, HILL, NORTH, SOUTH, WEST, type Land} from './land';
import {lightGLSL} from './light';
import {SAME, depthOf, twice} from './twice';

const RINGS = 6, SIDE = 256, FIRST = .375, TILES = 4;

/** The way the land faces, for ground that is too far away for its own triangles to show it. */
function facing(heights: Float32Array): DataTexture {
  const data = new Uint16Array(CELLS * CELLS * 4), one = DataUtils.toHalfFloat(1);
  for (let j = 0; j < CELLS; j++) for (let i = 0; i < CELLS; i++) {
    const at = (a: number, b: number) => heights[Math.min(CELLS - 1, Math.max(0, j + b)) * CELLS + Math.min(CELLS - 1, Math.max(0, i + a))]!;
    // Three rows at once: the file stores heights in steps, which low sunlight would otherwise show.
    const x = at(-1, -1) + 2 * at(-1, 0) + at(-1, 1) - at(1, -1) - 2 * at(1, 0) - at(1, 1), z = at(-1, -1) + 2 * at(0, -1) + at(1, -1) - at(-1, 1) - 2 * at(0, 1) - at(1, 1);
    const y = 8 * CELL, long = Math.hypot(x, y, z), k = (j * CELLS + i) * 4;
    data[k] = DataUtils.toHalfFloat(x / long);
    data[k + 1] = DataUtils.toHalfFloat(y / long);
    data[k + 2] = DataUtils.toHalfFloat(z / long);
    data[k + 3] = one;
  }
  const texture = new DataTexture(data, CELLS, CELLS, RGBAFormat, HalfFloatType);
  texture.generateMipmaps = true;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

/** The rings, cut into tiles so that those behind the visitor are skipped. All tiles share one list of corners. */
function rings(land: Land): BufferGeometry[] {
  const row = SIDE + 1, wide = SIDE + 3, place = new Float32Array(RINGS * row * row * 3), normal = new Int8Array(RINGS * row * row * 4);
  const h = new Float32Array(wide * wide), corners = new BufferAttribute(place, 3), slopes = new BufferAttribute(normal, 4, true), tiles: BufferGeometry[] = [];
  for (let k = 0; k < RINGS; k++) {
    const cell = FIRST * 2 ** k, west = HILL.x - cell * SIDE / 2, north = HILL.z - cell * SIDE / 2, first = k * row * row;
    // One extra row on every side, for the slopes along the rim.
    for (let j = 0; j < wide; j++) for (let i = 0; i < wide; i++) h[j * wide + i] = land.ground(west + (i - 1) * cell, north + (j - 1) * cell);
    const at = (i: number, j: number) => h[(j + 1) * wide + i + 1]!, lists: number[][] = Array.from({length: TILES * TILES}, () => []);
    for (let j = 0; j < row; j++) for (let i = 0; i < row; i++) {
      const v = first + j * row + i, dx = at(i - 1, j) - at(i + 1, j), dz = at(i, j - 1) - at(i, j + 1), long = Math.hypot(dx, dz, 2 * cell);
      let y = at(i, j);
      // Along the rim the next ring has half as many corners, so meet its straight edges.
      if (k < RINGS - 1) {
        if ((i === 0 || i === SIDE) && j % 2) y = (at(i, j - 1) + at(i, j + 1)) / 2;
        else if ((j === 0 || j === SIDE) && i % 2) y = (at(i - 1, j) + at(i + 1, j)) / 2;
      }
      place.set([west + i * cell, y, north + j * cell], v * 3);
      normal.set([dx / long * 127, 2 * cell / long * 127, dz / long * 127], v * 4);
      if (i === SIDE || j === SIDE) continue;
      const inner = k && i >= SIDE / 4 && i < SIDE * 3 / 4 && j >= SIDE / 4 && j < SIDE * 3 / 4;
      const x = west + i * cell, z = north + j * cell;
      if (inner || x < WEST || x + cell > EAST || z < NORTH || z + cell > SOUTH) continue;
      const index = lists[Math.floor(j * TILES / SIDE) * TILES + Math.floor(i * TILES / SIDE)]!;
      if ((i + j) % 2) index.push(v, v + row, v + 1, v + 1, v + row, v + row + 1);
      else index.push(v, v + row, v + row + 1, v, v + row + 1, v + 1);
    }
    for (const index of lists) {
      if (!index.length) continue;
      const geometry = new BufferGeometry(), box = new Box3(), point = new Vector3();
      geometry.setAttribute('position', corners);
      geometry.setAttribute('normal', slopes);
      geometry.setIndex(new BufferAttribute(new Uint32Array(index), 1));
      for (const v of index) box.expandByPoint(point.fromArray(place, v * 3));
      geometry.boundingSphere = box.getBoundingSphere(new Sphere());
      tiles.push(geometry);
    }
  }
  return tiles;
}

export class Ground {
  readonly meshes: Mesh<BufferGeometry, ShaderMaterial>[];
  constructor(assets: Assets, land: Land, uniforms: Record<string, IUniform>) {
    const material = new ShaderMaterial({
      glslVersion: GLSL3,
      uniforms: {
        ...uniforms, tFacing: {value: facing(land.heights)}, tInfo: {value: assets.info},
        tTurf: {value: assets.turf.colour}, tTurfN: {value: assets.turf.normal}, tCrust: {value: assets.crust.colour}, tCrustN: {value: assets.crust.normal},
      },
      vertexShader: SAME + 'out vec3 vPlace,vNormal;void main(){vPlace=position;vNormal=normal.xyz;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
      fragmentShader: lightGLSL + groundGLSL + /* glsl */`
      in vec3 vPlace,vNormal;out vec4 result;
      void main(){
        float far=length(cameraPosition-vPlace);
        vec3 v=(cameraPosition-vPlace)/far;
        vec2 map=mapUv(vPlace.xz);
        vec3 n=normalize(mix(normalize(vNormal),texture(tFacing,map).xyz,smoothstep(60.,150.,far)));
        Soil s=soilAt(vPlace,n,far);
        result=vec4(solid(vPlace,s.normal,v,s.colour,s.gloss,s.open),1.);
      }`,
    }), depth = depthOf(material);
    this.meshes = rings(land).map(tile => twice(new Mesh(tile, material), new Mesh(tile, material), depth, depth));
  }
}

/** What the ground is made of at a place. */
const groundGLSL = /* glsl */`
uniform sampler2D tFacing,tInfo,tTurf,tTurfN,tCrust,tCrustN;
struct Soil{vec3 colour,normal;float gloss,open;};
float heatherAt(vec2 p){return smoothstep(.45,.60,windNoise(p*.085+20.)*.55+windNoise(p*.31+3.)*.30+windNoise(p*1.1)*.15);}
Soil soilAt(vec3 p,vec3 n,float far){
  vec3 info=texture(tInfo,mapUv(p.xz)).rgb;
  float a=windNoise(p.xz*.021+4.),b=windNoise(p.xz*.13+7.),c=windNoise(p.xz*.71+3.),d=windNoise(p.xz*3.1+1.);
  float steep=1.-n.y,near=1.-smoothstep(60.,300.,far);
  // Two sizes of the same turf, so that its tiles never line up.
  vec3 fine=texture(tTurf,p.xz/2.9).rgb,broad=mix(texture(tTurf,p.zx/11.3+.37).rgb,texture(tTurf,mat2(.8,.6,-.6,.8)*p.xz/47.).rgb,.25+.5*smoothstep(50.,190.,far));
  const vec3 usual=vec3(.165,.118,.030);
  vec3 grain=mix(broad,fine*(.4+.6*broad/usual),1.-smoothstep(35.,170.,far))/usual;
  float grey=clamp(dot(grain,vec3(.35,.55,.10)),0.,3.);
  grain=mix(vec3(grey),grain,.30);
  // Olive turf, straw where it is dry and exposed.
  vec3 grass=grain*mix(vec3(.050,.056,.020),vec3(.135,.105,.052),smoothstep(.42,.80,a*.55+b*.30+c*.15));
  // Heather and old bracken between the grass.
  float ling=heatherAt(p.xz);
  grass=mix(grass,vec3(.070,.053,.040)*(.45+1.1*d)*(.5+.6*grey),ling*.8);
  // Moss in the damp hollows.
  grass=mix(grass,grain*vec3(.058,.070,.014),smoothstep(.55,.95,info.g+.35*(b-.5))*.7);
  // Bare rock where nothing holds.
  float bare=smoothstep(.28,.44,steep+(b-.5)*.20+(c-.5)*.16+(d-.5)*.05);
  vec2 q=abs(n.x)>abs(n.z)?vec2(p.z,p.y):vec2(p.x,p.y),r=abs(n.x)>abs(n.z)?p.zx:p.xy;
  float size=mix(3.6,13.,smoothstep(60.,300.,far));
  vec3 stone=texture(tCrust,q/size).rgb*mix(.7,1.35,windNoise(vec2(q.x*.12+q.y*.05,q.y*.33)));
  stone=mix(vec3(dot(stone,vec3(.3,.5,.2))),stone,.35)*vec3(.86,.92,1.);
  Soil s;
  s.colour=mix(grass,stone,bare)*(1.-.28*info.g);
  vec3 turfN=texture(tTurfN,p.xz/2.9).xyz*2.-1.,stoneN=texture(tCrustN,q/size).xyz*2.-1.;
  vec3 lift=vec3(turfN.x,0.,turfN.y)*(1.-bare)*.9;
  lift+=(abs(n.x)>abs(n.z)?vec3(0.,stoneN.y,stoneN.x):vec3(stoneN.x,stoneN.y,0.))*bare*1.1;
  s.normal=normalize(n+lift*near);
  s.gloss=mix(.12+.35*info.g,.55,bare)*near;
  s.open=(.45+.70*info.r)*(1.-.2*ling)*mix(1.,.72+.5*d,near);
  return s;
}
`;
