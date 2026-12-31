// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The runway: a long polished floor, a wall of light beside it, a gate behind it, lamps above and guests in the dark.
// Everything that changes is worked out from the time and from her steps, so any moment looks the same every time.
import {
  AdditiveBlending, BackSide, BoxGeometry, Color, CylinderGeometry, DirectionalLight, FogExp2, Group, HemisphereLight, InstancedBufferAttribute, InstancedMesh, Matrix4,
  Mesh, MeshBasicMaterial, MeshLambertMaterial, MeshStandardMaterial, PlaneGeometry, PMREMGenerator, Quaternion, Scene, ShaderMaterial, SpotLight, Vector2, Vector3, Vector4,
  type BufferGeometry, type Camera, type Material, type PerspectiveCamera, type WebGLRenderer,
} from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {Backstage, DEEP, GATE, OPEN, PANEL, REACH, SIDE} from './backstage.ts';
import {Beams} from './beams.ts';
import {Crowd, frame, shown, sides, star} from './crowd.ts';
import {readExtra, type Walk} from './gait.ts';
import {Mirror, UNSEEN} from './mirror.ts';
import {BEGIN} from './show.ts';
import {mix, ramp} from './signal.ts';

/** The runway is 3 m wide and runs from the gate to the press. */
const WIDE = 3, END = 11.9, HALL = -.3, WALL = 3.3, TALL = 4.4, STEPS = 14;
const light = {
  t: {value: 0}, her: {value: new Vector2()}, open: {value: 0}, last: {value: 0}, study: {value: 0},
  /** Where and how long ago each shoe came down: x, z, seconds, weight. */
  steps: {value: Array.from({length: STEPS}, () => new Vector4(0, 0, 99, 0))},
};
const room = `uniform float t, open, last, study; uniform vec2 her; uniform vec4 steps[${STEPS}]; varying vec3 vRoom;`;
const toRoom = 'varying vec3 vRoom; void main() { vec4 p = modelMatrix * vec4(position, 1.); vRoom = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }';
const shine = (fragment: string, extra: object = {}): ShaderMaterial => new ShaderMaterial({uniforms: light, vertexShader: toRoom, fragmentShader: room + fragment, ...extra});

/** Slow cloth of light, brightest beside her. Each step sends a ring through it. */
const wallLight = `
  vec3 wall(float z, float y) {
    float a = 1.75 + .5 * sin(z * .52 + t * .33) + .2 * sin(z * 1.27 - t * .47), b = 2.35 + .42 * sin(z * .41 - t * .24 + 1.7), wide = .42 + .2 * sin(z * .73 + t * .2);
    float near = exp(-pow((z - her.y) / 2.7, 2.)), k = exp(-pow((y - a) / wide, 2.)), l = exp(-pow((y - b) / (wide * 2.3), 2.)), crest = exp(-pow((y - a - wide * .55) / .085, 2.));
    float ring = 0.;
    for (int i = 0; i < ${STEPS}; i++) { float r = length(vec2(z - steps[i].y, y + .1)), age = steps[i].z, gap = (r - .5 - age * 2.3) / (.22 + age * .3); ring += exp(-gap * gap) * exp(-age * 2.1) * steps[i].w; }
    vec3 low = mix(vec3(.105, .066, .05), vec3(.022, .02, .027), smoothstep(-.2, 3.4, y));
    vec3 c = low * (.75 + .6 * near) + vec3(1., .74, .55) * (.42 * k + .1 * l) * (.3 + .7 * near) + vec3(1., .9, .8) * crest * .42 * (.2 + .8 * near) + vec3(1., .8, .64) * ring * .26;
    return c * mix(.3, 1., open) * (1. + .22 * last) * mix(1., .55, study);
  }`;

