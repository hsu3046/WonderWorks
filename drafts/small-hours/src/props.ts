// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// What somebody left out on the counter late in the evening. Places come from layout.ts.
import * as T from 'three';
import {Kit, box, cookie, drawing, extrude, finish, lathe, matrix, tube, warp, type Place} from './kit';
import {board, clamp, cubes, cuts, dice, dough, doughEdge, fbm, gate, house, music, noise, pin, ramp, spoon, starEdge, stars, towel, towelFold, type Point} from './layout';
import {contact, contactGlsl, noiseGlsl, patch} from './glsl';
import walnutUrl from './assets/walnut.webp';

const TAU = Math.PI * 2, X = new T.Vector3(1, 0, 0);
const at = (o: {x: number; z: number; yaw: number}, inner: Place = {}, y = 0) => matrix({x: o.x, y, z: o.z, ry: -o.yaw}).multiply(matrix(inner));

export interface Props { group: T.Group; stars: T.Group[]; box: {lid: T.Object3D; drum: T.Object3D; dancer: T.Object3D; glow: T.PointLight}; clear: T.Object3D[] }

export function buildProps(loader: T.TextureLoader): Props {
  const group = new T.Group(), kit = new Kit(), random = dice(41);
  const std = (o: T.MeshStandardMaterialParameters) => new T.MeshStandardMaterial({vertexColors: true, ...o});
  const phys = (o: T.MeshPhysicalMaterialParameters) => new T.MeshPhysicalMaterial({vertexColors: true, ...o});
  const crumb = finish(std({roughness: .88}), {scale: 1.5, bump: .20, speck: .30, cloud: .18});
  const chip = std({roughness: .38});
  const glaze = finish(phys({roughness: .34, clearcoat: .75, clearcoatRoughness: .14}), {scale: .5, cloud: .06, speck: .05, rough: .05});
  const clay = finish(std({roughness: .9}), {scale: 1.2, bump: .06, speck: .10, cloud: .18});
  const tin = finish(std({metalness: 1, roughness: .30}), {scale: .5, cloud: .05, rough: .09});
  const enamel = finish(phys({roughness: .38, clearcoat: .6, clearcoatRoughness: .2}), {scale: .4, cloud: .08, rough: .1});
  const icing = finish(std({roughness: .62}), {scale: 2.4, bump: .05, speck: .03, cloud: .03});
  const egg = finish(std({roughness: .56}), {scale: 1.2, bump: .012, speck: .07, cloud: .07});
  const wood = finish(std({roughness: .55}), {scale: .7, cloud: .16, speck: .05});
  woodGrain(wood, loader);
  const glow = (color: number, power: number) => new T.MeshStandardMaterial({color: 0x1a0d05, emissive: color, emissiveIntensity: power, roughness: .4});
  const windowLight = glow(0xff9636, 3.2);
  const lie = (x: number, z: number, y = 0, ry = 0) => matrix({x, y, z, ry});

  // Biscuits at the dark end ---------------------------------------------------
  for (let i = 0; i < 5; i++) cookie(kit, crumb, chip, 3.9 - .25 * random(), 1.3, lie(-111 + .4 * (random() - .5), -33 + .4 * (random() - .5), i * 1.28, random() * 6), random, i * 1.28 - 1);
  cookie(kit, crumb, chip, 3.6, 1.3, lie(-117, -37.5), random, 0);
  cookie(kit, crumb, chip, 3.7, 1.25, lie(-117.5, 33.5, 0, 2), random, 0);
  const jar = new T.Group();
  for (let i = 0; i < 17; i++) {
    const a = i * 2.2, l = 3.7 * Math.sqrt(random());
    cookie(kit, crumb, chip, 3.5, 1.2, matrix({x: -130 + Math.cos(a) * l, y: 1 + i * .72, z: -29 + Math.sin(a) * l, ry: a, rx: .5 * (random() - .5), rz: .55 * (random() - .5)}), random, 0);
  }
  const clear = new T.MeshPhysicalMaterial({color: 0xdfeee8, roughness: .05, transparent: true, opacity: .16, clearcoat: 1, clearcoatRoughness: .04, side: T.DoubleSide, depthWrite: false, specularIntensity: 1});
  const jarGlass = new T.Mesh(lathe([[0, .3], [7.6, .3], [8.3, 1], [8.4, 3], [8.4, 14.5], [7.8, 16], [7.2, 16.6], [7.2, 17.4]], 64), clear);
  jarGlass.position.set(-130, 0, -29);
  jar.add(jarGlass);
  group.add(jar);
  kit.add(tin, lathe([[0, 19.6], [.9, 19.5], [1.2, 18.9], [.7, 18.4], [6.8, 18.2], [7.6, 17.9], [7.7, 16.7], [7.4, 16.6]], 56), {x: -130, z: -29}, 0xc9a06a, 0);
  // A biscuit tin printed with a night sky.
  const print = drawing(1024, 512, (g, w, h) => {
    const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#16304a'); sky.addColorStop(1, '#2b5a6b');
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    const r = dice(9);
    for (let i = 0; i < 130; i++) { g.fillStyle = `rgba(247,226,170,${.4 + .6 * r()})`; g.beginPath(); g.arc(r() * w, r() * h * .8, 1 + 3 * r() ** 3, 0, TAU); g.fill(); }
    for (let k = 0; k < 4; k++) {
      const x = (k + .5) * w / 4;
      g.fillStyle = '#f3dca0'; g.beginPath(); g.arc(x + 52, 120, 40, 0, TAU); g.fill();
      g.fillStyle = '#1c3a53'; g.beginPath(); g.arc(x + 68, 110, 36, 0, TAU); g.fill();
      for (let i = 0; i < 4; i++) { const bx = x - 105 + i * 54, bh = 70 + 52 * r(); g.fillStyle = i % 2 ? '#9c3b2b' : '#e4cfa0'; g.fillRect(bx, h - 40 - bh, 48, bh); g.beginPath(); g.moveTo(bx - 5, h - 40 - bh); g.lineTo(bx + 24, h - 78 - bh); g.lineTo(bx + 53, h - 40 - bh); g.fill(); g.fillStyle = '#f7c75e'; g.fillRect(bx + 10, h - 24 - bh, 10, 14); g.fillRect(bx + 28, h - 24 - bh, 10, 14); }
    }
    g.fillStyle = '#d2a14c'; g.fillRect(0, 0, w, 14); g.fillRect(0, h - 40, w, 40);
  });
  const printed = phys({map: print, roughness: .36, metalness: .25, clearcoat: .5, clearcoatRoughness: .2, vertexColors: true});
  kit.add(printed, wrapped(16.4, 9.4, 12, .9), matrix({x: -137, y: 4.7, z: 29, ry: -.22}), 0xffffff, 0);
  kit.add(tin, box(17, 1.9, 12.6, 1), matrix({x: -137, y: 10.35, z: 29, ry: -.22}), 0x9c7638, 0);

  // Baking ---------------------------------------------------------------------
  sack(kit, std({map: sackPrint(), roughness: .93, side: T.DoubleSide, vertexColors: true}), group);
  for (const [x, z, a] of [[-91, -33.5, .3], [-86.2, -36.6, 1.4], [-95.8, -28.6, 2.6]] as const) {
    const g = new T.SphereGeometry(1, 40, 28), p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) { const u = p.getY(i); p.setXYZ(i, p.getX(i) * (2.15 - .28 * u), u * 2.85, p.getZ(i) * (2.15 - .28 * u)); }
    g.computeVertexNormals();
    kit.add(egg, g, {x, y: 2.05, z, rz: Math.PI / 2, ry: a}, a > 2 ? 0xe9d6bd : 0xc98f63, 0);
  }
  // A cutter in the shape of a house, standing open like a gate.
  const outer: [number, number][] = [[-4.55, 0], [4.55, 0], [4.55, 5.6], [5.3, 5.6], [0, 9.6], [-5.3, 5.6], [-4.55, 5.6]];
  for (let i = 0; i < outer.length; i++) {
    const a = outer[i]!, b = outer[(i + 1) % outer.length]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]), low = i === 0;
    kit.add(tin, new T.BoxGeometry(2.6, .07, l + .05), at(gate, {z: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 + (low ? .04 : 0), rx: -Math.atan2(b[1] - a[1], b[0] - a[0])}), 0xf2cfa8, 0);
    kit.add(tin, new T.CylinderGeometry(.09, .09, l, 8), at(gate, {x: 1.3, z: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 + (low ? .04 : 0), rx: Math.PI / 2 - Math.atan2(b[1] - a[1], b[0] - a[0])}), 0xf2cfa8, 0);
  }
  // Mixing bowl with a whisk.
  const bowl = lathe([[0, .5], [5.2, .5], [5.4, 0], [6.3, 0], [6.5, .7], [9.2, 3.6], [10.9, 7.4], [11.4, 11], [11.7, 11.6], [11.5, 12], [11.1, 11.8], [10.5, 7.4], [8.7, 3.9], [5.8, 1.7], [0, 1.2]], 88);
  kit.add(glaze, bowl, {x: -24.5, z: -31}, 0xe9dcc0, 0);
  for (const [y, r] of [[8.1, 11.08], [8.8, 11.18], [6.4, 10.56]] as const) kit.add(glaze, new T.TorusGeometry(r, .12, 8, 96), {x: -24.5, y, z: -31, rx: Math.PI / 2}, 0x2f6272, 0);
  const batter = new T.CircleGeometry(10.3, 64, 0, TAU).rotateX(-Math.PI / 2);
  kit.add(glaze, batter, {x: -24.5, y: 7.2, z: -31}, 0xe2c184, 0);
  const whisk = matrix({x: -24, y: 8, z: -31, rz: -.95, ry: 2.5});
  for (let i = 0; i < 6; i++) kit.add(tin, tube([[0, 7, 0], [1.6, 4, 0], [2.0, 1, 0], [0, -1.4, 0], [-2.0, 1, 0], [-1.6, 4, 0], [0, 7, 0]], .07, 40, 6), whisk.clone().multiply(matrix({ry: i * Math.PI / 6})), 0xffffff, 0);
  kit.add(tin, lathe([[0, 6.6], [.7, 6.7], [.75, 9], [.6, 14], [.8, 18], [.5, 18.8], [0, 18.9]], 20), whisk, 0xffffff, 0);
  // Rolling pin.
  kit.add(wood, lathe([[0, -pin.body], [2.35, -pin.body], [2.62, -pin.body + .5], [2.7, -pin.body + 1.5], [2.7, pin.body - 1.5], [2.62, pin.body - .5], [2.35, pin.body], [0, pin.body]], 56), at(pin, {y: 2.7, rz: Math.PI / 2}), 0xe0b27c, 0);
  for (const s of [-1, 1]) kit.add(wood, lathe([[.55, pin.body - .1], [.55, pin.body + .7], [.95, pin.body + 1.2], [1.15, pin.body + 2.8], [1.1, pin.body + 5], [.8, pin.body + 6.6], [0, pin.reach]], 28), at(pin, {y: 2.7, rz: s * -Math.PI / 2}), 0xb5562f, 0);
  sheet(kit, finish(std({roughness: .8}), {scale: 1.6, bump: .05, speck: .06, cloud: .07}), random);
  // A few dropped stars of dough on their way to the tray.
  for (const [x, z, a] of [[-97, 32, .4], [-103, 25, 1.7], [-22, 31, .9]] as const) kit.add(crumb, starShape(2.5, .42, .13), {x, y: 0, z, rx: -Math.PI / 2, ry: 0, rz: a}, 0xd9b27a, 0);

  // Coffee ---------------------------------------------------------------------
  const mug = {x: -3.5, z: -26.5, yaw: .62};
  const lying = at(mug, {y: 4.42, rz: -Math.PI / 2, s: [1, 1, 1]}).multiply(matrix({ry: 2.45}));
  kit.add(glaze, lathe([[0, -4.6], [3.5, -4.6], [3.7, -4.9], [4.1, -4.7], [4.35, -3.8], [4.4, 3.6], [4.45, 4.6], [4.3, 4.85], [4.1, 4.6], [4.03, 3.6], [3.95, -3.6], [3.4, -4.2], [0, -4.3]], 72), lying, 0x2b6470, 0);
  kit.add(glaze, tube([[4.2, 2.8, 0], [6.0, 3.0, 0], [7.3, 1.6, 0], [7.3, -1, 0], [6.0, -2.7, 0], [4.2, -2.9, 0]], .56, 40, 14), lying, 0x2b6470, 0);
  kit.add(glaze, lathe([[4.02, 3.7], [4.0, 3.3], [3.96, -3.4], [3.3, -4.1], [0, -4.2]], 48).scale(.995, 1, .995), lying, 0x3a1c0c, 0);
  mokaPot(kit, tin, enamel);
  const sugar = finish(std({roughness: .75}), {scale: 1.9, bump: .035, speck: .10, cloud: .03});
  for (const [x, z, y, yaw] of cubes) kit.add(sugar, box(1.5, 1.5, 1.5, .1, 2), {x, y: y + .75, z, ry: -yaw}, x > 0 && x < 30 && z < 10 ? 0xc79c70 : 0xf4eee2, y - 1);
  sugarBowl(kit, glaze);
  // A teaspoon.
  const handle = new T.Shape(); handle.moveTo(-6.2, -.42); handle.quadraticCurveTo(0, -.16, 5.8, -.22); handle.lineTo(5.8, .22); handle.quadraticCurveTo(0, .16, -6.2, .42); handle.absarc(-6.2, 0, .42, Math.PI / 2, Math.PI * 1.5);
  kit.add(tin, extrude(handle, .16, .06, 2, 20), at(spoon, {y: .30, rx: -Math.PI / 2}), 0xffffff, -2);
  const scoop = new T.SphereGeometry(1, 40, 20, 0, TAU, Math.PI / 2, Math.PI / 2);
  kit.add(tin, scoop, at(spoon, {x: 7.6, y: .50, s: [2.35, .46, 1.65]}), 0xffffff, -2);
  kit.add(tin, new T.RingGeometry(.93, 1.0, 48).rotateX(-Math.PI / 2), at(spoon, {x: 7.6, y: .505, s: [2.35, 1, 1.65]}), 0xffffff, -2);
  const inside = scoop.clone(); inside.scale(.95, .9, .95); inside.index!.array.reverse(); inside.computeVertexNormals();
  kit.add(tin, inside, at(spoon, {x: 7.6, y: .50, s: [2.35, .46, 1.65]}), 0xcfcac0, -2);

  // The village on the board ------------------------------------------------------
  const plank = std({roughness: .5, vertexColors: true});
  woodGrain(plank, loader, true);
  kit.add(plank, box(board.hw * 2, board.top, board.hd * 2, .35, 4), {x: board.x, y: board.top / 2, z: board.z}, 0xffffff, -1);
  kit.add(tin, new T.TorusGeometry(1.5, .16, 10, 40), {x: board.x + board.hw - 3.4, y: board.top + .02, z: board.z + board.hd - 3.2, rx: Math.PI / 2}, 0xc99a5c, 0);
  kit.add(chip, new T.CircleGeometry(1.42, 36).rotateX(-Math.PI / 2), {x: board.x + board.hw - 3.4, y: board.top + .025, z: board.z + board.hd - 3.2}, 0x160c06, -9);
  // A wafer leads up to it.
  const slope = Math.atan2(board.top + .12, ramp.hw * 2 - .6), length = Math.hypot(ramp.hw * 2 - .6, board.top + .12);
  const leaning = matrix({x: ramp.x - ramp.hw, z: ramp.z, rz: slope});
  kit.add(crumb, box(length + .7, .36, ramp.hd * 2, .07, 2), leaning.clone().multiply(matrix({x: length / 2, y: -.20})), 0xd9984a, 0);
  for (let i = 0; i <= 14; i++) kit.add(crumb, box(.16, .12, ramp.hd * 2, .04, 1), leaning.clone().multiply(matrix({x: .5 + i * (length - .7) / 14, y: -.04})), 0xe2a858, 0);
  for (let i = 0; i <= 5; i++) kit.add(crumb, box(length + .5, .12, .16, .04, 1), leaning.clone().multiply(matrix({x: length / 2, y: -.04, z: -ramp.hd + .2 + i * (ramp.hd * 2 - .4) / 5})), 0xe2a858, 0);
  gingerbread(kit, crumb, icing, chip, windowLight, random);
  // Icing sugar, sifted over the board.
  group.add(sifted());

  // The window end ---------------------------------------------------------------
  kit.add(clay, lathe([[0, 0], [4.7, 0], [6.3, 10.2], [6.9, 10.2], [7.0, 12], [6.3, 12.1], [6.1, 11], [0, 10.8]], 56), {x: 131, z: -30}, 0xb4603a, 0);
  kit.add(clay, warp(new T.SphereGeometry(6, 28, 10, 0, TAU, 0, 1.6).scale(1, .16, 1), .3, 1.4), {x: 131, y: 10.7, z: -30}, 0x2a1b12, 5);
  basil(group, random);
  books(kit, std({roughness: .8, vertexColors: true}));
  const musicBox = buildMusicBox(kit, group, wood, tin, loader);
  group.add(cloth());
  kit.build(group);
  const candies = buildStars(group, stars);
  return {group, stars: candies, box: musicBox, clear: [jarGlass]};
}

