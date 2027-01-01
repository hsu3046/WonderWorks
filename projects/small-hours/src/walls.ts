// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// What closes the living room in: walls, the door to the kitchen, a bookcase, a sofa, a table, and the moon outside.
import * as T from 'three';
import {panorama, townGlsl} from './town';
import {Kit, box, drawing, finish, lathe} from './kit';
import {noiseGlsl} from './glsl';
import {HALF_X, HALF_Z, WALL, table} from './living';
import {dice} from './place';

/** What shiny things see. */
export function parlour(renderer: T.WebGLRenderer) {
  const scene = new T.Scene(), add = (g: T.BufferGeometry, color: number, power: number, x: number, y: number, z: number, ry = 0, rx = 0) => {
    const m = new T.Mesh(g, new T.MeshBasicMaterial({color: new T.Color(color).multiplyScalar(power), side: T.DoubleSide}));
    m.position.set(x, y, z); m.rotation.set(rx, ry, 0); scene.add(m);
  };
  add(new T.BoxGeometry(60, 34, 44), 0x232730, .34, 0, 8, 6);
  add(new T.PlaneGeometry(56, 40), 0x3c3a22, .5, 0, -3, 6, 0, -Math.PI / 2);
  add(new T.PlaneGeometry(12, 6.5), 0xff7a30, 7, -3, 1.4, -13);
  add(new T.PlaneGeometry(9, 3), 0xffb566, 14, -3, 0, -12.9);
  add(new T.PlaneGeometry(13, 15), 0x8fb0e8, 1.1, 10, 9, 27);
  add(new T.PlaneGeometry(9, 14), 0xffb36a, 2.2, -29, 5, 2, Math.PI / 2);
  for (let i = 0; i < 46; i++) { const t = i / 45, a = i * 2.4; add(new T.SphereGeometry(.30, 8, 6), [0xffb766, 0xff6a3a, 0xffd48a, 0x6fd08a, 0x7fa0ff][i % 5]!, 13, 21 + Math.cos(a) * 5 * (1 - t), 1 + 17 * t, -4 + Math.sin(a) * 5 * (1 - t)); }
  const maker = new T.PMREMGenerator(renderer), map = maker.fromScene(scene, .025, .1, 100).texture;
  maker.dispose();
  scene.traverse(o => { if (o instanceof T.Mesh) { o.geometry.dispose(); (o.material as T.Material).dispose(); } });
  return map;
}

/** The moon through a window of six panes, thrown on the floor. */
export function moonlight(shadowSize: number) {
  const pane = drawing(512, 512, (g, w, h) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    g.filter = 'blur(5px)';
    for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) {
      const x = 112 + i * 150, y = 62 + j * 132, shade = g.createLinearGradient(x, y, x + 138, y + 120);
      shade.addColorStop(0, '#ffffff'); shade.addColorStop(1, '#cfd8e8'); g.fillStyle = shade; g.fillRect(x, y, 138, 120);
    }
  });
  const light = new T.SpotLight(0x9dbcf4, 1.9, 0, .132, .1, 0);
  light.position.set(172, 330, 356); light.target.position.set(48, 0, -8);
  light.map = pane;
  light.castShadow = true;
  light.shadow.mapSize.set(shadowSize, shadowSize);
  light.shadow.bias = -.0004; light.shadow.normalBias = .06; light.shadow.radius = 2.4;
  light.shadow.camera.near = 330; light.shadow.camera.far = 620;
  // What the sky adds to every corner that the window can see.
  const sky = new T.DirectionalLight(0x8fb0ee, .22);
  sky.position.set(60, 90, 120);
  return {light, sky};
}

