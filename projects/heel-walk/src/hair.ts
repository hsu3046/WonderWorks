// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Her hair, strand by strand: combed back over the scalp, wound round the tie, and falling from there. A strand is a
// ribbon less than a millimetre wide that always turns its flat side to the camera.
import {
  BufferAttribute, BufferGeometry, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshStandardMaterial, Quaternion, Vector3, type IUniform, type WebGLRenderer,
} from 'three';
import {HEAD} from './figure.ts';
import {UNSEEN} from './mirror.ts';
import {boneIndex, Rig} from './rig.ts';
import {combed, middle, reader, towards, type Scalp} from './scalp.ts';
import scalpData from './scalp.json' with {type: 'json'};
import {clamp, mix, smooth} from './signal.ts';
import {hair, START, tail} from './soft.ts';

const scalp = reader(scalpData as Scalp), COLOUR = 0x2b1b15, TAU = Math.PI * 2;
/** How thick the ponytail is where it is tied, and its fullest. */
export const BOUND = .0092;
export const FULL = .03;
const up = new Vector3(0, 1, 0);

/** A ribbon that faces the camera, lit the way a strand is: it shines across its length, once white and once in its own colour (Kajiya and Kay 1989, Marschner and others 2003). */
function strands(place: string, uniforms: Record<string, IUniform>): MeshStandardMaterial {
  const m = new MeshStandardMaterial({color: COLOUR, roughness: .6, envMapIntensity: .55}); m.customProgramCacheKey = () => place;
  m.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        // edge: the side of the ribbon. tone: light or dark, shift of the shine, how much light gets there, width in millimetres.
        attribute vec4 tone; uniform float tall, thick; varying vec3 vWay; varying vec3 vTone;
        ${place}`)
      .replace('#include <beginnormal_vertex>', 'vec3 way, spot; vec3 objectNormal; float wide, edge; strand(spot, way, objectNormal, wide, edge);')
      .replace('#include <begin_vertex>', 'vec3 transformed = spot;')
      // The head throws its shadow from a little below the strands. Seen from the lamp they stand clear of it.
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n#ifdef USE_SHADOWMAP\nworldPosition.xyz += normalize((modelMatrix * vec4(objectNormal, 0.)).xyz) * .005;\n#endif')
      .replace('#include <project_vertex>', `vec4 mvPosition = modelViewMatrix * vec4(spot, 1.);
        vWay = normalize((modelViewMatrix * vec4(way, 0.)).xyz); vTone = tone.xyz;
        // Far away a strand is never thinner than most of a pixel, or it would flicker.
        float pixel = -mvPosition.z * 2. / (projectionMatrix[1][1] * tall); wide *= thick; wide = max(wide, min(wide * 3.5, pixel * .85));
        mvPosition.xyz += normalize(cross(vWay, mvPosition.xyz)) * edge * wide * .5; gl_Position = projectionMatrix * mvPosition;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWay; varying vec3 vTone;')
      .replace('#include <color_fragment>', 'diffuseColor.rgb *= vTone.x;')
      .replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>
        float ridge(vec3 way, vec3 half_, float sharp) { float c = dot(way, half_); return pow(max(0., 1. - c * c), sharp * .5); }
        void lightStrand(const in IncidentLight light, const in vec3 at, const in vec3 facing, const in vec3 eye, const in vec3 coat, const in PhysicalMaterial material, inout ReflectedLight sum) {
          vec3 way = normalize(vWay), between = normalize(light.direction + eye); float across = sqrt(max(0., 1. - pow2(dot(way, light.direction)))), to = dot(facing, light.direction);
          vec3 lit = light.color * vTone.z; float open = smoothstep(-.15, .45, to);
          sum.directDiffuse += lit * material.diffuseContribution * RECIPROCAL_PI * across * clamp((to + .3) / 1.3, 0., 1.);
          sum.directSpecular += lit * open * (.034 * ridge(normalize(way + facing * (vTone.y - .12)), between, 150.) + material.diffuseContribution * .7 * ridge(normalize(way + facing * (vTone.y + .1)), between, 30.));
        }
        #undef RE_Direct
        #define RE_Direct lightStrand`)
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= vTone.z; reflectedLight.indirectSpecular *= vTone.z * .5;');
  };
  return m;
}