/** Real grain, laid on by position, so that no part needs unwrapping. */
function woodGrain(material: T.MeshStandardMaterial, loader: T.TextureLoader, dark = false) {
  const map = loader.load(walnutUrl);
  map.wrapS = map.wrapT = T.RepeatWrapping; map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
  const grain = {walnut: {value: map}};
  patch(material, 'grain' + dark, grain, [['common', 'varying vec3 vSpot;'], ['begin_vertex', 'vSpot=(modelMatrix*vec4(transformed,1.)).xyz;']], [
    ['common', noiseGlsl + 'varying vec3 vSpot;uniform sampler2D walnut;'],
    ['color_fragment', dark ? /* glsl */`
      vec3 face=abs(normalize(cross(dFdx(vSpot),dFdy(vSpot))));
      vec2 uv=face.y>.6?vSpot.xz:face.z>.6?vSpot.xy+vec2(0.,40.):vSpot.zy+20.;
      vec3 grain=texture2D(walnut,uv/31.).rgb;
      diffuseColor.rgb*=pow(grain,vec3(.86))*1.75;` : /* glsl */`
      float rings=noise3(vSpot*vec3(.16,3.2,3.2)+noise3(vSpot*.35)*2.);
      float fibre=noise3(vSpot*vec3(.8,17.,17.));
      diffuseColor.rgb*=mix(.74,1.12,rings)*mix(.90,1.05,fibre);`],
    ['roughnessmap_fragment', 'roughnessFactor*=mix(.8,1.2,noise3(vSpot*vec3(.5,6.,6.)));'],
  ]);
}

