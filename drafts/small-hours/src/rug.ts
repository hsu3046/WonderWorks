// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// A hand-tufted rug, yarn by yarn. The tufts stand on grids that travel with the camera: fine near
// it, coarse further off. A tuft belongs to its place in the rug and not to the grid, so nothing
// swims. All of them bend on the graphics card, along whatever way the pile was last combed.
import * as T from 'three';
import {contact, contactGlsl, noiseGlsl, patch} from './glsl';
import {Kit, matrix, tube} from './kit';
import {HALF_X, HALF_Z, flowers, laneAt, pile, rug, rugEdge} from './living';
import {clamp, dice, fbm, mix, noise, smooth} from './place';
import type {Area} from './tracks';

export const combedArea: Area = {x: rug.x - rug.hw, z: rug.z - rug.hd, w: rug.hw * 2, h: rug.hd * 2};
const FINE = 4, W = rug.hw * 2 * FINE, H = rug.hd * 2 * FINE;
const TALLEST = 2.4;

type Dye = readonly [number, number, number];
const hex = (c: number): Dye => [(c >> 16) / 255, (c >> 8 & 255) / 255, (c & 255) / 255];
const blend = (a: Dye, b: Dye, t: number): Dye => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const moss = hex(0x3d5a2c), olive = hex(0x7a8436), pine = hex(0x23483d), oat = hex(0xd9c49a), sand = hex(0xb3925c), navy = hex(0x1c2f38), ochre = hex(0xcf9430), madder = hex(0xa83a26);
// Petals, a second tone and the heart, and how many petals.
const kinds: readonly (readonly [Dye, Dye, Dye, number])[] = [
  [hex(0xe0482c), hex(0xb42a1c), hex(0x2a1412), 4], [hex(0xf4ecd8), hex(0xdccfae), hex(0xe2a22c), 9], [hex(0x6f93d8), hex(0x3d5cae), hex(0x2c2458), 7], [hex(0xf6bf45), hex(0xe08f22), hex(0x9a4a16), 5],
];

/** The pattern: dye in red, green and blue, height of the pile in alpha. */
function weave() {
  const data = new Uint8Array(W * H * 4), high = new Float32Array(W * H), dye: Dye[] = new Array<Dye>(W * H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const x = rug.x - rug.hw + (i + .5) / FINE, z = rug.z - rug.hd + (j + .5) / FINE, k = j * W + i, edge = rugEdge(x, z);
    // Wool from several vats: the green drifts, and changes a little from row to row.
    let c = blend(moss, olive, smooth(.42, .72, fbm(x * .05 + 3, z * .05, 3)));
    c = blend(c, pine, .85 * smooth(.50, .72, fbm(x * .042 + 60, z * .042 + 5, 3)));
    c = blend(c, olive, .30 * noise(x * .02, z * 1.1));
    c = blend(c, blend(oat, sand, smooth(.35, .75, fbm(x * .19, z * .19 + 9, 2))), laneAt(x, z));
    if (edge < 6) {
      const along = Math.abs(x - rug.x) / rug.hw > Math.abs(z - rug.z) / rug.hd ? z : x, d = Math.abs(((along / 5) % 1 + 1) % 1 - .5) * 2, across = Math.abs(edge - 3.4) / 1.4;
      const band: Dye = edge > 5 || edge < 1.5 ? navy : edge > 4.8 || edge < 2 ? ochre : d * .9 + across < .8 ? madder : oat;
      c = blend(band, c, smooth(5.8, 6.0, edge));
    }
    dye[k] = c;
    high[k] = pile(x, z);
  }
  const random = dice(8);
  for (const f of flowers) {
    const [petal, shade, heart, n] = kinds[f.kind]!, reach = f.r * 2.1;
    const i0 = Math.floor((f.x - reach - rug.x + rug.hw) * FINE), j0 = Math.floor((f.z - reach - rug.z + rug.hd) * FINE), size = Math.ceil(reach * 2 * FINE), leaf = random() * 6.283;
    for (let j = Math.max(0, j0); j < Math.min(H, j0 + size); j++) for (let i = Math.max(0, i0); i < Math.min(W, i0 + size); i++) {
      const dx = rug.x - rug.hw + (i + .5) / FINE - f.x, dz = rug.z - rug.hd + (j + .5) / FINE - f.z, l = Math.hypot(dx, dz), a = Math.atan2(dz, dx) + f.turn, k = j * W + i;
      const rim = f.r * (.74 + .26 * Math.abs(Math.cos(a * n / 2)));
      if (l < rim) {
        const core = l < f.r * .27;
        dye[k] = core ? heart : blend(shade, petal, smooth(.25, .8, l / rim));
        // The heart sinks and the petals curl up round it.
        high[k] = Math.max(high[k]!, 1.0) + (core ? -.12 : .34 * Math.sin(Math.PI * clamp(l / rim, 0, 1) * .8));
        continue;
      }
      for (const side of [0, 2.6]) {
        const u = dx * Math.cos(leaf + side) + dz * Math.sin(leaf + side), v = -dx * Math.sin(leaf + side) + dz * Math.cos(leaf + side), t = u / (f.r * 2);
        if (t > .3 && t < 1 && Math.abs(v) < f.r * .34 * Math.sin(Math.PI * t) && l > rim) dye[k] = blend(hex(0x9db04a), hex(0x5f7d35), Math.abs(v) < .16 ? 1 : 0);
      }
    }
  }
  for (let k = 0; k < W * H; k++) {
    const c = dye[k]!;
    data[k * 4] = c[0] * 255; data[k * 4 + 1] = c[1] * 255; data[k * 4 + 2] = c[2] * 255; data[k * 4 + 3] = clamp(high[k]! / TALLEST, 0, 1) * 255;
  }
  const map = new T.DataTexture(data, W, H, T.RGBAFormat, T.UnsignedByteType);
  map.colorSpace = T.SRGBColorSpace;
  map.minFilter = map.magFilter = T.LinearFilter;
  map.needsUpdate = true;
  return map;
}