let seed = 5; const random = (): number => (seed = seed * 16807 % 2147483647) / 2147483647, between = (a: number, b: number): number => a + (b - a) * random();
/** Which side of the ribbon a point is on is told by its number: even left, odd right. */
class Ribbons {
  readonly at: number[] = [];
  private readonly way: number[] = [];
  private readonly facing: number[] = [];
  private readonly tone: number[] = [];
  private readonly index: number[] = [];
  /** `wide` in millimetres along the strand, `open` how much light reaches it there. */
  add(points: readonly Vector3[], facing: (p: Vector3, k: number) => Vector3, light: (s: number) => number, wide: (s: number) => number, open: (s: number) => number): void {
    const from = this.at.length / 3, shift = between(-.11, .11), w = new Vector3();
    points.forEach((p, k) => {
      w.copy(points[Math.min(points.length - 1, k + 1)]!).sub(points[Math.max(0, k - 1)]!).normalize(); const n = facing(p, k), s = k / (points.length - 1);
      for (const side of [-1, 1]) { this.at.push(p.x, p.y, p.z); this.way.push(w.x, w.y, w.z); this.facing.push(n.x, n.y, n.z); this.tone.push(light(s), shift, open(s), side * wide(s)); }
      if (k) { const i = from + k * 2; this.index.push(i - 2, i, i - 1, i, i + 1, i - 1); }
    });
  }
  mesh(material: MeshStandardMaterial): Mesh {
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(this.at), 3)); g.setAttribute('tone', new BufferAttribute(new Float32Array(this.tone), 4)); g.setIndex(this.index);
    const small = (list: number[]): BufferAttribute => new BufferAttribute(Int8Array.from(list, v => Math.round(clamp(v, -1, 1) * 127)), 3, true); g.setAttribute('way', small(this.way)); g.setAttribute('normal', small(this.facing));
    return new Mesh(g, material);
  }
}

const knot = tail.root.clone().addScaledVector(tail.way, .006), across = up.clone().cross(tail.way).normalize(), over = tail.way.clone().cross(across).normalize();
/** A place on the ring through which all hair passes, on the side from which a strand comes. */
const ring = (turn: number, r: number, along: number, to: Vector3): Vector3 => { const a = turn * Math.PI / 180; return to.copy(knot).addScaledVector(tail.way, along).addScaledVector(over, Math.cos(a) * r).addScaledVector(across, Math.sin(a) * r); };

/** A hair is finest at its root and lets a little of the skin shine through. It takes on its own colour within so many degrees. */
const rooted = (far: number, within: number): number => 1 + 1.5 * (1 - smooth(far / within)) ** 2;