/** A rounded box whose picture runs round its sides. */
function wrapped(w: number, h: number, d: number, r: number) {
  const solid = box(w, h, d, r, 4), g = solid.index ? solid.toNonIndexed() : solid, p = g.getAttribute('position'), uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i += 3) {
    const angles = [0, 1, 2].map(k => Math.atan2(p.getZ(i + k) / d, p.getX(i + k) / w) / TAU + .5);
    const wrap = Math.max(...angles) - Math.min(...angles) > .5;
    for (let k = 0; k < 3; k++) { uv[(i + k) * 2] = angles[k]! + (wrap && angles[k]! < .5 ? 1 : 0); uv[(i + k) * 2 + 1] = p.getY(i + k) / h + .5; }
  }
  g.setAttribute('uv', new T.BufferAttribute(uv, 2));
  return g;
}

function starShape(r: number, h: number, bevel: number) {
  const shape = new T.Shape();
  for (let i = 0; i < 60; i++) { const a = i / 60 * TAU, l = starEdge(a, r); if (i) shape.lineTo(Math.cos(a) * l, Math.sin(a) * l); else shape.moveTo(l, 0); }
  shape.closePath();
  return extrude(shape, h, bevel, 3, 1);
}

function sackPrint() {
  return drawing(1024, 1024, (g, w, h) => {
    g.fillStyle = '#d9c39a'; g.fillRect(0, 0, w, h);
    const r = dice(3);
    for (let i = 0; i < 9000; i++) { g.fillStyle = r() > .5 ? 'rgba(120,90,50,.09)' : 'rgba(255,245,220,.10)'; g.fillRect(r() * w, r() * h, 1 + r() * 14, 1); }
    g.fillStyle = '#2f5d66'; g.fillRect(0, h * .16, w, h * .05); g.fillRect(0, h * .80, w, h * .03);
    g.strokeStyle = '#2f5d66'; g.lineWidth = 9; g.beginPath(); g.ellipse(w / 2, h * .5, w * .34, h * .22, 0, 0, TAU); g.stroke();
    g.textAlign = 'center'; g.fillStyle = '#a63a26'; g.font = 'bold 172px Georgia, serif'; g.fillText('FLOUR', w / 2, h * .535);
    g.fillStyle = '#2f5d66'; g.font = 'italic 62px Georgia, serif'; g.fillText('for small hours', w / 2, h * .62); g.font = '54px Georgia, serif'; g.fillText('1 kg', w / 2, h * .42);
  });
}
/** A paper sack that has toppled, with its mouth towards the heap. */
function sack(kit: Kit, paper: T.Material, group: T.Group) {
  const nu = 60, nv = 72, g = new T.BufferGeometry(), position: number[] = [], uv: number[] = [], index: number[] = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const v = j / nv, a = i / nu * TAU, end = Math.min(1, (1 - v) * 7) ** .5;
    // Across it is a flattened, slumped square. The mouth hangs open and crumples.
    const open = Math.max(0, (v - .70) / .30), n = 2 / 3.4, c = Math.cos(a), s = Math.sin(a);
    const wide = 7.4 * (1 - .06 * open), high = 5.0 * (1 - .34 * open);
    let y = high * Math.sign(s) * Math.abs(s) ** n, x = wide * Math.sign(c) * Math.abs(c) ** n;
    const fold = 1 + (.05 + .17 * open) * Math.sin(a * 6 + v * 5) * (.4 + .6 * noise(a * 2, v * 6)) + .10 * (fbm(Math.cos(a) * 2.4 + 5, v * 5 + Math.sin(a) * 2, 3) - .5);
    x *= fold; y *= fold;
    const bottom = j < 5 ? (j / 5) ** .35 : 1;
    x *= bottom; y *= bottom;
    void end;
    position.push(x, Math.max(-high + .1, y) + high, -9 + v * 18.5 + .5 * Math.sin(a * 3) * open);
    uv.push(1 - i / nu * 2 % 1, v);
    if (i && j) { const k = j * (nu + 1) + i; index.push(k - nu - 2, k, k - 1, k - nu - 2, k - nu - 1, k); }
  }
  g.setAttribute('position', new T.Float32BufferAttribute(position, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(index); g.computeVertexNormals();
  const place = matrix({x: -61, y: .1, z: -36.5, ry: -.1});
  kit.add(paper, g, place, 0xffffff, 0);
  // Flour still fills its lower half.
  const inside = new T.Mesh(warp(new T.PlaneGeometry(12.6, 13, 24, 24).rotateX(-Math.PI / 2 + .20), .5, .6), new T.MeshStandardMaterial({color: 0xdcd1bd, roughness: 1}));
  inside.applyMatrix4(place.clone().multiply(matrix({y: 3.0, z: 4.6})));
  inside.receiveShadow = true;
  group.add(inside);
}

function sheet(kit: Kit, material: T.Material, random: () => number) {
  const shape = new T.Shape(), n = 120;
  for (let i = 0; i < n; i++) { const a = i / n * TAU, l = doughEdge(a) - .08; if (i) shape.lineTo(Math.cos(a) * l, -Math.sin(a) * l); else shape.moveTo(Math.cos(a) * l, -Math.sin(a) * l); }
  for (const c of cuts) {
    const hole = new T.Path();
    for (let i = 0; i <= 50; i++) { const a = -i / 50 * TAU, l = c.kind === 'round' ? c.r : starEdge(a, c.r), x = c.x - dough.x + Math.cos(a) * l, z = c.z - dough.z + Math.sin(a) * l; if (i) hole.lineTo(x, -z); else hole.moveTo(x, -z); }
    shape.holes.push(hole);
  }
  kit.add(material, extrude(shape, dough.top, .13, 3, 1), {x: dough.x, z: dough.z, rx: -Math.PI / 2}, 0xe3bd80, -1.2);
  void random;
}

function mokaPot(kit: Kit, tin: T.Material, enamel: T.Material) {
  const o = {x: 35, z: -33};
  const facet = (points: readonly (readonly [number, number])[], tone: number) => { const g = lathe(points, 8).toNonIndexed(); g.computeVertexNormals(); kit.add(tin, g, {...o, ry: .3}, tone, 0); };
  facet([[0, 0], [5.4, 0], [5.6, .5], [4.6, 7.2], [4.4, 7.4]], 0xdad7cf);
  kit.add(tin, lathe([[4.5, 7.3], [4.8, 7.5], [4.8, 8.7], [4.4, 8.9]], 48), o, 0xbdb9b0, 0);
  facet([[4.2, 8.8], [4.3, 9.0], [5.5, 16.4], [5.5, 16.7]], 0xdad7cf);
  facet([[5.6, 16.6], [5.6, 16.9], [3.0, 18.2], [0, 18.6]], 0xc9c5bc);
  kit.add(enamel, lathe([[0, 18.4], [.5, 18.5], [.55, 19.2], [.95, 19.8], [.9, 20.5], [0, 20.9]], 20), o, 0x1c1614, 0);
  kit.add(enamel, tube([[o.x + 5.0, 16.1, o.z + 1.5], [o.x + 8.2, 16.2, o.z + 2.4], [o.x + 9.2, 14.8, o.z + 2.7], [o.x + 8.7, 9.6, o.z + 2.6]], .72, 40, 12), {}, 0x1c1614, 0);
  const spout = new T.ConeGeometry(1.5, 3.4, 4, 1, true).toNonIndexed(); spout.computeVertexNormals();
  kit.add(tin, spout, {x: o.x - 5.4, y: 15.1, z: o.z - 1.7, rz: Math.PI - .5, ry: .3}, 0xdad7cf, 0);
  kit.add(tin, lathe([[0, .5], [.5, .4], [.6, 0]], 14), matrix({x: o.x - 2.6, y: 4.0, z: o.z + 4.5, rx: Math.PI / 2 - .15, ry: -.52}), 0xc99a4c, 0);
}

function sugarBowl(kit: Kit, glaze: T.Material) {
  // It stands behind the cubes that fell from it.
  const o = {x: 60, z: -39.5};
  kit.add(glaze, lathe([[0, .4], [2.2, .4], [2.5, 0], [3.0, .1], [4.4, 2.2], [4.6, 4.4], [4.0, 6.2], [4.1, 6.7], [3.8, 6.8], [3.6, 6.2], [0, 5.6]], 56), o, 0xe9dcc0, 0);
  kit.add(glaze, new T.TorusGeometry(4.55, .1, 8, 64), {...o, y: 3.4, rx: Math.PI / 2}, 0xb0402c, 0);
}

function gingerbread(kit: Kit, crumb: T.Material, icing: T.Material, chip: T.Material, light: T.Material, random: () => number) {
  const w = 4.6, d = 4, h = 5.6, peak = 10.6, top = board.top, put = (p: Place) => at(house, p, top), brown = 0xb9804a;
  // Walls with their windows cut out.
  const hole = (x: number, y: number, a: number, b: number) => { const p = new T.Path(); p.moveTo(x - a, y - b); p.lineTo(x - a, y + b); p.absarc(x, y + b, a, Math.PI, 0, true); p.lineTo(x + a, y - b); p.closePath(); return p; };
  const long = new T.Shape(); long.moveTo(-w, 0); long.lineTo(w, 0); long.lineTo(w, h); long.lineTo(-w, h); long.closePath();
  long.holes.push(hole(-2.4, 3, .85, .7), hole(2.4, 3, .85, .7));
  const gable = new T.Shape(); gable.moveTo(-d, 0); gable.lineTo(d, 0); gable.lineTo(d, h); gable.lineTo(0, peak); gable.lineTo(-d, h); gable.closePath();
  gable.holes.push(hole(0, 1.95, 1.25, 1.55), hole(0, 6.6, .75, .4));
  for (const s of [-1, 1]) {
    kit.add(crumb, extrude(long, .55, .1), put({z: s * d - (s > 0 ? .55 : 0)}), brown, top - 1);
    kit.add(crumb, extrude(gable, .55, .1), put({x: s * w - (s > 0 ? 0 : -.55), ry: -Math.PI / 2}), brown, top - 1);
  }
  kit.add(light, new T.BoxGeometry(w * 2 - 1.5, h - .4, d * 2 - 1.5), put({y: h / 2}), 0xffffff, -99);
  kit.add(light, new T.BoxGeometry(w * 2 - 1.5, 1.6, 1.9), put({y: 6.9}), 0xffffff, -99);
  const slant = Math.atan2(peak - h, d), run = Math.hypot(peak - h, d) + 1.5;
  for (const s of [-1, 1]) {
    const roof = put({y: peak + .25, rx: s * slant});
    kit.add(crumb, box(w * 2 + 2.4, .55, run, .18), roof.clone().multiply(matrix({z: s * run / 2})), 0xa5693a, top - 1);
    // Icing lies on it like snow and hangs over the edge.
    kit.add(icing, warp(new T.PlaneGeometry(w * 2 + 2.3, run - .1, 40, 24).rotateX(-Math.PI / 2), .10, 1.1), roof.clone().multiply(matrix({z: s * (run / 2 - .05), y: .36})), 0xf6f1e8, -9);
    for (let i = 0; i < 24; i++) {
      const x = -w - 1.05 + i * (w * 2 + 2.1) / 23, l = .30 + .75 * random();
      kit.add(icing, new T.SphereGeometry(.27, 10, 8).scale(1, l / .4, .8), roof.clone().multiply(matrix({x, y: .12 - l * .2, z: s * run, rx: -s * slant})), 0xf6f1e8, -9);
    }
    for (let row = 0; row < 3; row++) for (let i = 0; i < 6; i++) kit.add(chip, new T.SphereGeometry(.42, 14, 8).scale(1, .55, 1), roof.clone().multiply(matrix({x: -4.2 + i * 1.68 + (row % 2) * .5, y: .45, z: s * (1.4 + row * 1.9)})), [0xb52a20, 0x2f7a52, 0xe0a83a][(i + row) % 3]!, -9);
  }
  kit.add(icing, tube([[-w - 1.2, peak + .62, 0], [0, peak + .55, 0], [w + 1.2, peak + .62, 0]], .42, 20, 10), put({}), 0xf6f1e8, -9);
  // Piped lines.
  const line = (points: [number, number, number][], place: Place) => kit.add(icing, tube(points, .13, points.length * 8, 7), put(place), 0xf6f1e8, -9);
  for (const s of [-1, 1]) {
    const face = {x: s * (w + .08), ry: -Math.PI / 2};
    line([[-1.5, 0, 0], [-1.45, 3.2, 0], [-.9, 4.35, 0], [0, 4.75, 0], [.9, 4.35, 0], [1.45, 3.2, 0], [1.5, 0, 0]], face);
    line([[-d, 0, 0], [-d, h, 0]], face); line([[d, 0, 0], [d, h, 0]], face);
    line([[-.95, 6.2, 0], [0, 7.95, 0], [.95, 6.2, 0], [0, 5.95, 0], [-.95, 6.2, 0]], face);
    for (const x of [-2.4, 2.4]) line([[x - 1, 2.2, 0], [x - .95, 3.9, 0], [x, 4.75, 0], [x + .95, 3.9, 0], [x + 1, 2.2, 0], [x, 2.1, 0], [x - 1, 2.2, 0]], {z: s * (d + .08)});
  }
  kit.add(crumb, box(1.7, 3.6, 1.7, .15), put({x: 2.2, y: peak - .2, z: -1.7}), 0xa5693a, -9);
  kit.add(icing, warp(new T.SphereGeometry(1.15, 20, 12).scale(1, .45, 1), .1, 2), put({x: 2.2, y: peak + 1.75, z: -1.7}), 0xf6f1e8, -9);
  // Two firs of stacked stars.
  for (const [x, z, size, floors] of [[87, -38.2, 2.5, 7], [110.4, -22.2, 2.1, 6]] as const) for (let i = 0; i < floors; i++) {
    const r = size * (1 - i / (floors + .6)), y = top + i * 1.1;
    kit.add(crumb, starShape(r + .3, .8, .2), {x, y, z, rx: -Math.PI / 2, rz: i * .63}, 0xb07a48, top - 1);
    kit.add(icing, starShape(r, .36, .16), {x, y: y + .66, z, rx: -Math.PI / 2, rz: i * .63 + .1}, 0xf6f1e8, -9);
  }
}

/** A thin sifting of sugar that only settles in patches. */
function sifted() {
  const g = new T.PlaneGeometry(board.hw * 2 - .8, board.hd * 2 - .8, 1, 1).rotateX(-Math.PI / 2).translate(board.x, board.top + .012, board.z);
  const m = new T.MeshStandardMaterial({color: 0xf3ede2, roughness: 1, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2});
  patch(m, 'sifted', {...contact}, [['common', 'varying vec3 vSpot;'], ['begin_vertex', 'vSpot=transformed;']], [
    ['common', noiseGlsl + contactGlsl + 'varying vec3 vSpot;'],
    ['color_fragment', /* glsl */`
      vec2 p=vSpot.xz;float n=noise2(p*8.)*.5+noise2(p*21.)*.5;
      vec2 h=p-vec2(${house.x}.,${house.z}.);float near=1.-smoothstep(5.,14.,length(h));
      float cover=smoothstep(.62-.34*near,.86,noise2(p*.28)*.45+n*.42+near*.35);
      diffuseColor.a=cover*.82;`],
    ['aomap_fragment', 'reflectedLight.indirectDiffuse*=underCar(vSpot);'],
  ]);
  const mesh = new T.Mesh(g, m);
  mesh.receiveShadow = true;
  return mesh;
}

function basil(group: T.Group, random: () => number) {
  const leaf = new T.PlaneGeometry(1, 1, 6, 6).rotateX(-Math.PI / 2), p = leaf.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const v = p.getZ(i) + .5, u = p.getX(i) * 2, wide = Math.sin(Math.PI * clamp(v, .02, .98)) ** .75 * (1 - .25 * v);
    p.setXYZ(i, u * .42 * wide, .18 * Math.sin(v * 2.6) - .13 * (1 - u * u) - .22 * v * v, v);
  }
  leaf.computeVertexNormals();
  const material = finish(new T.MeshPhysicalMaterial({color: 0x5f9a38, roughness: .46, side: T.DoubleSide, sheen: .3}), {scale: 1, cloud: .3});
  const count = 190, mesh = new T.InstancedMesh(leaf, material, count), m = new T.Matrix4(), stems = new Kit(), green = new T.Color();
  let k = 0;
  for (let s = 0; k < count; s++) {
    const a = s * 2.4, lean = 1.2 + 4.6 * random(), tall = 7 + 7 * random(), base = new T.Vector3(131 + Math.cos(a) * 2.6 * random(), 10.8, -30 + Math.sin(a) * 2.6 * random());
    const tip = base.clone().add(new T.Vector3(Math.cos(a) * lean, tall, Math.sin(a) * lean));
    stems.add(stemMaterial, tube([[base.x, base.y, base.z], [(base.x + tip.x) / 2, base.y + tall * .6, (base.z + tip.z) / 2], [tip.x, tip.y, tip.z]], .12, 8, 5), {}, 0x6f8f3e, 5);
    for (let n = 0; n < 5; n++) for (const flip of [0, Math.PI]) {
      if (k >= count) break;
      const q = base.clone().lerp(tip, .35 + n * .16), size = 2.5 * (1 - n * .11) * (.75 + .5 * random());
      m.copy(matrix({x: q.x, y: q.y, z: q.z, ry: a + n * 1.57 + flip + random() * .5, rx: -.2 + .35 * random(), s: size}));
      mesh.setMatrixAt(k, m);
      mesh.setColorAt(k++, green.setHSL(.25 + .05 * random(), .42, .42 + .25 * random()));
    }
  }
  stems.build(group);
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh);
}
const stemMaterial = new T.MeshStandardMaterial({vertexColors: true, roughness: .7});

