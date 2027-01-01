// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Behind the gate: a passage across the runway with rails of clothes, dressing tables, cases and the bare timber at the back of the wall.
// The room is built by tools/backstage.py. Its lamps never move, so what they do to every surface is kept in the colours of its points.
import {
  AdditiveBlending, CanvasTexture, DataArrayTexture, DoubleSide, Group, ImageBitmapLoader, LinearFilter, LinearMipmapLinearFilter, Mesh, PlaneGeometry, RedFormat, RepeatWrapping,
  ShaderMaterial, SRGBColorSpace, type Material, type Object3D, type PerspectiveCamera, type Scene, type Vector2, type Vector3, type WebGLRenderer,
} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {Mirror} from './mirror.ts';
import {BEGIN} from './show.ts';
import {clamp} from './signal.ts';

/** The back wall, how far the passage goes to either side, and how high it is. */
export const DEEP = -9.1, SIDE = 8.4, HIGH = 3.5;
/** The opening of the gate: half its width, its height, and how far its frame reaches back. */
export const OPEN = .82, GATE = 2.7, REACH = .6;
/** The bright wall behind the gate, against which she is first seen. Half its width and its height. */
export const PANEL = {half: 1.9, high: HIGH};

/** The size of one surface in the tall picture, how many there are, and where the glass of the mirrors stands. */
const PIXELS = 512, SURFACES = 14, GLASS = DEEP + .055;
const wild = (n: number): number => { const s = Math.sin(n * 91.7) * 43758.5453; return s - Math.floor(s); };
/** How the colours of the points are written down: see the end of tools/backstage.py. */
const read = 'attribute vec4 color; varying vec3 vLight; varying float vLayer; void take() { vLight = pow(color.rgb, vec3(2.4)) * 1.6; vLayer = floor(color.a * 255. + .5); }';
const surface = `precision highp sampler2DArray; uniform sampler2DArray surfaces; varying vec3 vLight; varying float vLayer; varying vec2 vAt;
  float grain() { return texture(surfaces, vec3(vAt, floor(vLayer + .5))).r * 2.; }`;

export class Backstage extends Group {
  /** The back of the front wall, which is in the way of a camera that looks in from the runway, and all that stands along the back wall, which is in the way of one behind it. */
  private readonly front = new Group();
  private readonly rear = new Group();
  /** The curtains at both ends. */
  private readonly left = new Group();
  private readonly right = new Group();
  private readonly unseen: Object3D[];
  private ready = false;
  private readonly mirror: Mirror;
  private readonly her: {value: Vector2};

  /** `her` is where she stands: her shadow falls on the floor. `beyond` is what the mirrors need not show. */
  constructor(her: {value: Vector2}, beyond: readonly Object3D[]) { super(); this.her = her; this.add(this.front, this.rear, this.left, this.right); this.unseen = [...beyond]; this.mirror = new Mirror(this.unseen, 'z', GLASS); }

  async load(url: string, pictures: string): Promise<void> {
    const [{scene}, picture] = await Promise.all([new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url), new ImageBitmapLoader().loadAsync(pictures)]);
    const canvas = document.createElement('canvas'); canvas.width = PIXELS; canvas.height = PIXELS * SURFACES; const c = canvas.getContext('2d', {willReadFrequently: true})!; c.drawImage(picture, 0, 0); picture.close();
    const all = c.getImageData(0, 0, PIXELS, PIXELS * SURFACES).data, grey = new Uint8Array(PIXELS * PIXELS * SURFACES);
    // The first line of a picture is its upper edge, the first line of a texture the lower one.
    for (let k = 0; k < SURFACES; k++) for (let y = 0; y < PIXELS; y++) for (let x = 0, from = (k * PIXELS + PIXELS - 1 - y) * PIXELS, to = (k * PIXELS + y) * PIXELS; x < PIXELS; x++) grey[to + x] = all[(from + x) * 4]!;
    const texture = new DataArrayTexture(grey, PIXELS, PIXELS, SURFACES); Object.assign(texture, {format: RedFormat, wrapS: RepeatWrapping, wrapT: RepeatWrapping, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true, anisotropy: 8, needsUpdate: true});