/** Everything that keeps its shape: the scalp, the short hairs at its edge, and the strand that is wound round the tie. */
function still(share: number, material: MeshStandardMaterial): Mesh {
  const all = new Ribbons(), d = new Vector3(), e = new Vector3(), surface = (turn: number, far: number, lift: number, to: Vector3, straight = false): Vector3 => { const t = straight ? turn : combed(turn, far); return to.copy(towards(t, far, d)).multiplyScalar(scalp.high(t, far) + lift).add(middle); };
  const out = (p: Vector3): Vector3 => e.copy(p).sub(middle).normalize();
  // A comb leaves its mark: neighbours lie together in flat locks of all widths, with a shallow groove between them.
  const bumps = Array.from({length: 720}, () => random()), rough = (x: number): number => { const i = Math.floor(x), u = smooth(x - i), at = (k: number): number => bumps[(k % 720 + 720) % 720]!; return mix(at(i), at(i + 1), u); };
  const lock = (turn: number, far: number): number => { const t = turn + 2.4 * Math.sin(far * .035 + turn * .07); return .5 * rough(t / 6) + .3 * rough(t / 2.5 + 200) + .2 * rough(t / 1.2 + 420); };
  const waver = (a: number): number => .7 * Math.sin(a * 23 + 1) + .5 * Math.sin(a * 41 + 2) + .5 * Math.sin(a * 97);
  for (let i = 0; i < 4600 * share; i++) {
    // Most strands start at the hairline, the others somewhere on the way.
    // The hairline is no line: it wavers, and the hair there stands thinly at first and closer and closer further back.
    const turn = between(0, 360), line = scalp.line(turn) + waver(turn / 180 * Math.PI), edge = random() < .7, start = edge ? line + (Math.abs(turn - 180) < 104 && Math.abs(turn - 180) > 50 ? -1 : 3.4) - 15 * Math.sqrt(random()) : Math.max(20, line * Math.sqrt(random())), n = Math.max(3, Math.ceil((start - 5.5) / 7)), own = between(.0002, .0019), wave = between(0, TAU), stray = between(-.9, .9), points: Vector3[] = [];
    for (let k = 0; k <= n; k++) {
      const far = k ? 5.5 + (n - k) * 7 : start, s = (start - far) / (start - 5.5), root = smooth(s * start / 9), groove = lock(turn, far), p = surface(turn + stray * Math.sin(far * .045 + wave), far, mix(-.0002, own * .55 + groove * .0015, root), new Vector3());
      points.push(p.lerp(ring(turn, BOUND * between(.93, 1.05), .001, new Vector3()), smooth((17 - far) / 11.5)));
    }
    const light = between(.7, 1.3) * mix(.8, 1.15, lock(turn, start * .6));
    const thick = between(.7, .95);
    all.add(points, out, s => light * (edge ? rooted(s * start, 6) : 1), s => thick * mix(.16, 1, smooth(s * start / 20)), s => mix(.62, 1, smooth((lock(turn, mix(start, 5, s)) - .2) / .5)) * mix(1, .62, smooth((s - .86) / .14)));
  }
  // Fine short hair in front of the ears, on the forehead and in the neck, too short to be tied.
  for (let i = 0; i < 760 * share; i++) {
    const turn = between(0, 360), line = scalp.line(turn), long = between(4, 12), points: Vector3[] = [], lift = between(.0004, .002), away = between(-4, 4), start = line + 4.6 - 6.5 * Math.sqrt(random());
    for (let k = 0; k <= 6; k++) { const s = k / 6; points.push(surface(turn + away * s * s, start - long * s, -.0002 + lift * Math.sin(s * 2.4), new Vector3())); }
    const light = between(.8, 1.3); all.add(points, out, s => light * rooted(s * long, 6), s => .3 * Math.sin(Math.PI * mix(.12, .97, s)), () => .9);
  }
  // In front of the ears the hair is combed up and back over them. Once it has passed them it runs with the strands from the temple.
  for (const [k, reach] of (scalpData as Scalp).side.entries()) for (let i = 0; i < 560 * share; i++) {
    const f = random() * (reach.length - 1), from = 92 + f * 2, low = mix(reach[Math.floor(f)]!, reach[Math.ceil(f)]!, f % 1) - (from < 101 ? 3 : 0), down = Math.sqrt(random()), a = mix(83, low + .8, down), to = mix(63, 80, down) + between(-3, 3), end = between(34, 62), n = Math.ceil((from - end) / 5), own = between(0, .0012), points: Vector3[] = []; if (low < 85) continue;
    for (let j = 0; j <= n; j++) { const far = j ? end + (n - j) * 5 : from, turned = mix(a, combed(to, far), smooth((from - far) / 19) ** .8); points.push(surface(k ? 360 - turned : turned, far, mix(-.0002, own * .55 + lock(k ? 360 - to : to, far) * .0015 + .0003, smooth((from - far) / 9)), new Vector3(), true)); }
    const light = between(.7, 1.3) * mix(.8, 1.15, lock(k ? 360 - to : to, 50)), thick = between(.7, .95); all.add(points, out, s => light * rooted(s * (from - end), 6), s => thick * mix(.16, 1, smooth(s * (from - end) / 16)) * mix(1, .06, smooth((s - .4) / .55)), s => mix(.66, 1, smooth((lock(k ? 360 - to : to, mix(from, end, s)) - .2) / .5)));
  }
  // Wound round the tie.
  for (let i = 0; i < 230 * share; i++) {
    const from = between(0, TAU), long = between(2.2, 4.6), x = between(-.0055, .0065), points: Vector3[] = [], r = BOUND + .0026 * Math.sqrt(Math.max(0, 1 - (x / .0072) ** 2)) + between(0, .0007), lean = between(-.0012, .0012), light = between(.7, 1.15), centre = knot.clone().addScaledVector(tail.way, .0055);
    for (let k = 0; k <= 16; k++) { const a = from + long * k / 16; points.push(ring(a / TAU * 360, r, .0055 + x + lean * Math.sin(a), new Vector3())); }
    all.add(points, p => e.copy(p).sub(centre).addScaledVector(tail.way, -e.dot(tail.way)).normalize(), () => light, s => .85 * smooth(Math.min(s, 1 - s) * 8), () => mix(.55, 1, 1 - Math.abs(x) / .0068));
  }
  return all.mesh(material);
}

