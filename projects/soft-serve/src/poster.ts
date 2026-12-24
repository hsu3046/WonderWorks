// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {BackSide, BufferGeometry, CanvasTexture, Color, DirectionalLight, DoubleSide, Float32BufferAttribute, FrontSide, Group, HemisphereLight, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, PerspectiveCamera, Plane, PlaneGeometry, Quaternion, Raycaster, RepeatWrapping, Scene, ShaderMaterial, ShadowMaterial, SRGBColorSpace, Vector2, Vector3, type Texture, type WebGLRenderer} from 'three';
import {NOISE} from './glsl.ts';
import {DISPLAY, TYPE} from './label.ts';
import {TOPPINGS} from './menu.ts';
import {pieceGeometry, pieceMaterial} from './pieces.ts';
import {SUN_COLOR, SUN_POWER} from './studio.ts';
import type {Treat} from './treat.ts';

export type Theme = {name: string; top: string; low: string; ray: string; ink: string; ribbon: string; back: string; text: string; seal: string};
export const THEMES: readonly Theme[] = [
  {name: 'Peach', top: '#ffe3cf', low: '#ffbfa3', ray: '#ffd2b8', ink: '#e2452b', ribbon: '#1f6f6b', back: '#154f4c', text: '#fff3df', seal: '#ffc83d'},
  {name: 'Sky', top: '#d3ecff', low: '#9fd0f7', ray: '#bfe1fd', ink: '#1c4fb4', ribbon: '#ff6246', back: '#c9402a', text: '#fff6e8', seal: '#ffd84d'},
  {name: 'Pistachio', top: '#e3f3cf', low: '#b9dd9f', ray: '#d2eabb', ink: '#24643c', ribbon: '#ff8fae', back: '#d9668a', text: '#4a1022', seal: '#ff6246'},
  {name: 'Grape soda', top: '#e9ddff', low: '#c4aaf5', ray: '#d9c8ff', ink: '#5a26b0', ribbon: '#ffd23f', back: '#d9a51c', text: '#3b1a74', seal: '#ff6f91'},
  {name: 'Midnight', top: '#2d2b5c', low: '#17163a', ray: '#353270', ink: '#ffcf5c', ribbon: '#ff5f86', back: '#c23a61', text: '#fff1e2', seal: '#7de0d2'},
];
export const TITLES = ['Take it slow', 'Stay soft', 'Gone by noon', 'Hold the swirl', 'Peak summer'] as const;

const WALL = -9, FACE = 9;
/** The poster is lit from closer to the front, so shadows stay on the paper. */
const LAMP = new Vector3(-.44, .52, .9).normalize();
type Sticker = {mesh: Mesh<PlaneGeometry, MeshPhysicalMaterial>; at: Vector2; moved: boolean; draw: (c: CanvasRenderingContext2D, t: Theme) => void; tilt: number; lift: number};
export type Facts = {flavors: string[]; cone: string; toppings: number[]; sauces: string[]; height: number};

function canvasTexture(width: number, height: number): {canvas: HTMLCanvasElement; c: CanvasRenderingContext2D; map: CanvasTexture} {
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 16;
  return {canvas, c: canvas.getContext('2d')!, map};
}
function star(c: CanvasRenderingContext2D, x: number, y: number, points: number, outer: number, inner: number): void {
  c.beginPath();
  for (let i = 0; i < points * 2; i++) { const a = i / points * Math.PI, r = i % 2 ? inner : outer; c.lineTo(x + Math.sin(a) * r, y - Math.cos(a) * r); }
  c.closePath();
}

/** A spark with four points. It is a path because the font has none, and the browser stalls while it looks for one. */
function spark(c: CanvasRenderingContext2D, x: number, y: number, r: number): void { star(c, x, y, 4, r, r * .34); c.fill(); }