    const surfaces = {value: texture}, place = 'varying vec2 vAt; void main() { take(); vAt = uv * 32.;';
    const matt = new ShaderMaterial({
      uniforms: {surfaces}, side: DoubleSide, vertexShader: `${read} ${place} gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      // The dark lines of wood are warmer than the rest of it.
      fragmentShader: `${surface} void main() { float g = grain(); gl_FragColor = vec4(vLight * (vLayer > .5 && vLayer < 2.5 ? pow(vec3(g), vec3(.8, 1.1, 1.5)) : vec3(g)), 1.); }`,
    });
    // Tubes of polished metal: the lamps above are a bright line along them, the floor below is dark.
    const metal = new ShaderMaterial({
      vertexShader: `${read} varying vec3 vNormal, vRoom; void main() { take(); vNormal = normal; vec4 p = modelMatrix * vec4(position, 1.); vRoom = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }`,
      fragmentShader: `varying vec3 vLight, vNormal, vRoom; void main() {
        vec3 n = normalize(vNormal), r = reflect(normalize(vRoom - cameraPosition), n); float lamps = smoothstep(.55, .8, r.y) * (.55 + .45 * smoothstep(.25, .1, abs(fract(r.x * .9 + r.y) - .5))), wall = smoothstep(-.1, .15, r.y) * .5;
        gl_FragColor = vec4((vLight + .03) * (.4 + 1.2 * wall + 3. * lamps) + vec3(1., .82, .62) * .16 * smoothstep(.72, .95, -r.z) * smoothstep(-.4, .2, r.y), 1.); }`,
    });
    const glow = new ShaderMaterial({vertexShader: `${read} void main() { take(); vLight = color.rgb * 3.4; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`, fragmentShader: 'varying vec3 vLight; void main() { gl_FragColor = vec4(vLight, 1.); }'});
    // Light on the floor comes on top of what the lacquer mirrors. The things in the room and she herself keep it off.
    const floor = new ShaderMaterial({
      uniforms: {surfaces, her: this.her}, transparent: true, depthWrite: false, blending: AdditiveBlending,
      vertexShader: `${read} varying vec2 vRoom; ${place} vec4 p = modelMatrix * vec4(position, 1.); vRoom = p.xz; gl_Position = projectionMatrix * viewMatrix * p; }`,
      fragmentShader: `${surface} uniform vec2 her; varying vec2 vRoom; void main() { vec2 d = (vRoom - her) / vec2(.3, .26); gl_FragColor = vec4(vLight * grain() * (1. - .62 * exp(-dot(d, d))), 1.); }`,
    });
    const glass = new ShaderMaterial({
      uniforms: {mirror: {value: this.mirror.target.texture}, mirrorAt: {value: this.mirror.matrix}},
      vertexShader: 'attribute vec4 color; uniform mat4 mirrorAt; varying vec4 vMirror; varying vec2 vAcross; void main() { vec4 p = modelMatrix * vec4(position, 1.); vMirror = mirrorAt * p; vAcross = color.rg; gl_Position = projectionMatrix * viewMatrix * p; }',
      fragmentShader: `uniform sampler2D mirror; varying vec4 vMirror; varying vec2 vAcross; void main() {
        vec2 e = min(vAcross, 1. - vAcross); float rim = smoothstep(0., .014, min(e.x, e.y)); gl_FragColor = vec4(min(texture2D(mirror, vMirror.xy / vMirror.w).rgb, vec3(4.)) * vec3(.86, .9, .88) * (.55 + .45 * rim) + .004, 1.); }`,
    });
    const materials: Record<string, Material> = {metal, glow, glass, floor};
    for (const o of [...scene.children]) {
      if (!(o instanceof Mesh)) continue;
      const [first = '', second] = o.name.split('-'); o.material = materials[second ?? first] ?? matt; if (o.material === glass) this.unseen.push(o);
      (first === 'front' ? this.front : first === 'left' ? this.left : first === 'right' ? this.right : first === 'rear' || first === 'glass' ? this.rear : this).add(o);
    }
    const board = new Mesh(new PlaneGeometry(.94, 1.22), new ShaderMaterial({
      uniforms: {picture: {value: looks()}}, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'uniform sampler2D picture; varying vec2 vUv; void main() { gl_FragColor = vec4(texture2D(picture, vUv).rgb * mix(.42, .6, vUv.y), 1.); }',
    }));
    board.position.set(-2.46, 1.5, DEEP + .034); this.rear.add(board); this.ready = true;
  }

  size(width: number, height: number): void { this.mirror.size(width, height, 540); }

  /** Takes out of the way what stands between a camera and the passage. */
  seen({x, z}: Vector3): void { this.front.visible = z < BEGIN; this.rear.visible = z > DEEP; this.left.visible = x > .25 - SIDE; this.right.visible = x < SIDE - .25; }

  /** Draws what the mirrors show, if a camera in the passage may look at them. */
  reflect(renderer: WebGLRenderer, scene: Scene, camera: PerspectiveCamera): void {
    camera.updateMatrixWorld(); const {x, z} = camera.position, facing = -camera.matrixWorld.elements[10]!; if (!this.ready || z > BEGIN || z < GLASS || Math.abs(x) > SIDE || facing > .72) return;
    const shadows = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; this.mirror.draw(renderer, scene, camera); renderer.shadowMap.autoUpdate = shadows;
  }
}

/** The cards on the board: one small drawing for every look, in the order in which they go out. */
function looks(): CanvasTexture {
  const canvas = document.createElement('canvas'); canvas.width = 470; canvas.height = 610; const c = canvas.getContext('2d')!;
  c.fillStyle = '#564634'; c.fillRect(0, 0, 470, 610);
  const cloths = ['#26252b', '#8a6a48', '#a39c8f', '#6a2024', '#3f4552', '#6b665f'];
  for (let k = 0; k < 20; k++) {
    const x = 14 + (k % 5) * 90, y = 14 + Math.floor(k / 5) * 148, tone = cloths[Math.floor(wild(k + 3) * cloths.length)]!, long = 34 + 34 * wild(k * 2.3), wide = 11 + 5 * wild(k + 9), m = x + 41;
    c.save(); c.translate(m, y + 67); c.rotate((wild(k + 17) - .5) * .05); c.translate(-m, -y - 67);
    c.fillStyle = '#8f8b84'; c.fillRect(x, y, 82, 134); c.fillStyle = '#77736d'; c.fillRect(x + 5, y + 5, 72, 108);
    c.fillStyle = '#5b4336'; c.beginPath(); c.ellipse(m, y + 19, 4.4, 6, 0, 0, 7); c.fill(); c.fillRect(m - 5, y + 40 + long - 6, 4, 104 - 40 - long + 6); c.fillRect(m + 1.5, y + 40 + long - 6, 4, 104 - 40 - long + 6);
    c.fillStyle = tone; c.beginPath(); c.moveTo(m - 9, y + 28); c.lineTo(m + 9, y + 28); c.lineTo(m + 13, y + 62); c.lineTo(m + wide, y + 40 + long); c.lineTo(m - wide, y + 40 + long); c.lineTo(m - 13, y + 62); c.fill();
    c.fillStyle = '#3a3733'; c.fillRect(x + 8, y + 120, clamp(18 + 40 * wild(k + 31), 18, 58), 3); c.restore();
  }
  const texture = new CanvasTexture(canvas); texture.colorSpace = SRGBColorSpace; texture.anisotropy = 8; return texture;
}
