// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The room: one floor with a rule along the walk, daylight from the side, and the marks the shoes leave.
import {
  AmbientLight, BufferAttribute, BufferGeometry, CanvasTexture, CircleGeometry, Color, DirectionalLight, DynamicDrawUsage, Fog, Group,
  LineBasicMaterial, LineSegments, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, PMREMGenerator, Quaternion, Scene, SphereGeometry, SRGBColorSpace,
  Vector3, type WebGLRenderer,
} from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {JOINTS, RATE, read, readExtra, type Joint, type Walk} from './gait.ts';
import {shoe} from './shoe.ts';

const paper = 0xd3d9dd, ink = '#1c2329';

function write(text: string): CanvasTexture {
  const canvas = document.createElement('canvas'); canvas.width = 256; canvas.height = 96;
  const c = canvas.getContext('2d')!; c.fillStyle = ink; c.font = '600 58px "Avenir Next","Segoe UI",sans-serif'; c.textBaseline = 'middle'; c.fillText(text, 4, 50);
  const texture = new CanvasTexture(canvas); texture.colorSpace = SRGBColorSpace; texture.anisotropy = 8; return texture;
}

export function makeSet(renderer: WebGLRenderer): {scene: Scene; sun: DirectionalLight} {
  const scene = new Scene(); scene.background = new Color(paper); scene.fog = new Fog(paper, 7, 17);
  const pmrem = new PMREMGenerator(renderer), room = new RoomEnvironment();
  scene.environment = pmrem.fromScene(room, .05).texture; scene.environmentIntensity = .42;
  room.dispose(); pmrem.dispose();
  const floor = new Mesh(new CircleGeometry(30, 64), new MeshStandardMaterial({color: 0xbfc7cc, roughness: .9}));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

  // A rule beside the walk: every 10 cm, longer at half metres, numbered at whole ones.
  const lines: number[] = [], x = .42;
  for (let i = -10; i <= 70; i++) lines.push(x, .001, i / 10, x + (i % 10 === 0 ? .16 : i % 5 === 0 ? .1 : .05), .001, i / 10);
  const ticks = new BufferGeometry(); ticks.setAttribute('position', new BufferAttribute(new Float32Array(lines), 3));
  scene.add(new LineSegments(ticks, new LineBasicMaterial({color: ink, transparent: true, opacity: .55})));
  for (let m = 0; m <= 6; m++) {
    const label = new Mesh(new PlaneGeometry(.24, .09), new MeshBasicMaterial({map: write(`${m} m`), transparent: true, opacity: .7, depthWrite: false}));
    label.rotation.set(-Math.PI / 2, 0, -Math.PI / 2); label.position.set(x + .22, .002, m + .11); scene.add(label);
  }

  const sun = new DirectionalLight(0xfff3e2, 2.7);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0002; sun.shadow.normalBias = .012; sun.shadow.radius = 5;
  Object.assign(sun.shadow.camera, {left: -1.3, right: 1.3, top: 1.4, bottom: -1.4, near: .5, far: 8});
  // Without shadows: it only lifts the back of the coat and the edge of the hair.
  const behind = new DirectionalLight(0xdbe8ff, .95); behind.position.set(2.2, 2.6, -3.4);
  scene.add(sun, sun.target, behind, new AmbientLight(0xdfe8f2, .35));
  return {scene, sun};
}

/** Joints joined into a stick figure, for the overlay. */
const STICKS: readonly (readonly [Joint, Joint])[] = [
  ['pelvis', 'waist'], ['waist', 'chest'], ['chest', 'neck'], ['neck', 'head'],
  ...(['L', 'R'] as const).flatMap(s => [['chest', `upperArm${s}`], [`upperArm${s}`, `forearm${s}`], [`forearm${s}`, `hand${s}`],
    ['pelvis', `thigh${s}`], [`thigh${s}`, `shin${s}`], [`shin${s}`, `foot${s}`]] as [Joint, Joint][]),
];
const spare = new Quaternion();
function jointAt(walk: Walk, name: Joint, t: number, to: Vector3): Vector3 { read(walk, name, t, to, spare); return to; }

