// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Guests in the dark. Their heads turn after the woman who walks, and some of them hold up a phone.
import {
  AdditiveBlending, BoxGeometry, type BufferGeometry, Color, DataTexture, FrontSide, DoubleSide, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, PlaneGeometry, Quaternion, ShaderMaterial, Vector3, Vector4, type Texture,
} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {chair, people, phones, seated, type Bones, type Cut, type Filming, type Way} from './guests.ts';
import {UNSEEN} from './mirror.ts';
import {clamp} from './signal.ts';

const wild = (n: number): number => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

/** Where she is on the floor. */
export const star = {value: new Vector3()};
/** The flash that is on: where it is, and how strong. It also catches the heads and shoulders around the camera. */
export const flashed = {value: new Vector4(0, 0, 0, 0)};
/** How far along the runway she is, and the time. */
const along = {value: 0}, now = {value: 0};
/**
 * Nobody may sit between the camera and her, and yet nobody should pop up while she walks past. As long as the camera is over the
 * runway, no guest beside it can be in the way, so all of them stay. The same goes for the stand at its end while the camera has not
 * passed her on that side. Only from among the seats or from behind them are those left out who sit nearer than she does, and the
 * nearest to the camera. Whoever changes grows out of the dark, or back into it, over a metre or more.
 */
export const shown = `uniform vec3 star;
  float shown(vec3 spot) {
    vec2 to = spot.xz - star.xz, way = normalize(star.xz - cameraPosition.xz);
    // The stand is known by x as well, because its phones are held out over the runway.
    float free = spot.z > 13.2 || spot.x > -2.2 ? 1. - smoothstep(11.6, 12.7, cameraPosition.z) : smoothstep(-2.8, -2., cameraPosition.x);
    return max(free, smoothstep(-.5, -.05, dot(to, way) / max(length(to), .01))) * smoothstep(.7, 2.2, distance(spot.xz, cameraPosition.xz));
  }`;
