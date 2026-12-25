// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {BoxGeometry, BufferGeometry, Color, Euler, Float32BufferAttribute, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, Object3D, PlaneGeometry, Quaternion, TorusGeometry, Vector3} from 'three';
import {buildContainer, CONTAINERS} from './container.ts';
import {textured} from './glsl.ts';
import {contact, label, TYPE} from './label.ts';
import {box, chrome, coral, enamel, glass, lathe, part, tube} from './machine.ts';
import {CONTAINER_ORDER, FLAVORS, SAUCES, TOPPINGS, type ToppingID} from './menu.ts';
import {GROOVE, LAID_TALL, LAID_WIDE, Pile, RIDGES, SHARP, STRIDE} from './pile.ts';
import {cylinderCore, pieceGeometry, pieceMaterial} from './pieces.ts';

export type Kind = 'flavor' | 'container' | 'topping' | 'sauce';
export type Item = {kind: Kind; index: number; name: string; group: Group; home: Vector3; /** 0 to 1 while the pointer is over it. */ warm: number; hit: Mesh; reach: number};

const oak = textured(new MeshPhysicalMaterial({color: '#dcb789', roughness: .55, clearcoat: .25, clearcoatRoughness: .4}), 'soft-serve-oak', {
  color: `float g=noise3(vec3(p.x*.09,p.y*2.2+p.z*.4,p.z*1.5));float f=noise3(vec3(p.x*.5,p.y*19.,p.z*17.));
    c*=.86+.2*g+.09*f;c=mix(c,c*vec3(.72,.6,.48),smoothstep(.55,.9,sin((g*3.+p.z*.24+p.y*.5)*9.)*.5+.5)*.3);`,
});