function hall(): Scene {
  // What the patent leather reflects: two lines of light above, the wall on one side, the gate, and a soft lamp in front.
  const s = new Scene(), box = (w: number, h: number, d: number, x: number, y: number, z: number, r: number, g: number, b: number): void => {
    const m = new Mesh(new BoxGeometry(w, h, d), new MeshBasicMaterial()); (m.material as MeshBasicMaterial).color.setRGB(r, g, b); m.position.set(x, y, z); s.add(m);
  };
  const shell = new Mesh(new BoxGeometry(14, 9, 24), new MeshBasicMaterial({side: BackSide})); (shell.material as MeshBasicMaterial).color.setRGB(.018, .018, .022); shell.position.y = 3.6; s.add(shell);
  box(14, .1, 24, 0, -1.2, 0, .03, .028, .028); box(.1, 1.1, 14, 4, 1.1, 0, 2.4, 1.95, 1.6); box(.1, 2.2, 16, 4.1, 1.4, 0, .5, .4, .34);
  for (const x of [-1.6, 1.6]) box(.24, .06, 13, x, 4, 0, 9, 8.8, 8.6);
  box(3, 1.2, .1, -1.6, 4.4, 7, 7, 6.6, 6); box(1.4, 2.4, .1, 0, .6, -7, 5, 4.4, 3.8); return s;
}

/** The black floor: matt paint under lacquer. The reflection grows towards the horizon and is a little uneven. */
function polish(mirror: Mirror): MeshLambertMaterial {
  // Its shine comes from the mirror alone, so the lamps behind her must not add one of their own.
  const m = new MeshLambertMaterial({color: 0x1f1d1c});
  m.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, light, {mirror: {value: mirror.target.texture}, mirrorAt: {value: mirror.matrix}});
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 mirrorAt; varying vec4 vMirror; varying vec3 vRoom;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvec4 inRoom = modelMatrix * vec4(position, 1.); vRoom = inRoom.xyz; vMirror = mirrorAt * inRoom;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\nuniform sampler2D mirror; varying vec4 vMirror; ${room}
      float speck(vec2 p) { return fract(sin(dot(floor(p), vec2(12.9898, 78.233))) * 43758.5453); }
      float cloud(vec2 p) { vec2 f = smoothstep(0., 1., fract(p)); return mix(mix(speck(p), speck(p + vec2(1., 0.)), f.x), mix(speck(p + vec2(0., 1.)), speck(p + 1.), f.x), f.y); }`)
      .replace('#include <opaque_fragment>', `
        vec2 seen = vMirror.xy / vMirror.w; float far = length(vViewPosition), wear = cloud(vRoom.xz * vec2(5., 1.3)) * .6 + cloud(vRoom.zx * 13.) * .4;
        float facing = max(dot(normal, normalize(vViewPosition)), 0.), fresnel = .05 + .95 * pow(1. - facing, 5.), smear = clamp(.05 / max(far * .22, .5), .004, .03);
        // Each reading is as wide as the gap to the next one, or a thin line of light would come back as several.
        float soft = max(1. + wear, log2(max(1., smear * float(textureSize(mirror, 0).y) * .95)));
        vec3 image = textureLod(mirror, seen, soft - .3).rgb * .28;
        image += textureLod(mirror, seen + vec2(0., -.55 * smear), soft).rgb * .22 + textureLod(mirror, seen + vec2(0., .6 * smear), soft).rgb * .2;
        image += textureLod(mirror, seen + vec2(0., -1.2 * smear), soft + .3).rgb * .15 + textureLod(mirror, seen + vec2(0., 1.4 * smear), soft + .3).rgb * .15;
        outgoingLight += min(image, vec3(3.)) * fresnel / (1. + fresnel * .9) * (1.08 - .3 * wear) * mix(1., .6, study);
        float rings = 0.;
        for (int i = 0; i < ${STEPS}; i++) { float age = steps[i].z, gap = (length(vRoom.xz - steps[i].xy) - .06 - age * .95) / (.018 + age * .07); rings += exp(-gap * gap) * exp(-age * 3.4) * steps[i].w; }
        outgoingLight += vec3(1., .74, .56) * rings * .13 * smoothstep(1.5, 1.35, vRoom.z < ${BEGIN.toFixed(1)} ? 0. : abs(vRoom.x)) + vec3(.03, .03, .032) * study;
        #include <opaque_fragment>`);
  };
  return m;
}

