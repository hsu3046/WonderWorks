// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// A tub on four claws, full to the brim. The tap still runs, and the water comes down over one side.
import * as T from 'three';
import {contact, noiseGlsl, patch} from './glsl';
import {WALL, bed, fall, tub} from './bath';
import {Kit, lathe, tube} from './kit';
import {mix, smooth} from './place';
import {limb, melt, round, solid} from './mesh';
import {seaGlsl, underGlsl, soak, type Sea} from './sea';

const TAU = Math.PI * 2, free = -Infinity;
/** From the middle of the belly outwards and up over the rim: share of the full size, and height. */
const profile: readonly (readonly [s: number, y: number])[] = [
  [.001, 10.5], [.3, 10.5], [.52, 10.6], [.68, 11.0], [.78, 12.2], [.86, 14.8], [.91, 19], [.945, 26], [.965, 36], [.98, 46], [.99, 52], [1.0, 53.6], [1.03, 54.2], [1.05, 55.4], [1.045, 56.8], [1.02, 57.4], [.99, 57], [.965, 55.6],
];
/** The plan is a long oval with full shoulders. */
function around(a: number): [number, number] { const c = Math.cos(a), s = Math.sin(a), n = 2 / 3.1; return [Math.sign(c) * Math.abs(c) ** n, Math.sign(s) * Math.abs(s) ** n]; }
/** How far out the rim is at `x`, towards the room. */
const lip = (x: number) => tub.z + tub.hd * 1.05 * (1 - Math.min(1, Math.abs((x - tub.x) / (tub.hw * 1.05))) ** 3.1) ** (1 / 3.1);