function books(kit: Kit, material: T.Material) {
  const pages = finish(new T.MeshStandardMaterial({vertexColors: true, roughness: .95}), {scale: 1, cloud: .05});
  let y = 0;
  for (const [w, h, d, turn, color] of [[19, 2.0, 11.2, 0, 0x8d3a2a], [17.4, 1.5, 10.6, .07, 0x2c5561], [15.5, 1.7, 9.6, -.10, 0xc99a44]] as const) {
    const put = (p: Place) => matrix({x: 117, y, z: 37, ry: .12 + turn}).multiply(matrix(p));
    kit.add(material, box(w, .16, d, .07, 2), put({y: .08}), color, 0);
    kit.add(material, box(w, .16, d, .07, 2), put({y: h - .08}), color, 0);
    kit.add(material, box(w, h, .3, .14, 2), put({y: h / 2, z: d / 2 - .1}), color, 0);
    kit.add(pages, new T.BoxGeometry(w - .7, h - .3, d - .6), put({y: h / 2, z: -.05}), 0xe6d8b8, 0);
    for (let i = 1; i < 6; i++) kit.add(pages, new T.BoxGeometry(w - .66, .02, d - .56), put({y: .15 + i * (h - .3) / 6, z: -.05}), 0xa8966f, 0);
    y += h;
  }
}

