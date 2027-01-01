// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// A modelled body on the bones of the page. There are two: one in coat, roll-neck and trousers with her head on it, and one in a plain
// close top without a head. In a dress the first one shows its head only, and both end at one plane under the chin.
import {BufferAttribute, DoubleSide, type InterleavedBufferAttribute, Matrix4, Skeleton, SkinnedMesh, Vector3, type Bone, type MeshStandardMaterial, type Texture} from 'three';
import {eyes} from './face.ts';
import {cuff, smaller, tailor, type Sleeve} from './figure.ts';
import {dressBody, type Cut} from './looks.ts';
import {overSeam, rest, SEAM} from './rest.ts';
import {boneIndex, Rig} from './rig.ts';
import {clamp, smooth} from './signal.ts';
import {tucked, waisted, type Worn} from './trunk.ts';

/** Trousers and the hem of what hangs over them lie below this height. A skirt leaves them out. The second body has larger triangles. */
const LOW: Record<Worn, number> = {coat: .982, top: .94};
/** A top that goes into a skirt ends behind its waistband. Below that the cloth of both would come through each other. */
const TUCKED = .994;

type Points = BufferAttribute | InterleavedBufferAttribute;
export class Dressed {
  readonly skin: SkinnedMesh;
  private readonly head: number; private readonly above: number; private readonly only = {value: 0}; private readonly tucked = {value: 0};