/** The hall stays dark: one feels that it is full, and looks at her. */
const DIM = .2;
const lamp = 'vec3 warm = vec3(1., .8, .64);';
const thin = 'float grain() { return fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))); } void part_(float seen) { if (grain() >= seen) discard; }';
const shade = (map: Texture, relief: Texture, {tones, face}: Pick<Bones, 'tones' | 'face'>, pivot: Vector3, phone: Filming | undefined, cut: Cut): ShaderMaterial => new ShaderMaterial({
  uniforms: {star, along, now, flashed, map: {value: map}, relief: {value: relief}, tones: {value: new Vector3(tones.skin, tones.hair, tones.cloth)}, face: {value: new Vector3(...face)}, pivot: {value: pivot}, phone: {value: phone ? 1 : 0}, held: {value: new Vector3(...phones[phone ?? 'film'])}}, side: cut === 'own' ? FrontSide : DoubleSide,
  vertexShader: `${shown} attribute vec4 part; attribute vec2 nod; attribute vec3 spot; attribute vec4 guest; varying vec4 vHead; varying vec4 vPart; varying float vSeen, vGlow, vMane, vBlink; varying vec3 vFace, vPoint, vTint, vSkin; varying vec2 vUv, vHabit; uniform vec3 pivot, held; uniform float now, phone;
    void main() {
      // The neck turns, the chest comes along a little, and nobody sits quite still.
      vMane = nod.y; vHead = vec4(spot, guest.x); float a = guest.x * nod.x, c = cos(a), s = sin(a), up = smoothstep(.55, 1.2, position.y), slow = now * (.5 + .3 * guest.y) + guest.y * 40.; mat3 yaw = mat3(c, 0., -s, 0., 1., 0., s, 0., c);
      vec3 at = vec3(pivot.x, 0., pivot.z), p = at + yaw * (position - at), n = yaw * normal; p += up * vec3(.008 * sin(slow), .0025 * sin(slow * 3.1), .007 * sin(slow * .7 + 1.));
      vec3 to = held - p; float far = length(to); vGlow = phone * max(0., dot(n, to / far)) / (.12 + far * far * 6.);
      vec4 w = instanceMatrix * vec4(p, 1.); vPoint = w.xyz; vFace = mat3(instanceMatrix) * n; vPart = part; vUv = uv; vTint = instanceColor; vHabit = guest.zw;
      vBlink = 1. - .92 * step(fract(now * .21 + guest.y * 7.), .032); vSkin = mix(vec3(.4, .235, .16), vec3(.13, .068, .042), guest.z);
      vSeen = shown((instanceMatrix * vec4(0., 0., 0., 1.)).xyz); gl_Position = projectionMatrix * viewMatrix * w;
    }`,
  fragmentShader: `${thin} uniform float along; uniform vec4 flashed; uniform sampler2D map, relief; uniform vec3 tones, face; varying vec4 vHead;
    float band(float x, float from, float to, float soft) { return smoothstep(from - soft, from + soft, x) * (1. - smoothstep(to - soft, to + soft, x)); } varying vec4 vPart; varying float vSeen, vGlow, vMane, vBlink; varying vec3 vFace, vPoint, vTint, vSkin; varying vec2 vUv, vHabit;
    void main() {
      part_(vSeen); ${lamp}
      vec3 n = normalize(vFace) * (gl_FrontFacing ? 1. : -1.), bump = texture2D(relief, vUv).xyz * 2. - 1., px = dFdx(vPoint), py = dFdy(vPoint), a = cross(py, n), b = cross(n, px); vec2 ux = dFdx(vUv), uy = dFdy(vUv);
      vec3 t = a * ux.x + b * uy.x, u = a * ux.y + b * uy.y; float size = max(dot(t, t), dot(u, u)), hair = vPart.w; if (size > 0. && hair < .5) n = normalize((t * bump.x - u * bump.y) * inversesqrt(size) + n * max(bump.z, .3) * mix(1., 1.8, smoothstep(.5, .9, vPart.x)));
      // Only light and dark of the pictures are used, and softly. Clothes, skin and hair get their colours from the seat.
      float grey = sqrt(dot(texture2D(map, vUv).rgb, vec3(.3, .55, .15))), middle = (tones.x + tones.y) * .5, dark = 1. - smoothstep(middle - .02, middle + .025, grey), head = smoothstep(.45, .6, vPart.x) * (1. - hair);
      float mane = max(hair, head * (vMane < .5 ? dark * vMane * 2. : mix(dark, 1., vMane * 2. - 1.))), strand = hair > .5 ? .75 + .35 * sin(vUv.x * 150. + 4. * sin(vUv.x * 31.)) * smoothstep(0., .3, vUv.y) : clamp(grey / tones.y, .75, 1.3);
      vec3 cloth = mix(vTint, mix(vec3(.012, .013, .017), vTint * .5, vHabit.y), smoothstep(.35, .6, vPart.y)) * clamp(mix(1., grey / tones.z, .55), .4, 1.5); cloth = mix(cloth, vec3(.012), smoothstep(.4, .7, vPart.z));
      vec3 base = mix(cloth, vSkin * clamp(mix(1., grey / tones.x, .18), .75, 1.15), head); base = mix(base, mix(vec3(.008, .0065, .006), vec3(.085, .05, .026), vHabit.y * vHabit.y * vHabit.y) * strand, mane);
      if (head > .5 && vHead.z > .035) {
        // The face: eyes that look where the head turns, now and then a blink, brows and lips. Everything stays soft when it is only a few pixels wide.
        vec2 e = vec2(abs(vHead.x) - face.x, vHead.y - face.y); float s = sign(vHead.x), px = max(length(fwidth(vHead.xy)) * .5, .0006), arch = max(0., 1. - pow(e.x / .0155, 2.)), upper = .0062 * arch * vBlink, inside = step(abs(e.x), .0155) * band(e.y, -.0042 * arch * vBlink, upper, px);
        vec3 ball = mix(vec3(.3, .275, .25), vec3(.02, .012, .008), 1. - smoothstep(.0056 - px, .0056 + px, length(e - vec2(s * vHead.w * .0032, .0008)))); base = mix(base, ball, inside);
        base = mix(base, vec3(.012, .008, .007), .85 * smoothstep(.0175, .0145, abs(e.x)) * band(e.y, upper - .0002, upper + .0019, px));
        float brow = band(e.x, -.019, .021, .004) * band(e.y - .0175 - .0035 * cos((e.x - .006) * 90.), -.0021, .0021, px); base = mix(base, vec3(.02, .013, .009), .72 * brow);
        vec2 m = vec2(vHead.x / .024, vHead.y - face.z); float wide = max(0., 1. - m.x * m.x); base = mix(base, base * vec3(.86, .52, .5), .75 * band(m.y, -.0085 * wide, .0058 * wide, px) * step(abs(m.x), 1.)); base *= 1. - .55 * band(m.y, -.0008, .0008, px) * smoothstep(1., .8, abs(m.x));
      }
      vec3 eye = normalize(cameraPosition - vPoint), wall = normalize(vec3(3.3 - vPoint.x, .9, along * .5 - vPoint.z * .5));
      float lit = smoothstep(-.15, 1., dot(n, wall)), edge = 1. - max(dot(n, eye), 0.), near = .35 + .65 * exp(-pow((vPoint.z - along) / 3., 2.)), top = smoothstep(-.1, 1., n.y), low = smoothstep(-.35, .75, vPoint.y);
      // The flash is in front of the camera, so it reaches the hands and backs before it and hardly who holds it.
      vec3 pop = flashed.xyz - vPoint; float off = max(dot(pop, pop), .09); vec3 burst = vec3(.9, .95, 1.) * base * flashed.w * .02 * max(dot(n, pop) * inversesqrt(off), 0.) / off;
      gl_FragColor = vec4(burst + ${DIM} * (base * (.03 + warm * .23 * lit * lit * near * mix(.35, 1., low) + vec3(.8, .9, 1.) * .1 * top * top * low + vec3(.62, .8, 1.) * vGlow * .34) + warm * pow(edge, 4.) * (.09 * top + .05 * lit) * near * low), 1.);
    }`,
});
const screen = new ShaderMaterial({
  uniforms: {star, along, now},
  vertexShader: shown + 'attribute vec4 guest; varying float vSeen, vSeed; varying vec2 vUv; varying vec3 vPoint; uniform float now; void main() { vUv = uv; vSeed = guest.y; float slow = now * (.5 + .3 * guest.y) + guest.y * 40.; vec4 p = instanceMatrix * vec4(position + vec3(.008 * sin(slow), .0025 * sin(slow * 3.1), .007 * sin(slow * .7 + 1.)), 1.); vPoint = p.xyz; vSeen = shown((instanceMatrix * vec4(0., 0., 0., 1.)).xyz); gl_Position = projectionMatrix * viewMatrix * p; }',
  // The runway once more, very small: a bright gate, a dark hall and somebody in blue.
  fragmentShader: `${thin} varying float vSeen, vSeed; varying vec2 vUv; void main() { part_(vSeen); vec2 p = (vUv - .5) * vec2(1., 2.); vec3 c = vec3(.03, .035, .045); c += vec3(1., .86, .7) * smoothstep(.34, .3, abs(p.x)) * smoothstep(.62, .56, abs(p.y - .1)) * .5; float body = length((p - vec2((vSeed - .5) * .16, -.04)) / vec2(.13, .5)); c = mix(vec3(.05, .07, .16), c, smoothstep(.85, 1., body)); gl_FragColor = vec4(gl_FrontFacing ? c * 1.5 : vec3(.004), 1.); }`,
  side: DoubleSide,
});
const glow = new ShaderMaterial({
  uniforms: {star, now}, transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide,
  vertexShader: screen.vertexShader,
  // Each screen has its own brightness, and it changes a little with what it shows.
  fragmentShader: 'varying float vSeen, vSeed; varying vec2 vUv; uniform float now; void main() { float r = length(vUv - .5) * 2.; gl_FragColor = vec4(mix(vec3(.5, .7, 1.), vec3(.85, .85, .9), fract(vSeed * 7.)) * (.05 + .05 * fract(vSeed * 13.) + .006 * sin(now * (1.3 + vSeed) + vSeed * 50.)) * exp(-r * r * 7.) * (1. - smoothstep(.75, 1., r)) * vSeen, 1.); }',
});

