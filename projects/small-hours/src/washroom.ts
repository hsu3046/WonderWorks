// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The third room: a bathroom at two in the morning. The tap was left running, and its floor is a sea.
import * as T from 'three';
import {panorama, townGlsl} from './town';
import {HALF_X, HALF_Z, WALL, basin, candle, bath, bed, bomb, brush, comb, fall, jar, rock, rolls, shell, soap, stool, swell, towel, tub} from './bath';
import type {Ride} from './drive';
import {buildFleet} from './flotilla';
import {Kit, box, drawing, finish, lathe, matrix, tube, warp} from './kit';
import {buildLighthouse, lampAt} from './lighthouse';
import {clamp, dice, fbm, mix, noise, smooth} from './place';
import {buildStars} from './props';
import {noiseGlsl, patch} from './glsl';
import {Sea, seaGlsl, soak, underGlsl} from './sea';
import {buildShore, printed} from './shore';
import {barcarolle} from './sound';
import {follower, polish, type Building} from './stage';
import {Tracks} from './tracks';
import {buildTub} from './tub';

const free = -Infinity, TAU = Math.PI * 2, EAST = 158, SOUTH = HALF_Z + 6;
/** The window over the sea, and the door that was left ajar. */
const pane = {lo: -36, hi: 78, sill: 36, top: 152}, door = {lo: 12, hi: 82};

/** What shiny things see. */
function surroundings(renderer: T.WebGLRenderer) {
  const scene = new T.Scene(), add = (g: T.BufferGeometry, color: number, power: number, x: number, y: number, z: number, ry = 0, rx = 0) => {
    const m = new T.Mesh(g, new T.MeshBasicMaterial({color: new T.Color(color).multiplyScalar(power), side: T.DoubleSide}));
    m.position.set(x, y, z); m.rotation.set(rx, ry, 0); scene.add(m);
  };
  add(new T.BoxGeometry(60, 34, 34), 0x33545c, .30, 0, 10, 0);
  add(new T.PlaneGeometry(58, 32), 0x0c3a40, .5, 0, -3, 0, 0, -Math.PI / 2);
  for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) add(new T.PlaneGeometry(5.0, 3.7), 0xa9c8f2, 2.9, 29, 4 + j * 4.2, -.2 + i * 5.6, -Math.PI / 2);
  add(new T.SphereGeometry(1.1, 20, 12), 0xeef4ff, 22, 27.6, 11.5, 3.5);
  add(new T.PlaneGeometry(6, 16), 0xffa65c, 3.0, -29, 4, 6, Math.PI / 2);
  for (let i = 0; i < 9; i++) add(new T.SphereGeometry(.22, 8, 6), 0xffa24a, 22, Math.cos(i * 2.4) * (9 + i), -2.2, Math.sin(i * 2.4) * (6 + i * .7));
  const maker = new T.PMREMGenerator(renderer), map = maker.fromScene(scene, .02, .1, 100).texture;
  maker.dispose();
  scene.traverse(o => { if (o instanceof T.Mesh) { o.geometry.dispose(); (o.material as T.Material).dispose(); } });
  return map;
}

/** Glazed wall tiles in a running bond, a petrol band, and the light that the sea throws up at them. */
function metro(sea: Sea) {
  const m = new T.MeshPhysicalMaterial({vertexColors: true, roughness: .16, specularIntensity: .8});
  patch(m, 'metro', sea.uniforms, [['common', 'varying vec3 vPlace,vFace;'], ['begin_vertex', 'vPlace=(modelMatrix*vec4(transformed,1.)).xyz;vFace=normal;']], [
    ['common', noiseGlsl + seaGlsl + underGlsl + 'varying vec3 vPlace,vFace;'],
    ['color_fragment', /* glsl */`
      bool side=abs(vFace.x)>.5;vec2 p=vec2(side?vPlace.z:vPlace.x,vPlace.y);
      float band=step(66.,p.y)*step(p.y,73.5);
      vec2 size=band>.5?vec2(7.5,7.5):vec2(15.,7.5),q=vec2(p.x,p.y-66.+75.)/size;q.x+=mod(floor(q.y),2.)*.5*(1.-band);
      vec2 id=floor(q),in_=(fract(q)-.5)*size;vec2 rim=size*.5-abs(in_);float seam=min(rim.x,rim.y),gap=1.-smoothstep(.10,.18,seam);
      vec3 tile=mix(vec3(.56,.60,.585),vec3(.68,.69,.65),hash21(id))*mix(1.12,1.,smoothstep(.2,1.1,seam));
      tile=mix(tile,mix(vec3(.03,.14,.17),vec3(.06,.21,.235),hash21(id+9.)),band);
      diffuseColor.rgb=mix(tile,vec3(.30,.31,.29),gap);
      float damp=smoothstep(3.,.0,p.y);diffuseColor.rgb*=1.-.25*damp;`],
    ['roughnessmap_fragment', 'roughnessFactor=mix(.12+.14*hash21(id+3.),.85,gap);'],
    ['normal_fragment_maps', /* glsl */`{
      vec2 lean=(vec2(hash21(id+11.),hash21(id+17.))-.5)*.034+sign(in_)*vec2(smoothstep(.75,.15,rim.x),smoothstep(.75,.15,rim.y))*.32*(1.-gap);
      vec3 along=side?vec3(0.,0.,1.):vec3(1.,0.,0.);normal=normalize(normal+(viewMatrix*vec4(along*lean.x+vec3(0.,lean.y,0.),0.)).xyz);}`],
    ['emissivemap_fragment', /* glsl */`
      float low=smoothstep(58.,2.,p.y)*smoothstep(-2.,1.,p.y);
      if(low>0.){vec2 c=vec2(p.x*.30,p.y*.17+seaTime*.05);float net=caustic(c,seaTime*.40)+.5*caustic(c*1.7+4.,seaTime*.5);
        totalEmissiveRadiance+=diffuseColor.rgb*vec3(.10,.20,.21)*net*low*.62;}`],
    ['aomap_fragment', 'float shade=mix(.55,1.,smoothstep(0.,16.,vPlace.y));reflectedLight.indirectDiffuse*=shade;'],
  ]);
  return m;
}