export class Stage {
  readonly scene = new Scene();
  private readonly key = new SpotLight(0xfff1e2, 3.6, 0, .36, .85, 0);
  /** Straight down on her, wherever she is on the runway. */
  private readonly top = new SpotLight(0xffecd8, 0, 0, .17, .8, 0);
  private readonly rims: DirectionalLight[];
  private readonly side = new DirectionalLight(0xffdcc0, .8);
  private readonly sky = new HemisphereLight(0xdfe6f2, 0x4a4038, .3);
  private readonly mirror: Mirror;
  private readonly beams: Beams;
  readonly crowd = new Crowd();
  readonly backstage = new Backstage(light.her, [this.crowd]);
  private readonly front: Mesh[] = [];
  private readonly her = new Vector3();
  private readonly warm = new Color(1, .84, .68);
  private readonly cool = new Color(.86, .92, 1);

  constructor(renderer: WebGLRenderer, still: boolean) {
    const {scene} = this; scene.background = new Color(0x050506); scene.fog = new FogExp2(0x060607, .032);
    const pmrem = new PMREMGenerator(renderer), around = hall(); scene.environment = pmrem.fromScene(around, .02).texture; scene.environmentIntensity = .55; pmrem.dispose();
    around.traverse(o => { if (o instanceof Mesh) { o.geometry.dispose(); (o.material as Material).dispose(); } });

    const add = (geometry: BufferGeometry, material: Material, x: number, y: number, z: number, unseen = false): Mesh => { const m = new Mesh(geometry, material); m.position.set(x, y, z); if (unseen) m.layers.set(UNSEEN); scene.add(m); return m; };
    const dark = new MeshLambertMaterial({color: 0x08080a}), long = END - BEGIN, middle = (END + BEGIN) / 2;

    // The runway, its lit edges, and the floor of the hall below.
    const floors = ([[WIDE, long, middle], [SIDE * 2, BEGIN - DEEP, (BEGIN + DEEP) / 2]] as const).map(([w, l, z]) => { const m = new Mesh(new PlaneGeometry(w, l).rotateX(-Math.PI / 2)); m.position.z = z; m.receiveShadow = true; scene.add(m); return m; });
    this.mirror = new Mirror(floors); const lacquer = polish(this.mirror); for (const floor of floors) floor.material = lacquer;
    add(new PlaneGeometry(40, 40).rotateX(-Math.PI / 2), dark, 0, HALL, 2, true);
    for (const s of [-1, 1]) {
      add(new BoxGeometry(.05, -HALL, long), dark, s * (WIDE / 2 - .03), HALL / 2 - .012, middle, true);
      add(new BoxGeometry(.026, .024, long), shine('void main() { float near = exp(-pow((vRoom.z - her.y) / 1.7, 2.)); gl_FragColor = vec4(vec3(1., .9, .79) * (1.15 + 1.1 * near) * mix(.5, 1., open), 1.); }'), s * (WIDE / 2 + .006), .003, middle);
      // Light that spills from the edge onto the floor of the hall.
      add(new PlaneGeometry(.9, long).rotateX(-Math.PI / 2), shine(`void main() { float d = abs(abs(vRoom.x) - 1.5) / .9; gl_FragColor = vec4(vec3(1., .85, .7) * pow(max(0., 1. - d), 2.6) * .16 * (.5 + exp(-pow((vRoom.z - her.y) / 1.9, 2.))) * mix(.3, 1., open), 1.); }`, {transparent: true, depthWrite: false, blending: AdditiveBlending}), s * (WIDE / 2 + .45), HALL + .004, middle, true);
    }
    add(new BoxGeometry(WIDE, .024, .026), shine('void main() { gl_FragColor = vec4(vec3(1., .9, .79) * (1.15 + 1.4 * last), 1.); }'), 0, .003, END);
    add(new PlaneGeometry(WIDE, -HALL), dark, 0, HALL / 2 - .012, END + .001, true);

    // The wall of light. Seen from behind it is not there, so a camera may stand anywhere.
    add(new PlaneGeometry(long + 1.4, TALL - HALL).rotateY(-Math.PI / 2), shine(`${wallLight} void main() {
      vec3 c = wall(vRoom.z, vRoom.y); float seam = abs(fract(vRoom.z / 1.2) - .5) * 1.2, edge = fwidth(vRoom.z) * 1.2 + .002; c *= 1. - .16 * smoothstep(edge, 0., .6 - seam);
      c *= smoothstep(${HALL.toFixed(1)}, ${(HALL + .25).toFixed(2)}, vRoom.y) * .85 + .15; gl_FragColor = vec4(c, 1.); }`), WALL, (TALL + HALL) / 2, middle + .7);

    // The gate she came through: a dark front with a tall opening, frames of light that step back behind it, and a bright wall across the passage.
    const open = OPEN, high = GATE, front = (w: number, h: number, x: number, y: number): void => { this.front.push(add(new PlaneGeometry(w, h), dark, x, y, BEGIN)); };
    for (const s of [-1, 1]) front(9 - open, TALL - HALL, s * (9 + open) / 2, (TALL + HALL) / 2); front(open * 2, TALL - high, 0, (TALL + high) / 2);
    const frames: BufferGeometry[] = [], bar = (w: number, h: number, x: number, y: number, z: number): void => { const g = new BoxGeometry(w, h, .03); g.translate(x, y, z); frames.push(g); };
    for (let i = 0; i < 3; i++) { const z = BEGIN - i * (REACH - .03) / 2 + .01, w = i ? .017 : .026; for (const s of [-1, 1]) bar(w, high, s * open, high / 2, z); bar(open * 2 + w, w, 0, high, z); }
    add(mergeGeometries(frames), shine(`void main() { float deep = ${BEGIN.toFixed(1)} - vRoom.z, run = .5 + .5 * sin(deep * 5. - t * 1.5); gl_FragColor = vec4(vec3(1., .88, .76) * mix(2.5, 1.2, deep) * mix(1., .55 + .7 * run, .6), 1.); }`), 0, 0, 0);
    add(new PlaneGeometry(PANEL.half * 2, PANEL.high), shine(`void main() { float y = vRoom.y / 2.7, x = vRoom.x / ${PANEL.half.toFixed(2)}, seam = smoothstep(.006, .012, abs(abs(vRoom.x) - .64)); gl_FragColor = vec4(mix(vec3(1., .86, .72), vec3(.5, .34, .26), y) * (1. - .55 * x * x) * (1.05 - .4 * y) * mix(.72, 1., seam), 1.); }`), 0, PANEL.high / 2, DEEP + .006);
    const inside = new MeshStandardMaterial({color: 0x17130f, roughness: .8, emissive: 0x3a2517, emissiveIntensity: .32});
    for (const s of [-1, 1]) add(new PlaneGeometry(REACH, high).rotateY(-s * Math.PI / 2), inside, s * open, high / 2, BEGIN - REACH / 2);
    add(new PlaneGeometry(open * 2, REACH).rotateX(Math.PI / 2), inside, 0, high, BEGIN - REACH / 2);
    scene.add(this.backstage);
    // Air that glows in front of the opening.
    add(new PlaneGeometry(5, 4.6), shine(`void main() { vec2 p = vec2(max(abs(vRoom.x) - .7, 0.), vRoom.y > 1.35 ? max(vRoom.y - 2.6, 0.) : 0.); gl_FragColor = vec4(vec3(1., .8, .64) * .05 * exp(-length(p) * 2.1), 1.); }`, {transparent: true, depthWrite: false, blending: AdditiveBlending}), 0, 2, BEGIN + .3, true);

    // Two trusses along the walk and one across the gate, with the lamps that hang from them.
    const lamps: {at: Vector3; slope: number}[] = [];
    for (let i = 0; i < 9; i++) lamps.push({at: new Vector3(-2.4 + i * .6, 3.62, BEGIN + .5), slope: .042});
    for (let i = 0; i < 12; i++) for (const s of [-1, 1]) lamps.push({at: new Vector3(s * 1.95, 4.35, -3.3 + i * 1.36), slope: .082});
    this.beams = new Beams(lamps); scene.add(this.beams, this.truss(), this.crowd);

    this.key.castShadow = true; this.key.shadow.mapSize.set(2048, 2048); this.key.shadow.bias = -.0004; this.key.shadow.normalBias = .014; this.key.shadow.radius = 4; this.key.shadow.camera.near = 2; this.key.shadow.camera.far = 9;
    this.rims = [new DirectionalLight(0xe3ecff, 1.9), new DirectionalLight(0xffe2c6, 1.5)];
    scene.add(this.key, this.key.target, this.top, this.top.target, this.sky); for (const l of [...this.rims, this.side]) scene.add(l, l.target);

    const flash = shine('varying float vPop; varying vec2 vAcross; void main() { float r = dot(vAcross, vAcross); gl_FragColor = vec4(vec3(.9, .95, 1.) * (exp(-40. * r) * 16. + exp(-5. * r) * (1. - smoothstep(.5, 1., r)) + exp(-300. * vAcross.y * vAcross.y - 5. * vAcross.x * vAcross.x) * .8) * vPop, 1.); }', {transparent: true, depthWrite: false, blending: AdditiveBlending});
    flash.vertexShader = `${shown} uniform float t, last; attribute float phase; varying float vPop; varying vec2 vAcross;
      void main() { vec4 p = viewMatrix * instanceMatrix * vec4(0., 0., 0., 1.); float beat = fract(t * .61 + phase); vPop = last * exp(-beat * 11.) * step(.5, shown((instanceMatrix * vec4(0., 0., 0., 1.)).xyz)); vAcross = position.xy * 2.; p.xy += position.xy * (.3 - p.z * .038); gl_Position = projectionMatrix * p; }`;
    flash.uniforms = {...light, star, sides};
    const spark = new PlaneGeometry(1, 1), lens = this.crowd.lenses, bulbs = new InstancedMesh(spark, flash, lens.length), m = new Matrix4();
    lens.forEach((p, i) => bulbs.setMatrixAt(i, m.makeTranslation(p))); bulbs.frustumCulled = false; bulbs.renderOrder = 22; bulbs.layers.set(UNSEEN);
    spark.setAttribute('phase', new InstancedBufferAttribute(Float32Array.from(lens, (_, i) => (i * .381966) % 1), 1)); bulbs.visible = !still; scene.add(bulbs);
  }