export function buildWalls(loader: T.TextureLoader) {
  void loader;
  const group = new T.Group(), kit = new Kit(), free = -Infinity, random = dice(33);
  const paint = finish(new T.MeshStandardMaterial({vertexColors: true, roughness: .92}), {scale: .06, cloud: .1});
  const gloss = finish(new T.MeshStandardMaterial({vertexColors: true, roughness: .45}), {scale: .1, cloud: .06});
  const walnut = finish(new T.MeshStandardMaterial({vertexColors: true, roughness: .42}), {scale: .35, cloud: .22, rough: .12});
  const cloth = finish(new T.MeshStandardMaterial({vertexColors: true, roughness: .96}), {scale: 2.2, bump: .05, cloud: .06, speck: .10});
  const north = 0x2c4247, skirt = 0xd9cdb2;
  // North, on both sides of the chimney, with a panelled dado.
  for (const [a, b] of [[-HALF_X - 6, -56], [36, HALF_X + 8]] as const) {
    const w = b - a, x = (a + b) / 2;
    kit.add(paint, new T.PlaneGeometry(w, 240), {x, y: 120, z: WALL}, north, free);
    kit.add(gloss, box(w, 9, 1.6, .5), {x, y: 4.5, z: WALL + .8}, skirt, 0);
    kit.add(gloss, box(w, 3, 2.2, .7), {x, y: 62, z: WALL + 1}, skirt, free);
    for (let k = 0; k < Math.floor(w / 31); k++) { const px = a + (k + .5) * w / Math.floor(w / 31); kit.add(gloss, box(24, 42, 1.2, .4), {x: px, y: 35, z: WALL + .2}, 0xb9ad93, free); }
  }
  // East: a bookcase behind the tree.
  kit.add(paint, new T.PlaneGeometry(300, 240), {x: HALF_X + 26, y: 120, z: 20, ry: -Math.PI / 2}, north, free);
  kit.add(walnut, box(24, 6, 170, .4), {x: HALF_X + 13, y: 3, z: 4}, 0x5a3a22, 0);
  for (const y of [6, 40, 74]) kit.add(walnut, box(24, 1.8, 170, .3), {x: HALF_X + 13, y, z: 4}, 0x6b4527, free);
  for (let i = 0; i <= 4; i++) kit.add(walnut, box(24, 72, 1.8, .3), {x: HALF_X + 13, y: 40, z: -80 + i * 42}, 0x6b4527, free);
  for (const y of [7, 41]) for (let z = -78; z < 86;) {
    const w = 1.8 + 3.4 * random(), h = 20 + 9 * random();
    if (random() > .07) kit.add(cloth, box(15, h, w - .15, .25, 2), {x: HALF_X + 10, y: y + h / 2, z: z + w / 2}, [0x7d2f26, 0x2c5561, 0xc99a44, 0x53623a, 0xd8c8a2, 0x3b3350, 0xa85a34][Math.floor(random() * 7)]!, free);
    z += w;
  }
  // South: the sofa, with its feet in the dark.
  kit.add(cloth, box(168, 26, 74, 6, 5), {x: 6, y: 21, z: HALF_Z + 40}, 0x4a3140, free);
  for (const x of [-38, 50]) kit.add(cloth, box(82, 13, 70, 5, 5), {x, y: 38, z: HALF_Z + 37}, 0x5a3a4a, free);
  for (const x of [-72, 84]) kit.add(walnut, lathe([[0, 0], [1.7, 0], [2.6, 8.5], [0, 8.5]], 20), {x, z: HALF_Z + 8}, 0x3d2616, 0);
  kit.add(paint, new T.PlaneGeometry(420, 240), {y: 120, z: 214, ry: Math.PI}, 0x2a3a40, free);
  // West: the door to the kitchen, where a lamp is still on.
  const west = -HALF_X - 2, near = -46, far = 12;
  for (const [a, b] of [[WALL, near], [far, 214]] as const) { kit.add(paint, new T.PlaneGeometry(b - a, 240), {x: west, y: 120, z: (a + b) / 2, ry: Math.PI / 2}, north, free); kit.add(gloss, box(1.6, 9, b - a - 9, .5), {x: west + .8, y: 4.5, z: (a + b) / 2 + (b === near ? -4 : 4)}, skirt, 0); }
  for (const z of [near - 3.5, far + 3.5]) { kit.add(gloss, box(5, 212, 8, .7), {x: west, y: 106, z}, skirt, 0); kit.add(gloss, box(6.4, 14, 9.4, .6), {x: west, y: 7, z}, skirt, 0); }
  kit.add(gloss, box(13, .5, far - near, .2), {x: west - 3, y: .06, z: (near + far) / 2}, 0x8a5a30, free);
  // The coffee table over the meadow.
  kit.add(walnut, box(table.hw * 2, 3, table.hd * 2, 1.1, 5), {x: table.x, y: table.y + 1.5, z: table.z}, 0x7a4d2a, free);
  kit.add(walnut, box(table.hw * 2 - 12, 4.4, table.hd * 2 - 12, .5), {x: table.x, y: table.y - 2, z: table.z}, 0x5f3b20, free);
  for (const [x, z] of table.legs) kit.add(walnut, lathe([[0, 0], [1.25, 0], [1.4, .6], [2.3, table.y - 3], [2.4, table.y]], 28), {x, z}, 0x7a4d2a, 0);
  kit.build(group);
  group.traverse(o => { if (o instanceof T.Mesh) o.castShadow = false; });
  const shade = new T.Mesh(box(table.hw * 2, 3, table.hd * 2, 1, 1).translate(table.x, table.y + 1.5, table.z), new T.MeshBasicMaterial({colorWrite: false, depthWrite: false}));
  shade.castShadow = true;
  const legs = new Kit();
  for (const [x, z] of table.legs) legs.add(shade.material, new T.CylinderGeometry(2.2, 1.3, table.y, 12).translate(x, table.y / 2, z));
  legs.build(group);
  group.add(shade, beyond(), night());
  const door = new T.PointLight(0xffb673, 900, 150, 1.45);
  door.position.set(-172, 44, -14);
  group.add(door);
  return group;
}

