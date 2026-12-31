// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Everything that floats: rubber ducks, a toy sloop, paper boats, candles in walnut shells, and foam.
import * as T from 'three';
import {bank, bomb, candle, ducks, foamHeap, papers, sail, shells, swell} from './bath';
import type {Ride} from './drive';
import {noiseGlsl, patch} from './glsl';
import {Kit, box, drawing, lathe, tube} from './kit';
import {clamp, dice, mix, noise, smooth} from './place';
import {egg, limb, melt, round, solid, type V} from './mesh';
import {soak, type Sea} from './sea';

const TAU = Math.PI * 2, free = -Infinity;
/** Round lumps pressed against each other, 0 in the creases and 1 on top. */
function lump(x: number, z: number) {
  const i = Math.floor(x), k = Math.floor(z), dice = (a: number, b: number) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
  let near = 9;
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) near = Math.min(near, (i + a + dice(i + a, k + b) - x) ** 2 + (k + b + dice(k + b + 57, i + a) - z) ** 2);
  return Math.sqrt(Math.max(0, 1 - near));
}

// A rubber duck, 12 cm long, afloat at y = 0 -------------------------------------------------------
const torso = (p: V) => {
  let d = egg(p, [0, 1.5, 0], [5.6, 3.5, 4.3]);
  d = melt(d, limb(p, [-3.6, 2.6, 0], [-6.7, 5.4, 0], 1.9, .55), 2.2);
  d = melt(d, round(p, [2.7, 2.7, 0], 3.0), 1.8);
  for (const s of [-1, 1]) {
    const q: V = [p[0] + 1.0, (p[1] - 3.0) - (p[0] + 1) * -.22, p[2] * s - 3.75];
    d = melt(d, egg(q, [0, 0, 0], [3.0, 1.75, .95]), .35);
  }
  return d;
};
const skullOf = (p: V) => melt(torso(p), egg(p, [2.75, 7.5, 0], [2.95, 2.85, 2.8]), 1.3);
const beak = (p: V) => {
  // Two halves that smile a little.
  const q: V = [p[0] - 5.6, p[1] - 7.0, p[2]], up = egg([q[0], q[1] - .30 - .06 * q[0] ** 2, q[2]], [0, 0, 0], [1.75, .46, 1.45]), low = egg([q[0], q[1] + .42 - .03 * q[0] ** 2, q[2]], [0, 0, 0], [1.40, .36, 1.18]);
  return melt(up, low, .25);
};
function buildDuck(kit: Kit, rubber: T.Material, gloss: T.Material, phone: boolean, young: boolean) {
  const yellow = new T.Color(young ? 0xffcb3d : 0xf6b51d), orange = new T.Color(0xe0591b), c = new T.Color();
  const g = solid(p => melt(skullOf(p), beak(p), .22), [-8.4, -3.2, -6], [16.6, 14.4, 12], phone ? .5 : .34, p => {
    const k = smooth(.12, -.12, beak(p) - skullOf(p));
    return c.copy(yellow).multiplyScalar(.94 + .10 * noise(p[0] * .8, p[2] * .8 + p[1])).lerp(orange, k);
  });
  kit.add(rubber, g, {}, 0xffffff, free);
  for (const s of [-1, 1]) {
    kit.add(gloss, new T.SphereGeometry(.66, 20, 14), {x: 4.72, y: 8.35, z: s * 1.66, ry: -s * .72, s: [.42, 1.12, .92]}, 0xf4f1e6, free);
    kit.add(gloss, new T.SphereGeometry(.40, 18, 12), {x: 5.0, y: 8.42, z: s * 1.72, ry: -s * .72, s: [.42, 1.15, .95]}, 0x0b0b0e, free);
    kit.add(gloss, new T.SphereGeometry(.11, 10, 8), {x: 5.17, y: 8.68, z: s * 1.68}, 0xffffff, free);
  }
}