  private truss(): Group {
    const g = new Group(), parts: BufferGeometry[] = [], rod = (a: Vector3, b: Vector3, r: number): void => {
      const way = b.clone().sub(a), c = new CylinderGeometry(r, r, way.length(), 6, 1, true); c.applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), way.clone().normalize())); c.translate(...a.clone().addScaledVector(way, .5).toArray()); parts.push(c);
    };
    const beam = (a: Vector3, b: Vector3, side: Vector3): void => {
      const n = Math.round(a.distanceTo(b) / .42), corner = (k: number, c: number): Vector3 => a.clone().lerp(b, k / n).addScaledVector(side, c === 0 ? 0 : c === 1 ? .15 : -.15).add(new Vector3(0, c ? .27 : 0, 0));
      for (let c = 0; c < 3; c++) rod(corner(0, c), corner(n, c), .017);
      for (let k = 0; k < n; k++) for (let c = 0; c < 3; c++) rod(corner(k, c), corner(k + 1, (c + 1 + k % 2) % 3), .008);
    };
    for (const s of [-1, 1]) beam(new Vector3(s * 1.95, 4.68, BEGIN), new Vector3(s * 1.95, 4.68, END + .6), new Vector3(1, 0, 0));
    beam(new Vector3(-2.9, 3.95, BEGIN + .5), new Vector3(2.9, 3.95, BEGIN + .5), new Vector3(0, 0, 1));
    const m = new Mesh(mergeGeometries(parts), new MeshStandardMaterial({color: 0x3a3b40, metalness: .6, roughness: .45})); m.layers.set(UNSEEN); g.add(m); return g;
  }

  size(width: number, height: number): void { this.mirror.size(width, height); this.backstage.size(width, height); }

  /** Set every lamp for one moment of one walk. */
  light(walk: Walk, t: number, study: boolean): void {
    const {landings, plants, stretches, turn} = walk.plan, x = readExtra(walk, 'followX', t), z = readExtra(walk, 'followZ', t), stop = stretches[0]!.last;
    // In the gate she is a shape against the light. The runway wakes as she steps out, and the cameras flash while she stands at its end.
    const open = ramp(z, BEGIN - 1.2, BEGIN + 1.9), last = ramp(t, stop + .1, stop + 1.1) * (turn ? 1 - ramp(t, turn.step, turn.to) : 1), walked = landings.filter(step => t >= step.t), behind = ramp(z, BEGIN - 1, BEGIN - 2.4);
    this.her.set(x, 1, z);
    light.t.value = t; light.her.value.set(x, z); light.open.value = open; light.last.value = last; light.study.value = study ? 1 : 0;
    light.steps.value.forEach((v, i) => {
      const step = walked.at(-1 - i); if (!step) { v.set(0, 0, 99, 0); return; }
      const plant = plants[step.side].find(p => p.from === step.t)!; v.set(plant.x, plant.z, t - step.t, 1);
    });
    this.key.position.set(x - 1.5, 4.5, z + 3.5); this.key.target.position.set(x, .85, z); this.key.intensity = mix(1.5, 3.4, open) + 1.2 * behind + (study ? .6 : 0);
    this.top.position.set(x, 5.2, z + .25); this.top.target.position.set(x, 0, z); this.top.intensity = 2.6 * open * (study ? .4 : 1);
    ([[-2.5, 3.1, -3.8], [2.3, 2.7, -3.6]] as const).forEach((p, i) => { this.rims[i]!.position.set(x + p[0], p[1], z + p[2]); this.rims[i]!.target.position.set(x, 1, z); });
    this.side.position.set(x + 4, 1.9, z + .7); this.side.target.position.set(x, 1, z); this.side.intensity = mix(.45, .95, open); this.sky.intensity = study ? 1.1 : mix(.22, .34, open) + .5 * behind;

    const {beams, warm, cool} = this;
    beams.lamps.forEach(({at}, i) => {
      if (i < 9) { // From behind her: a fan that closes on her back wherever she goes. While she is inside it waits at the gate.
        const s = i - 4; beams.turn(i, x * open + s * .1 + Math.sin(t * .55 + i * .9) * .07, 0, Math.max(z, BEGIN + 1.3) - .45, cool, (.02 + .06 * open) * (i % 2 ? .7 : 1));
      } else { // From above: the lamps on both sides of her look down on her and hand her on to the next ones.
        const near = Math.exp(-(((at.z - z) / 1.75) ** 2)); beams.turn(i, x, 0, z, warm, near < .02 ? 0 : (.17 + .03 * last) * near * open);
      }
    });
    beams.written(); this.crowd.watch(x, z, t);
  }

  draw(renderer: WebGLRenderer, camera: PerspectiveCamera): void {
    // While she is inside, the front of the gate must not stand between her and a camera that looks from the side.
    const {position: eye} = camera, {her} = this, k = (BEGIN - her.z) / (eye.z - her.z), between = her.z < BEGIN && eye.z > BEGIN && Math.abs(mix(her.x, eye.x, k)) > .5;
    for (const wall of this.front) wall.visible = !between;
    this.backstage.seen(eye); frame(camera); this.backstage.reflect(renderer, this.scene, camera);
    this.mirror.draw(renderer, this.scene, camera);
  }
  see(camera: Camera): void { camera.layers.enable(UNSEEN); }
}