function buildMusicBox(kit: Kit, group: T.Group, wood: T.Material, tin: T.Material, loader: T.TextureLoader) {
  const w = 10.8, d = 14.4, h = 7, t = .6, put = (p: Place) => matrix({x: music.x, z: music.z}).multiply(matrix(p)), c = 0x7d4424;
  kit.add(wood, box(w, .7, d, .2), put({y: .35}), c, 0);
  // Its front is open towards the road.
  kit.add(wood, box(t, h, d, .15), put({x: w / 2 - t / 2, y: h / 2}), c, 0);
  kit.add(wood, box(t, 1.8, d, .15), put({x: -w / 2 + t / 2, y: .9}), c, 0);
  for (const s of [-1, 1]) kit.add(wood, box(w, h, t, .15), put({z: s * (d / 2 - t / 2), y: h / 2}), c, 0);
  const lining = finish(new T.MeshStandardMaterial({vertexColors: true, roughness: .96}), {scale: 1.5, bump: .02, cloud: .15});
  kit.add(lining, new T.BoxGeometry(w - 1.2, .1, d - 1.2), put({y: .74}), 0x6e1f26, 0);
  kit.add(lining, new T.BoxGeometry(.08, h - 1.4, d - 1.3), put({x: w / 2 - t - .06, y: h / 2 + .2}), 0x6e1f26, 0);
  kit.add(tin, box(4.6, .35, 9.6, .1), put({x: .5, y: 1.0}), 0xd0a255, 0);
  // The comb, longer teeth for the low notes.
  for (let i = 0; i < 18; i++) kit.add(tin, new T.BoxGeometry(2.6 - i * .07, .07, .40), put({x: 1.9 + i * .035, y: 2.35, z: -3.9 + i * .46}), 0xe9e6dd, 0);
  kit.add(tin, box(.9, 1.1, 8.8, .1), put({x: 3.2, y: 1.8}), 0xd0a255, 0);
  for (const s of [-1, 1]) kit.add(tin, box(1.5, 1.9, .35, .1), put({x: -.6, y: 2, z: s * 4.6}), 0xd0a255, 0);
  const drum = new T.Group(), drumKit = new Kit(), r = dice(77);
  drumKit.add(tin, new T.CylinderGeometry(1.1, 1.1, 9, 48).rotateX(Math.PI / 2), {}, 0xd9ad5e, -99);
  for (let i = 0; i < 170; i++) { const a = r() * TAU; drumKit.add(tin, new T.CylinderGeometry(.035, .045, .16, 5), matrix({rz: a}).multiply(matrix({y: 1.15, z: -3.9 + Math.floor(r() * 18) * .46})), 0xfff0c9, -99); }
  drumKit.build(drum);
  drum.position.set(music.x - .6, 2.35, music.z);
  group.add(drum);
  // The lid, hinged at the back, with a picture inside it.
  const lid = new T.Group(), lidKit = new Kit();
  lidKit.add(wood, box(w, .9, d, .25), {x: -w / 2, y: .45}, c, -99);
  const scene = drawing(512, 512, (g, s) => {
    const sky = g.createRadialGradient(s / 2, s * .6, 20, s / 2, s / 2, s * .7); sky.addColorStop(0, '#46708a'); sky.addColorStop(1, '#0f2438'); g.fillStyle = sky; g.fillRect(0, 0, s, s);
    g.strokeStyle = '#e4bd6b'; g.lineWidth = 6; g.strokeRect(22, 22, s - 44, s - 44); g.lineWidth = 2; g.strokeRect(34, 34, s - 68, s - 68);
    const q = dice(5); g.fillStyle = '#f7e2a8'; for (let i = 0; i < 12; i++) { const x = 70 + q() * (s - 140), y = 70 + q() * (s - 190), l = 8 + q() * 9; g.beginPath(); for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5 - Math.PI / 2, n = k % 2 ? l * .45 : l; g.lineTo(x + Math.cos(a) * n, y + Math.sin(a) * n); } g.fill(); }
    g.fillStyle = '#eee3cb'; g.beginPath(); g.moveTo(40, s - 40); g.quadraticCurveTo(s * .3, s - 130, s * .55, s - 84); g.quadraticCurveTo(s * .8, s - 50, s - 40, s - 100); g.lineTo(s - 40, s - 40); g.fill();
  });
  lidKit.add(new T.MeshStandardMaterial({map: scene, roughness: .5, vertexColors: true}), new T.PlaneGeometry(d - 1.6, w - 1.6).rotateZ(Math.PI / 2).rotateX(Math.PI / 2), {x: -w / 2, y: -.01}, 0xffffff, -99);
  lidKit.build(lid);
  lid.position.set(music.x + w / 2, h, music.z);
  group.add(lid);
  // A tin star turns where other boxes have a dancer.
  const dancer = new T.Group(), dancerKit = new Kit();
  dancerKit.add(tin, new T.CylinderGeometry(.07, .07, 3, 8), {y: 1.5}, 0xffffff, -99);
  dancerKit.add(tin, starShape(1.5, .35, .12), {y: 4.1, z: -.17, rz: Math.PI / 10}, 0xffcf6e, -99);
  dancerKit.build(dancer);
  dancer.position.set(music.x - 2.9, 1, music.z - 4.6);
  group.add(dancer);
  const glow = new T.PointLight(0xffb45a, 0, 42, 1.5);
  glow.position.set(music.x - 1.5, 5.2, music.z);
  group.add(glow);
  void loader; void X;
  return {lid, drum, dancer, glow};
}