/** The cone as a printed poster that is still alive: it turns, melts and can be bitten. */
export class Poster {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(24, 1, 10, 400);
  theme: Theme = THEMES[0];
  title = '';
  calm = false;
  facts: Facts = {flavors: [], cone: '', toppings: [], sauces: [], height: 0};
  readonly look = {pitch: 0, zoom: 1};
  private readonly treat: Treat;
  private readonly wall: Mesh<PlaneGeometry, ShaderMaterial>;
  private readonly words: Mesh<PlaneGeometry, MeshBasicMaterial>;
  private readonly wordsArt = canvasTexture(2400, 2400);
  private readonly bandArt = canvasTexture(4096, 208);
  private readonly band = new Group();
  private readonly bandInside: MeshPhysicalMaterial;
  private readonly stickers: Sticker[];
  private readonly floats = new Group();
  private readonly shade: ShadowMaterial;
  private readonly bounce = new HemisphereLight('#ffffff', '#000000', 1.5);
  private readonly ray = new Raycaster();
  private aspect = 0;
  private held: Sticker | undefined;
  private readonly grip = new Vector2();
  private time = 0;
  private readonly rows: {mesh: InstancedMesh; spots: {at: Vector3; turn: Quaternion; axis: Vector3; size: number; phase: number}[]}[] = [];