function buildWalls(sea: Sea) {
  const group = new T.Group(), kit = new Kit(), tiles = metro(sea);
  const paint = finish(new T.MeshStandardMaterial({vertexColors: true, roughness: .5}), {scale: .3, cloud: .08}), bars = paint.clone();
  const plane = (w: number, h: number, x: number, y: number, z: number, ry: number) => kit.add(tiles, new T.PlaneGeometry(w, h), {x, y, z, ry}, 0xffffff, free);
  plane(330, 210, 0, 95, WALL, 0);
  plane(330, 210, 0, 95, SOUTH, Math.PI);
  // East, round the window.
  const e = -Math.PI / 2, high = pane.top - pane.sill, midY = (pane.top + pane.sill) / 2;
  plane(180, 46, EAST, pane.sill - 23, 0, e); plane(180, 60, EAST, pane.top + 30, 0, e);
  plane(pane.lo + 90, high, EAST, midY, (pane.lo - 90) / 2, e); plane(90 - pane.hi, high, EAST, midY, (pane.hi + 90) / 2, e);
  // West, round the door.
  plane(door.lo + 90, 210, -HALF_X - 2, 95, (door.lo - 90) / 2, Math.PI / 2); plane(8, 210, -HALF_X - 2, 95, door.hi + 4, Math.PI / 2);
  for (const z of [door.lo - 3, door.hi + 2]) kit.add(paint, box(5, 210, 6, .7), {x: -HALF_X - 1, y: 104, z}, 0xd8d3c4, 0);
  kit.add(paint, box(12, .9, door.hi - door.lo, .35), {x: -HALF_X - 5, y: bed(-HALF_X, 45) + .1, z: (door.lo + door.hi) / 2}, 0xb9b3a4, free);
  // Window: a deep frame with six panes and a sill where bottles stand.
  const cz = (pane.lo + pane.hi) / 2, wz = pane.hi - pane.lo;
  for (const z of [pane.lo, pane.hi]) kit.add(paint, box(9, high + 6, 5, .8), {x: EAST + 2, y: midY, z}, 0xd8d3c4, free);
  for (const y of [pane.sill, pane.top]) kit.add(paint, box(y === pane.sill ? 16 : 9, 4, wz + 9, 1), {x: EAST + (y === pane.sill ? -1 : 2), y: y - (y === pane.sill ? 1 : 0), z: cz}, 0xd8d3c4, free);
  kit.add(bars, box(5, high, 4.6, .7), {x: EAST + 3, y: midY, z: cz}, 0xd8d3c4, free);
  for (const t of [1 / 3, 2 / 3]) kit.add(bars, box(4, 2.8, wz, .6), {x: EAST + 3, y: pane.sill + high * t, z: cz}, 0xd8d3c4, free);
  const phial = new T.MeshPhysicalMaterial({vertexColors: true, roughness: .12, clearcoat: 1, transparent: true, opacity: .82});
  for (const [z, r, h, c] of [[-24, 4.2, 15, 0x3d6f52], [-13, 3.0, 21, 0x7a3b20], [-4, 3.6, 10, 0xb9874a], [34, 3.2, 18, 0x2f5d78], [43, 4.6, 12, 0x8c4a5a], [62, 3.0, 24, 0x3d6f52]] as const)
    kit.add(phial, lathe([[0, 0], [r, 0], [r, h * .6], [r * .85, h * .72], [r * .32, h * .8], [r * .32, h * .92], [r * .48, h * .92], [r * .48, h], [0, h]], 28), {x: EAST - 3, y: pane.sill + 1, z}, c, free);
  kit.build(group);
  // Only the thin bars throw a shadow on the sea. The picture of the shadows ends some way from the car,
  // and there the broad shadow of the frame would be cut off along a straight line.
  group.traverse(o => { if (o instanceof T.Mesh && o.material !== bars) o.castShadow = false; });
  group.add(sky(), beyond());
  return group;
}