const REACH = 26;
/** The strands that fall. Every one follows the three that are worked out, at its own distance from them. */
function falling(share: number, material: MeshStandardMaterial): Mesh {
  const n = Math.round(1900 * share), g = new InstancedBufferGeometry(), step = new Float32Array((REACH + 1) * 2 * 3), index: number[] = [];
  for (let k = 0; k <= REACH; k++) { step.set([k / REACH, -1, 0, k / REACH, 1, 0], k * 6); if (k) { const i = k * 2; index.push(i - 2, i, i - 1, i, i + 1, i - 1); } }
  g.setAttribute('position', new BufferAttribute(step, 3)); g.setIndex(index); g.instanceCount = n;
  const place = new Float32Array(n * 4), habit = new Float32Array(n * 4), tone = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const stray = random() < .022, out = stray ? between(.9, 1.15) : Math.sqrt(between(.16, 1)), angle = between(0, TAU), bundle = Math.floor(random() * 23), along = bundle % 3;
    // Around the tail, how far out, how long, which of the three.
    place.set([angle, out, stray ? between(.3, .7) : mix(.56, 1, Math.pow(random(), .62)) * [1, .95, .9][along]!, along], i * 4);
    habit.set([bundle * 2.4 + between(-.35, .35), stray ? between(.5, 1.2) : between(.75, 1.15), between(-.22, .22), stray ? 1 : 0], i * 4);
    tone.set([between(.7, 1.28), between(-.11, .11), mix(.3, 1, out * out), stray ? .45 : between(.75, 1)], i * 4);
  }
  for (const [name, list] of [['place', place], ['habit', habit], ['tone', tone]] as const) g.setAttribute(name, new InstancedBufferAttribute(list, 4));
  return new Mesh(g, material);
}
const STILL = 'attribute vec3 way; void strand(out vec3 spot, out vec3 along, out vec3 facing, out float wide, out float edge) { spot = position; along = way; facing = normal; wide = abs(tone.w) * .001; edge = sign(tone.w); }'.replaceAll('along', 'along_');
const FALLING = `attribute vec4 place; attribute vec4 habit; uniform vec3 nodes[${hair.chains * hair.nodes}]; uniform vec3 side;
  vec3 node(int n, int k) { return nodes[n * ${hair.nodes} + clamp(k, 0, ${hair.nodes - 1})]; }
  vec3 chain(int n, float s) { float f = clamp(s, 0., .9999) * ${hair.nodes - 1}.; int k = int(f); float u = f - float(k); vec3 a = node(n, k - 1), b = node(n, k), c = node(n, k + 1), d = node(n, k + 2); return b + .5 * u * (c - a + u * (2. * a - 5. * b + 4. * c - d + u * (3. * (b - c) + d - a))); }
  // Hair is stiff: it leaves the tie in a bow and not with a kink.
  vec3 bow(int n, float s) { float w = min(s, .075); return .25 * chain(n, s - w) + .5 * chain(n, s) + .25 * chain(n, min(1., s + w)); }
  vec3 middleAt(float s) { vec3 first = bow(0, s); int n = int(place.w + .5); return n == 0 ? first : mix(first, bow(n, s), .75 * smoothstep(0., 1., s) + .1); }
  vec3 follow(float s, out vec3 outwards) {
    vec3 c = middleAt(s), way_ = normalize(middleAt(min(1., s + .02)) - middleAt(max(0., s - .02))), u = normalize(side - way_ * dot(side, way_)), v = cross(way_, u);
    // Bound at the tie, full below it, thinner towards the ends.
    float full = mix(${BOUND}, ${FULL}, smoothstep(0., 1., s / .34)) * mix(1., .5, smoothstep(.35, 1., s)), a = place.x + habit.z * s * 2.5;
    // Locks of one bundle bend together, more so towards the ends.
    float bend = .0065 * habit.y * s * s; vec2 on = vec2(cos(a), sin(a) * .84) * place.y * full + bend * vec2(sin(s * 11. + habit.x), cos(s * 9. + habit.x * 1.7)) + habit.w * .02 * s * vec2(sin(habit.x * 3. + s * 5.), cos(habit.x * 5. + s * 4.));
    outwards = normalize(u * cos(a) + v * sin(a)); return c + u * on.x + v * on.y;
  }
  void strand(out vec3 spot, out vec3 along_, out vec3 facing, out float wide, out float edge) {
    float s = position.x * place.z; vec3 other; spot = follow(s, facing); along_ = normalize(follow(s + .012, other) - follow(max(0., s - .012), other));
    wide = tone.w * .001 * (1. - .9 * smoothstep(.62, 1., position.x)); edge = position.y;
  }`;