/** Lay a short strand with the real simulation, then keep it as a plain model. */
export function bakeMound(): BufferGeometry {
  const pile = new Pile(), sides = 48, at: number[] = [], shade: number[] = [], index: number[] = [];
  pile.shape = {spread: 2.7, peak: 4.4};
  pile.field.base = r => r < 3.9 ? 0 : -Infinity;
  pile.nozzle.y = 7;
  pile.start();
  for (let i = 0; i < 900 && !(pile.phase === 'lay' && pile.landing.y > 3.1); i++) { pile.nozzle.y = 5 + pile.landing.y; pile.update(1 / 90); }
  pile.stop();
  for (let i = 0; i < 400 && pile.busy; i++) pile.update(1 / 90);
  const {rings, count, field} = pile, step = 2, ring = (n: number) => Math.min(count - 1, Math.max(0, n)) * STRIDE;
  const t = new Vector3(), side = new Vector3(), up = new Vector3(), p = new Vector3();
  let rows = 0;
  for (let n = 0; n < count; n += step, rows++) {
    const i = ring(n), a = ring(n - 1), b = ring(n + 1), heading = rings[i + 4], laid = rings[i + 5];
    t.set(rings[b] - rings[a], rings[b + 1] - rings[a + 1], rings[b + 2] - rings[a + 2]).normalize();
    side.set(-Math.sin(heading), 0, Math.cos(heading));
    up.crossVectors(side, t).normalize();
    side.crossVectors(t, up);
    for (let j = 0; j <= sides; j++) {
      const m = j / sides * Math.PI * 2, r = rings[i + 3] * (1 - GROOVE * (1 - Math.pow(.5 + .5 * Math.cos(m * RIDGES), SHARP)));
      const angle = m - heading - Math.PI / 2 + rings[i + 6];
      p.set(rings[i], rings[i + 1], rings[i + 2]).addScaledVector(side, Math.cos(angle) * r * (1 + (LAID_WIDE - 1) * laid)).addScaledVector(up, Math.sin(angle) * r * (1 + (LAID_TALL - 1) * laid));
      at.push(p.x, p.y, p.z);
      const ox = p.x - rings[i], oy = p.y - rings[i + 1], oz = p.z - rings[i + 2], l = Math.hypot(ox, oy, oz) || 1;
      let dark = 0;
      for (const [h, w] of [[.35, .9], [.9, .5], [1.5, .3]]) dark += Math.max(0, h - field.at(p.x + ox / l * h, p.y + oy / l * h, p.z + oz / l * h)) * w;
      const light = Math.min(1, Math.max(.24, 1 - dark * .55));
      shade.push(light, light, light);
    }
  }
  const row = sides + 1;
  for (let i = 0; i < rows - 1; i++) for (let j = 0; j < sides; j++) { const a = i * row + j, b = a + row; index.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(at, 3));
  g.setAttribute('color', new Float32BufferAttribute(shade, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

function tag(text: string, width: number): Mesh {
  const map = label(1024, 230, c => {
    c.fillStyle = '#fffaf0'; c.fillRect(0, 0, 1024, 230);
    c.fillStyle = '#3a2c28'; c.textAlign = 'center'; c.textBaseline = 'middle';
    let size = 124;
    do c.font = `600 ${size -= 4}px ${TYPE}`; while (c.measureText(text).width > 930);
    c.fillText(text, 512, 122);
  });
  const plate = box(width, width * .225, .16, .07, 2), uv = plate.attributes.uv, at = plate.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, at.getX(i) / width + .5, at.getY(i) / (width * .225) + .5);
  return part(plate, new MeshPhysicalMaterial({map, roughness: .4, clearcoat: 1, clearcoatRoughness: .08}), 0, 0, 0, false);
}

/** Distance between neighboring pieces in a jar, in centimeters. */
const GAP: Record<ToppingID, number> = {sprinkles: .3, chips: .42, peanuts: .45, marshmallows: .5, stars: .45, cookies: .44, berries: .42, loops: .5};
const invisible = new MeshBasicMaterial({visible: false});
let seed = 7;
const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

export class Shelves {
  readonly group = new Group();
  readonly items: Item[] = [];
  readonly hits: Mesh[] = [];
  private readonly pins: Group[] = [];

  constructor() {
    for (const y of [14.6, 27.2, 39.8]) this.board(-31, y, 33);
    for (const y of [21, 34.4]) this.board(31, y, 33);
    this.flavors();
    this.containers();
    this.toppings();
    this.sauces();
    this.number();
  }

  private board(x: number, y: number, width: number): void {
    this.group.add(part(box(width, 1.5, 12, .35, 4), oak, x, y - .75, -16.4));
    // A flat bar on the wall and a strut that carries the front edge.
    for (const s of [-1, 1]) {
      const at = x + s * (width / 2 - 4), strut = part(tube(.26, Math.hypot(6, 6.8), .26, 20), enamel, at, y - 4.6, -18.7);
      strut.rotation.x = Math.atan2(6.8, 6);
      this.group.add(strut, part(box(1, 7.2, .34, .14), enamel, at, y - 5.1, -22.2));
    }
  }

  private add(kind: Kind, index: number, name: string, group: Group, at: Vector3, hit: [number, number, number, number]): Item {
    group.position.copy(at);
    const target = new Mesh(new BoxGeometry(hit[0], hit[1], hit[2]), invisible);
    target.position.set(at.x, at.y + hit[3], at.z);
    const item: Item = {kind, index, name, group, home: at.clone(), warm: 0, hit: target, reach: hit[1]};
    target.userData.item = item;
    this.items.push(item);
    this.hits.push(target);
    this.group.add(group, target);
    return item;
  }

  private shadow(x: number, y: number, z: number, w: number, d: number, strength = .5): void {
    const m = contact(w, d, strength);
    m.position.set(x, y + .02, z);
    this.group.add(m);
  }

  private flavors(): void {
    const mound = bakeMound(), dish = lathe([[0, .18], [2.2, .18], [2.6, 0], [3, .1], [3.9, 1.1], [4.5, 2.5], [4.62, 3.1], [4.74, 3.16], [4.8, 3.06], [4.66, 2.7], [4.2, 1.2], [4.4, 1.2], [4.36, 2.4], [0, 2.4]], 96);
    FLAVORS.forEach((flavor, i) => {
      const g = new Group(), x = -42 + (i % 3) * 11, y = [39.8, 27.2, 14.6][Math.floor(i / 3)];
      const ice = part(mound, new MeshPhysicalMaterial({vertexColors: true, color: new Color().setRGB(flavor.tint[0] / 255, flavor.tint[1] / 255, flavor.tint[2] / 255, 'srgb'), roughness: .46, clearcoat: .1, clearcoatRoughness: .4}), 0, 1.7, 0);
      ice.rotation.y = i * 2.1;
      ice.scale.setScalar(1.06);
      g.add(part(dish, chrome), ice);
      this.add('flavor', i, flavor.name, g, new Vector3(x, y, -15.4), [10.6, 11.5, 11, 4]);
      this.shadow(x, y, -15.2, 12, 11, .55);
      const name = tag(flavor.name, 8.4);
      name.position.set(x, y - .72, -10.28);
      this.group.add(name);
    });
  }

  private containers(): void {
    const tray = part(box(33, 1.3, 11, .55), enamel, 31, .65, 1);
    this.group.add(tray, part(box(33.3, .34, 11.3, .16), coral, 31, .42, 1));
    this.shadow(31, 0, 1.4, 42, 18, .5);
    CONTAINER_ORDER.forEach((id, i) => {
      const spec = CONTAINERS[id], x = 19 + i * 8, tall = id === 'waffle' || id === 'cocoa', rim = tall ? 15.4 : 1.35 + spec.height;
      const g = buildContainer(id, .7);
      this.add('container', i, spec.name, g, new Vector3(x, rim, .4), [7.6, tall ? 15 : 9, 8, tall ? -6 : -3]);
      if (tall) {
        const ring = part(new TorusGeometry(spec.outside(spec.height - 4.6) + .16, .17, 18, 64), chrome, x, rim - 4.6, .4);
        ring.rotation.x = Math.PI / 2;
        this.group.add(ring);
        for (const s of [-1, 1]) this.group.add(part(tube(.17, rim - 5.8), chrome, x + s * (spec.outside(spec.height - 4.6) + .2), (rim - 4.6 + 1.2) / 2, .4));
      } else this.shadow(x, 1.3, .6, 7, 7, .6);
      const name = tag(spec.name, 6.4);
      name.position.set(x, .88, 6.68);
      this.group.add(name);
    });
  }

  private toppings(): void {
    const shell = lathe([[0, 0], [2.55, 0], [2.86, .22], [2.92, .6], [2.92, 6], [2.75, 6.7], [2.45, 7.1], [2.45, 7.5], [2.62, 7.62], [2.62, 7.86], [2.4, 7.9], [2.28, 7.75], [2.28, 7.05], [2.62, 6.5], [2.74, 5.9], [2.74, .55], [2.5, .3], [0, .3]], 72);
    const m = new Matrix4(), q = new Quaternion(), e = new Euler(), one = new Vector3(1, 1, 1), at = new Vector3(), color = new Color();
    TOPPINGS.forEach((topping, i) => {
      const g = new Group(), x = 19 + (i % 4) * 8, y = i < 4 ? 34.4 : 21, top = 5.1, gap = GAP[topping.id], spots: {a: number; r: number; y: number; shade: number}[] = [];
      // Even rows with a little disorder leave no bare patches. Only the front and the top are ever seen,
      // and a darker layer behind fills the chinks.
      const wide = Math.PI + .6, off = () => (random() - .5) * gap * .7;
      for (let layer = 0; layer < 2; layer++) {
        const r = 2.66 - topping.size * 1.02 - layer * gap * .55, step = gap * (1 + layer * .15), across = Math.ceil(wide * r / step), rows = Math.ceil((top - .2) / step);
        for (let n = 0; n < rows; n++) for (let k = 0; k < across; k++)
          spots.push({a: (k + (n + layer) % 2 / 2) / across * wide - .3 + off() / r, r: r - random() * .1, y: Math.max(.3 + topping.size, .3 + topping.size + n * step + off()), shade: layer ? .62 : .84 + random() * .16});
      }
      for (let n = 0, all = Math.round(20 / gap ** 2); n < all; n++) {
        const r = Math.sqrt((n + .5) / all) * 2.42;
        spots.push({a: n * 2.39996, r, y: top + random() * topping.size + (1 - r / 2.7) * .5, shade: .84 + random() * .16});
      }
      const fill = new InstancedMesh(pieceGeometry(topping.id, true), pieceMaterial(topping.id), spots.length);
      spots.forEach((s, n) => {
        at.set(Math.cos(s.a) * s.r, s.y, Math.sin(s.a) * s.r);
        e.set(random() * 6.3, random() * 6.3, random() * 6.3);
        fill.setMatrixAt(n, m.compose(at, q.setFromEuler(e), one));
        fill.setColorAt(n, color.set(topping.colors[Math.floor(random() * topping.colors.length)]).multiplyScalar(s.shade));
      });
      const core = part(cylinderCore(2.5 - topping.size * .9 - gap * .3, top - .3), new MeshPhysicalMaterial({color: topping.colors.reduce((sum, c) => sum.add(new Color(c).multiplyScalar(.4 / topping.colors.length)), new Color(0)), roughness: .9}), 0, .3 + (top - .3) / 2, 0, false);
      // The core has the same outline, so it can cast the shadow for all of them.
      core.castShadow = fill.receiveShadow = true;
      const jar = part(shell, glass, 0, 0, 0, false);
      jar.renderOrder = 3;
      const contents = new Group();
      contents.add(core, fill);
      g.add(contents, jar);
      g.userData.contents = contents;
      this.add('topping', i, topping.name, g, new Vector3(x, y, -15), [7.4, 9.4, 8, 4]);
      this.shadow(x, y, -14.8, 8, 8, .6);
      const name = tag(topping.name, 7.2);
      name.position.set(x, y - .72, -10.28);
      this.group.add(name);
    });
  }

  private sauces(): void {
    const body = lathe([[0, 0], [2.1, 0], [2.4, .25], [2.45, .7], [2.45, 6.2], [2.3, 7.1], [1.8, 7.7]], 72), cap = lathe([[1.95, 7.3], [1.98, 7.4], [1.98, 8.3], [1.8, 8.5], [1.1, 8.7], [.8, 9], [.32, 12], [.26, 12.1], [.16, 12.1], [.14, 11.8]], 64);
    this.group.add(part(box(33, 1.3, 11, .55), enamel, -31, .65, 1), part(box(33.3, .34, 11.3, .16), coral, -31, .42, 1));
    this.shadow(-31, 0, 1.4, 42, 18, .5);
    SAUCES.forEach((sauce, i) => {
      const g = new Group(), x = -43 + i * 8, tint = new Color().setRGB(sauce.color[0] / 255, sauce.color[1] / 255, sauce.color[2] / 255, 'srgb');
      const pale = tint.clone().lerp(new Color('#fff6ea'), .1);
      g.add(part(body, new MeshPhysicalMaterial({color: pale, roughness: .28, clearcoat: 1, clearcoatRoughness: .16})));
      g.add(part(cap, new MeshPhysicalMaterial({color: '#fff6ea', roughness: .4, clearcoat: .6, clearcoatRoughness: .2})));
      this.add('sauce', i, sauce.name, g, new Vector3(x, 1.32, .4), [7.4, 14, 8, 6]);
      this.shadow(x, 1.3, .6, 7, 7, .6);
      const name = tag(sauce.name, 7.4);
      name.position.set(x, .88, 6.68);
      this.group.add(name);
    });
  }

  /** Pins that show the order of the chosen flavors. */
  private number(): void {
    for (const n of ['1', '2']) {
      const pin = new Group(), map = label(256, 256, c => {
        c.fillStyle = '#f4573f'; c.fillRect(0, 0, 256, 256);
        c.fillStyle = '#fff6e8'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `700 170px ${TYPE}`; c.fillText(n, 128, 138);
      });
      const disc = part(tube(1.35, .34, 1.35, 48), chrome), face = new Mesh(new PlaneGeometry(1.7, 1.7), new MeshPhysicalMaterial({map, roughness: .3, clearcoat: 1, clearcoatRoughness: .05}));
      disc.rotation.x = Math.PI / 2;
      const front = part(tube(1.2, .1, 1.2, 48), coral, 0, 0, .15, false);
      front.rotation.x = Math.PI / 2;
      face.position.z = .215;
      pin.add(disc, front, face);
      pin.scale.setScalar(0);
      this.pins.push(pin);
      this.group.add(pin);
    }
  }

  find(kind: Kind, index: number): Item { return this.items.find(i => i.kind === kind && i.index === index)!; }

  update(dt: number, over: Item | undefined, chosen: readonly number[], away: ReadonlySet<Object3D>): void {
    const ease = 1 - Math.exp(-dt * 14);
    for (const item of this.items) {
      item.warm += ((item === over ? 1 : 0) - item.warm) * ease;
      if (away.has(item.group)) continue;
      const on = item.kind === 'flavor' && chosen.includes(item.index) ? .35 : 0;
      item.group.position.y += (item.home.y + item.warm * .7 + on - item.group.position.y) * ease;
      item.group.rotation.y = item.kind === 'flavor' ? item.group.rotation.y + dt * item.warm * .8 : item.group.rotation.y;
    }
    this.pins.forEach((pin, n) => {
      const index = chosen[n], to = index === undefined ? 0 : 1;
      if (index !== undefined) {
        const {home} = this.find('flavor', index);
        pin.position.set(home.x + 3.5, home.y + 3.4, home.z + 5.3);
      }
      pin.scale.setScalar(pin.scale.x + (to - pin.scale.x) * ease);
      pin.visible = pin.scale.x > .02;
    });
  }
}
