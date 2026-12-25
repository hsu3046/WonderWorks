// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {CapsuleGeometry, Color, CylinderGeometry, ExtrudeGeometry, Group, LatheGeometry, Mesh, MeshPhysicalMaterial, Path, Shape, SphereGeometry, TorusGeometry, Vector2, type BufferGeometry, type Material} from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {textured} from './glsl.ts';
import {label, TYPE} from './label.ts';
import {THICK} from './pile.ts';

/** The strand leaves the nozzle here, in world centimeters. */
export const OUTLET = 28.3;

export type Star = {lobes: number; depth: number; power: number};

export const chrome = new MeshPhysicalMaterial({color: '#f4f3f1', metalness: 1, roughness: .1});
export const steel = textured(new MeshPhysicalMaterial({color: '#dcdad6', metalness: 1, roughness: .36}), 'soft-serve-steel', {
  rough: 'r+=.16*(noise3(vec3(p.x*.7,p.y*46.,p.z*46.))-.5)+.1*(noise3(vec3(p.x*.2,p.y*11.,p.z*11.))-.5);',
  color: 'c*=.95+.08*noise3(vec3(p.x*.5,p.y*60.,p.z*60.));',
  bump: 'return noise3(vec3(p.x*.9,p.y*70.,p.z*70.));', depth: .0011,
});
export const enamel = new MeshPhysicalMaterial({color: '#fff4e2', roughness: .38, clearcoat: 1, clearcoatRoughness: .05});
export const coral = new MeshPhysicalMaterial({color: '#f4573f', roughness: .32, clearcoat: 1, clearcoatRoughness: .04});
const dark = new MeshPhysicalMaterial({color: '#1c1a1a', roughness: .7});
export const glass = new MeshPhysicalMaterial({color: '#ffffff', roughness: .03, metalness: 0, transparent: true, opacity: .1, envMapIntensity: 1.6, specularIntensity: 1, depthWrite: false});
// Clear glass keeps its reflections even where it is almost invisible.
glass.onBeforeCompile = shader => {
  shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
    float shine=max(max(totalSpecular.r,totalSpecular.g),totalSpecular.b);
    float rim=pow(1.-saturate(abs(dot(normal,normalize(vViewPosition)))),2.6);
    diffuseColor.a=saturate(opacity*.6+rim*.42+shine*.8);
    outgoingLight=mix(vec3(.86,.95,.93)*.62,totalSpecular/max(diffuseColor.a,.02),saturate(shine/max(diffuseColor.a,.02)));
    #include <opaque_fragment>`);
};
glass.customProgramCacheKey = () => 'soft-serve-glass';

export const metals = [chrome, steel];

export function part(geometry: BufferGeometry, material: Material, x = 0, y = 0, z = 0, cast = true): Mesh {
  const mesh = new Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = cast;
  mesh.receiveShadow = true;
  return mesh;
}
export const box = (w: number, h: number, d: number, r: number, detail = 6) => new RoundedBoxGeometry(w, h, d, detail, Math.min(r, w / 2 - .01, h / 2 - .01, d / 2 - .01));
export const tube = (r: number, h: number, r2 = r, sides = 64) => new CylinderGeometry(r2, r, h, sides);
export const lathe = (points: [number, number][], sides = 96) => new LatheGeometry(points.map(([x, y]) => new Vector2(x, y)), sides);

function screw(): Group {
  const g = new Group(), head = part(lathe([[.44, 0], [.42, .12], [.3, .22], [0, .22]], 32), chrome);
  head.rotation.x = Math.PI / 2;
  const slot = part(box(.5, .09, .06, .02, 1), dark, 0, 0, .2, false);
  slot.rotation.z = .6;
  // A thin dark gap keeps the head apart from the plate behind it.
  const gap = part(tube(.5, .04), dark, 0, 0, .02, false);
  gap.rotation.x = Math.PI / 2;
  g.add(gap, head, slot);
  return g;
}

/** Outline of the opening, slightly wider than the strand it shapes. */
export const ridge = (a: number, {lobes, depth, power}: Star): number => 1 - depth * (1 - Math.pow(.5 + .5 * Math.cos(a * lobes), power));

