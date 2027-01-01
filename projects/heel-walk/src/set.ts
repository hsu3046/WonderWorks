// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// What a walk leaves on the runway: the marks of the shoes, a rule beside them and the drawing of how it was worked out.
import {
  BufferAttribute, BufferGeometry, CanvasTexture, CircleGeometry, DynamicDrawUsage, Group, LineBasicMaterial, LineSegments, Mesh, MeshBasicMaterial, PlaneGeometry, Quaternion,
  SphereGeometry, SRGBColorSpace, Vector3,
} from 'three';
import {JOINTS, RATE, read, readExtra, type Joint, type Walk} from './gait.ts';
import {UNSEEN} from './mirror.ts';
import {shoe} from './shoe.ts';
import {ramp} from './signal.ts';

const ink = '#efe6dc';

function write(text: string): CanvasTexture {
  const canvas = document.createElement('canvas'); canvas.width = 256; canvas.height = 96;
  const c = canvas.getContext('2d')!; c.fillStyle = ink; c.font = '600 58px "Avenir Next","Segoe UI",sans-serif'; c.textBaseline = 'middle'; c.fillText(text, 4, 50);
  const texture = new CanvasTexture(canvas); texture.colorSpace = SRGBColorSpace; texture.anisotropy = 8; return texture;
}

/** A rule beside the runway, from the gate on: every 10 cm, longer at half metres, numbered at whole ones. Shown with the bones. */
export function makeRule(): Group {
  const rule = new Group(), lines: number[] = [], x = .42;
  for (let i = 0; i <= 160; i++) lines.push(x, .002, i / 10, x + (i % 10 === 0 ? .16 : i % 5 === 0 ? .1 : .05), .002, i / 10);
  const ticks = new BufferGeometry(); ticks.setAttribute('position', new BufferAttribute(new Float32Array(lines), 3));
  rule.add(new LineSegments(ticks, new LineBasicMaterial({color: ink, transparent: true, opacity: .7})));
  for (let m = 0; m <= 15; m++) {
    const label = new Mesh(new PlaneGeometry(.24, .09), new MeshBasicMaterial({map: write(`${m} m`), transparent: true, opacity: .85, depthWrite: false}));
    label.rotation.set(-Math.PI / 2, 0, -Math.PI / 2); label.position.set(x + .22, .003, m + .11); rule.add(label);
  }
  rule.traverse(o => { o.layers.set(UNSEEN); }); return rule;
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
    const bones = new LineSegments(geometry, new LineBasicMaterial({color: 0x5cb0ff, ...front})); bones.frustumCulled = false; bones.renderOrder = 5;
    this.dots = JOINTS.map(() => { const d = new Mesh(new SphereGeometry(.0095, 12, 8), new MeshBasicMaterial({color: 0x5cb0ff, ...front})); d.renderOrder = 6; return d; });
    const points: number[] = [], p = new Vector3(), end = (walk.frames - 1) / RATE;
    for (let t = 0; t <= end; t += 1 / 60) { jointAt(walk, 'pelvis', t, p); points.push(p.x, p.y, p.z); }
    const path = new BufferGeometry(), joined: number[] = [];
    for (let i = 3; i < points.length; i += 3) joined.push(...points.slice(i - 3, i + 3));
    path.setAttribute('position', new BufferAttribute(new Float32Array(joined), 3));
    this.path = new LineSegments(path, new LineBasicMaterial({color: 0xff5136, ...front})); this.path.renderOrder = 4;
    this.support = new Mesh(new SphereGeometry(.014, 16, 10), new MeshBasicMaterial({color: 0xff5136, ...front})); this.support.renderOrder = 6;
    this.drawing.add(bones, this.path, this.support, ...this.dots); this.add(this.drawing);
  }

  /** `drawing` shows her bones, `marks` where each shoe came down. */
  show(t: number, drawing: boolean, marks: boolean): void {
    for (const {from, flat, parts: [heel, ball]} of this.prints) {
      heel.visible = marks && t >= from; ball.visible = marks && t >= flat;
      // The marks fade, or on her way back she would walk over all of them.
      const fresh = 1 - ramp(t - from, 3, 6); (heel.material as MeshBasicMaterial).opacity = .8 * fresh; (ball.material as MeshBasicMaterial).opacity = .22 * fresh;
    }
    this.drawing.visible = drawing;
    if (!drawing) return;
    const p = new Vector3();
    STICKS.forEach(([a, b], i) => { jointAt(this.walk, a, t, p).toArray(this.bones.array, i * 6); jointAt(this.walk, b, t, p).toArray(this.bones.array, i * 6 + 3); });
    this.bones.needsUpdate = true;
    JOINTS.forEach((name, i) => jointAt(this.walk, name, t, this.dots[i]!.position));
    const now = Math.max(0, Math.floor(t * 60)), since = Math.max(0, now - 240); this.path.geometry.setDrawRange(since * 2, (now - since) * 2);
    this.support.position.set(readExtra(this.walk, 'supportX', t), .01, readExtra(this.walk, 'supportZ', t));
  }
  dispose(): void { this.traverse(o => { if (o instanceof Mesh || o instanceof LineSegments) { o.geometry.dispose(); (o.material as MeshBasicMaterial).dispose(); } }); }
}