/** The kitchen through the open door: its floor, its cupboards and the lamp over the counter, all far out of focus. */
function beyond() {
  const picture = drawing(1024, 512, (g, w, h) => {
    const wall = g.createLinearGradient(0, 0, 0, h); wall.addColorStop(0, '#4a3220'); wall.addColorStop(.6, '#8a5c32'); wall.addColorStop(1, '#5a3a20');
    g.fillStyle = wall; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 14; i++) { g.fillStyle = i % 2 ? '#1c241a' : '#222b1e'; g.fillRect(i * w / 14, h * .60, w / 14 - 5, h * .33); g.fillStyle = '#c99a50'; g.fillRect(i * w / 14 + w / 34, h * .65, 16, 5); }
    // An oven that is still warm.
    g.fillStyle = '#2a2624'; g.fillRect(w * .43, h * .60, w * .16, h * .33); g.fillStyle = '#d9c9a4'; g.fillRect(w * .44, h * .635, w * .14, 5);
    const oven = g.createRadialGradient(w * .51, h * .80, 6, w * .51, h * .80, w * .075); oven.addColorStop(0, '#ffe2a0'); oven.addColorStop(.6, '#ff9a3c'); oven.addColorStop(1, '#b8480f'); g.fillStyle = oven; g.fillRect(w * .45, h * .69, w * .12, h * .17);
    g.fillStyle = 'rgba(255,190,110,.5)'; for (const x of [.08, .22, .36, .66, .78, .92]) { g.beginPath(); g.ellipse(x * w, h * .60, 34, 10, 0, 0, 7); g.fill(); }
    g.fillStyle = '#b9824a'; g.fillRect(0, h * .565, w, h * .035);
    for (const [x, y, r, c] of [[.12, .5, 26, '#d8c9a8'], [.2, .52, 18, '#a33a28'], [.33, .5, 24, '#2f6272'], [.47, .5, 30, '#d9a24a'], [.62, .52, 18, '#efe4cc'], [.72, .5, 26, '#8c2a22'], [.86, .5, 28, '#53623a']] as const) { g.fillStyle = c; g.beginPath(); g.ellipse(x * w, y * h + 12, r, r * 1.25, 0, 0, 7); g.fill(); }
    for (const x of [.26, .52, .80]) {
      const glow = g.createRadialGradient(x * w, h * .30, 4, x * w, h * .30, w * .2); glow.addColorStop(0, 'rgba(255,232,190,1)'); glow.addColorStop(.10, 'rgba(255,205,130,.95)'); glow.addColorStop(.22, 'rgba(255,180,100,.4)'); glow.addColorStop(1, 'rgba(255,170,90,0)');
      g.fillStyle = glow; g.fillRect(0, 0, w, h);
    }
  });
  const group = new T.Group(), wall = new T.Mesh(new T.PlaneGeometry(420, 200), new T.MeshBasicMaterial({map: picture, color: new T.Color(1.9, 1.75, 1.6)}));
  wall.position.set(-262, 92, -92); wall.rotation.y = Math.PI / 2;
  const tiles = drawing(512, 512, (g, w, h) => {
    const light = g.createLinearGradient(0, 0, w, 0); light.addColorStop(0, '#c58a52'); light.addColorStop(1, '#5a3a22'); g.fillStyle = light; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(40,22,12,.6)'; g.lineWidth = 3; for (let i = 0; i <= 12; i++) { g.beginPath(); g.moveTo(i * w / 12, 0); g.lineTo(i * w / 12, h); g.moveTo(0, i * h / 12); g.lineTo(w, i * h / 12); g.stroke(); }
  });
  const floor = new T.Mesh(new T.PlaneGeometry(112, 420).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({map: tiles, color: new T.Color(1.1, 1, .9)}));
  floor.position.set(-HALF_X - 5 - 56, -.05, -92);
  group.add(wall, floor);
  return group;
}

/** The window behind the sofa. */
function night() {
  const m = new T.ShaderMaterial({
    uniforms: {townMap: {value: panorama()}},
    vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: noiseGlsl + townGlsl + /* glsl */`varying vec2 v;void main(){
      vec2 p=(v-.5)*vec2(120.,130.);vec3 c=mix(vec3(.06,.10,.19),vec3(.015,.03,.07),v.y);
      c+=vec3(.25,.33,.46)*exp(-length(p-vec2(18.,20.))*.05);
      c=valleyView(c,vec2(.46+.36*v.x,(v.y-.16)*2.));
      vec2 g=abs(fract(v*vec2(2.,3.))-.5);float bar=step(.47,max(g.x,g.y*1.0));
      gl_FragColor=vec4(mix(c,vec3(.05,.047,.04),bar),1.);}`,
  });
  return new T.Mesh(new T.PlaneGeometry(120, 130).rotateY(Math.PI).translate(66, 128, 213), m);
}