function mouth(star: Star): BufferGeometry {
  const plate = new Shape(), hole = new Path();
  plate.absarc(0, 0, 1.62, 0, Math.PI * 2, false);
  for (let i = 0; i <= 160; i++) {
    const a = -i / 160 * Math.PI * 2, r = ridge(a, star) * THICK * 1.06;
    if (i) hole.lineTo(Math.cos(a) * r, Math.sin(a) * r); else hole.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  plate.holes.push(hole);
  const g = new ExtrudeGeometry(plate, {depth: .5, bevelEnabled: true, bevelSize: .06, bevelThickness: .06, bevelSegments: 3, curveSegments: 64});
  g.rotateX(Math.PI / 2);
  return g;
}

export class Machine {
  readonly group = new Group();
  /** Follows the rim of the cone. */
  readonly carriage = new Group();
  readonly ring: Mesh;
  readonly lever = new Group();
  readonly knob: Mesh;
  private readonly needle = new Group();
  private readonly tip: Mesh;
  private readonly tanks: {mix: Mesh<BufferGeometry, MeshPhysicalMaterial>; paddle: Group; level: number}[] = [];
  private readonly rods: Mesh[] = [];
  private pull = 0;

  constructor(star: Star) {
    const {group, carriage} = this;
    // Body
    group.add(part(box(25.4, 3.3, 31, 1.3), enamel, 0, 1.65, -5.6));
    group.add(part(box(25.7, .5, 31.3, .25), coral, 0, .62, -5.6));
    group.add(part(box(23.6, 34, 13, 1.8), enamel, 0, 19, -14.8));
    group.add(part(box(19.6, 26.4, .7, .34), chrome, 0, 17.8, -8.15));
    group.add(part(box(19, 25.8, .8, .3), steel, 0, 17.8, -8.08));
    for (const x of [-8.6, 8.6]) for (const y of [6, 29.6]) { const s = screw(); s.position.set(x, y, -7.68); group.add(s); }
    // Head
    group.add(part(box(25, 12.6, 27.4, 3.4, 10), enamel, 0, 38.1, -8));
    group.add(part(box(25.25, .85, 27.65, .42), chrome, 0, 33.2, -8));
    // Tray
    group.add(part(box(17.4, .9, 13, .4), chrome, 0, 3.55, 2.2));
    group.add(part(box(16.2, .2, 11.8, .1), dark, 0, 3.96, 2.2, false));
    const slots = new Shape();
    slots.moveTo(-8, -5.8).lineTo(8, -5.8).lineTo(8, 5.8).lineTo(-8, 5.8);
    for (let i = 0; i < 13; i++) for (const side of [-1, 1]) {
      const x = -6.9 + i * 1.15, h = new Path();
      h.moveTo(x - .24, side * .55).lineTo(x - .24, side * 4.6).absarc(x, side * 4.6, .24, Math.PI, 0, side > 0).lineTo(x + .24, side * .55).absarc(x, side * .55, .24, 0, Math.PI, side > 0);
      slots.holes.push(h);
    }
    const plate = new ExtrudeGeometry(slots, {depth: .16, bevelEnabled: true, bevelSize: .04, bevelThickness: .04, bevelSegments: 2, curveSegments: 10});
    plate.rotateX(-Math.PI / 2);
    group.add(part(plate, steel, 0, 4.08, 2.2));

    // Nozzle
    const low = OUTLET;
    group.add(part(lathe([[4.5, 3.6], [4.5, 3.2], [4.3, 3.05], [2.9, 3], [2.75, 2.8], [2.7, 1.9], [2.5, 1.7], [2.12, 1.62], [2.06, 1.5]]), chrome, 0, low, 0));
    const grip = new Shape();
    for (let i = 0; i <= 288; i++) { const a = i / 288 * Math.PI * 2, r = 2.28 + .07 * Math.cos(a * 36); if (i) grip.lineTo(Math.cos(a) * r, Math.sin(a) * r); else grip.moveTo(r, 0); }
    const knurl = new ExtrudeGeometry(grip, {depth: .72, bevelEnabled: true, bevelSize: .06, bevelThickness: .08, bevelSegments: 2});
    knurl.rotateX(Math.PI / 2);
    group.add(part(knurl, chrome, 0, low + 1.5, 0));
    group.add(part(lathe([[2.05, .72], [1.98, .6], [1.7, .5], [1.66, .3]]), chrome, 0, low, 0));
    this.tip = part(mouth(star), chrome, 0, low + .5, 0);
    group.add(this.tip);
    for (let i = 0; i < 6; i++) { const a = (i + .5) / 6 * Math.PI * 2, s = screw(); s.rotation.x = Math.PI / 2; s.position.set(Math.cos(a) * 3.65, low + 3.05, Math.sin(a) * 3.65); group.add(s); }

    // Lever
    group.add(part(box(3.6, 7.6, .7, .33), chrome, 0, 38.6, 5.75));
    group.add(part(box(1.1, 5.6, .5, .24), dark, 0, 38.6, 5.95, false));
    const arm = part(tube(.42, 7.2, .34, 32), chrome, 0, 3.6, 0);
    this.knob = part(new SphereGeometry(1.55, 48, 32), coral, 0, 7.9, 0);
    this.lever.add(arm, part(tube(.62, .7, .5, 32), chrome, 0, 6.5, 0), this.knob);
    this.lever.position.set(0, 38.4, 5.2);
    group.add(this.lever);

    // Height gauge
    const dial = new Group(), face = label(512, 512, c => {
      c.fillStyle = '#fffaf0'; c.fillRect(0, 0, 512, 512);
      c.translate(256, 256);
      c.strokeStyle = c.fillStyle = '#2b2726';
      for (let i = 0; i <= 28; i++) {
        const a = (-225 + i / 28 * 270) * Math.PI / 180, major = i % 4 === 0;
        c.lineWidth = major ? 9 : 4;
        c.beginPath(); c.moveTo(Math.cos(a) * (major ? 168 : 184), Math.sin(a) * (major ? 168 : 184)); c.lineTo(Math.cos(a) * 208, Math.sin(a) * 208); c.stroke();
        if (major) { c.font = `600 46px ${TYPE}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(i / 2), Math.cos(a) * 128, Math.sin(a) * 128); }
      }
      c.font = `600 38px ${TYPE}`; c.fillText('cm', 0, 118);
    });
    dial.add(part(lathe([[2.75, 0], [2.75, .5], [2.6, .75], [2.35, .7], [2.3, .4]]), chrome).rotateX(Math.PI / 2));
    dial.add(part(new CylinderGeometry(2.36, 2.36, .1, 64), [dark, new MeshPhysicalMaterial({map: face, roughness: .5}), dark] as unknown as Material, 0, 0, .3, false).rotateX(Math.PI / 2).rotateY(Math.PI / 2));
    this.needle.add(part(box(.13, 1.75, .06, .03, 2), coral, 0, .62, 0, false), part(tube(.24, .16, .2, 24), chrome, 0, 0, 0, false).rotateX(Math.PI / 2));
    this.needle.position.z = .48;
    dial.add(this.needle);
    dial.add(part(lathe([[0, .82], [1.2, .78], [2.32, .56]]), glass, 0, 0, 0, false).rotateX(Math.PI / 2));
    dial.position.set(-7.2, 38.6, 5.6);
    group.add(dial);

    // Name plate
    const name = label(1024, 640, c => {
      c.fillStyle = '#2d6a6a'; c.fillRect(0, 0, 1024, 640);
      c.strokeStyle = '#fff0d6'; c.lineWidth = 12; c.beginPath(); c.roundRect(44, 44, 936, 552, 70); c.stroke();
      c.fillStyle = '#fff0d6'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = `italic 800 210px ${TYPE}`; c.fillText('Soft', 400, 220); c.fillText('Serve', 560, 392);
      c.font = `600 44px ${TYPE}`; c.letterSpacing = '12px'; c.fillText('PULL TO SWIRL', 518, 530);
    });
    const plaque = box(6.6, 4.2, .4, .18, 3);
    group.add(part(box(7, 4.6, .4, .19, 3), chrome, 7.2, 38.6, 5.68));
    const uv = plaque.attributes.uv, at = plaque.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, at.getX(i) / 6.6 + .5, at.getY(i) / 4.2 + .5);
    group.add(part(plaque, new MeshPhysicalMaterial({map: name, roughness: .35, clearcoat: 1, clearcoatRoughness: .06}), 7.2, 38.6, 5.8, false));

    // Two tanks, one for each flavor
    for (const x of [-5.8, 5.8]) {
      const tank = new Group();
      tank.position.set(x, 44.3, -7);
      tank.add(part(lathe([[0, 0], [4.9, 0], [5, .2], [5, .7], [4.8, .85], [4.55, .85]]), chrome));
      tank.add(part(lathe([[4.55, .6], [4.6, 1], [4.6, 8.4], [4.5, 8.7]]), glass, 0, 0, 0, false));
      tank.add(part(lathe([[0, 9.9], [.5, 9.85], [.7, 9.5], [.55, 9.2], [1.4, 9.1], [4.3, 8.95], [4.75, 8.8], [4.8, 8.45], [4.5, 8.4]]), chrome));
      const mix = part(this.mixture(), new MeshPhysicalMaterial({color: '#fff6e2', roughness: .42, clearcoat: .5, clearcoatRoughness: .25}), 0, .8, 0, false) as Mesh<BufferGeometry, MeshPhysicalMaterial>;
      const paddle = new Group();
      paddle.add(part(tube(.22, 8.4), chrome, 0, 4.8, 0, false));
      for (let i = 0; i < 3; i++) { const blade = part(new CapsuleGeometry(.2, 3.2, 6, 12), chrome, Math.cos(i * 2.094) * 1.7, 6.5, Math.sin(i * 2.094) * 1.7, false); blade.rotation.set(0, -i * 2.094, Math.PI / 2); paddle.add(blade); }
      tank.add(mix, paddle);
      this.tanks.push({mix, paddle, level: .02});
      group.add(tank);
    }

    // The holder slides on two rods
    for (const x of [-4.4, 4.4]) group.add(part(tube(.42, 25), chrome, x, 17.6, -6.4));
    this.ring = part(new TorusGeometry(1, .075, 24, 96), chrome);
    this.ring.rotation.x = Math.PI / 2;
    carriage.add(this.ring, part(box(11.2, 2.3, 1.7, .5), enamel, 0, 0, -6.3), part(box(11.5, .4, 1.9, .2), coral, 0, -.5, -6.3));
    for (const x of [-.75, .75]) { const rod = part(tube(.19, 1, .19, 24), chrome, x, 0, -3.9); rod.rotation.x = Math.PI / 2; this.rods.push(rod); carriage.add(rod); }
    this.reach(0);
    group.add(carriage);
  }

  private mixture(): BufferGeometry {
    const g = lathe([[0, 0], [4.42, 0], [4.44, .2], [4.44, 5.6], [4.3, 5.85], [3.4, 5.9], [2.4, 6.15], [1.4, 6], [.5, 6.3], [0, 6.35]], 96);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getY(i) > 5.5) {
      const a = Math.atan2(p.getZ(i), p.getX(i)), r = Math.hypot(p.getX(i), p.getZ(i));
      p.setY(i, p.getY(i) + Math.sin(a * 3 + r * 2.2) * .22 * Math.min(1, (4.44 - r) * 1.5));
    }
    g.computeVertexNormals();
    return g;
  }

  /** Slide the ring out from under the nozzle. */
  reach(z: number): void {
    this.ring.position.z = z;
    for (const rod of this.rods) { rod.scale.y = 4.2 + z; rod.position.z = -6 + (4.2 + z) / 2; }
  }
  level(i: number): number { return this.tanks[i].level; }

  setTip(star: Star): void { this.tip.geometry.dispose(); this.tip.geometry = mouth(star); }
  /** The tip turns with the strand it shapes. */
  turnTip(angle: number): void { this.tip.rotation.y = -angle; }
  setTank(i: number, color: Color): void { this.tanks[i].mix.material.color.copy(color); }

  /** Changes when a part that casts a shadow moves. */
  get stir(): number { return this.pull * 43 + this.needle.rotation.z * 47 + this.tanks.reduce((sum, t) => sum + t.level * 53, 0); }

  /** `pulled` is how far down the lever is, from 0 to 1. */
  update(dt: number, state: {flow: number; pulled: number; height: number; filled: boolean[]}): void {
    this.pull += (state.pulled - this.pull) * (1 - Math.exp(-dt * 11));
    this.lever.rotation.x = 1.02 + this.pull * 1.1;
    const to = (135 - Math.min(14, state.height) / 14 * 270) * Math.PI / 180;
    this.needle.rotation.z += (to - this.needle.rotation.z) * (1 - Math.exp(-dt * 7));
    this.tanks.forEach((tank, i) => {
      tank.level += ((state.filled[i] ? 1 : .02) - tank.level) * (1 - Math.exp(-dt * 3.2));
      tank.mix.scale.y = tank.level;
      tank.mix.visible = tank.level > .03;
      tank.paddle.rotation.y += dt * (.25 + state.flow * 4.5) * (i ? -1 : 1);
      tank.mix.rotation.y += dt * state.flow * 1.6 * (i ? -1 : 1);
    });
  }
}