export class Hair extends Group {
  private readonly head = new Group();
  private readonly nodes = {value: Array.from({length: hair.chains * hair.nodes}, () => new Vector3())};
  private readonly side = {value: new Vector3(1, 0, 0)};
  constructor(share: number) {
    super(); const tall = {value: 1000}, thick = {value: share ** -.5}, fixed = strands(STILL, {tall, thick}), loose = strands(FALLING, {tall, thick, nodes: this.nodes, side: this.side});
    const [cap, fall] = [still(share, fixed), falling(share, loose)]; this.head.add(cap); cap.position.copy(Rig.pivots[boneIndex.get('head')!]!).negate(); this.head.scale.setScalar(HEAD); this.add(this.head, fall);
    for (const m of [cap, fall]) {
      m.frustumCulled = false; m.receiveShadow = true; m.layers.set(UNSEEN);
      m.onBeforeRender = (renderer: WebGLRenderer) => { tall.value = renderer.getRenderTarget()?.height ?? renderer.domElement.height; };
    }
  }
  /** `place` and `turn` of the head, and where everything that hangs is now. */
  show(place: Vector3, turn: Quaternion, x: Float32Array): void {
    this.head.position.copy(place); this.head.quaternion.copy(turn); this.side.value.set(1, 0, 0).applyQuaternion(turn); this.nodes.value.forEach((v, i) => v.fromArray(x, (START.hair + i) * 3));
  }
}