/** Every other guest films her all the time, each in a way of their own. */
const filming = (seed: number, share: number): Filming | undefined => wild(seed + 9) < share ? (['film', 'single', 'film', 'across', 'single', 'aloft', 'across'] as const)[Math.floor(wild(seed + 18) * 7)] : undefined;
interface Seat {p: Vector3; yaw: number; seed: number; films: Filming | undefined; /** Share of a tall person. */ tall: number}
export class Crowd extends Group {
  private readonly rows: {look: InstancedBufferAttribute; seats: Seat[]}[] = [];
  private readonly seats: Seat[] = [];
  /** Where a camera may flash. */
  readonly lenses: Vector3[] = [];

  constructor() {
    super();
    // Three rows along the walk, and a stand for the press at its end.
    for (let row = 0; row < 3; row++) for (let i = 0; i < 28; i++) {
      const n = row * 40 + i; if (wild(n + 5) < .05) continue;
      this.seats.push({p: new Vector3(-2.75 - row * .92 + (wild(n) - .5) * .06, -.3 + row * .24, -3.4 + i * .6 + (row % 2) * .3 + (wild(n + .5) - .5) * .06), yaw: Math.PI / 2 + (wild(n + .7) - .5) * .24, seed: n, films: filming(n, .55), tall: 1});
    }
    for (let row = 0; row < 3; row++) for (let i = 0; i < 8; i++) {
      const n = 300 + row * 40 + i; this.seats.push({p: new Vector3(-2 + i * .58 + (row % 2) * .28 + (wild(n) - .5) * .07, -.3 + row * .32, 13.35 + row * .8), yaw: Math.PI + (wild(n + .7) - .5) * .16, seed: n, films: filming(n, .78), tall: 1});
    }
    const up = new Vector3(0, 1, 0);
    for (const {p, yaw, films} of this.seats) if (films) { const [x, y, z] = phones[films]; this.lenses.push(new Vector3(x + (films === 'across' ? .055 : 0), y + (films === 'across' ? .02 : .05), z + .03).applyAxisAngle(up, yaw).add(p)); }
  }