/** Night over the roofs, and a moon that is almost full. */
function sky() {
  const m = new T.ShaderMaterial({
    uniforms: {townMap: {value: panorama()}},
    vertexShader: 'varying vec3 w;void main(){w=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: noiseGlsl + townGlsl + /* glsl */`varying vec3 w;void main(){
      vec2 p=w.zy;vec3 c=mix(vec3(.15,.25,.40),vec3(.030,.062,.140),smoothstep(30.,150.,p.y));
      float cloud=noise2(p*vec2(.022,.055)+3.)*.55+noise2(p*vec2(.06,.13)+9.)*.3+noise2(p*.24)*.15;
      vec2 m=p-vec2(47.,112.);float d=length(m);
      c+=vec3(.32,.42,.56)*(exp(-d*.045)*.7+exp(-d*.16)*.8);
      c=mix(c,vec3(.24,.32,.45)*(.35+1.7*exp(-d*.035)),smoothstep(.46,.78,cloud)*.75);
      float disc=smoothstep(8.6,8.0,d);vec3 face=vec3(4.6,5.0,5.5)*(.80+.24*noise2(m*.30+2.)-.22*smoothstep(.5,.8,noise2(m*.17+7.)));
      c=mix(c,face,disc*(1.-.35*smoothstep(.55,.8,cloud)));
      vec2 s=floor(p*.55);float star=step(.988,hash21(s))*smoothstep(.45,.1,length(fract(p*.55)-.5));c+=star*vec3(.8,.9,1.)*(1.-disc)*smoothstep(.6,.4,cloud);
      c=valleyView(c,vec2(.20+p.x*.003,(p.y-40.)/61.));
      // Roofs with a lit window here and there.
      float roof=46.+7.*hash21(vec2(floor(p.x/17.),2.))+5.*abs(fract(p.x/17.)-.5)*step(.5,hash21(vec2(floor(p.x/17.),5.)));
      if(p.y<roof){c=vec3(.012,.018,.032);vec2 q=p/vec2(3.6,4.6);if(hash21(floor(q)+4.)>.87){vec2 e=abs(fract(q)-.5);c+=vec3(1.5,.85,.32)*smoothstep(.32,.24,e.x)*smoothstep(.34,.26,e.y);}}
      gl_FragColor=vec4(c,1.);}`,
  });
  return new T.Mesh(new T.PlaneGeometry(pane.hi - pane.lo + 60, pane.top - pane.sill + 50).rotateY(-Math.PI / 2).translate(EAST + 22, (pane.top + pane.sill) / 2, (pane.hi + pane.lo) / 2), m);
}

/** The living room through the open door: embers, the lights of the tree, and a warm floor. */
function beyond() {
  const picture = drawing(1024, 768, (g, w, h) => {
    const wall = g.createLinearGradient(0, 0, 0, h); wall.addColorStop(0, '#1d1712'); wall.addColorStop(.62, '#3a2415'); wall.addColorStop(.72, '#4a2a16'); wall.addColorStop(1, '#8a4a20');
    g.fillStyle = wall; g.fillRect(0, 0, w, h);
    const blob = (x: number, y: number, r: number, c: string, a = 1) => { const s = g.createRadialGradient(x, y, 0, x, y, r); s.addColorStop(0, c); s.addColorStop(.72, c); s.addColorStop(1, 'rgba(0,0,0,0)'); g.globalAlpha = a; g.fillStyle = s; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.globalAlpha = 1; };
    const fire = g.createRadialGradient(w * .34, h * .62, 10, w * .34, h * .62, w * .34); fire.addColorStop(0, 'rgba(255,214,140,1)'); fire.addColorStop(.14, 'rgba(255,150,60,.95)'); fire.addColorStop(.4, 'rgba(210,84,26,.45)'); fire.addColorStop(1, 'rgba(120,40,10,0)');
    g.fillStyle = fire; g.fillRect(0, 0, w, h);
    g.fillStyle = '#17231a'; g.beginPath(); g.moveTo(w * .76, h * .02); g.lineTo(w * .95, h * .68); g.lineTo(w * .57, h * .68); g.fill();
    const random = dice(5), hue = ['#ffc674', '#ff8a4a', '#ffd9a0', '#8fd69a', '#ff6a5a', '#9ab4ff'];
    for (let i = 0; i < 90; i++) { const t = random() ** .6, x = w * .76 + (random() - .5) * w * .36 * t, y = h * (.05 + .62 * t); blob(x, y, 9 + 9 * random(), hue[Math.floor(random() * 6)]!, .8); }
  });
  const group = new T.Group(), glow = new T.Mesh(new T.PlaneGeometry(260, 190).rotateY(Math.PI / 2).translate(-HALF_X - 62, 42, 50), new T.MeshBasicMaterial({map: picture, color: new T.Color(1.5, 1.35, 1.2)}));
  const floor = new T.Mesh(new T.PlaneGeometry(62, 260).rotateX(-Math.PI / 2).translate(-HALF_X - 36, bed(-HALF_X, 45), 50), new T.MeshBasicMaterial({color: 0x6a3a1c}));
  group.add(glow, floor);
  return group;
}

/** What people keep in a bathroom, and what has fallen out of their pockets. */
/** A run of wax down the side of a candle. */
const limbOf = (r: number, h: number) => tube([[r, 6.0, 0], [r + .12, 5.6 - h * .3, 0], [r + .10, 5.6 - h * .8, 0], [r + .16, 5.4 - h, 0]], .22, 12, 8);
function buildThings(sea: Sea, phone: boolean) {
  const group = new T.Group(), kit = new Kit(), random = dice(61);
  const china = soak(sea, new T.MeshPhysicalMaterial({vertexColors: true, roughness: .16, clearcoat: .5}), {scale: .3, cloud: .05});
  const horn = soak(sea, new T.MeshPhysicalMaterial({vertexColors: true, roughness: .22, clearcoat: .8, clearcoatRoughness: .1, emissive: 0x5a2208, emissiveIntensity: .07}), {scale: .42, cloud: .62, speck: .10});
  const suds = soak(sea, new T.MeshPhysicalMaterial({vertexColors: true, roughness: .30, clearcoat: .3, emissive: 0x2c2414, emissiveIntensity: .25}), {scale: .5, cloud: .08});
  const wood = soak(sea, new T.MeshStandardMaterial({vertexColors: true, roughness: .55}), {scale: .5, cloud: .2, speck: .08});
  const chrome = soak(sea, new T.MeshStandardMaterial({vertexColors: true, metalness: 1, roughness: .16}), {scale: .6, cloud: .05, rough: .06});
  const terry = soak(sea, new T.MeshStandardMaterial({vertexColors: true, roughness: 1, side: T.DoubleSide}), {scale: 2.6, bump: .10, speck: .30, cloud: .10});

  // The comb: a pier of tortoiseshell, its spine on one side and its teeth under the wheels ----------
  const tilt = Math.atan2(comb.top, comb.hw * 2), long = Math.hypot(comb.top, comb.hw * 2), pier = matrix({x: comb.x, y: comb.top / 2 - .24, z: comb.z, rz: tilt});
  kit.add(horn, box(long + .6, .52, 1.6, .22, 4), pier.clone().multiply(matrix({z: comb.hd - .75})), 0x8f5220, free);
  const teeth = 25;
  for (let i = 0; i < teeth; i++) {
    const end = i === 0 || i === teeth - 1, x = (i / (teeth - 1) - .5) * (long - .1), g = box(end ? .70 : .42, .46, 4.1, .14, 3), p = g.getAttribute('position');
    for (let k = 0; k < p.count; k++) { const t = smooth(-.2, -2.05, p.getZ(k)); p.setX(k, p.getX(k) * (1 - (end ? .3 : .55) * t)); p.setY(k, p.getY(k) * (1 - .35 * t) - .05 * t); }
    g.computeVertexNormals();
    kit.add(horn, g, pier.clone().multiply(matrix({x, z: -.62})), new T.Color(0x8a4c1c).multiplyScalar(.72 + .5 * random()), free);
  }
  // The bar of soap that holds it up, worn hollow, with a seal pressed into it.
  const bar = box(soap.hw * 2, 1.7, soap.hd * 2, .62, 8), bp = bar.getAttribute('position');
  for (let i = 0; i < bp.count; i++) { const x = bp.getX(i), y = bp.getY(i), z = bp.getZ(i), r = Math.hypot(x / 2.5, z / 3.6); if (y > .5) bp.setY(i, y - .10 * smooth(1.05, .95, r) + .05 * smooth(.8, .7, r)); }
  bar.computeVertexNormals();
  kit.add(suds, bar, {x: soap.x, y: soap.top - .85, z: soap.z}, 0xefe3bd, free);

  // The salt jar on its side, with its cork -----------------------------------------------------------
  const lie = matrix({x: jar.x, y: jar.r + bed(jar.x, jar.z) - .25, z: jar.z, ry: -jar.yaw, rz: -Math.PI / 2}), R = jar.r;
  const glass = new T.MeshPhysicalMaterial({color: 0xcfe6e0, roughness: .05, transparent: true, opacity: .20, clearcoat: 1, side: T.DoubleSide, depthWrite: false});
  const bottle = new T.Mesh(lathe([[0, -8.5], [R - 1, -8.5], [R - .2, -8.1], [R, -7.3], [R, 5.2], [R - .5, 6.6], [R - 1.8, 7.6], [R - 1.9, 9.4], [R - 1.4, 9.6], [R - 1.4, 10.1], [R - 2.0, 10.2]], 56), glass);
  bottle.applyMatrix4(lie); bottle.renderOrder = 2; group.add(bottle);
  kit.add(suds, warp(new T.SphereGeometry(1, 30, 18), .10, 2.2), lie.clone().multiply(matrix({x: 2.9, y: -1.2, s: [2.9, 6.7, 5.0]})), 0xf0cfc6, free);
  kit.add(wood, lathe([[0, 0], [3.6, 0], [3.9, .3], [4.2, 2.6], [4.0, 2.9], [0, 2.9]], 40), {x: -111, y: 1.5 + bed(-111, 67) - .2, z: 67, rx: 1.45, ry: .7, s: .55}, 0xc09058, free);
  const label = drawing(512, 256, (g, w, h) => {
    g.fillStyle = '#efe5cd'; g.fillRect(0, 0, w, h); g.strokeStyle = '#1f5560'; g.lineWidth = 8; g.strokeRect(14, 14, w - 28, h - 28); g.lineWidth = 2.5; g.strokeRect(28, 28, w - 56, h - 56);
    g.fillStyle = '#1f5560'; g.textAlign = 'center'; g.font = 'italic 700 76px Georgia, serif'; g.fillText('Sea Salt', w / 2, 122); g.font = '600 26px Georgia, serif'; g.fillText('FOR A LONG BATH', w / 2, 168);
    g.lineWidth = 4; g.beginPath(); for (let i = 0; i <= 60; i++) { const x = w * .28 + i * w * .44 / 60, y = 200 + 7 * Math.sin(i * .63); if (i) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke();
  });
  const paper = new T.Mesh(new T.CylinderGeometry(R + .04, R + .04, 8.4, 40, 1, true, -.95, 1.9), new T.MeshStandardMaterial({map: label, roughness: .8, side: T.DoubleSide}));
  paper.applyMatrix4(lie.clone().multiply(matrix({y: -1.1, ry: -1.9}))); group.add(paper);

  // Beyond the sea: a shell for soap, a toothbrush, rolls of paper like chalk cliffs ---------------------
  const fan = new T.SphereGeometry(1, 72, 20, 0, TAU, 0, Math.PI / 2), fp = fan.getAttribute('position');
  for (let i = 0; i < fp.count; i++) {
    const x = fp.getX(i), y = fp.getY(i), z = fp.getZ(i), a = Math.atan2(z, x + 1.0), l = Math.hypot(x + 1, z) / 2, rib = Math.cos(a * 15) * .5 + .5, w = 1 + .05 * rib * smooth(.2, 1, l);
    fp.setXYZ(i, x * shell.r * w, y * 3.4 * (.78 + .22 * rib * smooth(.1, .8, l)), z * shell.r * 1.06 * w);
  }
  fan.computeVertexNormals();
  kit.add(china, fan, {x: shell.x, y: bed(shell.x, shell.z) - .1, z: shell.z, ry: 2.5}, 0xf0d9cc, bed(shell.x, shell.z));
  // The candle by which somebody bathed still burns in the shell.
  const wax = new T.MeshPhysicalMaterial({vertexColors: true, roughness: .45, emissive: 0xff8a30, emissiveIntensity: .55});
  kit.add(wax, lathe([[0, 0], [2.5, 0], [2.6, .2], [2.55, 5.6], [2.4, 6.1], [2.0, 6.0], [1.6, 5.5], [0, 5.4]], 40), {x: candle.x, y: 1.6, z: candle.z}, 0xf2dfc0, free);
  for (const [a, h] of [[.4, 2.2], [2.1, 3.4], [3.9, 1.6], [5.2, 2.7]] as const) kit.add(wax, limbOf(2.52, h), {x: candle.x, y: 1.6, z: candle.z, ry: a}, 0xf2dfc0, free);
  kit.add(horn, new T.CylinderGeometry(.06, .06, 1.0, 6), {x: candle.x, y: 7.4, z: candle.z, rz: .15}, 0x1a1512, free);
  const b0 = matrix({x: brush.x, y: bed(brush.x, brush.z) + .45, z: brush.z, ry: -brush.yaw});
  kit.add(horn, box(17, .7, 1.1, .33, 4), b0, 0x2f7f86, free);
  for (let i = 0; i < 11; i++) for (let j = 0; j < 3; j++) kit.add(china, new T.CylinderGeometry(.15, .13, 1.35, 7), b0.clone().multiply(matrix({x: 5.0 + i * .33, y: .95, z: (j - 1) * .33, rx: (random() - .5) * .16, rz: (random() - .5) * .16})), i % 4 === 1 ? 0x9fd0d4 : 0xf4f2ea, free);
  for (const [dx, dz, h] of [[-3.5, -6.5, 0], [3.5, 6.2, 0], [0, 0, 11]] as const) {
    const y = bed(rolls.x + dx, rolls.z + dz) + h, ring = [[2.1, 0], [5.9, 0], [6.1, .3], [6.1, 10.6], [5.9, 10.9], [2.1, 10.9], [2.1, 0]] as const;
    kit.add(terry, lathe(ring, 56), {x: rolls.x + dx, y, z: rolls.z + dz}, 0xe9e6dc, h ? free : y);
  }
  const strip = new T.PlaneGeometry(1, 9.8, 60, 1).rotateX(-Math.PI / 2), sp = strip.getAttribute('position');
  for (let i = 0; i < sp.count; i++) { const t = sp.getX(i) + .5, x = rolls.x - 9 - 26 * t, z = rolls.z + 6 + 13 * t + 3 * Math.sin(t * 4) + sp.getZ(i); sp.setXYZ(i, x, Math.max(-.04, bed(x, z)) + .10 + .7 * Math.max(0, Math.sin(t * 17)) ** 3 * (1 - t) + 4 * smooth(.08, 0, t), z); }
  strip.computeVertexNormals(); kit.add(terry, strip, {}, 0xe9e6dc, free);
  // Foot of the basin, the stool with a towel on it, and a heated rail.
  kit.add(china, lathe([[0, -5], [basin.r, -5], [basin.r, 3], [basin.r - 1, 4.4], [basin.r - 3.2, 8], [basin.r - 4, 20], [basin.r - 3.8, 44], [basin.r - 2, 54], [16, 62], [25, 68], [27, 76], [26, 78], [0, 78]], 56), {x: basin.x, z: basin.z + 1}, 0xe6e6dd, free);
  for (const [x, z] of stool.legs) kit.add(wood, lathe([[0, -6], [1.0, -6], [1.25, 12], [1.05, 13], [1.6, 14.5], [1.05, 16], [1.5, 30], [1.7, stool.y], [0, stool.y]], 24), {x, z}, 0xb98a55, free);
  for (const z of [59, 75]) kit.add(wood, new T.CylinderGeometry(.6, .6, 26, 12), {x: stool.x, y: 9, z, rz: Math.PI / 2}, 0xb98a55, free);
  kit.add(wood, box(34, 2.6, 24, .9, 4), {x: stool.x, y: stool.y + 1, z: stool.z}, 0xc7985f, free);
  const hang = new T.PlaneGeometry(22, 46, 30, 60), hp = hang.getAttribute('position');
  for (let i = 0; i < hp.count; i++) { const u = hp.getX(i), v = 23 - hp.getY(i), over = v < 24, fold = .7 * Math.sin(u * .55 + 1) * smooth(24, 34, v); hp.setXYZ(i, stool.x + u + .4 * Math.sin(v * .3), over ? stool.y + 2.8 + .2 * noise(u * .4, v * .4) : stool.y + 2.8 - (v - 24), over ? stool.z + 11.5 - v : stool.z - 12.6 - fold - .6); }
  hang.computeVertexNormals();
  const hc = new Float32Array(hp.count * 3).fill(1); for (let i = 0; i < hp.count; i++) { const v = Math.floor(i / 31) / 60 * 46; if (v > 36 && v < 38.4 || v > 40 && v < 41) hc.set([.10, .42, .46], i * 3); } hang.setAttribute('color', new T.BufferAttribute(hc, 3));
  kit.add(terry, hang, {}, 0xe2dccb, free);
  for (const x of [76, 122]) kit.add(chrome, new T.CylinderGeometry(1.3, 1.3, 120, 16), {x, y: 62, z: SOUTH - 6}, 0xffffff, free);
  for (let i = 0; i < 15; i++) kit.add(chrome, new T.CylinderGeometry(.95, .95, 46, 14), {x: 99, y: 8 + i * 7.6 + (i > 7 ? 5 : 0), z: SOUTH - 6, rz: Math.PI / 2}, 0xffffff, free);

  // A ball of bath salts that has nearly fizzed away.
  const ball = warp(new T.SphereGeometry(bomb.r, 40, 26), .5, .55, 3), qp = ball.getAttribute('position'), dye = new Float32Array(qp.count * 3), tint = new T.Color();
  for (let i = 0; i < qp.count; i++) { const n = fbm(qp.getX(i) * .5 + 3, qp.getZ(i) * .5 + qp.getY(i) * .6); tint.set(0xe8765a).lerp(new T.Color(0xf4c35a), smooth(.4, .62, n)).lerp(new T.Color(0x6fb7b4), smooth(.62, .74, n)); dye.set(tint.toArray(), i * 3); }
  ball.setAttribute('color', new T.BufferAttribute(dye, 3));
  kit.add(suds, ball, {x: bomb.x, y: -.9, z: bomb.z}, 0xffffff, free);

  // The towel on the drain, heavy with water ------------------------------------------------------------------
  const cell = phone ? .8 : .45, w = towel.hw * 2 + 2, d = towel.hd * 2 + 2, cloth = new T.PlaneGeometry(w, d, Math.round(w / cell), Math.round(d / cell)).rotateX(-Math.PI / 2), tp = cloth.getAttribute('position'), tc = new Float32Array(tp.count * 3), c = Math.cos(towel.yaw), s = Math.sin(towel.yaw);
  for (let i = 0; i < tp.count; i++) {
    const u = tp.getX(i), v = tp.getZ(i), x = towel.x + u * c - v * s, z = towel.z + u * s + v * c, y = bed(x, z);
    tp.setXYZ(i, x, y + .06 * Math.sin(u * 1.1 + 2 * noise(u * .2, v * .2)) - .06, z);
    const stripe = Math.abs(Math.abs(u) - 12.6) < .9 || Math.abs(Math.abs(u) - 10.6) < .35; tint.set(stripe ? 0x1f6a74 : 0xddd5c0); tc.set(tint.toArray(), i * 3);
  }
  cloth.computeVertexNormals(); cloth.setAttribute('color', new T.BufferAttribute(tc, 3));
  kit.add(terry, cloth, {}, 0xffffff, free);

  // On the ground of the sea: hairpins, buttons, a marble, and a ring that somebody has looked for ---------------
  const sunk = (x: number, z: number, y = 0) => ({x, y: bed(x, z) + y, z}), gold = soak(sea, new T.MeshStandardMaterial({vertexColors: true, metalness: 1, roughness: .24}), {scale: 1, cloud: .1});
  for (const [x, z, a] of [[-66, 53, .4], [-63, 56, 1.3], [-41, 4, 2.2], [27, -13, .8], [88, 24, 2.6], [102, -8, .3]] as const) kit.add(chrome, tube([[-2.6, .1, .22], [-1.4, .1, .30], [-.6, .3, .24], [.2, .1, .3], [2.4, .1, .30], [2.75, .1, 0], [2.4, .1, -.3], [-2.4, .1, -.24]], .10, 44, 6), {...sunk(x, z), ry: a}, 0x4a4440, free);
  for (const [x, z, r, col] of [[-57, 38, 1.0, 0xc23b28], [-45, 26, .8, 0xe3b04a], [22, 1, 1.0, 0x2f6a78], [52, 41, .9, 0xe8e0cc], [92, 6, 1.1, 0xc23b28], [106, -34, .9, 0x5a8a4a]] as const) {
    kit.add(china, lathe([[0, .10], [r * .62, .10], [r * .72, .26], [r * .92, .28], [r, .14], [r * .9, 0], [0, 0]], 32), {...sunk(x, z, .05), rx: .07}, col, free);
    for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + .78; kit.add(china, new T.CircleGeometry(r * .11, 10).rotateX(-Math.PI / 2), {...sunk(x + Math.cos(a) * r * .28, z + Math.sin(a) * r * .28, .18)}, 0x14181a, free); }
  }
  kit.add(gold, new T.TorusGeometry(1.0, .16, 14, 48), {...sunk(-52, -14, .55), rx: 1.05, ry: .6}, 0xf0b84e, free);
  kit.add(china, new T.IcosahedronGeometry(.5, 1), {...sunk(-52.2, -15.3, 1.0)}, 0x9fe0ee, free);
  for (const [x, z, col] of [[-47.5, -8, 0x3fa0a8], [66, 55, 0xd87a3a], [18, -9, 0x7ac08a]] as const) kit.add(china, new T.SphereGeometry(.85, 28, 18), sunk(x, z, .85), col, free);
  kit.build(group);
  return {group, clear: [bottle]};
}

export function* buildBath(renderer: T.WebGLRenderer, loader: T.TextureLoader, phone: boolean): Building {
  void loader;
  const scene = new T.Scene(), env = surroundings(renderer), sea = new Sea(renderer, phone);
  scene.background = new T.Color(0x04090d);
  scene.environment = env; scene.environmentIntensity = .72;
  const tracks = new Tracks(renderer, Math.min(renderer.capabilities.maxTextureSize, phone ? 2048 : 4096), printed);
  yield .1;
  const shore = buildShore(sea, tracks.target.texture, phone);
  yield .25;
  const bathtub = buildTub(sea, phone), walls = buildWalls(sea);
  yield .4;
  const things = buildThings(sea, phone);
  yield .6;
  const fleet = buildFleet(sea, phone);
  yield .8;
  const light = buildLighthouse(sea, phone);
  yield .9;
  // The moon stands low over the roofs, so its path lies long on the water.
  const moon = new T.SpotLight(0xa9c8ff, 2.7, 0, .5, .2, 0);
  moon.position.set(430, 190, 92); moon.target.position.set(20, 0, 0);
  moon.castShadow = true; moon.shadow.mapSize.setScalar(phone ? 1024 : 2048); moon.shadow.bias = -.0006; moon.shadow.normalBias = .07; moon.shadow.radius = 2.6;
  const aim = follower(moon, 34, 430, 150);
  const dim = new T.HemisphereLight(0x7fb0cc, 0x0d3a3c, .34), hall = new T.PointLight(0xffa65c, 1150, 120, 1.5), grotto = new T.PointLight(0x5fd6d0, 240, 74, 1.5);
  hall.position.set(-150, 40, 62); grotto.position.set(-8, 4.6, -52);
  const taper = new T.PointLight(0xff9640, 900, 95, 1.45), lamps = [new T.PointLight(0xff9c42, 0, 34, 1.6), new T.PointLight(0xff9c42, 0, 34, 1.6)], candy = new T.Group();
  taper.position.set(candle.x, 10, candle.z);
  const stars = buildStars(candy, bath.stars, (x, z) => Math.max(0, bed(x, z)));
  scene.add(shore, sea.mesh, bathtub.group, walls, things.group, fleet.group, light.group, moon, moon.target, dim, hall, grotto, taper, ...lamps, candy);
  polish(scene, env);
  const under = (x: number, z: number) => smooth(-3, 5, Math.min(tub.hw - Math.abs(x - tub.x), tub.hd - Math.abs(z - tub.z)));
  let dip = 0, dipping = 0, sag = 0, last = {x: 0, z: 0, speed: 0};
  const center = {x: 0, z: 0}, show = {x: rock.x + 2, y: 8, z: rock.z + 10, reach: 2.1};
  return {
    place: bath, scene, tune: barcarolle, stars, corks: true,
    loose: {level: 0, dust: (x, z) => Math.max(0, bed(x, z)), pool: (x, z) => Number(bed(x, z) < -.05), splash: (x, z, power) => sea.ring(x, z, power * 2.2, .34), stain: (x, z, r) => { if (bed(x, z) > .05) tracks.spot(x, z, r); }, light: (x, z) => .55 - .25 * under(x, z)},
    show,
    view: {x: [-147, 153], z: [WALL + 3, SOUTH - 3], title: -.36, rise: -.045, tall: -.24, iris: .70, roof: (x, z) => mix(400, 9.4, smooth(-4, 1, Math.min(tub.hw * 1.05 - Math.abs(x - tub.x), tub.hd * 1.05 - Math.abs(z - tub.z))))},
    voices: {fall: {x: fall.x, z: fall.z, reach: 26}, horn: {x: lampAt.x, z: lampAt.z, reach: 90}},
    dark: (x, z) => mix(.22, .62, smooth(-120, -88, x)) + .38 * under(x, z),
    exposure: ride => mix(1.42, 1.85, under(ride.x, ride.z)),
    follow: ride => tracks.follow(ride),
    float(r, time, dt) {
      const up = r.afloat, c = Math.cos(r.yaw), s = Math.sin(r.yaw), at = (u: number, v: number) => swell(r.x + c * u - s * v, r.z + s * u + c * v, time);
      for (const e of r.events) if (e.kind === 'splash') { dipping -= 7.5 * e.power; }
      const h = Math.min(dt, .05); dipping += (-dip * 62 - dipping * 5.2) * h; dip += dipping * h;
      const pull = dt > 0 ? clamp((r.speed - last.speed) / dt, -40, 40) : 0; sag += (pull * .0042 - sag) * (1 - Math.exp(-dt * 5));
      last = {x: r.x, z: r.z, speed: r.speed};
      if (up <= 0) return;
      const level = (at(1.7, 0) + at(-1.7, 0) + at(0, 1.1) + at(0, -1.1)) / 4, lift = up * (level + clamp(dip, -.55, .4) + .05 * clamp(Math.abs(r.speed) / 14, 0, 1.6));
      r.y += lift;
      r.wheels = r.wheels.map(w => ({...w, y: w.y + lift})) as Ride['wheels'];
      r.pitch += up * (Math.atan2(at(1.7, 0) - at(-1.7, 0), 3.4) + sag + .026 * clamp(r.speed / 14, -1, 1.6) + dip * -.10);
      r.roll += up * (Math.atan2(at(0, 1.1) - at(0, -1.1), 2.2) + clamp(r.drift * .022, -.13, .13));
    },
    move(ride, time, dt, awake) {
      const popped = fleet.live(ride, time, dt, awake);
      if (popped) ride.events.push({kind: 'pop', power: clamp(popped / 4, .2, 1), x: ride.x, z: ride.z});
      for (const e of ride.events) {
        if (e.kind === 'splash') { sea.ring(e.x, e.z, 34 * e.power, 1.5); sea.ring(e.x + Math.cos(ride.yaw) * 1.8, e.z + Math.sin(ride.yaw) * 1.8, 22 * e.power, .9); }
        if (e.kind === 'bump' && bed(e.x, e.z) < -.1) sea.ring(e.x, e.z, 9 * e.power, .7);
      }
      // Whoever stops at the foot of the lighthouse has to step back further to see its lamp.
      const close = smooth(38, 18, Math.hypot(rock.x - ride.x, rock.z - ride.z));
      show.x = rock.x + 2 * (1 - close); show.z = rock.z + 10 * (1 - close); show.y = 8 + 2.5 * close; show.reach = 2.1 + .8 * close;
      light.turn(time, dt, awake); taper.intensity = 900 * (1 + .05 * Math.sin(time * 8.7) + .04 * Math.sin(time * 21));
      grotto.intensity = 240 * (1 + .12 * Math.sin(time * 1.7) + .07 * Math.sin(time * 4.1));
      // Look a little ahead: that is where the waves are seen.
      center.x = ride.x - Math.cos(ride.yaw) * 6; center.z = ride.z - Math.sin(ride.yaw) * 6;
      sea.flow(ride, time, dt, center);
    },
    draw(ride, {camera, sight, size, hidden}) {
      aim.set(clamp(ride.x + sight.x * 20, -140, 145), 0, clamp(ride.z + sight.z * 20, -76, 76));
      fleet.warm(ride.x + sight.x * 9, ride.z + sight.z * 9, lamps);
      sea.reflect(scene, camera, [shore, ...fleet.clear.slice(0, 1), ...things.clear, ...hidden], size);
    },
    paint: () => tracks.paint(),
    wipe() { tracks.wipe(); sea.still(); dip = dipping = sag = 0; },
    rehearse() {},
  };
}