/** One yarn, a unit tall and a unit thick, with more or fewer corners. */
function yarn(sides: number, rings: readonly (readonly [t: number, r: number])[]) {
  const position: number[] = [], round: number[] = [], index: number[] = [], across = sides + 1;
  rings.forEach(([t, r], j) => {
    for (let i = 0; i <= sides; i++) {
      const a = i / sides * Math.PI * 2;
      position.push(Math.cos(a) * r, t, Math.sin(a) * r);
      round.push(i / sides);
      if (i && j) { const q = j * across + i, p = q - across; index.push(p - 1, q - 1, p, p, q - 1, q); }
    }
  });
  const top = (rings.length - 1) * across, tip = position.length / 3;
  for (let i = 0; i < sides; i++) { position.push(0, 1.04, 0); round.push((i + .5) / sides); index.push(top + i, tip + i, top + i + 1); }
  const g = new T.InstancedBufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(position, 3));
  g.setAttribute('round', new T.Float32BufferAttribute(round, 1));
  g.setIndex(index);
  return g;
}

/** Tufts are drawn in squares of this many each way, so that whole squares can be left out. */
const TILE = 16;
export interface Rug { group: T.Group; move: (camera: T.PerspectiveCamera, sight: T.Vector3) => void }

export function buildRug(trail: T.Texture, open: T.Texture, phone: boolean): Rug {
  const group = new T.Group(), design = weave(), shared = {rugMap: {value: design}, trailMap: {value: trail}, openMap: {value: open}, ...contact};
  const place = /* glsl */`
    const vec2 rugMin=vec2(${(rug.x - rug.hw).toFixed(1)},${(rug.z - rug.hd).toFixed(1)}),rugSize=vec2(${(rug.hw * 2).toFixed(1)},${(rug.hd * 2).toFixed(1)});
    uniform sampler2D rugMap,trailMap,openMap;
    float openAt(vec2 p){return texture2D(openMap,(p+vec2(${HALF_X}.,${HALF_Z}.))/vec2(${HALF_X * 2}.,${HALF_Z * 2}.)).r;}`;
  const layers: {grid: T.Vector2; focus: T.Vector2; cell: number; reach: number; inner: number; side: number; tiles: T.Vector2[]; geometry: T.InstancedBufferGeometry}[] = [];
  const layer = (geometry: T.InstancedBufferGeometry, count: number, cell: number, thick: number, inner: number, name: string) => {
    const outer = count * cell / 2, side = Math.ceil(count / TILE), tiles = Array.from({length: side * side}, () => new T.Vector2());
    geometry.setAttribute('normal', geometry.getAttribute('position'));
    geometry.instanceCount = 0;
    const grid = new T.Vector2(), focus = new T.Vector2(), material = new T.MeshStandardMaterial({roughness: .96});
    patch(material, 'yarn' + name, {...shared, grid: {value: grid}, tiles: {value: tiles}, focus: {value: focus}, hole: {value: layers.at(-1)?.focus ?? focus}}, [
      ['common', noiseGlsl + contactGlsl + place + /* glsl */`
        attribute float round;uniform vec2 grid,focus,hole,tiles[${side * side}];
        varying vec3 vDye,vPlace;varying vec4 vYarn;`],
      ['=beginnormal_vertex', /* glsl */`
        int nth=gl_InstanceID%${TILE * TILE};vec2 id=grid+tiles[gl_InstanceID/${TILE * TILE}]+vec2(float(nth%${TILE}),float(nth/${TILE}));
        float r1=hash21(id+.5),r2=hash21(id+19.5),r3=hash21(id+47.5),r4=hash21(id+81.5);
        vec2 root=(id+.5+(vec2(r1,r2)-.5)*.86)*${cell.toFixed(3)};
        vec2 uvRug=(root-rugMin)/rugSize;
        vec4 dye=texture2D(rugMap,uvRug);
        float high=dye.a*${TALLEST.toFixed(2)}*(.86+.28*r3);
        vec2 off=abs(root-focus),in_=abs(root-hole);float far=max(off.x,off.y);
        // Neighbouring grids overlap a little, and hand over tuft by tuft.
        bool there=uvRug.x>0.&&uvRug.y>0.&&uvRug.x<1.&&uvRug.y<1.&&high>.05
          &&far<${outer.toFixed(2)}*(1.-.16*r4)${inner ? `&&max(in_.x,in_.y)>${inner.toFixed(2)}*(1.-.16*r4)` : ''};
        vec4 seen=projectionMatrix*viewMatrix*vec4(root.x,.5,root.y,1.);
        there=there&&seen.w>-1.&&abs(seen.x)<seen.w*1.08+3.&&abs(seen.y)<seen.w*1.08+4.;
        // How it stands by nature: in swirls, as the loom and many feet have left it.
        float swirl=noise2(root*.11)*9.+noise2(root*.34+7.)*3.;
        vec2 lean=vec2(cos(swirl),sin(swirl))*(.24+.18*noise2(root*.27+3.))+(vec2(r2,r3)-.5)*.42;
        vec4 comb=texture2D(trailMap,uvRug);
        float flat_=comb.a;
        lean=mix(lean,(comb.rg*2.-1.)*1.28+(vec2(r3,r1)-.5)*.30,smoothstep(.0,.75,flat_));
        // The car itself parts it.
        vec2 rel=root-car.xy;vec2 mine=vec2(dot(rel,car.zw),dot(rel,vec2(-car.w,car.z)));
        vec2 past=max(abs(mine)-vec2(2.15,1.10),0.);float by=1.-smoothstep(.0,1.15,length(past));
        vec2 out_=vec2(mine.x>0.?.75:-.25,sign(mine.y)*(.35+abs(mine.y)))*by;
        lean=mix(lean,1.28*normalize(car.zw*out_.x+vec2(-car.w,car.z)*out_.y+1e-4),by*step(carY,1.));
        float bow=clamp(length(lean),.02,1.34);vec2 way=normalize(lean+1e-4);
        float a0=bow*.62,b0=bow*.70,t=position.y,at=a0+b0*t;
        vec3 spine=vec3(way*(cos(a0)-cos(at))/b0,0.).xzy;spine.y=(sin(at)-sin(a0))/b0;
        vec3 A=vec3(way.x*cos(at),-sin(at),way.y*cos(at)),B=vec3(-way.y,0.,way.x);
        float spin=r1*6.283;vec2 ring=mat2(cos(spin),sin(spin),-sin(spin),cos(spin))*position.xz;
        vec3 round_=A*ring.x+B*ring.y;
        float thick=${thick.toFixed(3)}*(.84+.34*r2);
        vec3 stands=there?vec3(root.x,${(rug.back - .05).toFixed(2)},root.y)+spine*high+round_*thick:vec3(0.,-60.,0.);
        vec3 objectNormal=normalize(normalize(round_+1e-5)+vec3(way.x*sin(at),cos(at),way.y*sin(at))*(t>1.?3.:t*t*.7)+vec3(0.,.22,0.));
        #ifdef USE_TANGENT
          vec3 objectTangent=vec3(1.,0.,0.);
        #endif
        vDye=dye.rgb*(.74+.46*r4)*mix(vec3(1.),vec3(1.10,1.0,.84),(r3-.5)*.9);
        // Light falls in from above and from the sides: less of it reaches the root.
        vYarn=vec4(round+floor(r1*8.),t,mix(.12+.88*smoothstep(.0,.90,t),.45+.55*t,.55*flat_),openAt(root));`],
      ['=begin_vertex', 'vec3 transformed=stands;vPlace=stands;'],
    ], [
      ['common', noiseGlsl + contactGlsl + 'varying vec3 vDye,vPlace;varying vec4 vYarn;'],
      ['color_fragment', /* glsl */`
        // Three threads twisted into one, and the hairs that stand off them, seen only close by.
        float turns=vYarn.x*3.+vYarn.y*3.1;float close_=1.-smoothstep(.12,.55,fwidth(turns));
        float ply=abs(fract(turns)-.5)*2.;float hair=noise2(vec2(vYarn.x*19.+vYarn.y*9.,vYarn.y*7.));
        float relief=(sqrt(max(0.,1.-(1.-ply)*(1.-ply)))*.042+hair*.018)*close_;
        diffuseColor.rgb=vDye*mix(.90,(.58+.46*smoothstep(.0,.55,ply))*(.80+.40*hair),close_)*(.78+.34*vYarn.y);`],
      ['normal_fragment_maps', /* glsl */`{
        vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),R1=cross(sy,normal),R2=cross(normal,sx);float det=dot(sx,R1);
        normal=normalize(abs(det)*normal-1.5*sign(det)*(dFdx(relief)*R1+dFdy(relief)*R2));}`],
    ['aomap_fragment', /* glsl */`
        float hid=vYarn.z*vYarn.w*underCar(vPlace);
        reflectedLight.indirectDiffuse*=hid;reflectedLight.indirectSpecular*=hid;
        reflectedLight.directDiffuse*=mix(.22,1.,vYarn.z);
        // Wool glows a little where light comes through its hairs.
        float edge=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.);
        reflectedLight.directDiffuse*=1.+.55*edge;`],
    ]);
    const mesh = new T.Mesh(geometry, material);
    mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.name = 'pile';
    group.add(mesh);
    layers.push({grid, focus, cell, reach: outer, inner, side, tiles, geometry});
    return outer;
  };
  const near = phone ? layer(yarn(4, [[0, 1], [.5, 1.05], [.88, .84]]), 78, .50, .200, 0, 'near') : layer(yarn(6, [[0, .9], [.40, 1], [.74, 1.05], [.93, .80]]), 160, .275, .118, 0, 'near');
  const middle = phone ? layer(yarn(3, [[0, 1], [.8, .9]]), 104, .86, .34, near, 'middle') : layer(yarn(4, [[0, 1], [.5, 1.05], [.88, .84]]), 176, .46, .192, near, 'middle');
  layer(yarn(3, [[0, 1], [.8, .9]]), phone ? 128 : 190, phone ? 1.6 : 1.06, phone ? .62 : .42, middle, 'far');

  // What the tufts are knotted into.
  const back = new T.MeshStandardMaterial({roughness: 1});
  patch(back, 'backing', shared, [['common', 'varying vec3 vPlace;'], ['begin_vertex', 'vPlace=transformed;']], [
    ['common', contactGlsl + place + 'varying vec3 vPlace;'],
    ['=map_fragment', 'diffuseColor.rgb=texture2D(rugMap,(vPlace.xz-rugMin)/rugSize).rgb*.20;'],
    ['aomap_fragment', 'float hid=.5*openAt(vPlace.xz)*underCar(vPlace);reflectedLight.indirectDiffuse*=hid;reflectedLight.indirectSpecular*=0.;reflectedLight.directDiffuse*=.4;reflectedLight.directSpecular*=0.;'],
  ]);
  const base = new T.Mesh(new T.BoxGeometry(rug.hw * 2, rug.back, rug.hd * 2).translate(rug.x, rug.back / 2, rug.z), back);
  base.receiveShadow = true;
  group.add(base, fringe());
  const cone = new T.Frustum(), lens = new T.Matrix4(), ball = new T.Sphere(), eye = new T.Vector3();
  return {group, move(camera, sight) {
    eye.copy(camera.position); cone.setFromProjectionMatrix(lens.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    let hole = layers[0]!.focus;
    // Finest where the lens looks, which is a little ahead of the eye.
    for (const l of layers) {
      const ahead = l.reach * .62, wide = TILE * l.cell, half = wide / 2;
      l.focus.set(eye.x + sight.x * ahead, eye.z + sight.z * ahead);
      l.grid.set(Math.floor(l.focus.x / l.cell), Math.floor(l.focus.y / l.cell));
      // Only squares that lie on the rug, in the picture and outside of the finer grid.
      let n = 0;
      for (let k = 0; k < l.side * l.side; k++) {
        const u = (k % l.side - l.side / 2) * TILE, v = (Math.floor(k / l.side) - l.side / 2) * TILE, x = (l.grid.x + u) * l.cell + half, z = (l.grid.y + v) * l.cell + half;
        if (Math.abs(x - rug.x) > rug.hw + half || Math.abs(z - rug.z) > rug.hd + half) continue;
        if (l.inner && Math.max(Math.abs(x - hole.x), Math.abs(z - hole.y)) + half * 1.05 < l.inner * .84) continue;
        ball.center.set(x, 1, z); ball.radius = half * 1.42 + 1.5;
        if (!cone.intersectsSphere(ball)) continue;
        l.tiles[n++]!.set(u, v);
      }
      // Near ones first: what they hide need not be painted.
      const far = (t: T.Vector2) => ((l.grid.x + t.x) * l.cell + half - eye.x) ** 2 + ((l.grid.y + t.y) * l.cell + half - eye.z) ** 2;
      const drawn = l.tiles.slice(0, n).sort((a, b) => far(a) - far(b));
      drawn.forEach((t, i) => { l.tiles[i] = t; });
      l.geometry.instanceCount = n * TILE * TILE;
      hole = l.focus;
    }
  }};
}

/** Knotted tassels at both short ends. */
function fringe() {
  const kit = new Kit(), random = dice(61), cotton = new T.MeshStandardMaterial({vertexColors: true, roughness: .95}), one = new T.Group();
  kit.add(cotton, new T.SphereGeometry(.20, 10, 8).scale(1.2, .85, 1), {x: .30, y: .17}, 0xe6d8b6, -1);
  for (let i = 0; i < 6; i++) {
    const z = (i - 2.5) * .10, w = () => (random() - .5) * .34;
    kit.add(cotton, tube([[-.3, .15, z * .4], [.3, .17, z * .5], [1.2, .10, z * 1.5 + w() * .5], [2.4, .08, z * 2.2 + w()], [3.6 + random() * .8, .07, z * 2.7 + w() * 1.6]], .062, 9, 5), {}, i % 2 ? 0xddcda6 : 0xefe3c4, -1);
  }
  kit.build(one);
  const {geometry, material} = one.children[0] as T.Mesh<T.BufferGeometry, T.Material>, each = Math.floor(rug.hd * 2 / .82), group = new T.Group(), ends = [0, 1].map(() => new T.InstancedMesh(geometry, material, each));
  for (let i = 0; i < each * 2; i++) {
    const end = i < each ? -1 : 1, z = rug.z - rug.hd + (i % each + .5) * .82;
    ends[i < each ? 0 : 1]!.setMatrixAt(i % each, matrix({x: rug.x + end * (rug.hw - .1), z, ry: (end > 0 ? 0 : Math.PI) + (noise(z * .4, end * 9) - .5) * .8 + (random() - .5) * .3, s: [.9 + random() * .25, 1, random() < .5 ? 1 : -1]}));
  }
  for (const mesh of ends) { mesh.receiveShadow = true; group.add(mesh); }
  return group;
}