  async load(url: string): Promise<void> {
    const four = people((await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url)).scene), groups = new Map<string, {who: number; way: Way; cut: Cut; seats: Seat[]}>(), ways: readonly Way[] = ['lap', 'crossed', 'folded', 'crossed', 'forward', 'lap', 'thinking'];
    let before = -1, sat = '';
    this.seats.forEach((seat, i) => {
      // Neighbours are never the same person in the same pose. Half of the guests are women, with their hair up, short or long.
      let who = wild(seat.seed + 11) < .46 ? 0 : 1 + Math.floor(wild(seat.seed + 12) * 3); if (who === before) who = who ? (who % 3) + 1 : before === 0 && wild(seat.seed + 13) < .5 ? 3 : 0;
      let way: Way = seat.films ?? ways[Math.floor(wild(seat.seed + 14) * ways.length)]!; if (way === sat && !seat.films) way = ways[(i * 3 + 1) % ways.length]!;
      const cut: Cut = who ? 'own' : (['own', 'bob', 'long', 'long'] as const)[Math.floor(wild(seat.seed + 15) * 4)]!, key = `${who} ${way} ${cut}`; before = who; sat = way; seat.tall = who === 0 ? .93 : .98;
      if (!groups.has(key)) groups.set(key, {who, way, cut, seats: []}); groups.get(key)!.seats.push(seat);
    });
    for (const {who, way, cut, seats} of groups.values()) { const {geometry, pivot} = seated(four[who]!, way, cut); this.place(geometry, shade(four[who]!.map, four[who]!.relief, four[who]!.bones, pivot, way in phones ? way as Filming : undefined, cut), seats, who === 3); }
    for (const {geometry} of four) geometry.dispose();
    const plain = (r: number, g: number, b: number): Texture => { const t = new DataTexture(new Uint8Array([r, g, b, 255]), 1, 1); t.needsUpdate = true; return t; };
    this.place(chair(), shade(plain(128, 128, 128), plain(128, 128, 255), {tones: {skin: 1, hair: 0, cloth: .46}, face: [0, 0, 0]}, new Vector3(), undefined, 'own'), this.seats, false, new Color(.02, .02, .022));
    for (const way of Object.keys(phones) as Filming[]) {
      const seats = this.seats.filter(s => s.films === way), wide = way === 'across', phone = wide ? new PlaneGeometry(.15, .072) : new PlaneGeometry(.072, .15), [x, y, z] = phones[way]; if (!seats.length) continue;
      if (wide) { const uv = phone.getAttribute('uv'); for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2 - .5, uv.getY(i) * .5 + .25); }
      phone.rotateY(Math.PI); phone.translate(x, y, z); this.place(phone, screen, seats);
      // What the screen sheds into the dark air and on the hands around it. From the front it looks out from behind the phone.
      const haze = new PlaneGeometry(.46, .46); haze.translate(x, y, z - .012); this.place(haze, glow, seats);
    }
    // The floor rises from row to row.
    const steps: BufferGeometry[] = [];
    for (const [w, h, l, x, y, z] of [[1.9, .24, 17.6, -4.12, -.18, 4.9], [.96, .24, 17.6, -4.58, .06, 4.9], [5.6, .32, 1.7, 0, -.14, 14.6], [5.6, .32, .9, 0, .18, 15]] as const) { const g = new BoxGeometry(w, h, l); g.translate(x, y, z); steps.push(g); }
    const stand = new Mesh(mergeGeometries(steps), new ShaderMaterial({uniforms: {star, along}, vertexShader: 'varying vec3 vPoint; void main() { vPoint = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }', fragmentShader: `${thin} ${shown} varying vec3 vPoint; void main() { part_(shown(vPoint)); gl_FragColor = vec4(vec3(.0032, .0031, .0034), 1.); }`})); stand.layers.set(UNSEEN); this.add(stand);
  }

  private place(geometry: BufferGeometry, material: ShaderMaterial, seats: Seat[], sober = false, all?: Color): void {
    const mesh = new InstancedMesh(geometry, material, seats.length), m = new Matrix4(), q = new Quaternion(), up = new Vector3(0, 1, 0), size = new Vector3(), colour = new Color(), guest = new InstancedBufferAttribute(new Float32Array(seats.length * 4), 4);
    seats.forEach(({p, yaw, seed, tall}, i) => {
      const k = all ? 1 : tall * (.965 + .07 * wild(seed + 1)); mesh.setMatrixAt(i, m.compose(p, q.setFromAxisAngle(up, yaw), size.set(k * (all ? 1 : .96 + .1 * wild(seed + 4)), k, k)));
      // Mostly black, grey and navy, now and then something light or red.
      const kind = wild(seed + 2) * (sober ? .72 : 1), light = wild(seed + 6);
      if (kind < .56) colour.setHSL(.6, .1 * wild(seed + 3), .06 + .12 * light); else if (kind < .72) colour.setHSL(.61, .3, .12 + .08 * light); else if (kind < .86) colour.setHSL(.08, .25, .2 + .16 * light); else if (kind < .95) colour.setHSL(.09, .12, .48 + .1 * light); else colour.setHSL(.99, .5, .2);
      mesh.setColorAt(i, all ?? colour); guest.setXYZW(i, 0, wild(seed + 7), wild(seed + 8) ** 1.4, wild(seed + 10));
    });
    geometry.setAttribute('guest', guest); mesh.frustumCulled = false; mesh.layers.set(UNSEEN); this.add(mesh); if (!all) this.rows.push({look: guest, seats});
  }

  /** Every head follows her, as far as a neck turns. */
  watch(x: number, z: number, t: number): void {
    star.value.x = x; star.value.z = z; along.value = z; now.value = t;
    for (const {look, seats} of this.rows) {
      seats.forEach(({p, yaw, seed, films}, i) => { const wish = Math.atan2(x - p.x, z - p.z) - yaw, turn = Math.atan2(Math.sin(wish), Math.cos(wish)); look.setX(i, clamp(turn, -1.15, 1.15) * (films ? .5 : .78 + .22 * wild(seed + 16)) + .07 * Math.sin(t * .31 + seed)); });
      look.needsUpdate = true;
    }
  }
}