/** A linen towel with a woven check. */
function cloth() {
  const nu = 130, nv = 150, g = new T.PlaneGeometry(towel.hw * 2, towel.hd * 2, nu, nv).rotateX(-Math.PI / 2), p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i), v = p.getZ(i);
    const c = Math.cos(towel.yaw), s = Math.sin(towel.yaw);
    // The hem wanders a little: nobody cuts linen with a ruler.
    const eu = u + .35 * Math.sin(v * .4) * (Math.abs(u) / towel.hw), ev = v + .3 * Math.sin(u * .5) * (Math.abs(v) / towel.hd);
    p.setXYZ(i, towel.x + eu * c - ev * s, towelFold(clamp(u, -towel.hw, towel.hw), clamp(v, -towel.hd, towel.hd)) - .03, towel.z + eu * s + ev * c);
  }
  g.computeVertexNormals();
  const m = new T.MeshPhysicalMaterial({roughness: .93, sheen: .4, sheenRoughness: .6, sheenColor: 0xbcd0d6});
  patch(m, 'linen', {...contact}, [['common', 'varying vec3 vSpot;varying vec2 vThread;'], ['begin_vertex', `vSpot=transformed;vThread=(uv-.5)*vec2(${towel.hw * 2}.,${towel.hd * 2}.);`]], [
    ['common', noiseGlsl + contactGlsl + 'varying vec3 vSpot;varying vec2 vThread;'],
    ['color_fragment', /* glsl */`
      vec2 q=vThread;float near=1.-smoothstep(.02,.16,max(length(dFdx(q)),length(dFdy(q))));
      vec2 yarn=q*7.;vec2 id=floor(yarn);vec2 f=fract(yarn)-.5;
      float over=mod(id.x+id.y,2.);
      float round_=over>.5?1.-3.2*f.x*f.x:1.-3.2*f.y*f.y;
      float slub=hash21(vec2(over>.5?id.x:id.y+91.,floor((over>.5?q.y:q.x)*.6)));
      // Broad blue stripes both ways, darker where they cross.
      vec2 band=smoothstep(.0,.04,abs(fract(q/5.6)-.5)-.25);
      vec3 cream=vec3(.80,.745,.63),blue=vec3(.115,.235,.31);
      float mixed=(band.x+band.y)*.5;
      mixed=mix(mixed,over>.5?band.x:band.y,.45*near);
      diffuseColor.rgb=mix(cream,blue,mixed)*(.86+.18*slub)*mix(.9,.62+.42*round_,near);
      float hem=min(${towel.hw}.-abs(q.x),${towel.hd}.-abs(q.y));
      diffuseColor.rgb*=1.-.3*(1.-smoothstep(.0,.09,abs(hem-1.1)));`],
    ['normal_fragment_maps', /* glsl */`{
      vec3 px=dFdx(vSpot),py=dFdy(vSpot);vec2 tx=dFdx(q),ty=dFdy(q);
      vec3 tu=normalize(px*ty.y-py*tx.y),tv=normalize(-px*ty.x+py*tx.x);
      vec2 tilt=over>.5?vec2(f.x*1.5,-f.y*.5):vec2(-f.x*.5,f.y*1.5);
      normal=normalize(normal+(viewMatrix*vec4((tu*tilt.x+tv*tilt.y)*.62*near,0.)).xyz);}`],
    ['aomap_fragment', 'reflectedLight.indirectDiffuse*=underCar(vSpot);reflectedLight.indirectSpecular*=underCar(vSpot);'],
  ]);
  const mesh = new T.Mesh(g, m);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.name = 'towel';
  return mesh;
}

