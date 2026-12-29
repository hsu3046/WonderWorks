// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {Bone, MathUtils, Matrix4, Quaternion, Vector3, type Group} from 'three';
import type {BranchData} from './habitat.ts';

const up = new Vector3(0, 1, 0);
const along = new Vector3(0, 1, 0);
const pole = new Vector3(),
  line = new Vector3(),
  elbow = new Vector3(),
  tmp = new Vector3();
const axis = new Vector3(),
  vertical = new Vector3(),
  across = new Vector3();
const matrix = new Matrix4();
const local = new Quaternion(),
  rotation = new Quaternion(),
  surface = new Quaternion();

function aim(bone: Bone, start: Vector3, end: Vector3, rest: Quaternion, frame: Quaternion) {
  // A Blender bone's long axis is its local Y, including after GLTF export.
  bone.parent!.getWorldQuaternion(local).invert();
  rotation.copy(frame).multiply(rest);
  axis.copy(along).applyQuaternion(rotation);
  rotation.premultiply(surface.setFromUnitVectors(axis, tmp.subVectors(end, start).normalize()));
  bone.quaternion.copy(local).multiply(rotation);
}

/** Two-link solve. Feet hold arc-length coordinates, including during the
 * pauses between swaying strides. Only the lifted pair releases its grip. */
export class Grip {
  private readonly upper: Bone;
  private readonly lower: Bone;
  private readonly foot: Bone;
  private readonly restA = new Quaternion();
  private readonly restB = new Quaternion();
  private readonly restC = new Quaternion();
  private readonly shoulder = new Vector3();
  private readonly wrist = new Vector3();
  private readonly offset = new Vector3();
  private readonly front: boolean;
  private readonly side: number;
  private readonly phase: number;
  private readonly a: number;
  private readonly b: number;

  constructor(model: Group, tag: string, origin: Vector3) {
    this.front = tag.startsWith('F');
    this.side = tag.endsWith('L') ? 1 : -1;
    this.phase = this.front === (this.side === 1) ? 0 : 0.5;
    this.upper = model.getObjectByName('upper' + tag) as Bone;
    this.lower = model.getObjectByName('lower' + tag) as Bone;
    this.foot = model.getObjectByName('foot' + tag) as Bone;
    this.upper.getWorldQuaternion(this.restA);
    this.lower.getWorldQuaternion(this.restB);
    this.foot.getWorldQuaternion(this.restC);
    this.foot.getWorldPosition(this.offset);
    model.worldToLocal(this.offset).sub(origin);
    this.a = this.lower.position.length();
    this.b = this.foot.position.length();
  }

  contact(out: Vector3) {
    this.foot.getWorldPosition(out);
  }

  solve(
    branch: BranchData,
    t: number,
    facing: number,
    frame: Quaternion,
    scale: number,
    cycles: number,
    count: number,
    stride: number,
    bodyStep: number,
  ) {
    const cycle = Math.floor(cycles - this.phase);
    const lift = MathUtils.clamp((cycles - this.phase - cycle) * 2.35, 0, 1);
    const step = MathUtils.clamp(cycle + this.phase - 0.5, 0, count);
    const next = MathUtils.clamp(cycle + this.phase + 0.5, 0, count);
    const planted = MathUtils.lerp(step, next, MathUtils.smootherstep(lift, 0, 1));
    const advance = (planted - bodyStep) * stride;
    const arc = MathUtils.clamp(t + (this.offset.z * facing * scale + advance) / branch.curve.getLength(), 0, 1);
    branch.curve.getPointAt(arc, this.wrist);
    branch.curve.getTangentAt(arc, axis).multiplyScalar(facing);
    across.crossVectors(up, axis).normalize();
    vertical.crossVectors(axis, across);
    const raised = Math.sin(lift * Math.PI) ** 2 * Math.min(1, (next - step) * 2);
    this.wrist
      .addScaledVector(across, scale * this.offset.x)
      .addScaledVector(vertical, branch.radiusAt(arc) + scale * (this.offset.y + 0.074 * raised));
    matrix.makeBasis(across, vertical, axis);
    this.upper.getWorldPosition(this.shoulder);
    line.subVectors(this.wrist, this.shoulder);
    const a = this.a * scale,
      b = this.b * scale;
    const d = MathUtils.clamp(line.length(), Math.abs(a - b) + 0.0001, a + b - 0.0001);
    line.normalize();
    pole.set(this.side * 0.92, this.front ? -0.38 : 0.37, this.front ? -0.87 : 0.84).applyQuaternion(frame);
    pole.addScaledVector(line, -pole.dot(line)).normalize();
    const x = (a * a - b * b + d * d) / (2 * d);
    elbow
      .copy(this.shoulder)
      .addScaledVector(line, x)
      .addScaledVector(pole, Math.sqrt(Math.max(0, a * a - x * x)));
    aim(this.upper, this.shoulder, elbow, this.restA, frame);
    aim(this.lower, elbow, this.wrist, this.restB, frame);
    this.lower.getWorldQuaternion(local).invert();
    // Unclasp while swinging, then size the two bundles to the local girth.
    const grip = MathUtils.clamp(branch.radiusAt(arc) / (0.044 * scale), 0.87, 1.21);
    this.foot.scale.set(grip + 0.36 * raised, 1 - 0.19 * raised, 1);
    this.foot.quaternion.copy(local).multiply(surface.setFromRotationMatrix(matrix)).multiply(this.restC);
  }
}