/** A triangle of canvas, filled by a breath of wind. */
function canvasSail(a: V, b: V, c: V, belly: number) {
  const n = 14, position: number[] = [], index: number[] = [], uv: number[] = [];
  for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) {
    const u = i / n, v = j / n * (1 - 0), w = (1 - u) * v, full = belly * 4 * u ** .8 * (1 - u) * Math.sin(Math.PI * clamp(v, 0, 1)) ** .8;
    position.push(...[0, 1, 2].map(k => (a[k]! * u + (b[k]! * (1 - v) + c[k]! * v) * (1 - u)) + (k === 2 ? full : 0)) as V); uv.push(w, u);
    if (i && j) { const k = i * (n + 1) + j; index.push(k - n - 2, k - 1, k, k - n - 2, k, k - n - 1); }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(position, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(index); g.computeVertexNormals();
  return g;
}

export interface Fleet {
  group: T.Group; clear: T.Object3D[];
  /** Move everything to where the rules have it. Returns how many bubbles burst just now. */
  live(ride: Ride, time: number, dt: number, awake: number): number;
  /** Candles that burn, brightest first near `x, z`: what the lamps should show. */
  warm(x: number, z: number, lamps: readonly T.PointLight[]): void;
}
export function buildFleet(sea: Sea, phone: boolean): Fleet {
  const group = new T.Group(), random = dice(17), movers: T.Group[] = [];
  const rubber = soak(sea, new T.MeshPhysicalMaterial({vertexColors: true, roughness: .34, clearcoat: .35, clearcoatRoughness: .25, emissive: 0x3a1c00, emissiveIntensity: .35}), {scale: .7, cloud: .06, rough: .1});
  const gloss = new T.MeshPhysicalMaterial({vertexColors: true, roughness: .12, clearcoat: 1});
  const load = (kit: Kit, scale = 1) => { const g = new T.Group(), hold = new T.Group(); hold.scale.setScalar(scale); kit.build(hold); g.add(hold); movers.push(g); group.add(g); return hold; };
  ducks.forEach(([, , size], i) => { const kit = new Kit(); buildDuck(kit, rubber, gloss, phone, i > 0); load(kit, size * (i ? 1.12 : .98)); });

  // A sloop of painted wood --------------------------------------------------------------------------
  const wood = soak(sea, new T.MeshStandardMaterial({vertexColors: true, roughness: .5}), {scale: .9, cloud: .14, speck: .06, rough: .15});
  const canvas = new T.MeshStandardMaterial({vertexColors: true, roughness: .95, side: T.DoubleSide, emissive: 0x15120d}), kit = new Kit();
  const hull = new T.SphereGeometry(1, 36, 20, 0, TAU, Math.PI / 2, Math.PI / 2), hp = hull.getAttribute('position');
  for (let i = 0; i < hp.count; i++) { const x = hp.getX(i), y = hp.getY(i), z = hp.getZ(i), bow = Math.max(0, x); hp.setXYZ(i, x * 3.9 + bow * .5, y * (1.7 - .4 * bow) + .95 + .38 * x * x, z * 1.35 * (1 - .22 * bow)); }
  hull.computeVertexNormals();
  kit.add(wood, hull, {}, 0xa53325, free);
  const deck = new T.CircleGeometry(1, 40).rotateX(-Math.PI / 2), dp = deck.getAttribute('position');
  for (let i = 0; i < dp.count; i++) { const x = dp.getX(i), z = dp.getZ(i), bow = Math.max(0, x); dp.setXYZ(i, x * 3.75 + bow * .5, .88 + .38 * x * x, z * 1.27 * (1 - .22 * bow)); }
  deck.computeVertexNormals(); kit.add(wood, deck, {}, 0xd8b27a, free);
  kit.add(wood, box(1.5, .7, 1.1, .16), {x: -1.0, y: 1.2}, 0xf0e2c0, free);
  kit.add(wood, new T.CylinderGeometry(.09, .13, 11.4, 12), {x: .45, y: 6.4}, 0xc08a4a, free);
  kit.add(wood, new T.CylinderGeometry(.07, .07, 4.0, 10), {x: -1.5, y: 2.0, rz: Math.PI / 2}, 0xc08a4a, free);
  kit.add(wood, box(.08, 1.5, 1.6, .03, 1), {x: -3.9, y: .1, z: 0, s: [1, 1, .05]}, 0xd8b27a, free);
  kit.add(canvas, canvasSail([.42, 11.7, 0], [.42, 2.3, 0], [-3.4, 2.2, 0], .55), {}, 0xf0e6cf, free);
  kit.add(canvas, canvasSail([.55, 11.2, 0], [4.1, 1.7, 0], [.95, 2.0, 0], .42), {}, 0xf0e6cf, free);
  kit.add(canvas, canvasSail([-1.4, 12.3, 0], [.42, 12.7, 0], [.42, 11.9, 0], .10), {}, 0xc23b28, free);
  kit.add(wood, tube([[.45, 12.0, 0], [4.2, 1.5, 0]], .025, 4, 5), {}, 0x4a3a2a, free);
  kit.add(wood, tube([[.45, 12.0, 0], [-3.9, 1.3, 0]], .025, 4, 5), {}, 0x4a3a2a, free);
  load(kit);

  // Boats folded from squared paper -----------------------------------------------------------------------
  const squares = drawing(256, 256, (g, w, h) => { g.fillStyle = '#f1ede0'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(70,120,170,.55)'; g.lineWidth = 1.6; for (let i = 0; i <= 12; i++) { g.beginPath(); g.moveTo(i * w / 12, 0); g.lineTo(i * w / 12, h); g.moveTo(0, i * h / 12); g.lineTo(w, i * h / 12); g.stroke(); } g.strokeStyle = 'rgba(190,60,50,.7)'; g.beginPath(); g.moveTo(w * .83, 0); g.lineTo(w * .83, h); g.stroke(); });
  const paper = new T.MeshStandardMaterial({map: squares, vertexColors: true, roughness: .9, side: T.DoubleSide, emissive: 0x141a1c});
  const fold = (() => {
    const position: number[] = [], uv: number[] = [], tri = (...v: V[]) => { for (const p of v) { position.push(...p); uv.push((p[0] + 3.4) / 6.8, (p[1] + p[2] * .5 + 1) / 5); } };
    for (const s of [-1, 1]) {
      const bow: V = [3.4, 1.95, 0], stern: V = [-3.4, 1.95, 0], rim: V = [0, 1.15, s * 1.25], a: V = [1.9, -.45, s * .12], b: V = [-1.9, -.45, s * .12], mid: V = [0, -.45, s * .55];
      tri(bow, a, rim); tri(a, mid, rim); tri(rim, mid, b); tri(rim, b, stern);
      // The outer flap stands a little off.
      tri([3.4, 2.0, 0], [0, 1.2, s * 1.45], [0, .25, s * 1.12]); tri([-3.4, 2.0, 0], [0, .25, s * 1.12], [0, 1.2, s * 1.45]);
      tri([1.75, .9, s * .34], [-1.75, .9, s * .34], [0, 3.6, s * .04]);
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(position, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
  })();
  papers.forEach(() => { const k = new Kit(); k.add(paper, fold, {}, 0xffffff, free); load(k, .82); });

  // Half a walnut, wax, a wick, and a flame once its star is found -------------------------------------------
  const nut = new T.SphereGeometry(1, 40, 18, 0, TAU, Math.PI / 2, Math.PI / 2), np = nut.getAttribute('position');
  for (let i = 0; i < np.count; i++) {
    const x = np.getX(i), y = np.getY(i), z = np.getZ(i), a = Math.atan2(z, x), w = 1 + .055 * (noise(a * 3.2 + 9, y * 4) + noise(a * 7 + 3, y * 9) - 1) * smooth(0, -.12, y), point = 1 + .16 * Math.max(0, Math.cos(a)) ** 6;
    np.setXYZ(i, x * 1.62 * w * point, y * 1.22 * w + .62, z * 1.22 * w);
  }
  nut.computeVertexNormals();
  const cup = new Kit(), one = new T.Group(), bark = soak(sea, new T.MeshStandardMaterial({vertexColors: true, roughness: .7}), {scale: 2.2, bump: .10, cloud: .25, speck: .14}), wax = new T.MeshPhysicalMaterial({vertexColors: true, roughness: .38, emissive: 0xff9a40, emissiveIntensity: 0});
  cup.add(bark, nut, {}, 0x9a6a38, free);
  cup.add(bark, new T.TorusGeometry(1, .07, 8, 48).rotateX(Math.PI / 2), {y: .62, s: [1.62, 1, 1.22]}, 0xc79a62, free);
  cup.add(wax, new T.CircleGeometry(1, 36).rotateX(-Math.PI / 2), {y: .44, s: [1.52, 1, 1.13]}, 0xf0e4c8, free);
  cup.add(wax, lathe([[.42, 0], [.40, .75], [.34, .92], [.1, .86], [0, .86]], 24), {y: .40}, 0xf4ead2, free);
  cup.add(bark, new T.CylinderGeometry(.03, .03, .3, 6), {y: 1.38}, 0x1a1512, free);
  cup.build(one);
  const nuts = one.children.map(part => { const mesh = part as T.Mesh, many = new T.InstancedMesh(mesh.geometry, mesh.material as T.Material, shells.length); many.castShadow = true; many.receiveShadow = true; many.frustumCulled = false; group.add(many); return many; });
  const flameShape = lathe([[0, 0], [.13, .10], [.19, .30], [.16, .55], [.08, .85], [.02, 1.1], [0, 1.18]], 14), lit = new Float32Array(shells.length);
  const flames = new T.InstancedMesh(flameShape, new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: {time: {value: 0}},
    vertexShader: /* glsl */`uniform float time;varying float h;varying vec3 n,e;void main(){vec4 root=instanceMatrix*vec4(0.,0.,0.,1.);h=position.y/1.18;
      vec3 p=position;float s=root.x*3.+root.z;p.x+=(sin(time*7.3+s)+.6*sin(time*13.1+s*2.))*.05*h*h;p.z+=cos(time*8.9+s)*.04*h*h;p.y*=1.+.10*sin(time*11.+s);
      vec4 w=viewMatrix*instanceMatrix*vec4(p,1.);n=normalize(normalMatrix*mat3(instanceMatrix)*normal);e=normalize(-w.xyz);gl_Position=projectionMatrix*w;}`,
    fragmentShader: /* glsl */`varying float h;varying vec3 n,e;void main(){float core=pow(max(0.,dot(normalize(n),e)),1.4);
      vec3 c=mix(vec3(9.,3.2,.55),vec3(13.,8.4,3.2),core);c=mix(vec3(.4,.9,3.),c,smoothstep(.04,.24,h));gl_FragColor=vec4(c*(.35+.65*core)*smoothstep(1.02,.7,h),1.);}`,
  }), shells.length);
  flames.frustumCulled = false; flames.renderOrder = 5;
  // The big candle on the far beach burns all night.
  const tall = new T.InstancedMesh(flameShape, flames.material, 1); tall.frustumCulled = false; tall.renderOrder = 5;
  tall.setMatrixAt(0, new T.Matrix4().makeScale(2.1, 2.3, 2.1).setPosition(candle.x, 7.7, candle.z));
  group.add(flames, tall);

  // Foam ---------------------------------------------------------------------------------------------------------
  // Bubbles in heaps on the sea, and a few that have got away into the air.
  const heap = phone ? 420 : 1100, loose = phone ? 12 : 22, total = heap + loose, home = new Float32Array(total * 4), alive = new Float32Array(total).fill(1), rest = new Float32Array(total);
  for (let i = 0; i < heap; i++) {
    const which = random(), r = mix(.30, 2.3, random() ** 4.6);
    const heaped = which < .84, [cx, cz, rx, rz] = heaped ? [bank.x, bank.z, bank.hw, bank.hd] : which < .92 ? [bomb.x, bomb.z, 5.2, 5.2] : [103, 61, 11, 8];
    const a = random() * TAU, l = Math.sqrt(random()), x = cx + Math.cos(a) * l * rx, z = cz + Math.sin(a) * l * rz, mound = heaped ? foamHeap(x, z) : 0, small = mound > .4 ? r : Math.min(r, 1.1);
    home.set([x, small * .45 + mound * .92, z, small], i * 4);
  }
  for (let i = heap; i < total; i++) home.set([mix(20, 110, random()), mix(5, 26, random()), mix(-20, 66, random()), mix(.5, 2.3, random() ** 2)], i * 4);
  const film = new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
    vertexShader: /* glsl */`attribute float seed;varying vec3 n,p;varying float k,low,big;void main(){big=smoothstep(.75,1.7,length(instanceMatrix[0].xyz));vec4 w=instanceMatrix*vec4(position,1.);n=normal;p=w.xyz;k=seed;low=w.y;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: noiseGlsl + /* glsl */`varying vec3 n,p;varying float k,low,big;
      void main(){
        vec3 e=normalize(cameraPosition-p),u=normalize(n);float f=1.-max(0.,dot(e,u)),rim=pow(f,2.6);
        // Colours of a thin skin that is thicker below.
        float thick=2.2+k*3.-u.y*1.4+noise3(u*2.4+k*9.)*1.3;vec3 film_=.5+.5*cos(6.2832*(thick/(.55+.45*f)*vec3(1.,1.22,1.5)));
        // The window, once in front and once upside down at the back.
        vec3 r=reflect(-e,u);float win=smoothstep(.962,.978,dot(r,normalize(vec3(.80,.46,.10))))*.46*step(.03,abs(r.z/r.x-.12))+smoothstep(.975,.985,dot(reflect(-e,-u),normalize(vec3(-.55,.62,-.3))))*.30;
        win*=big;vec3 c=mix(vec3(.34,.46,.50),film_*vec3(.75,.85,.95),.30+.25*big)*(rim*mix(.55,.85,big)+.035)+vec3(.65,.80,1.)*win;
        c+=vec3(1.,.55,.22)*pow(max(0.,-u.y*.6+.2),2.)*.05;
        float a=clamp(rim*mix(.30,.50,big)+.03+win*.5,0.,.9)*smoothstep(-.25,.15,low);gl_FragColor=vec4(c*smoothstep(-.25,.15,low),a);}`,
  });
  const ball = new T.SphereGeometry(1, phone ? 14 : 20, phone ? 10 : 14);
  ball.setAttribute('seed', new T.InstancedBufferAttribute(Float32Array.from({length: total}, () => random()), 1));
  const bubbles = new T.InstancedMesh(ball, film, total);
  bubbles.frustumCulled = false; bubbles.renderOrder = 4;
  // The lens has to know how far away they are, though they hide nothing.
  const depth = new T.InstancedMesh(ball, new T.MeshBasicMaterial({colorWrite: false}), total);
  depth.instanceMatrix = bubbles.instanceMatrix; depth.frustumCulled = false; depth.renderOrder = 8; (depth.material as T.Material).transparent = true;
  group.add(bubbles, depth);
  // Under them the foam is so fine that it is white.
  const cell = phone ? .9 : .5, mass = new T.PlaneGeometry(bank.hw * 2, bank.hd * 2, Math.round(bank.hw * 2 / cell), Math.round(bank.hd * 2 / cell)).rotateX(-Math.PI / 2).translate(bank.x, 0, bank.z), mp = mass.getAttribute('position');
  for (let i = 0; i < mp.count; i++) { const x = mp.getX(i), z = mp.getZ(i), h = foamHeap(x, z), full = smooth(0, 1.2, h); mp.setY(i, h * .92 - .45 * (1 - full) + full * (.9 * lump(x * .55, z * .55) + .42 * lump(x * 1.35 + 9, z * 1.35) - .5)); }
  // Only what stands out of the water.
  mass.setIndex(Array.from({length: mass.index!.count / 3}, (_, i) => [0, 1, 2].map(k => mass.index!.getX(i * 3 + k))).filter(t => t.some(k => mp.getY(k) > -.44)).flat());
  mass.computeVertexNormals();
  const froth = new T.MeshPhysicalMaterial({color: 0xf4f8f8, roughness: .5, emissive: 0x20343a, emissiveIntensity: 1});
  patch(froth, 'froth', {}, [['common', 'varying vec3 vPlace;'], ['begin_vertex', 'vPlace=position;']], [
    ['common', noiseGlsl + /* glsl */`varying vec3 vPlace;
      vec3 cell_(vec3 p){vec3 i=floor(p),q=fract(p);float a=9.,b=9.;vec3 at=vec3(0.);
        for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec3 c=vec3(x,y,z);vec3 o=c+vec3(hash31(i+c),hash31(i+c+37.),hash31(i+c+71.))-q;float d=dot(o,o);if(d<a){b=a;a=d;at=o;}else b=min(b,d);}
        return vec3(sqrt(a),sqrt(b)-sqrt(a),hash31(floor(p+at)));}`],
    ['=map_fragment', 'vec3 one=cell_(vPlace*2.7+.4*noise3(vPlace)),two=cell_(vPlace*6.4+9.);diffuseColor.rgb*=(1.06-.30*smoothstep(.04,.22,one.y)*smoothstep(.62,.30,one.x))*(1.04-.16*smoothstep(.03,.2,two.y));'],
    ['normal_fragment_maps', `{vec3 dx=dFdx(vPlace),dy=dFdy(vPlace);float h=-one.x*.10-two.x*.03;vec3 vx=(viewMatrix*vec4(dx,0.)).xyz,vy=(viewMatrix*vec4(dy,0.)).xyz,r1=cross(vy,normal),r2=cross(normal,vx);float det=dot(vx,r1);
      normal=normalize(abs(det)*normal-sign(det)*(dFdx(h)*r1+dFdy(h)*r2));}`],
  ]);
  const drift = new T.Mesh(mass, froth); drift.receiveShadow = drift.castShadow = true; group.add(drift);

  const m = new T.Matrix4(), at = new T.Vector3(), turn = new T.Quaternion(), way = new T.Euler(), size = new T.Vector3();
  const rideOn = (x: number, z: number, long: number, yaw: number, time: number, wild: number) => {
    const c = Math.cos(yaw) * long, s = Math.sin(yaw) * long, y = swell(x, z, time);
    return {y: y - .02, pitch: Math.atan2(swell(x + c, z + s, time) - swell(x - c, z - s, time), 2 * long) + wild * .03 * Math.sin(time * 1.3 + x), roll: Math.atan2(swell(x - s, z + c, time) - swell(x + s, z - c, time), 2 * long) + wild * .045 * Math.sin(time * 1.02 + z)};
  };
  const yaws = [...ducks.map(d => d[3]), sail.yaw, ...papers.map(p => p[2]), ...shells.map((_, i) => i * 2.1)];
  return {
    group, clear: [bubbles, flames],
    live(ride, time, dt, awake) {
      ride.drifters.forEach((d, i) => {
        const {x, z} = d.solid, wake = Math.hypot(d.vx, d.vz), light = i < 4 ? 1.2 : i < 8 ? 1.5 : 1, yaw = yaws[i]! + d.yaw + .10 * Math.sin(time * .37 + i * 1.7) + (awake >= 0 && i < 4 ? .9 * smooth(0, 6, awake) * Math.sin(time * .8 + i) : 0), lie = rideOn(x, z, i < 1 ? 4 : 1.5, yaw, time, light + wake * .25);
        if (i < movers.length) {
          const g = movers[i]!;
          g.position.set(x, lie.y, z); g.rotation.set(-lie.roll, -yaw, lie.pitch, 'YZX');
          return;
        }
        const k = i - movers.length;
        lit[k]! += (Number(!!ride.found[k]) - lit[k]!) * (1 - Math.exp(-dt * 3.2)); if (dt === 0) lit[k] = Number(!!ride.found[k]);
        turn.setFromEuler(way.set(-lie.roll, -yaw, lie.pitch, 'YZX'));
        m.compose(at.set(x, lie.y, z), turn, size.set(1, 1, 1));
        for (const n of nuts) n.setMatrixAt(k, m);
        const flicker = 1 + .10 * Math.sin(time * 9.7 + k * 4) + .06 * Math.sin(time * 23 + k * 7), glow = lit[k]!;
        m.compose(at.set(x, lie.y + 1.42, z), turn, size.setScalar(glow * (.95 + .08 * flicker)));
        flames.setMatrixAt(k, m);
        sea.flames[k]!.set(x, z, lie.y, glow * flicker);
      });
      for (const n of nuts) n.instanceMatrix.needsUpdate = true;
      flames.instanceMatrix.needsUpdate = true; (flames.material as T.ShaderMaterial).uniforms.time!.value = time;
      let burst = 0;
      for (let i = 0; i < total; i++) {
        let x = home[i * 4]!, y = home[i * 4 + 1]!, z = home[i * 4 + 2]!; const r = home[i * 4 + 3]!;
        if (i >= heap) { const t = time * (.05 + .02 * (i % 5)) + i; x += 7 * Math.sin(t * 1.3) + 2 * Math.sin(time * .5 + i); y = 4 + (y + time * .55) % 26; z += 6 * Math.cos(t); } else { y += swell(x, z, time); x += .16 * Math.sin(time * .7 + i); }
        // The car goes through them like nothing at all.
        const dx = x - ride.x, dz = z - ride.z, near = Math.hypot(dx, dz) < 1.7 + r * .8 && y - r < ride.y + 2.6;
        if (alive[i]! > .5 && near && dt > 0) { alive[i] = 0; rest[i] = 5 + 9 * Math.random(); if (r > .5) burst++; }
        else if (alive[i]! <= .5 && (rest[i]! -= dt) < 0 && !near) alive[i] = .51;
        if (alive[i]! > .5) alive[i] = Math.min(1, alive[i]! + dt * .35);
        const s = alive[i]! > .5 ? r * mix(.1, 1, clamp((alive[i]! - .5) * 2, 0, 1)) : 0;
        bubbles.setMatrixAt(i, m.makeScale(s, s * (1 + .03 * Math.sin(time * 3 + i)), s).setPosition(x, y, z));
      }
      bubbles.instanceMatrix.needsUpdate = true;
      return burst;
    },
    warm(x, z, lamps) {
      const order = sea.flames.map((f, i) => ({f, i, d: Math.hypot(f.x - x, f.y - z)})).filter(e => e.f.w > .01).sort((a, b) => a.d - b.d);
      lamps.forEach((lamp, i) => {
        const e = order[i];
        // A lamp may only change over to another candle while it is too far away to be seen doing so.
        if (!e) { lamp.intensity = 0; return; }
        lamp.position.set(e.f.x, 2.7 + e.f.z, e.f.y);
        const next = order[lamps.length], edge = next ? clamp((next.d - e.d) / 8, 0, 1) : 1;
        lamp.intensity = 46 * e.f.w * edge * smooth(70, 40, e.d);
      });
    },
  };
}