/** Lumps that rolled down from the heap. */
export function lumps(top: (x: number, z: number) => number, random: () => number) {
  const count = 380, g = warp(new T.IcosahedronGeometry(1, 2), .22, 1.3), m = new T.Matrix4(), color = new T.Color();
  const mesh = new T.InstancedMesh(g, finish(new T.MeshStandardMaterial({color: 0xffffff, roughness: 1}), {scale: 1.4, bump: .02, speck: .02, cloud: .03}), count);
  for (let i = 0; i < count;) {
    const near = random() < .5, a = random() * TAU, l = near ? 7 + 13 * random() ** .7 : 0;
    const x = near ? -61 + Math.cos(a) * l : -106 + 98 * random(), z = near ? -17 + Math.sin(a) * l : -44 + 88 * random();
    const depth = top(x, z), s = .05 + .20 * random() ** 3.2;
    if (depth < .02 || z < -44) continue;
    mesh.setMatrixAt(i, m.copy(matrix({x, y: depth + s * .35, z, rx: random() * 6, ry: random() * 6, s: [s, s * .8, s]})));
    mesh.setColorAt(i++, color.setRGB(.86, .83, .78));
  }
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/** Star candies of boiled sugar, lit from within. */
export function buildStars(group: T.Object3D, places: readonly Point[], height: (x: number, z: number) => number = () => 0) {
  const g = starShape(1.05, .72, .28).center();
  const m = new T.MeshPhysicalMaterial({color: 0xffc65a, emissive: 0xff9a26, emissiveIntensity: 1.7, roughness: .16, clearcoat: 1, clearcoatRoughness: .1});
  return places.map(([x, z]) => {
    const star = new T.Group(), mesh = new T.Mesh(g, m);
    mesh.castShadow = true;
    star.add(mesh);
    star.position.set(x, height(x, z), z);
    group.add(star);
    return star;
  });
}