export interface Tub { group: T.Group; clear: T.Object3D[] }
export function buildTub(sea: Sea, phone: boolean): Tub {
  const group = new T.Group(), kit = new Kit(), sides = phone ? 72 : 128;
  const position: number[] = [], index: number[] = [];
  profile.forEach(([s, y], i) => {
    for (let j = 0; j <= sides; j++) {
      const [u, v] = around(j / sides * TAU);
      position.push(tub.x + u * tub.hw * s, y, tub.z + v * tub.hd * (s < 1 ? s ** (1 + .25 * (1 - s)) : s));
      if (i && j) { const k = i * (sides + 1) + j; index.push(k - sides - 2, k - 1, k, k - sides - 2, k, k - sides - 1); }
    }
  });
  const shell = new T.BufferGeometry();
  shell.setAttribute('position', new T.Float32BufferAttribute(position, 3));
  shell.setIndex(index);
  shell.computeVertexNormals();
  // White enamel. Beneath the belly the sea throws its net of light on it.
  const enamel = new T.MeshPhysicalMaterial({color: 0xe4e4da, roughness: .16, clearcoat: .5, clearcoatRoughness: .08, side: T.DoubleSide});
  patch(enamel, 'enamel', sea.uniforms, [['common', 'varying vec3 vPlace;'], ['begin_vertex', 'vPlace=transformed;']], [
    ['common', noiseGlsl + seaGlsl + underGlsl + 'varying vec3 vPlace;'],
    ['color_fragment', 'diffuseColor.rgb*=.93+.10*noise3(vPlace*.13);diffuseColor.rgb*=mix(vec3(.80,.90,.90),vec3(1.),smoothstep(9.,30.,vPlace.y));'],
    ['normal_fragment_maps', 'normal=normalize(normal+(noise3(vPlace*.21)-.5)*.05);'],
    ['emissivemap_fragment', /* glsl */`
      float low=smoothstep(32.,9.,vPlace.y);
      if(low>0.){vec2 p=vPlace.xz*.52;float net=caustic(p,seaTime*.45)+.6*caustic(p*1.6+5.,seaTime*.6);
        // It comes in where the water falls and from the open side, and grows dim towards the wall.
        float near=exp(-length(max(abs(vPlace.xz-vec2(${fall.x}.,${fall.z.toFixed(1)}))-vec2(${fall.hw}.,3.),0.))*.024)*.8+.32*smoothstep(-86.,-20.,vPlace.z);
        totalEmissiveRadiance+=(vec3(.035,.115,.120)*(.35+.65*net)+vec3(.10,.26,.24)*pow(net,2.)*.34)*low*near;}`],
    ['aomap_fragment', 'float shade=mix(.42,1.,smoothstep(10.,34.,vPlace.y));reflectedLight.indirectDiffuse*=shade;reflectedLight.indirectSpecular*=mix(.5,1.,shade);'],
  ]);
  const body = new T.Mesh(shell, enamel);
  body.castShadow = body.receiveShadow = true;
  group.add(body);

  // Claws of gilded iron: a ball in the grip of three toes, and a scrolled leg -----------------------
  const gilt = soak(sea, new T.MeshStandardMaterial({vertexColors: true, metalness: .92, roughness: .36}), {scale: .9, cloud: .22, bump: .05, rough: .2});
  const claw = (q: [number, number, number]) => {
    const p = q; let d = limb(p, [0, 4.2, 0], [.6, 9.5, 0], 1.9, 1.5);
    d = melt(d, limb(p, [.6, 9.5, 0], [-1.6, 15.5, 0], 1.6, 3.4), 1.6);
    d = melt(d, round(p, [2.0, 11.6, 0], 1.3), 1.0);
    for (const a of [-1.05, 0, 1.05]) {
      const c = Math.cos(a), s = Math.sin(a);
      d = melt(d, limb(p, [c * 1.2, 5.0, s * 1.2], [c * 3.1, 3.7, s * 3.1], 1.0, .78), .6);
      d = melt(d, limb(p, [c * 3.1, 3.7, s * 3.1], [c * 3.5, 1.5, s * 3.5], .78, .46), .4);
      d = melt(d, limb(p, [c * 3.5, 1.5, s * 3.5], [c * 2.8, .3, s * 2.8], .42, .12), .3);
    }
    return Math.min(d, round(p, [.6, 1.9, 0], 2.5));
  };
  const foot = solid(claw, [-6, -1, -5.4], [12, 19, 10.8], phone ? .55 : .36, p => new T.Color(0xd9a550).multiplyScalar(.72 + .3 * smooth(0, 6, p[1])));
  for (const [x, z] of tub.feet) {
    const y = bed(x, z), out = Math.atan2(z - tub.z, x - tub.x);
    kit.add(gilt, foot, {x, y, z, ry: -Math.atan2(Math.sin(out) * 1.6, Math.cos(out)), s: [1.05, (tub.belly + 3 - y) / 15.6, 1.05]}, 0xffffff, free);
  }
  // Waste pipe with its trap.
  const brass = soak(sea, new T.MeshStandardMaterial({color: 0xc99a58, vertexColors: true, metalness: 1, roughness: .28}), {scale: .8, cloud: .2, rough: .2});
  kit.add(brass, lathe([[0, -7], [1.5, -7], [1.5, -2.5], [2.3, -2.4], [2.3, -.6], [1.5, -.4], [1.5, 7], [2.2, 7.1], [2.2, 9], [1.5, 9.2], [1.5, 13], [0, 13]], 32), {x: 46, z: -52}, 0xffffff, free);
  kit.add(brass, tube([[46, bed(46, -52) + 2, -52], [46, bed(46, -56) + 1.7, -60], [46, bed(46, -70) + 1.7, -74], [46, bed(46, -78) + 1.7, -84]], 1.3, 30, 16), {}, 0xffffff, free);
  // Tap on the wall, still running.
  for (const s of [-1, 1]) {
    kit.add(brass, lathe([[0, 0], [3.4, 0], [3.4, .8], [1.4, 1.6], [1.3, 6], [1.9, 7.4], [0, 8]], 32), {x: -20 + s * 8, y: 82, z: WALL, rx: Math.PI / 2}, 0xffffff, free);
    kit.add(brass, tube([[-20 + s * 8 - 3.2, 82, WALL + 7], [-20 + s * 8 + 3.2, 82, WALL + 7]], .62, 6, 12), {}, 0xffffff, free);
    kit.add(brass, tube([[-20 + s * 8, 78.8, WALL + 7], [-20 + s * 8, 85.2, WALL + 7]], .62, 6, 12), {}, 0xffffff, free);
  }
  kit.add(brass, tube([[-28, 82, WALL + 4], [-20, 82, WALL + 4], [-12, 82, WALL + 4]], 1.5, 10, 18), {}, 0xffffff, free);
  kit.add(brass, tube([[-20, 82, WALL + 4], [-20, 83.5, WALL + 11], [-20, 82, WALL + 17], [-20, 77, WALL + 18.5]], 1.45, 30, 18), {}, 0xffffff, free);
  kit.build(group);

  const clear: T.Object3D[] = [], water = falling(sea, phone);
  group.add(water.jet, water.curtain); clear.push(water.curtain);
  // Water stands in the tub right up to the rim.
  const brim = new T.Shape(Array.from({length: 80}, (_, i) => { const [u, v] = around(i / 80 * TAU); return new T.Vector2(u * tub.hw * 1.0, -v * tub.hd * 1.0); }));
  const pool = new T.Mesh(new T.ShapeGeometry(brim).rotateX(-Math.PI / 2).translate(tub.x, 57.1, tub.z), new T.MeshPhysicalMaterial({color: 0x3f8f92, roughness: .06}));
  group.add(pool);
  return {group, clear};
}