  constructor(treat: Treat, environment: Texture) {
    this.treat = treat;
    const {scene} = this;
    scene.environment = environment;
    scene.environmentIntensity = .78;
    this.wall = new Mesh(new PlaneGeometry(260, 200), new ShaderMaterial({
      uniforms: {uTop: {value: new Color()}, uLow: {value: new Color()}, uRay: {value: new Color()}, uTurn: {value: 0}},
      vertexShader: 'varying vec2 vP;void main(){vP=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `uniform vec3 uTop,uLow,uRay;uniform float uTurn;varying vec2 vP;${NOISE}
        void main(){
          vec2 p=vP-vec2(0.,1.5);float r=length(p),a=atan(p.y,p.x)+uTurn;
          vec3 c=mix(uLow,uTop,smoothstep(-24.,22.,vP.y));
          float w=fwidth(a*18.)*.75,s=sin(a*18.);
          c=mix(c,uRay,smoothstep(-w,w,s)*smoothstep(9.,40.,r)*.75);
          c+=(noise3(vec3(vP*9.,1.))+noise3(vec3(vP*23.,4.))-1.)*.014*(.12+c.g);
          gl_FragColor=vec4(c,1.);
          #include <colorspace_fragment>
        }`,
    }));
    this.wall.position.z = WALL;
    this.words = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({map: this.wordsArt.map, transparent: true, toneMapped: false, depthWrite: false}));
    this.words.position.z = WALL + .05;
    this.shade = new ShadowMaterial({color: '#3a1420', opacity: .26, transparent: true, depthWrite: false});
    const shade = new Mesh(new PlaneGeometry(260, 200), this.shade);
    shade.position.z = WALL + .1;
    shade.receiveShadow = true;
    shade.renderOrder = 2;
    this.wall.renderOrder = 0; this.words.renderOrder = 1;

    const band = this.ribbon();
    this.bandArt.map.wrapS = RepeatWrapping;
    this.bandArt.map.repeat.set(2, 1);
    const outside = new Mesh(band, new MeshPhysicalMaterial({map: this.bandArt.map, roughness: .5, clearcoat: .35, clearcoatRoughness: .3, side: FrontSide, shadowSide: DoubleSide}));
    this.bandInside = new MeshPhysicalMaterial({roughness: .6, side: BackSide});
    const inside = new Mesh(band, this.bandInside);
    outside.castShadow = outside.receiveShadow = inside.receiveShadow = true;
    this.band.add(outside, inside);
    this.band.rotation.set(.2, 0, .17);
    this.band.position.set(0, -3.4, 0);

    const sun = new DirectionalLight(SUN_COLOR, SUN_POWER);
    sun.position.copy(LAMP).multiplyScalar(70);
    sun.castShadow = true;
    Object.assign(sun.shadow.camera, {left: -26, right: 26, top: 26, bottom: -26, near: 10, far: 130});
    sun.shadow.mapSize.set(4096, 4096);
    sun.shadow.radius = 9;
    sun.shadow.bias = -.0004;
    sun.shadow.normalBias = .05;
    // The paper right behind the cone is bright, so it throws its own color back.
    this.bounce.position.set(0, .15, -1);
    this.stickers = this.makeStickers();
    scene.add(this.bounce, this.wall, this.words, shade, this.band, sun, this.floats, ...this.stickers.map(s => s.mesh));
  }

  private ribbon(): BufferGeometry {
    const at: number[] = [], uv: number[] = [], index: number[] = [], n = 220, rows = 6;
    for (let i = 0; i <= n; i++) {
      const u = i / n, a = u * Math.PI * 2, r = 7.9 + .5 * Math.sin(a * 2 + 1), wave = .42 * Math.sin(a * 3 + .6) + .2 * Math.sin(a * 5);
      for (let j = 0; j <= rows; j++) {
        const v = j / rows - .5, flare = 1 + .05 * Math.sin(a * 3) * v;
        at.push(Math.sin(a) * r * flare, v * 2.25 + wave, Math.cos(a) * r * .86 * flare); uv.push(u, j / rows);
        if (i < n && j < rows) { const p = i * (rows + 1) + j, q = p + rows + 1; index.push(p, q, p + 1, q, q + 1, p + 1); }
      }
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(at, 3));
    g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
    g.setIndex(index);
    g.computeVertexNormals();
    return g;
  }

  private makeStickers(): Sticker[] {
    const ring = (c: CanvasRenderingContext2D, text: string, r: number, size: number) => {
      c.font = `700 ${size}px ${TYPE}`;
      const letters = [...text], total = letters.reduce((sum, l) => sum + c.measureText(l).width, 0), gap = (Math.PI * 2 * r - total) / letters.length;
      let a = -Math.PI / 2;
      c.textAlign = 'center'; c.textBaseline = 'middle';
      for (const l of letters) {
        const w = (c.measureText(l).width + gap) / r;
        a += w / 2;
        c.save(); c.translate(256 + Math.cos(a) * r, 256 + Math.sin(a) * r); c.rotate(a + Math.PI / 2); if (l === '*') spark(c, 0, -2, 12); else c.fillText(l, 0, 0); c.restore();
        a += w / 2;
      }
    };
    const list: {size: number; tilt: number; draw: Sticker['draw']}[] = [
      {size: 5.6, tilt: -.2, draw: (c, t) => {
        c.fillStyle = '#fff'; star(c, 256, 256, 18, 250, 224); c.fill();
        c.fillStyle = t.seal; star(c, 256, 256, 18, 230, 206); c.fill();
        c.fillStyle = '#33201c'; ring(c, 'SWIRLED BY HAND * SWIRLED BY HAND * ', 168, 34);
        // A small soft serve drawn with a single thick line.
        c.lineCap = c.lineJoin = 'round'; c.strokeStyle = '#33201c'; c.lineWidth = 17;
        c.beginPath(); c.moveTo(212, 262); c.lineTo(256, 352); c.lineTo(300, 262); c.stroke();
        c.beginPath(); c.moveTo(196, 258); c.bezierCurveTo(230, 276, 290, 272, 314, 248); c.bezierCurveTo(330, 222, 290, 214, 232, 226); c.bezierCurveTo(204, 208, 240, 188, 284, 188); c.bezierCurveTo(300, 172, 270, 164, 262, 146); c.stroke();
      }},
      {size: 5.2, tilt: .16, draw: (c, t) => {
        c.fillStyle = '#fff'; c.beginPath(); c.roundRect(18, 126, 476, 260, 84); c.fill();
        c.fillStyle = t.ink; c.beginPath(); c.roundRect(36, 144, 440, 224, 68); c.fill();
        c.fillStyle = t.top === '#2d2b5c' ? '#2d2b5c' : '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.font = `400 122px ${DISPLAY}`; c.fillText(`${this.facts.height.toFixed(1)} cm`, 256, 236);
        c.font = `700 36px ${TYPE}`; c.letterSpacing = '5px'; c.fillText('ABOVE THE RIM', 258, 326); c.letterSpacing = '0px';
      }},
      {size: 4.8, tilt: .1, draw: (c, t) => {
        c.fillStyle = '#fff'; c.beginPath(); c.arc(256, 256, 236, 0, 7); c.fill();
        c.fillStyle = t.ribbon; c.beginPath(); c.arc(256, 256, 214, 0, 7); c.fill();
        c.fillStyle = t.text; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.font = `400 176px ${DISPLAY}`; c.fillText('0', 256, 206);
        c.font = `700 46px ${TYPE}`; c.letterSpacing = '4px'; c.fillText('CALORIES', 258, 314); c.font = `600 30px ${TYPE}`; c.letterSpacing = '2px'; c.fillText('all of it is light', 256, 366); c.letterSpacing = '0px';
      }},
    ];
    return list.map(({size, tilt, draw}, i) => {
      const {map} = canvasTexture(512, 512);
      const mesh = new Mesh(new PlaneGeometry(size, size), new MeshPhysicalMaterial({map, alphaTest: .5, roughness: .42, clearcoat: .8, clearcoatRoughness: .12}));
      mesh.castShadow = true;
      mesh.position.z = FACE + i * .12;
      mesh.rotation.z = tilt;
      return {mesh, at: new Vector2(), moved: false, draw, tilt, lift: 0};
    });
  }

  /** Bring in the finished cone. */
  open(facts: Facts): void {
    this.facts = facts;
    this.look.pitch = 0; this.look.zoom = 1;
    this.treat.group.position.set(0, 0, 0);
    this.scene.add(this.treat.group);
    this.treat.place(0, 0, 0);
    this.treat.lightFrom(LAMP);
    for (const s of this.stickers) s.moved = false;
    this.scatter();
    this.aspect = 0;
    this.paint();
  }

  /** A few oversized pieces of whatever was sprinkled on. */
  private scatter(): void {
    for (const r of this.rows) { r.mesh.geometry.dispose(); r.mesh.dispose(); }
    this.rows.length = 0;
    this.floats.clear();
    const kinds = this.facts.toppings.slice(0, 4);
    const spots = [[-9.6, 13], [9.2, 12.2], [-11, 4.2], [11.2, -2.4], [-10.2, -7.4], [9.4, -12.4], [-5.4, -14], [4.6, 14.4], [-13.4, 9], [13.6, 5.2], [-13.8, -12], [14, -8.4]];
    kinds.forEach((index, k) => {
      const topping = TOPPINGS[index], mine = spots.filter((_, i) => i % kinds.length === k), mesh = new InstancedMesh(pieceGeometry(topping.id), pieceMaterial(topping.id), mine.length);
      mesh.castShadow = true;
      mesh.frustumCulled = false;
      this.rows.push({mesh, spots: mine.map(([x, y], i) => {
        mesh.setColorAt(i, new Color(topping.colors[(i * 3 + k) % topping.colors.length]));
        return {at: new Vector3(x + Math.random() - .5, y + Math.random() - .5, -5 + Math.random() * 6), turn: new Quaternion().random(), axis: new Vector3().randomDirection(), size: 2.3 + Math.random() * .9, phase: Math.random() * 7};
      })});
      this.floats.add(mesh);
    });
  }

  /** Print the type, the ribbon and the stickers again. */
  paint(): void {
    const {theme: t, facts} = this, u = this.wall.material.uniforms;
    (u.uTop.value as Color).set(t.top); (u.uLow.value as Color).set(t.low); (u.uRay.value as Color).set(t.ray);
    this.shade.opacity = t.name === 'Midnight' ? .5 : .26;
    this.shade.color.set(t.name === 'Midnight' ? '#05040f' : '#4a1c1c');
    this.bandInside.color.set(t.back);
    this.bounce.color.set(t.low).lerp(new Color(t.top), .4).lerp(new Color(t.ink), .2);
    this.bounce.intensity = t.name === 'Midnight' ? 7 : 2.4;
    this.printWords();
    this.printBand([...facts.flavors, facts.cone, ...facts.sauces, ...facts.toppings.map(i => TOPPINGS[i].name)].filter(Boolean));
    for (const s of this.stickers) {
      const canvas = s.mesh.material.map!.image as HTMLCanvasElement, c = canvas.getContext('2d')!;
      c.clearRect(0, 0, 512, 512);
      s.draw(c, t);
      s.mesh.material.map!.needsUpdate = true;
    }
  }

  private printBand(parts: string[]): void {
    const {c, map} = this.bandArt, {theme: t} = this, gap = 150, names = parts.map(p => p.toUpperCase());
    c.fillStyle = t.ribbon; c.fillRect(0, 0, 4096, 208);
    c.fillStyle = t.text; c.globalAlpha = .9; c.fillRect(0, 13, 4096, 5); c.fillRect(0, 190, 4096, 5); c.globalAlpha = 1;
    c.textBaseline = 'middle'; c.textAlign = 'left';
    c.font = `700 118px ${TYPE}`;
    const wide = names.map(n => c.measureText(n).width + gap), width = wide.reduce((a, b) => a + b, 0), times = Math.max(1, Math.round(4096 / width)), fit = 4096 / (width * times);
    for (let i = 0; i < times; i++) {
      c.save(); c.translate(i * width * fit, 108); c.scale(fit, Math.min(1, fit * 1.15));
      names.forEach((name, n) => { c.fillText(name, 0, 0); c.translate(wide[n], 0); spark(c, -gap / 2, -6, 48); });
      c.restore();
    }
    map.needsUpdate = true;
  }

  /** Break the title into lines so that it fills the space behind the cone. */
  private printWords(): void {
    const {c, canvas, map} = this.wordsArt, aspect = Math.min(2.1, Math.max(.62, this.camera.aspect));
    const W = aspect >= 1 ? 2400 : Math.round(2400 * aspect), H = aspect >= 1 ? Math.round(2400 / aspect) : 2400;
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; map.dispose(); }
    c.clearRect(0, 0, W, H);
    const text = this.title.trim().toUpperCase();
    // Words, or single letters for scripts written without spaces.
    let words = text.split(/\s+/).filter(Boolean);
    if (words.length === 1 && /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/.test(text) && text.length > 3) words = [text.slice(0, Math.ceil(text.length / 2)), text.slice(Math.ceil(text.length / 2))];
    if (!words.length) { map.needsUpdate = true; return; }
    c.font = `400 200px ${DISPLAY}`;
    const measure = (s: string) => c.measureText(s).width / 200, gap = .86;
    let best: {lines: string[]; sizes: number[]; score: number} | undefined;
    for (let cut = 0; cut < 1 << (words.length - 1); cut++) {
      const lines = [words[0]];
      for (let i = 1; i < words.length; i++) if (cut >> (i - 1) & 1) lines.push(words[i]); else lines[lines.length - 1] += ` ${words[i]}`;
      if (lines.length > 4) continue;
      const sizes = lines.map(l => Math.min(W * .94 / measure(l), H * .62)), total = sizes.reduce((a, b) => a + b * gap, 0), shrink = Math.min(1, H * .9 / total);
      const area = lines.reduce((a, l, i) => a + measure(l) * (sizes[i] * shrink) ** 2, 0);
      if (!best || area > best.score) best = {lines, sizes: sizes.map(s => s * shrink), score: area};
    }
    c.fillStyle = this.theme.ink; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    const total = best!.sizes.reduce((a, b) => a + b * gap, 0);
    // Tall paper gets tall letters.
    const tall = Math.min(2.1, Math.max(1, H * .92 / total));
    c.save();
    c.translate(W / 2, H / 2);
    c.scale(1, tall);
    let y = -total / 2;
    best!.lines.forEach((line, i) => { const size = best!.sizes[i]; y += size * gap; c.font = `400 ${size}px ${DISPLAY}`; c.fillText(line, 0, y - size * .06); });
    c.restore();
    map.needsUpdate = true;
  }

  /** Compose for the part of the canvas above the controls. The paper goes on underneath them. */
  frame(width: number, height: number, covered: number): void {
    const {camera} = this;
    camera.aspect = width / (height - covered);
    if (covered) camera.setViewOffset(width, height - covered, 0, 0, width, height); else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  }

  /** Lay out for a shape of paper. */
  private arrange(): void {
    const {camera, stickers} = this, half = Math.tan(camera.fov * Math.PI / 360), {aspect} = camera;
    this.aspect = aspect;
    const high = Math.max(15, 10.6 / aspect), far = high / half;
    camera.position.set(0, -.6, far);
    camera.lookAt(0, -.6, 0);
    camera.userData.far = far;
    const back = (far - WALL) / far, w = high * aspect * back * 2, h = high * back * 2;
    const a = Math.min(2.1, Math.max(.62, aspect));
    const box = Math.min(w * .96, h * .96 * a);
    this.words.scale.set(box, box / a, 1);
    this.words.position.y = -.6;
    this.printWords();
    const x = Math.min(high * aspect * .74, 14), y = high * .6, spots: [number, number][] = [[-x, y * .92], [x * .98, y * .2], [-x * .94, -y * 1.02]];
    stickers.forEach((s, i) => { if (!s.moved) s.at.set(...spots[i]).multiplyScalar((far - FACE) / far); });
  }

  /** Pick up a sticker, if there is one under the pointer. */
  grab(pointer: Vector2): boolean {
    this.ray.setFromCamera(pointer, this.camera);
    const [hit] = this.ray.intersectObjects(this.stickers.map(s => s.mesh), false);
    this.held = hit && this.stickers.find(s => s.mesh === hit.object);
    if (this.held && hit) this.grip.set(this.held.at.x - hit.point.x, this.held.at.y - hit.point.y);
    return !!this.held;
  }
  drag(pointer: Vector2): void {
    if (!this.held) return;
    this.ray.setFromCamera(pointer, this.camera);
    const at = this.ray.ray.intersectPlane(new Plane(new Vector3(0, 0, 1), -this.held.mesh.position.z), new Vector3());
    if (at) { this.held.at.set(at.x + this.grip.x, at.y + this.grip.y); this.held.moved = true; }
  }
  drop(): void { this.held = undefined; }

  update(dt: number, time: number): void {
    const {treat, camera} = this;
    if (!this.calm) this.time += dt;
    if (Math.abs(this.aspect - camera.aspect) > .002) this.arrange();
    const t = this.time;
    this.wall.material.uniforms.uTurn.value = t * .02;
    this.bandArt.map.offset.x = -t * .012;
    this.band.position.y = -3.4 + Math.sin(t * .8) * .16;
    treat.group.rotation.set(.05 + this.look.pitch, 0, -.09);
    treat.group.position.set(.2, Math.sin(t * .8 + .7) * .22, 0);
    treat.turn.scale.setScalar(1);
    treat.update(dt, time, () => -400);
    const far = camera.userData.far as number;
    camera.position.z = far / this.look.zoom;
    camera.position.y = -.6 + (this.look.zoom - 1) * 2.4;
    const ease = 1 - Math.exp(-dt * 14);
    for (const s of this.stickers) {
      s.lift += ((s === this.held ? 1 : 0) - s.lift) * ease;
      s.mesh.position.x += (s.at.x - s.mesh.position.x) * ease;
      s.mesh.position.y += (s.at.y - s.mesh.position.y) * ease;
      s.mesh.scale.setScalar(1 + s.lift * .12);
      s.mesh.rotation.z = s.tilt * (1 - s.lift * .6);
    }
    const m = new Matrix4(), q = new Quaternion(), p = new Vector3(), scale = new Vector3();
    for (const {mesh, spots} of this.rows) {
      spots.forEach((s, i) => {
        p.copy(s.at); p.y += Math.sin(t * .7 + s.phase) * .45;
        mesh.setMatrixAt(i, m.compose(p, q.setFromAxisAngle(s.axis, t * .35 + s.phase).multiply(s.turn), scale.setScalar(s.size)));
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  /** Draw the poster on its own at print size, then hand back a PNG. */
  async save(renderer: WebGLRenderer): Promise<Blob> {
    const size = renderer.getSize(new Vector2()), ratio = renderer.getPixelRatio(), {camera, look} = this, {aspect, view} = camera, {zoom} = look, covered = !!view?.enabled;
    const limit = renderer.capabilities.maxTextureSize, high = Math.min(2700, limit), wide = Math.round(high * .8);
    const kept = this.stickers.map(s => ({x: s.mesh.position.x, y: s.mesh.position.y}));
    try {
      renderer.setPixelRatio(1);
      renderer.setSize(wide, high, false);
      if (view) view.enabled = false;
      camera.aspect = wide / high;
      camera.updateProjectionMatrix();
      this.arrange();
      // Stickers keep their place relative to the edges of the paper.
      const from = Math.max(15, 10.6 / aspect) * aspect, to = Math.max(15, 10.6 / camera.aspect) * camera.aspect;
      for (const s of this.stickers) s.mesh.position.set(s.moved ? s.at.x * Math.min(1, to / from) : s.at.x, s.at.y, s.mesh.position.z);
      look.zoom = 1;
      camera.position.z = camera.userData.far as number;
      camera.position.y = -.6;
      renderer.shadowMap.needsUpdate = true;
      renderer.render(this.scene, camera);
      return await new Promise<Blob>((resolve, reject) => renderer.domElement.toBlob(b => b ? resolve(b) : reject(Error('The image could not be made')), 'image/png'));
    } finally {
      look.zoom = zoom;
      renderer.setPixelRatio(ratio);
      renderer.setSize(size.x, size.y, false);
      if (view) view.enabled = covered;
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
      this.arrange();
      this.stickers.forEach((s, i) => { s.mesh.position.x = kept[i].x; s.mesh.position.y = kept[i].y; });
    }
  }
}