/** What one walk leaves on the floor, and the drawing of how it was worked out. */
export class Trace extends Group {
  private readonly prints: {from: number; parts: [Mesh, Mesh]; flat: number}[] = [];
  private readonly drawing = new Group();
  private readonly bones: BufferAttribute;
  private readonly path: LineSegments;
  private readonly dots: Mesh[];
  private readonly support: Mesh;

  constructor(private readonly walk: Walk, color: number) {
    super();
    const mark = (w: number, l: number): Mesh => {
      const m = new Mesh(new CircleGeometry(1, 28), new MeshBasicMaterial({color, transparent: true, depthWrite: false}));
      m.rotation.x = -Math.PI / 2; m.scale.set(w, l, 1); return m;
    };
    for (const plants of walk.plan.plants) for (const plant of plants) {
      const group = new Group(), heel = mark(.0065, .0065), ball = mark(.03, .043);
      heel.position.z = (shoe.heelBack + shoe.heelFront) / 2; ball.position.z = shoe.ball - .004;
      group.add(heel, ball); group.position.set(plant.x, .0015, plant.z); group.rotation.y = plant.yaw; this.add(group);
      this.prints.push({from: plant.from, parts: [heel, ball], flat: plant.reach ? plant.from + walk.style.roll : plant.from});
    }
    const front = {depthTest: false, transparent: true};
    const geometry = new BufferGeometry(); this.bones = new BufferAttribute(new Float32Array(STICKS.length * 6), 3); this.bones.setUsage(DynamicDrawUsage);
    geometry.setAttribute('position', this.bones);
    const bones = new LineSegments(geometry, new LineBasicMaterial({color: 0x0b63c9, ...front})); bones.frustumCulled = false; bones.renderOrder = 5;
    this.dots = JOINTS.map(() => { const d = new Mesh(new SphereGeometry(.0095, 12, 8), new MeshBasicMaterial({color: 0x0b63c9, ...front})); d.renderOrder = 6; return d; });
    const points: number[] = [], p = new Vector3(), end = (walk.frames - 1) / RATE;
    for (let t = 0; t <= end; t += 1 / 60) { jointAt(walk, 'pelvis', t, p); points.push(p.x, p.y, p.z); }
    const path = new BufferGeometry(), joined: number[] = [];
    for (let i = 3; i < points.length; i += 3) joined.push(...points.slice(i - 3, i + 3));
    path.setAttribute('position', new BufferAttribute(new Float32Array(joined), 3));
    this.path = new LineSegments(path, new LineBasicMaterial({color: 0xd8391f, ...front})); this.path.renderOrder = 4;
    this.support = new Mesh(new SphereGeometry(.014, 16, 10), new MeshBasicMaterial({color: 0xd8391f, ...front})); this.support.renderOrder = 6;
    this.drawing.add(bones, this.path, this.support, ...this.dots); this.add(this.drawing);
  }

  show(t: number, drawing: boolean): void {
    for (const {from, flat, parts: [heel, ball]} of this.prints) {
      heel.visible = t >= from; ball.visible = t >= flat;
      (heel.material as MeshBasicMaterial).opacity = .8; (ball.material as MeshBasicMaterial).opacity = .22;
    }
    this.drawing.visible = drawing;
    if (!drawing) return;
    const p = new Vector3();
    STICKS.forEach(([a, b], i) => { jointAt(this.walk, a, t, p).toArray(this.bones.array, i * 6); jointAt(this.walk, b, t, p).toArray(this.bones.array, i * 6 + 3); });
    this.bones.needsUpdate = true;
    JOINTS.forEach((name, i) => jointAt(this.walk, name, t, this.dots[i]!.position));
    this.path.geometry.setDrawRange(0, Math.max(0, Math.floor(t * 60)) * 2);
    this.support.position.set(readExtra(this.walk, 'supportX', t), .01, readExtra(this.walk, 'supportZ', t));
  }
  dispose(): void { this.traverse(o => { if (o instanceof Mesh || o instanceof LineSegments) { o.geometry.dispose(); (o.material as MeshBasicMaterial).dispose(); } }); }
}
