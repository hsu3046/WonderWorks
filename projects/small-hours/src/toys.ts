// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// What children and grown-ups left on the living room floor.
import * as T from 'three';
import {noiseGlsl, patch} from './glsl';
import {Kit, box, drawing, extrude, finish, lathe, matrix, tube, warp} from './kit';
import {BLOCK, baubles, blocks, gifts, globe, ground, wedge, yarn} from './living';
import {dice, noise, type Footing} from './place';

const TAU = Math.PI * 2, free = -Infinity, foot: Footing = {y: 0, matter: 'wood'};
const floor = (x: number, z: number) => ground(x, z, .01, foot).y;

export interface Toys { group: T.Group; live: (time: number) => void }
export function buildToys(phone: boolean): Toys {
  const group = new T.Group(), kit = new Kit(), random = dice(9);
  const wood = finish(new T.MeshStandardMaterial({vertexColors: true, roughness: .62}), {scale: .9, cloud: .16, speck: .08, rough: .15});

  // Building blocks with a picture on every side, worn at the edges --------------------------------
  const faces = drawing(1024, 256, (g, w, h) => {
    const paints = [['#b4392b', '#f0dfba'], ['#2f6a72', '#f0dfba'], ['#d79a34', '#5a2f18'], ['#55703a', '#f0dfba']], signs = ['A', '★', 'B', '3'];
    paints.forEach(([paint, ink], i) => {
      const x = i * h;
      g.fillStyle = '#d2a56c'; g.fillRect(x, 0, h, h); g.fillStyle = paint!; g.fillRect(x + 20, 20, h - 40, h - 40);
      g.strokeStyle = ink!; g.lineWidth = 7; g.strokeRect(x + 38, 38, h - 76, h - 76);
      g.fillStyle = ink!; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 132px Georgia, serif'; g.fillText(signs[i]!, x + h / 2, h / 2 + 8);
    });
    // Scratches down to the wood.
    g.strokeStyle = 'rgba(214,170,112,.5)';
    for (let i = 0; i < 150; i++) { const x = random() * w, y = random() * h, a = random() * TAU, l = 3 + random() * 16; g.lineWidth = .6 + random() * 1.8; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  });
  const printed = finish(new T.MeshStandardMaterial({map: faces, vertexColors: true, roughness: .52}), {scale: 1.4, cloud: .08, rough: .12});
  for (const [x, z, y, yaw, paint] of blocks) {
    const g = box(BLOCK, BLOCK, BLOCK, .26, 4), uv = g.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setX(i, (uv.getX(i) + paint) / 4);
    kit.add(printed, g, {x, y: floor(x, z) + y + BLOCK / 2, z, ry: -yaw}, 0xffffff, y ? free : floor(x, z));
  }
  // The wedge that serves as a jump.
  const side = new T.Shape([[-wedge.hw, 0], [wedge.hw, 0], [wedge.hw, wedge.top], [-wedge.hw, .06]].map(([x, y]) => new T.Vector2(x, y))), lie = floor(wedge.x, wedge.z - wedge.hd - 2);
  kit.add(wood, extrude(side, wedge.hd * 2, .07, 2, 1), {x: wedge.x, y: lie * .4, z: wedge.z - wedge.hd}, 0xb57f45, free);
  const tilt = Math.atan2(wedge.top - .06, wedge.hw * 2);
  for (const s of [-1, 0, 1]) kit.add(wood, box(Math.hypot(wedge.hw * 2, wedge.top) - .5, .05, s ? 1.1 : 2.6, .02, 1), {x: wedge.x, y: lie * .4 + wedge.top / 2 + .05, z: wedge.z + s * 2.75, rz: tilt}, s ? 0xb4392b : 0xe3c68e, free);

  // A ball of wool, wound in layers, with its end run out over the meadow ---------------------------
  const wool = finish(new T.MeshStandardMaterial({vertexColors: true, roughness: .98}), {scale: 3.2, speck: .22, bump: .12}), turns = phone ? 44 : 78, tilts = new T.Quaternion(), axis = new T.Vector3(), place = new T.Matrix4(), at = new T.Vector3(yarn.x, yarn.r + .1, yarn.z);
  kit.add(wool, new T.SphereGeometry(yarn.r * .93, 40, 26), {x: at.x, y: at.y, z: at.z}, 0x7e2436, free);
  for (let i = 0; i < turns; i++) {
    const layer = Math.floor(i / 13), a = layer * 1.9, off = ((i % 13) - 6) * .60, r = Math.sqrt(yarn.r ** 2 - off * off) * (.955 + .055 * (i / turns));
    axis.set(Math.cos(a) * Math.sin(1 + layer), Math.cos(1 + layer), Math.sin(a) * Math.sin(1 + layer)).normalize();
    tilts.setFromUnitVectors(new T.Vector3(0, 0, 1), axis);
    place.compose(at.clone().addScaledVector(axis, off), tilts, new T.Vector3(1, 1, 1));
    kit.add(wool, new T.TorusGeometry(r, .30, 7, phone ? 40 : 64), place, new T.Color(0xa8324a).multiplyScalar(.8 + .35 * random()), free);
  }
  const strand: [number, number, number][] = [];
  for (let i = 0; i <= 40; i++) { const t = i / 40, x = yarn.x - 3 - 26 * t, z = yarn.z - 3 + 11 * Math.sin(t * 5.2) * (.3 + t * .8) + 6 * t; strand.push([x, floor(x, z) + .3 + (t < .04 ? 1.2 : 0) + (x > -96 ? .75 : 0), z]); }
  kit.add(wool, tube(strand, .28, 160, 7), {}, 0xa8324a, free);

  // Glass balls that rolled away from the tree -----------------------------------------------------
  const mirror = new T.MeshPhysicalMaterial({vertexColors: true, metalness: 1, roughness: .07, clearcoat: 1, clearcoatRoughness: .03}), brass = new T.MeshStandardMaterial({vertexColors: true, metalness: .95, roughness: .28});
  baubles.forEach(([x, z, r, color], i) => {
    const root = matrix({x, y: r + floor(x, z), z, rz: .9 + i, ry: i * 2});
    kit.add(mirror, new T.SphereGeometry(r, 56, 36), root, color, free);
    kit.add(brass, lathe([[0, 0], [r * .23, 0], [r * .25, r * .06], [r * .22, r * .22], [0, r * .24]], 24), root.clone().multiply(matrix({y: r * .97})), 0xd9a648, free);
    kit.add(brass, new T.TorusGeometry(r * .13, r * .022, 8, 24), root.clone().multiply(matrix({y: r * 1.3})), 0xd9a648, free);
  });

  // Presents --------------------------------------------------------------------------------------
  const paper = new T.MeshPhysicalMaterial({vertexColors: true, roughness: .5, clearcoat: .25, clearcoatRoughness: .4});
  patch(paper, 'giftwrap', {}, [['common', 'varying vec2 vPrint;varying vec3 vSpot;'], ['begin_vertex', 'vPrint=uv;vSpot=transformed;']], [
    ['common', noiseGlsl + 'varying vec2 vPrint;varying vec3 vSpot;'],
    ['color_fragment', /* glsl */`{vec2 p=vPrint*vec2(1.,1.);vec2 c=fract(p*.5)-.5,id=floor(p*.5);float odd=mod(id.x+id.y,2.);
      float a=atan(c.y,c.x),l=length(c);float leaf=odd>.5?.13+.09*cos(a*5.):.10+.14*pow(abs(cos(a*3.)),3.);
      float ink=1.-smoothstep(leaf-.02,leaf+.02,l);diffuseColor.rgb=mix(diffuseColor.rgb,odd>.5?vec3(.80,.62,.33):vec3(.86,.80,.68),ink*.62);
      diffuseColor.rgb*=.92+.16*noise3(vSpot*.7);}`],
    ['normal_fragment_maps', `{vec3 s=vSpot*.55;float e=.05;vec3 g=vec3(noise3(s+vec3(e,0.,0.)),noise3(s+vec3(0.,e,0.)),noise3(s+vec3(0.,0.,e)))-noise3(s);normal=normalize(normal-(viewMatrix*vec4(g*1.3,0.)).xyz);}`],
  ]);
  const satin = new T.MeshPhysicalMaterial({vertexColors: true, roughness: .36, sheen: .6, sheenRoughness: .4, side: T.DoubleSide});
  for (const [x, z, hw, hd, h, yaw, color, tie] of gifts) {
    const root = matrix({x, z, ry: -yaw}), put = (m: T.Material, g: T.BufferGeometry, p: Parameters<typeof matrix>[0], c: number, shade = 0) => kit.add(m, g, root.clone().multiply(matrix(p)), c, shade);
    const g = box(hw * 2, h, hd * 2, .18, 2), p = g.getAttribute('position'), n = g.getAttribute('normal'), uv = g.getAttribute('uv');
    // The print keeps its size on every box.
    for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)); uv.setXY(i, ax > .6 ? p.getZ(i) : p.getX(i), ay > .6 ? p.getZ(i) : p.getY(i)); }
    put(paper, g, {y: h / 2}, color);
    put(satin, box(hw * 2 + .12, h + .12, 1.7, .06, 2), {y: h / 2}, tie); put(satin, box(1.7, h + .12, hd * 2 + .12, .06, 2), {y: h / 2}, tie);
    for (let i = 0; i < 6; i++) put(satin, loop(3.1 + .5 * (i % 2)), {y: h + .1, ry: i * TAU / 6 + .3, rz: .16 + .3 * (i % 2)}, tie, free);
    put(satin, new T.SphereGeometry(.72, 18, 12).scale(1, .75, 1), {y: h + .7}, tie, free);
  }

  // Picture books with a snow globe on top ----------------------------------------------------------
  const cloth = finish(new T.MeshStandardMaterial({vertexColors: true, roughness: .8}), {scale: 3, speck: .08, bump: .04}), pages = finish(new T.MeshStandardMaterial({vertexColors: true, roughness: .95}), {scale: .3});
  const stack = matrix({x: globe.x, z: globe.z, ry: -.3});
  [[0, 0x7d2f26, 21, 16, 0], [1.15, 0xc99a44, 20, 15.4, .07], [2.3, 0x2c5561, 20.6, 15, -.05]].forEach(([y, color, w, d, turn]) => {
    const root = stack.clone().multiply(matrix({y, ry: turn}));
    kit.add(cloth, box(w!, .16, d!, .06, 1), root.clone().multiply(matrix({y: .08})), color, 0); kit.add(cloth, box(w!, .16, d!, .06, 1), root.clone().multiply(matrix({y: 1.04})), color, free);
    kit.add(cloth, box(.3, 1.1, d!, .14, 3), root.clone().multiply(matrix({x: -w! / 2 + .08, y: .56})), color, free); kit.add(pages, box(w! - .7, .84, d! - .7, .04, 1), root.clone().multiply(matrix({x: .1, y: .56})), 0xe9dcc0, free);
  });
  const o = {x: globe.x, y: 3.46, z: globe.z}, R = 5.4, eye = o.y + 2.1 + R * .82;
  kit.add(finish(new T.MeshStandardMaterial({vertexColors: true, roughness: .35}), {scale: .8, cloud: .25}), lathe([[0, 0], [5, 0], [5.1, .5], [4.6, 1.1], [4.5, 1.8], [4.2, 2.3], [0, 2.3]], 56), o, 0x4a2816, free);
  kit.add(brass, new T.TorusGeometry(4.32, .16, 10, 64).rotateX(Math.PI / 2), {...o, y: o.y + 2.1}, 0xd9a648, free);
  const inside = finish(new T.MeshStandardMaterial({vertexColors: true, roughness: .9, emissive: 0x2a2f3c, emissiveIntensity: .5}), {scale: 4}), lampy = new T.MeshBasicMaterial({color: new T.Color(5, 2.6, .9)});
  kit.add(inside, warp(new T.SphereGeometry(R * .96, 40, 20, 0, TAU, 2.05, 1.1).scale(1, .9, 1), .12, .7), {...o, y: eye}, 0xeef1f4, free);
  kit.add(inside, new T.CylinderGeometry(R * .86, R * .8, .5, 40), {...o, y: eye - R * .47}, 0xeef1f4, free);
  const base = eye - R * .43;
  kit.add(inside, box(2.2, 1.7, 1.8, .06, 1), {x: o.x + .6, y: base + .85, z: o.z}, 0x9a4a30, free);
  for (const s of [-1, 1]) kit.add(inside, box(1.7, .18, 2.3, .06, 1), {x: o.x + .6 + s * .62, y: base + 2.1, z: o.z, rz: -s * .72}, 0xeef1f4, free);
  for (const [x, z] of [[-.55, .92], [.45, .92]] as const) kit.add(lampy, box(.4, .5, .06, .02, 1), {x: o.x + .7 + x * .9, y: base + .9, z: o.z + z}, 0xffffff, free);
  for (const z of [-.45, .45]) kit.add(lampy, box(.06, .5, .4, .02, 1), {x: o.x - .52, y: base + .9, z: o.z + z}, 0xffffff, free);
  for (const [x, z, s] of [[-1.9, .6, 1.2], [-1.2, -1.7, 1.5], [2.7, .9, .9], [2.4, -1.5, 1.2]] as const) for (let k = 0; k < 3; k++) kit.add(inside, new T.ConeGeometry((.85 - k * .2) * s, 1.05 * s, 12), {x: o.x + x, y: base + (.6 + k * .62) * s, z: o.z + z}, k > 1 ? 0xe8eef0 : 0x2f5a40, free);

  // Firewood in a willow basket --------------------------------------------------------------------
  const willow = new T.MeshStandardMaterial({vertexColors: true, roughness: .8});
  patch(willow, 'willow', {}, [['common', 'varying vec3 vSpot;'], ['begin_vertex', 'vSpot=transformed;']], [['common', noiseGlsl + 'varying vec3 vSpot;'],
    ['color_fragment', `float turn=atan(vSpot.z+68.,vSpot.x-54.)*${(26 / TAU).toFixed(4)};float row=vSpot.y/.72;float up=fract(row)-.5;float phase=mod(floor(row),2.)*.5;float over=cos((turn+phase)*6.28318);
      float weave=(1.-4.*up*up)*(.62+.38*over);diffuseColor.rgb*=.25+.95*weave*(.8+.4*noise2(vec2(turn*3.,floor(row))));`]]);
  kit.add(willow, lathe([[0, .2], [6.9, .2], [7.6, 3], [8.3, 9], [8.6, 14.4], [8.9, 15], [8.6, 15.6], [8.1, 15], [7.9, 9], [7.2, 3], [0, 1]], 72), {x: 54, z: -68}, 0xb98547, 0);
  const bark = finish(new T.MeshStandardMaterial({vertexColors: true, roughness: .95}), {scale: 1.3, cloud: .3, speck: .35, bump: .16}), sawn = finish(new T.MeshStandardMaterial({vertexColors: true, roughness: .85}), {scale: 1, cloud: .15});
  for (let i = 0; i < 8; i++) {
    const a = i * 2.4, l = i ? 4.4 : 0, r = 1.7 + .7 * random(), root = matrix({x: 54 + Math.cos(a) * l, y: 13, z: -68 + Math.sin(a) * l, rz: Math.cos(a) * -.16, rx: Math.sin(a) * .16});
    kit.add(bark, warp(new T.CylinderGeometry(r, r * 1.05, 19, 18, 8, true), .18, .5, i), root, 0x4a3524, free); kit.add(sawn, new T.CircleGeometry(r * .98, 18).rotateX(-Math.PI / 2), root.clone().multiply(matrix({y: 9.4})), 0xc49a62, free);
  }
  kit.build(group);

  // Clear glass, and the snow that never settles.
  const shell = new T.Mesh(new T.SphereGeometry(R, 56, 40, 0, TAU, 0, 2.25), new T.MeshPhysicalMaterial({color: 0xbfd0e6, roughness: .03, metalness: 0, transparent: true, opacity: .13, clearcoat: 1, clearcoatRoughness: .02, envMapIntensity: 2.6, depthWrite: false}));
  shell.position.set(o.x, eye, o.z); shell.renderOrder = 2;
  const time = {value: 0}, flakes = new T.InstancedBufferGeometry(), n = 170, seed = new Float32Array(n * 3);
  flakes.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); flakes.setIndex([0, 1, 2, 0, 2, 3]);
  for (let i = 0; i < n * 3; i++) seed[i] = random();
  flakes.setAttribute('seed', new T.InstancedBufferAttribute(seed, 3)); flakes.instanceCount = n;
  const snow = new T.Mesh(flakes, new T.ShaderMaterial({uniforms: {time}, transparent: true, depthWrite: false,
    vertexShader: `attribute vec3 seed;uniform float time;varying vec2 v;void main(){v=position.xy;float a=seed.x*6.283+time*(.12+.2*seed.z),h=1.-fract(seed.y+time*(.018+.03*seed.z)),y=(h*1.35-.45)*${R.toFixed(1)};
      float r=sqrt(max(0.,${(R * R * .82).toFixed(2)}-y*y))*sqrt(seed.z);vec4 p=modelViewMatrix*vec4(cos(a)*r,y,sin(a)*r,1.);p.xy+=position.xy*(.045+.05*seed.x);gl_Position=projectionMatrix*p;}`,
    fragmentShader: 'varying vec2 v;void main(){float a=1.-smoothstep(.4,1.,length(v));gl_FragColor=vec4(vec3(.85,.92,1.),a*.8);}'}));
  snow.position.set(o.x, eye, o.z); snow.frustumCulled = false; snow.renderOrder = 1;
  const inner = new T.PointLight(0xffb870, 9, 14, 1.4);
  inner.position.set(o.x - 1.4, base + 1.6, o.z + 1.8);
  group.add(shell, snow, inner);
  return {group, live(now) { time.value = now; }};
}

/** One loop of a bow, a ribbon that goes out and comes back. */
function loop(l: number) {
  const position: number[] = [], index: number[] = [], steps = 22;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, a = t * TAU, x = l * (.5 - .5 * Math.cos(a)) * .98, y = .95 * Math.sin(a) * (.35 + .65 * Math.sin(t * Math.PI)) + .5 + .55 * Math.sin(t * Math.PI), w = .72 * (.35 + .65 * Math.sin(t * Math.PI) ** .6) + .05 * noise(i, l);
    position.push(x, y, -w, x, y, w);
    if (i) { const k = i * 2; index.push(k - 2, k - 1, k, k - 1, k + 1, k); }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(position, 3)); g.setIndex(index); g.computeVertexNormals();
  return g;
}