  constructor(body: SkinnedMesh, bone: (name: string) => Bone, kind: Worn, parts: Texture, cut: Cut) {
    // The file's own skeleton is only read: every bone of the page stands by itself and is placed in the room.
    body.updateMatrixWorld(true); body.skeleton.bones.forEach(b => b.updateMatrixWorld(true));
    const first = body.skeleton.bones[0]!, toRest = first.matrixWorld.clone().multiply(body.skeleton.boneInverses[0]!), away = toRest.clone().invert(), bones = body.skeleton.bones.map(b => bone(b.name));
    const inverses = bones.map(b => { const p = Rig.pivots[boneIndex.get(b.name)!]!; return new Matrix4().makeTranslation(-p.x, -p.y, -p.z).multiply(toRest); });
    const {geometry} = body, packed = geometry.getAttribute('position'), drawn = new Float32Array(packed.count * 3), one = new Vector3();
    const joints = geometry.getAttribute('skinIndex'), weights = Dressed.settled(packed, joints, geometry.getAttribute('skinWeight'), toRest, bones.map(b => b.name)), top = bones.findIndex(b => b.name === 'head');
    const onHead = (i: number): number => { let share = 0; for (let k = 0; k < 4; k++) if (joints.getComponent(i, k) === top) share += weights.getComponent(i, k); return share; };
    geometry.setAttribute('skinWeight', weights);
    const lay = new Float32Array(packed.count * 3), sleeve = new Float32Array(packed.count), arms = bones.map(b => /^(upper|lower)Arm/.test(b.name));
    for (let i = 0; i < packed.count; i++) for (let k = 0; k < 4; k++) if (arms[joints.getComponent(i, k)]) sleeve[i]! += weights.getComponent(i, k);
    const sleeves = Dressed.sleeves(i => sleeve[i]! > .5 ? one.fromBufferAttribute(packed, i).applyMatrix4(toRest) : null, packed.count);
    const looked = geometry.getAttribute('normal'), looks = new Float32Array(packed.count * 3), way = new Vector3();
    for (let i = 0; i < packed.count; i++) {
      one.fromBufferAttribute(packed, i).applyMatrix4(toRest); way.fromBufferAttribute(looked, i).transformDirection(toRest);
      if (sleeve[i]! > .5) cuff(one, 1, sleeves[one.x > 0 ? 0 : 1]!); else { const trunk = 1 - clamp(sleeve[i]! * 2, 0, 1); tailor(waisted(one, kind, trunk, way)); if (kind === 'coat') tucked(one, trunk); smaller(one, onHead(i)); }
      one.toArray(lay, i * 3); one.applyMatrix4(away).toArray(drawn, i * 3); way.transformDirection(away).toArray(looks, i * 3);
    }
    for (const [name, array, size] of [['position', drawn, 3], ['normal', looks, 3], ['lay', lay, 3], ['sleeve', sleeve, 1]] as const) geometry.setAttribute(name, new BufferAttribute(array, size));
    this.skin = new SkinnedMesh(geometry, body.material); this.skin.frustumCulled = false; this.skin.castShadow = this.skin.receiveShadow = true; this.skin.bind(new Skeleton(bones, inverses), new Matrix4());
    // In the list the head comes first and what a skirt hides last, so that one stretch of it can be drawn.
    const list = geometry.index!.array, order: [number[], number[], number[]] = [[], [], []];
    for (let i = 0; i < list.length; i += 3) {
      const t = [list[i]!, list[i + 1]!, list[i + 2]!], at = t.map(v => new Vector3().fromArray(lay, v * 3)), low = t.every(v => sleeve[v]! < .5 && Math.abs(lay[v * 3]!) < .3) && at.some(p => p.y < LOW[kind]);
      order[low ? 2 : at.some(p => overSeam(p) > 0) ? 0 : 1].push(...t);
    }
    geometry.setIndex(order.flat()); this.head = order[0].length; this.above = this.head + order[1].length;
    const flesh = this.skin.material as MeshStandardMaterial, seam = `(vLay.y - ${SEAM[0].toFixed(4)} + ${SEAM[1].toFixed(4)} * (vLay.z - ${SEAM[2].toFixed(4)}))`; flesh.side = DoubleSide; flesh.metalness = 0;
    const face = kind === 'coat' ? eyes(new Vector3(1, 0, 0).transformDirection(away), new Vector3(0, 1, 0).transformDirection(away)) : undefined;
    dressBody(flesh, kind, cut, {wearParts: {value: parts}, wearHead: this.only, wearTucked: this.tucked, ...face?.own}, source => (face?.fragment(source) ?? source)
      .replace('#include <common>', '#include <common>\nuniform float wearHead, wearTucked;')
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${kind === 'top' ? `if (${seam} > .0003 || vSleeve < .5 && vLay.y < wearTucked) discard;` : `if (wearHead > .5 && ${seam} < -.0003) discard;`}`)
      // Inside the trouser legs it is dark. One looks up into them when a foot is raised.
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nif (!gl_FrontFacing) { reflectedLight.directDiffuse *= .12; reflectedLight.directSpecular *= 0.; reflectedLight.indirectDiffuse *= .3; reflectedLight.indirectSpecular *= .1; }'), face?.vertex);
  }
  /** Everything, without what a skirt hides, or the head alone. */
  show(part: 'all' | 'skirted' | 'head' | 'none'): void {
    this.skin.visible = part !== 'none'; this.only.value = part === 'head' ? 1 : 0; this.tucked.value = part === 'skirted' ? TUCKED : -9; this.skin.geometry.setDrawRange(0, {all: Infinity, skirted: this.above, head: this.head, none: 0}[part]);
  }
  /**
   * The shares of the bones. The heat of the thighs had risen far above the hip joints, and a step then pushed the wool out through the coat, so above her hips it
   * stays with them. The shares add up to one exactly: she walks metres away from the middle, and a rounded sum would move a point by that part of the way.
   */
  private static settled(at: Points, joints: Points, weights: Points, toRest: Matrix4, names: readonly string[]): BufferAttribute {
    const hips = names.indexOf('hips'), thighs = names.map(name => name.startsWith('thigh')), p = new Vector3(), out = new Float32Array(at.count * 4);
    for (let i = 0; i < at.count; i++) {
      const still = smooth((p.fromBufferAttribute(at, i).applyMatrix4(toRest).y - .85) / .07), all = [0, 1, 2, 3].map(k => ({bone: joints.getComponent(i, k), share: weights.getComponent(i, k)})); let to = 0;
      if (still > 0) for (const part of all) if (thighs[part.bone]) { to += part.share * still; part.share *= 1 - still; }
      if (to) { const on = all.find(part => part.bone === hips && part.share > 0) ?? all.reduce((a, b) => b.share < a.share ? b : a); if (on.bone !== hips) { to += on.share; on.share = 0; on.bone = hips; } on.share += to; }
      const sum = all.reduce((s, part) => s + part.share, 0); all.forEach(({bone, share}, k) => { joints.setComponent(i, k, bone); out[i * 4 + k] = share / sum; });
    }
    return new BufferAttribute(out, 4);
  }
  /** How far beside the bones the ends of the modelled sleeves lie. */
  private static sleeves(point: (i: number) => Vector3 | null, count: number): Sleeve[] {
    return (['L', 'R'] as const).map((s, side) => {
      const wrist = rest('hand' + s), way = wrist.clone().sub(rest('lowerArm' + s)).normalize(), across = new Vector3(0, 1, 0).addScaledVector(way, -way.y).normalize(), axes = [across, way.clone().cross(across)], box = axes.map(() => [9, -9] as [number, number]);
      for (let i = 0; i < count; i++) {
        const p = point(i); if (!p || p.x > 0 === !!side) continue; const s = p.sub(wrist).dot(way); if (s < -.025 || s > .02) continue;
        axes.forEach((a, k) => { const v = p.dot(a); box[k] = [Math.min(box[k]![0], v), Math.max(box[k]![1], v)]; });
      }
      return {wrist, way, middle: axes.reduce((sum, a, k) => sum.addScaledVector(a, (box[k]![0] + box[k]![1]) / 2), new Vector3()), wide: (box[0]![1] - box[0]![0] + box[1]![1] - box[1]![0]) / 2};
    });
  }
}