/** The curtain: a skin of water over the lip that tears into strands on its way down. */
function falling(sea: Sea, phone: boolean) {
  const wide = fall.hw * 2 + 4, across = phone ? 60 : 110, down = phone ? 40 : 72, g = new T.PlaneGeometry(1, 1, across, down), p = g.getAttribute('position'), uv = g.getAttribute('uv');
  for (let i = 0; i < p.count; i++) {
    const u = uv.getX(i), v = 1 - uv.getY(i), x = fall.x + (u - .5) * wide, out = lip(x);
    // Over the rim it follows the enamel, then it falls free and is drawn together a little.
    const t = v * 1.08, y = t < .08 ? 57.6 - 1.6 * (t / .08) ** 2 : mix(56, -.4, (t - .08) / 1.0), free = smooth(.06, .16, t);
    p.setXYZ(i, fall.x + (x - fall.x) * (1 - .07 * free * v), y, out - 2.6 * (1 - smooth(0, .08, t)) + .45 + free * .5 * v);
  }
  g.computeVertexNormals();
  const m = new T.MeshPhysicalMaterial({color: 0xffffff, roughness: .08, transparent: true, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor});
  patch(m, 'curtain', {...sea.uniforms, ...contact}, [
    ['common', noiseGlsl + 'varying vec3 vPlace;varying vec2 vRun;uniform float seaTime;'],
    ['begin_vertex', /* glsl */`vRun=vec2(position.x-${fall.x}.,1.-uv.y);
      transformed.z+=(noise2(vec2(position.x*.42,position.y*.16+seaTime*4.2))-.5)*.9*smoothstep(.1,.5,vRun.y);vPlace=transformed;`],
  ], [
    ['common', noiseGlsl + /* glsl */`varying vec3 vPlace;varying vec2 vRun;uniform float seaTime,carY;uniform vec4 car;
      // Threads that run down faster and faster.
      float threads(vec2 p,float t){float fast=sqrt(p.y*.92+.06);return noise2(vec2(p.x*1.55,fast*9.-t*5.4))*.55+noise2(vec2(p.x*4.3+3.,fast*17.-t*9.6))*.45;}`],
    ['=map_fragment', /* glsl */`
      float edge=smoothstep(${fall.hw + 1}.,${fall.hw - 5}.,abs(vRun.x)+3.*(noise2(vec2(vRun.x*.4,seaTime*.6))-.5));
      float sheet_=noise2(vec2(vRun.x*.30+seaTime*.10,vRun.y*1.2-seaTime*.7));
      float run=threads(vRun,seaTime);
      // Higher up it is whole; lower down holes open between the strands.
      float torn=smoothstep(.10,.95,vRun.y),body_=smoothstep(mix(-.3,.38,torn)+.25*(sheet_-.5),mix(.25,.60,torn),run);
      // Something that drives through parts it.
      vec2 off=vPlace.xz-car.xy;float roof=2.6+carY,gap=smoothstep(3.6,.8,abs(off.x)+max(0.,abs(off.y)-1.6)*1.4)*smoothstep(roof+2.,roof,vPlace.y);
      body_*=(1.-gap)*edge;
      float white=smoothstep(.56,.80,run)*mix(.25,1.,torn)+smoothstep(4.5,.0,vPlace.y)*.65*run;
      float cover=clamp(body_*(.13+.62*white),0.,.92);
      if(cover<.05)discard;
      diffuseColor=vec4(mix(vec3(.10,.24,.25),vec3(.74,.84,.84),white)*cover,cover);`],
    ['normal_fragment_maps', 'normal=normalize(normal+(viewMatrix*vec4((run-.5)*1.5,(sheet_-.5)*.5,0.,0.)).xyz);'],
    ['aomap_fragment', 'reflectedLight.directSpecular*=body_;reflectedLight.indirectSpecular*=body_;'],
    ['emissivemap_fragment', 'totalEmissiveRadiance+=vec3(.10,.22,.23)*cover*.30;'],
  ]);
  const curtain = new T.Mesh(g, m);
  curtain.renderOrder = 7; curtain.frustumCulled = false;
  const jet = new T.Mesh(new T.CylinderGeometry(1.0, .72, 20, 20, 1, true).translate(-20, 67, WALL + 18.6), new T.MeshPhysicalMaterial({color: 0xaed4d6, roughness: .1, emissive: 0x18383a}));
  return {curtain, jet};
}
