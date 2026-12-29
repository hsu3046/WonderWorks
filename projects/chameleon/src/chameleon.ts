// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {Grip} from './grip.ts';
import {createTongue} from './tongue.ts';
import {
  Bone,
  Euler,
  Group,
  MathUtils,
  Matrix4,
  Mesh,
  MeshPhysicalMaterial,
  Object3D,
  Quaternion,
  SphereGeometry,
  Vector3,
} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {createBakedCamouflageRig, type CamouflageShaderRig} from './camouflage-shader.ts';
import type {PerchSpot} from './habitat.ts';

export type EyeMode = 'independent' | 'binocular';
export type TonguePhase = 'idle' | 'aim' | 'shoot' | 'retract' | 'chew';

export interface ChameleonTelemetry {
  readonly camouflagePct: number;
  readonly excitementPct: number;
  readonly surfaceLabel: string;
  readonly eyeMode: EyeMode;
  readonly walking: boolean;
  readonly tonguePhase: TonguePhase;
  readonly strikesCount: number;
  readonly stepCount: number;
}

interface BoneRest {
  readonly bone: Bone;
  readonly own: Quaternion;
  readonly world: Quaternion;
  readonly worldInv: Quaternion;
}

interface TurretEyeState {
  readonly node: Object3D;
  readonly restQuat: Quaternion;
  readonly side: 1 | -1;
  yaw: number;
  pitch: number;
  targetYaw: number;
  targetPitch: number;
  nextSaccade: number;
}

const AXIS_Y = new Vector3(0, 1, 0);
const AXIS_Z = new Vector3(0, 0, 1);

export class ChameleonRig {
  public readonly root = new Group();
  private readonly modelRoot: Group;
  private readonly bones = new Map<string, BoneRest>();
  private readonly headBone: Bone | null;
  private readonly eyeL: TurretEyeState | null;
  private readonly eyeR: TurretEyeState | null;
  private readonly tongueRoot = new Group();
  private readonly tongueShaft: Mesh;
  private readonly tongueTip: Mesh;

  private readonly skin: CamouflageShaderRig;
  private readonly disposables: Array<{dispose: () => void}> = [];

  private perch: PerchSpot;
  private currentT: number;
  private targetT: number;
  private walkDirection: 1 | -1;
  private isWalking = false;
  private walkPhase = 0;
  private readonly grips: Grip[];
  private walkStart = 0;
  private bodyStep = 0;
  private cycles = 0;
  private cycleCount = 0;
  private stride = 0;
  private walkBlend = 0;
  private gazeYaw = 0;
  private gazePitch = 0;
  private lastStepBeat = 0;
  private stepCount = 0;

  private transitionProgress = 1;
  private transitionDuration = 5.5;
  private excitement = 0;
  private matchStrength = 1;
  private targetMatch = 0.92;
  private previousFinds = 0;
  private difficultyMaster = false;
  private hidden = false;

  private tonguePhase: TonguePhase = 'idle';
  private tongueTimer = 0;
  private tongueTargetWorld = new Vector3();
  private tongueCaughtCallback: ((tip: Object3D) => () => void) | null = null;
  private prey: Vector3 | null = null;
  private releasePrey: (() => void) | null = null;
  private strikesCount = 0;
  private watching = false;

  // Scratch objects to avoid per-frame GC churn
  private readonly tmpPos = new Vector3();
  private readonly tmpTan = new Vector3();
  private readonly tmpRight = new Vector3();
  private readonly tmpUp = new Vector3();
  private readonly tmpMat = new Matrix4();
  private readonly tmpQ1 = new Quaternion();
  private readonly tmpQ2 = new Quaternion();
  private readonly tmpEuler = new Euler();
  private readonly tmpVec = new Vector3();

  private constructor(model: Group, initialPerch: PerchSpot) {
    this.perch = initialPerch;
    this.currentT = initialPerch.t;
    this.targetT = initialPerch.t;
    this.walkDirection = initialPerch.direction;

    this.modelRoot = model;
    // Keep the bind offset separate from the scale for both difficulty levels.
    this.modelRoot.scale.setScalar(0.89);
    this.root.add(this.modelRoot);

    // Find original body material so we preserve the 2K baked Normal, 1K AO/ORM, and 1K Anatomical Mask
    let bodyMesh: Mesh | null = null;
    const eyelidMeshes: Mesh[] = [];
    this.modelRoot.traverse((obj) => {
      obj.userData.isChameleon = true;
      if (obj instanceof Mesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        // SkinnedMesh bounding spheres reflect only rest pose; disable culling so curled/walking poses never vanish
        obj.frustumCulled = false;
        if (obj.name === 'ChameleonBody') {
          bodyMesh = obj;
        } else if (obj.name.startsWith('EyeTurret')) {
          eyelidMeshes.push(obj);
        } else if (/^Eye(Iris|Pupil)/.test(obj.name)) {
          const pupil = obj.name.startsWith('EyePupil');
          const cornea = new MeshPhysicalMaterial({
            color: pupil ? 0x07090a : 0x965221,
            roughness: 0.15,
            clearcoat: 1,
            clearcoatRoughness: 0.065,
          });
          cornea.customProgramCacheKey = () => (pupil ? 'pupil' : 'iris');
          cornea.onBeforeCompile = (shader) => {
            shader.vertexShader = shader.vertexShader
              .replace(
                '#include <common>',
                `#include <common>
              varying vec2 disk;`,
              )
              .replace(
                '#include <begin_vertex>',
                `#include <begin_vertex>
              disk=position.yz;`,
              );
            shader.fragmentShader = shader.fragmentShader
              .replace(
                '#include <common>',
                `#include <common>
              varying vec2 disk;`,
              )
              .replace(
                '#include <color_fragment>',
                `#include <color_fragment>
              ${
                pupil
                  ? ''
                  : `
              float r=length(disk), theta=atan(disk.x,disk.y);
              float ray=sin(43.*theta+sin(19.*theta)+r*90.)+.54*sin(69.*theta+250.*r);
              diffuseColor.rgb*=vec3(1.16,.98,.62)*(.93+.27*ray)*(1.-.78*smoothstep(.008,.010,r));
              `
              }`,
              )
              .replace(
                '#include <opaque_fragment>',
                `#include <opaque_fragment>
              vec3 sky=reflect(-normalize(vViewPosition),normal);
              // Small bright gaps in the canopy reflected in the tear film.
              float key=dot(sky,normalize(vec3(-.48,.61,.62)));
              float glint=dot(sky,normalize(vec3(-.09,.77,.59)));
              outgoingLight += vec3(.9,1.,.99)*(smoothstep(.92,.975,key)*.58+smoothstep(.981,.995,glint)*1.6);
              #include <opaque_fragment>`,
              );
          };
          obj.material = cornea;
          this.disposables.push(cornea);
        }
      }
    });

    const rawBodyMat = bodyMesh ? (bodyMesh as Mesh).material : null;
    const sourceBodyMat = Array.isArray(rawBodyMat) ? (rawBodyMat[0] ?? null) : rawBodyMat;
    this.skin = createBakedCamouflageRig(sourceBodyMat, initialPerch.signature);

    if (bodyMesh) {
      (bodyMesh as Mesh).material = this.skin.bodyMaterial;
    }
    for (const lid of eyelidMeshes) {
      lid.material = this.skin.eyelidMaterial;
    }

    // Record exact rest-pose transforms for every bone BEFORE any animation (wonder-blender-models rule!)
    this.modelRoot.updateMatrixWorld(true);
    const invModelQuat = this.modelRoot.getWorldQuaternion(new Quaternion()).invert();

    this.modelRoot.traverse((obj) => {
      if (obj instanceof Bone) {
        const worldQ = obj.getWorldQuaternion(new Quaternion()).premultiply(invModelQuat).normalize();
        this.bones.set(obj.name, {
          bone: obj,
          own: obj.quaternion.clone(),
          world: worldQ,
          worldInv: worldQ.clone().invert(),
        });
      }
    });

    this.headBone = this.bones.get('head')?.bone ?? null;

    // The sculpt is centred on export. Recover the authored origin from
    // the head pivot to align the skin, the wrist anchors and the perch.
    if (!this.headBone) throw new Error('Missing articulated head');
    const origin = this.skin.uniforms.uBindOffset.value;
    this.modelRoot.worldToLocal(this.headBone.getWorldPosition(origin)).sub(new Vector3(0, 0.27, 0.248));
    this.grips = ['FL', 'RR', 'FR', 'RL'].map((tag) => new Grip(model, tag, origin));
    this.modelRoot.position.copy(origin).multiplyScalar(-model.scale.x);

    // Locate independent conical turret eye nodes parented to `head`
    const leftNode = this.modelRoot.getObjectByName('EyeTurretL');
    const rightNode = this.modelRoot.getObjectByName('EyeTurretR');
    this.eyeL = leftNode ? this.initEyeState(leftNode, 1) : null;
    this.eyeR = rightNode ? this.initEyeState(rightNode, -1) : null;

    // Only the shaft stretches. The pad keeps its shape and the insect's attachment point.
    const tongue = createTongue();
    this.tongueShaft = tongue.shaft;
    this.tongueTip = tongue.pad;
    this.tongueRoot.add(this.tongueShaft, this.tongueTip);
    this.tongueRoot.visible = false;
    this.disposables.push(tongue);

    this.headBone.add(this.tongueRoot);
    this.tongueRoot.position.set(0, 0.027, 0.039);
    const throatGeo = new SphereGeometry(1, 20, 12);
    const throatMat = new MeshPhysicalMaterial({color: 0x64241e, roughness: 0.55});
    const throat = new Mesh(throatGeo, throatMat);
    throat.scale.set(0.024, 0.047, 0.014);
    throat.position.set(0, 0.013, 0.037);
    this.headBone.add(throat);
    this.disposables.push(throatGeo, throatMat);

    // Follow the curved seam cut in the sculpt. The lining fills the small
    // gap between closed lips, then travels down with the articulated jaw.
    const jaw = this.bones.get('jaw')!;
    const lining = new SphereGeometry(1, 32, 24);
    const position = lining.getAttribute('position');
    const pivot = new Vector3(0, 0.252, 0.264);
    const point = new Vector3();
    for (let i = 0; i < position.count; i++) {
      point.fromBufferAttribute(position, i);
      const z = 0.335 + 0.07 * point.z;
      const t = Math.max(0, (0.402 - z) / 0.145);
      const seam = 0.258 - 0.016 * t ** 1.15;
      const width = 0.011 + 0.03 * t ** 0.76;
      point.set(point.x * width, seam + 0.0068 * point.y, z);
      point.sub(pivot).applyQuaternion(jaw.worldInv);
      position.setXYZ(i, point.x, point.y, point.z);
    }
    lining.computeVertexNormals();
    jaw.bone.add(new Mesh(lining, throatMat));
    this.disposables.push(lining);

    this.placeOnPerch(initialPerch, true);
  }

  /** Load the sculpted, baked, 38-bone rigged Veiled Chameleon GLB asynchronously. */
  public static async load(initialPerch: PerchSpot, url = './chameleon.glb'): Promise<ChameleonRig> {
    const loader = new GLTFLoader();
    const gltf = await loader.loadAsync(url);
    return new ChameleonRig(gltf.scene, initialPerch);
  }

  private initEyeState(node: Object3D, side: 1 | -1): TurretEyeState {
    return {
      node,
      restQuat: node.quaternion.clone(),
      side,
      yaw: 0,
      pitch: 0,
      targetYaw: (Math.random() - 0.5) * 0.5,
      targetPitch: (Math.random() - 0.5) * 0.35,
      nextSaccade: 0.7 + Math.random() * 1.4,
    };
  }

  /** Rotate a bone cleanly around model axes (+X left, +Y up, +Z snout) relative to its rest pose. */
  private turnBone(name: string, modelRot: Quaternion): void {
    const rest = this.bones.get(name);
    if (!rest) return;
    rest.bone.quaternion.copy(rest.own).multiply(rest.worldInv).multiply(modelRot).multiply(rest.world);
  }

  private setBoneEuler(name: string, rx: number, ry: number, rz: number): void {
    this.tmpEuler.set(rx, ry, rz, 'XYZ');
    this.tmpQ1.setFromEuler(this.tmpEuler);
    this.turnBone(name, this.tmpQ1);
  }

  public placeOnPerch(perch: PerchSpot, instantCamouflage: boolean): void {
    this.perch = perch;
    this.currentT = perch.t;
    this.targetT = perch.t;
    this.walkDirection = perch.direction;
    this.isWalking = false;
    this.walkBlend = this.bodyStep = this.cycleCount = this.cycles = this.stride = 0;
    this.skin.uniforms.uTouch.value.w = 8;
    this.releasePrey?.();
    this.releasePrey = this.prey = this.tongueCaughtCallback = null;
    this.tonguePhase = 'idle';
    this.tongueRoot.visible = false;
    this.gazePitch = this.gazeYaw = 0;

    if (instantCamouflage) {
      this.skin.setImmediate(perch.signature);
      this.transitionProgress = 1;
      this.excitement = 0;
    } else {
      this.skin.transitionTo(perch.signature);
      this.transitionProgress = 0;
    }
    this.syncRootToBranch(this.currentT);
  }

  public walkToPerch(nextPerch: PerchSpot): void {
    if (nextPerch.branch !== this.perch.branch || this.isWalking || this.tonguePhase !== 'idle') return;
    this.perch = nextPerch;
    this.walkStart = this.currentT;
    this.targetT = nextPerch.t;
    const length = (this.targetT - this.currentT) * this.perch.branch.curve.getLength();
    this.cycleCount = Math.max(1, Math.ceil(Math.abs(length) / (0.065 * this.modelRoot.scale.x)));
    this.stride = length / this.cycleCount;
    this.walkPhase = this.lastStepBeat = this.cycles = 0;
    this.isWalking = true;
    this.skin.transitionTo(nextPerch.signature);
    this.transitionProgress = 0;
  }

  public brush(point: Vector3): void {
    this.skin.uniforms.uTouch.value.set(point.x, point.y, point.z, 0);
  }

  public get scale(): number {
    return this.modelRoot.scale.x;
  }

  public setHidden(hidden: boolean, previousFinds = 0): void {
    this.hidden = hidden;
    this.previousFinds = hidden ? previousFinds : 0;
    this.setDifficulty(this.difficultyMaster);
  }

  public triggerStartle(intensity = 1): void {
    this.excitement = Math.max(this.excitement, MathUtils.clamp(intensity, 0.2, 1));
  }

  public setDifficulty(master: boolean): void {
    this.difficultyMaster = master;
    // Each find makes the next silhouette smaller, with diminishing changes near the size floor.
    const progress = 1 - 0.85 ** this.previousFinds;
    const searchScale = master ? MathUtils.lerp(0.49, 0.37, progress) : MathUtils.lerp(0.61, 0.43, progress);
    const s = this.hidden ? searchScale : 0.89;
    this.targetMatch = master ? 0.99 : Math.min(99, 92 + this.previousFinds) / 100;
    if (this.hidden) {
      // Start the next search at the new strength on its first frame.
      this.matchStrength = this.targetMatch;
      this.skin.uniforms.uMatchStrength.value = this.targetMatch;
    }
    this.skin.uniforms.uConceal.value = this.hidden ? (master ? 1 : MathUtils.lerp(0.83, 1, progress)) : 0;
    this.modelRoot.scale.setScalar(s);
    this.modelRoot.position.copy(this.skin.uniforms.uBindOffset.value).multiplyScalar(-s);
    this.syncRootToBranch(this.currentT);
  }

  public strikeAt(targetWorld: Vector3, onHit: (tip: Object3D) => () => void): boolean {
    if (this.tonguePhase !== 'idle' || this.isWalking) return false;
    const headPos = this.getHeadWorldPosition(new Vector3());
    const dist = headPos.distanceTo(targetWorld);
    if (dist < 0.24 || dist > 1.75) return false;

    const forward = new Vector3(0, 0, 1).applyQuaternion(this.root.quaternion).normalize();
    const toTarget = new Vector3().subVectors(targetWorld, headPos).normalize();
    if (forward.dot(toTarget) < 0.18) return false;

    this.prey = targetWorld;
    this.tongueTargetWorld.copy(targetWorld);
    this.tongueCaughtCallback = onHit;
    this.tonguePhase = 'aim';
    this.tongueTimer = 0;
    return true;
  }

  public getWorldCenter(out: Vector3): Vector3 {
    return this.root.localToWorld(out.set(0, 0.155, 0.025).multiplyScalar(this.modelRoot.scale.x));
  }

  public getFace(out: Vector3): Vector3 {
    return this.root.localToWorld(out.set(0, 0.276, 0.292).multiplyScalar(this.modelRoot.scale.x));
  }

  public getHeadWorldPosition(out: Vector3): Vector3 {
    if (this.headBone) {
      this.headBone.getWorldPosition(out);
      return out;
    }
    return this.getWorldCenter(out);
  }

  public getContacts(contacts: Vector3[]): void {
    this.grips.forEach((leg, i) => leg.contact(contacts[i]!));
  }

  public getPerch(): PerchSpot {
    return this.perch;
  }

  public getTelemetry(): ChameleonTelemetry {
    const rawCamo =
      this.transitionProgress * this.matchStrength * (1 - this.excitement * 0.88) * (this.isWalking ? 0.72 : 1.0);
    return {
      camouflagePct: Math.round(MathUtils.clamp(rawCamo * 100, 4, 99)),
      excitementPct: Math.round(this.excitement * 100),
      surfaceLabel: this.perch.signature.surfaceLabel,
      eyeMode: this.watching ? 'binocular' : 'independent',
      walking: this.isWalking,
      tonguePhase: this.tonguePhase,
      strikesCount: this.strikesCount,
      stepCount: this.stepCount,
    };
  }

  private syncRootToBranch(t: number): void {
    const branch = this.perch.branch;
    const clampedT = MathUtils.clamp(t, 0.16, 0.9);
    branch.curve.getPointAt(clampedT, this.tmpPos);
    branch.curve.getTangentAt(clampedT, this.tmpTan).multiplyScalar(this.walkDirection).normalize();

    this.tmpVec.set(0, 1, 0);
    this.tmpRight.crossVectors(this.tmpTan, this.tmpVec);
    if (this.tmpRight.lengthSq() < 1e-4) this.tmpRight.set(1, 0, 0);
    this.tmpRight.normalize();
    this.tmpUp.crossVectors(this.tmpRight, this.tmpTan).normalize();

    // Seat C-clamp mitten feet right onto the branch upper surface (slightly hugging the cylinder)
    const radius = branch.radiusAt(clampedT);
    this.root.position.copy(this.tmpPos).addScaledVector(this.tmpUp, radius);

    // GLB faces +Z with +Y up and +X left
    const leftAxis = this.tmpRight.negate();
    this.tmpMat.makeBasis(leftAxis, this.tmpUp, this.tmpTan);
    this.root.quaternion.setFromRotationMatrix(this.tmpMat);
  }

  public update(
    time: number,
    dt: number,
    focusTargetWorld: Vector3 | null,
    cameraWorldPos: Vector3,
    reducedMotion: boolean,
  ): void {
    this.skin.uniforms.uTouch.value.w = Math.min(8, this.skin.uniforms.uTouch.value.w + dt);
    if (this.prey) this.tongueTargetWorld.copy(this.prey);
    this.walkBlend = MathUtils.damp(this.walkBlend, this.isWalking ? 1 : 0, 6, dt);
    if (this.isWalking) {
      this.cycles = Math.min(this.cycleCount + 0.5, this.cycles + dt * 1.16);
      this.walkPhase = this.cycles * 2 * Math.PI;
      const progress = MathUtils.clamp(this.cycles - 0.25, 0, this.cycleCount);
      const sway = reducedMotion ? 0 : 0.09 * Math.sin(progress * 4 * Math.PI);
      this.bodyStep = progress - sway;
      this.currentT = MathUtils.lerp(this.walkStart, this.targetT, this.bodyStep / this.cycleCount);
      this.syncRootToBranch(this.currentT);
      const beat = Math.min(this.cycleCount * 2, Math.floor(this.cycles * 2));
      if (beat > this.lastStepBeat) {
        this.lastStepBeat = beat;
        this.stepCount++;
      }
      if (this.cycles >= this.cycleCount + 0.5) {
        this.isWalking = false;
        this.bodyStep = this.cycleCount = this.cycles = this.stride = 0;
      }
    }

    // 2. Chromatophore assimilation wave & excitement decay
    if (this.transitionProgress < 1) {
      const rate = this.isWalking ? 0.94 / (this.cycleCount + 0.5) : 1 / this.transitionDuration;
      this.transitionProgress = Math.min(1, this.transitionProgress + dt * rate);
    }
    if (this.excitement > 0) {
      this.excitement = Math.max(0, this.excitement - dt * 0.24);
    }
    this.matchStrength = MathUtils.lerp(this.matchStrength, this.targetMatch, Math.min(1, dt * 1.8));
    const breathWave = Math.sin(time * 1.85 + 0.35 * Math.sin(time * 0.73));
    this.skin.setProgress(this.transitionProgress, this.excitement, this.matchStrength, time, breathWave * 0.5 + 0.5);

    // 3. Drive 38-Bone Skeleton (Spine, Breathing, Leaf-Sway Gait, Prehensile Spiral Tail, Head & Jaw)
    this.animateSkeleton(time, dt, breathWave, focusTargetWorld, cameraWorldPos, reducedMotion);

    // 4. Independent Conical Turret Eyes (clamped safe pivots + binocular convergence)
    this.updateEyes(dt, focusTargetWorld, cameraWorldPos, reducedMotion);

    // 5. Ballistic Tongue Strike
    this.updateTongue(dt, time);
  }

  private animateSkeleton(
    time: number,
    dt: number,
    breathWave: number,
    focusTargetWorld: Vector3 | null,
    cameraWorldPos: Vector3,
    reducedMotion: boolean,
  ): void {
    const walkAmp = this.walkBlend;
    const sway = reducedMotion ? 0 : Math.sin(this.walkPhase * 2.0) * walkAmp;
    const stride = Math.sin(this.walkPhase);

    // Subtle organic spine breathing & leaf-sway undulation
    const breathPitch = (reducedMotion ? 0.01 : 0.028 + this.excitement * 0.025) * breathWave;
    const spineYaw = stride * 0.09 * walkAmp + (reducedMotion ? 0 : Math.sin(time * 0.7) * 0.02);
    this.setBoneEuler('hips', -breathPitch * 0.4, -spineYaw * 0.5, sway * 0.04);
    this.setBoneEuler('spine1', breathPitch * 0.6, spineYaw * 0.8, sway * 0.05);
    this.setBoneEuler('chest', breathPitch * 0.5, spineYaw * 0.9, -sway * 0.03);

    // Head tracking toward prey or startled observer
    const lockTarget =
      this.tonguePhase !== 'idle' ? this.tongueTargetWorld : this.excitement > 0.35 ? cameraWorldPos : focusTargetWorld;

    let headYaw = 0;
    let headPitch = 0;
    if (lockTarget) {
      const localTarget = this.root.worldToLocal(this.tmpVec.copy(lockTarget));
      localTarget.z -= 0.218;
      headYaw = MathUtils.clamp(Math.atan2(localTarget.x, Math.max(0.08, localTarget.z)), -0.34, 0.34);
      headPitch = MathUtils.clamp(-Math.atan2(localTarget.y - 0.242, Math.max(0.08, localTarget.z)), -0.214, 0.166);
    } else if (!reducedMotion) {
      headYaw = Math.sin(time * 0.42) * 0.08;
      headPitch = -0.048 + Math.sin(time * 0.65) * 0.045;
    }
    const follow = this.tonguePhase === 'aim' ? 16 : reducedMotion ? 2 : 4.5;
    this.gazePitch = MathUtils.damp(this.gazePitch, headPitch, follow, dt);
    this.gazeYaw = MathUtils.damp(this.gazeYaw, headYaw, follow, dt);
    this.setBoneEuler('neck', this.gazePitch * 0.51, this.gazeYaw * 0.5, 0);
    this.setBoneEuler('head', this.gazePitch * 0.49, this.gazeYaw * 0.5, 0);

    // Articulated lower jaw (opens wide during ballistic strike, chews after catch)
    let jawOpen = 0;
    if (this.tonguePhase === 'aim') {
      jawOpen = Math.min(1, this.tongueTimer / 0.3) * 0.42;
    } else if (this.tonguePhase === 'shoot') {
      jawOpen = 0.54;
    } else if (this.tonguePhase === 'retract') {
      jawOpen = MathUtils.lerp(0.54, 0.16, Math.min(1, this.tongueTimer / 0.16));
    } else if (this.tonguePhase === 'chew') {
      jawOpen = Math.max(0, Math.sin(time * 16) * 0.16 + 0.08);
    } else if (this.excitement > 0.65) {
      // Defensive gape display when freshly startled!
      jawOpen = (this.excitement - 0.65) * 0.65;
    }
    this.setBoneEuler('jaw', jawOpen, 0, 0);

    for (const leg of this.grips) {
      leg.solve(
        this.perch.branch,
        this.currentT,
        this.walkDirection,
        this.root.quaternion,
        this.modelRoot.scale.x,
        this.cycles,
        this.cycleCount,
        this.stride,
        this.bodyStep,
      );
    }

    // Ease laterally clear of the wood before curling *down*. Successive
    // equal-length segments turn through larger angles towards the tip.
    const loosen = this.walkBlend * 0.25;
    const flutter = reducedMotion ? 0 : 0.009 * Math.sin(time * 0.85);
    for (let i = 0; i < 20; ++i) {
      const f = i / 19;
      const yaw =
        i === 0 ? -0.23 : i === 1 ? -0.33 : i === 2 ? -0.14 : i === 3 ? 0.2 : i === 4 ? 0.3 : i === 5 ? 0.2 : flutter;
      const pitch = i < 4 ? -0.038 : -(0.247 + 0.89 * f ** 3) * (1 - loosen) + flutter * f;
      this.setBoneEuler('tail' + String(i + 1).padStart(2, '0'), pitch, yaw, 0);
    }
  }

  private updateEyes(
    dt: number,
    focusTargetWorld: Vector3 | null,
    cameraWorldPos: Vector3,
    reducedMotion: boolean,
  ): void {
    const eyes = [this.eyeL, this.eyeR].filter((e): e is TurretEyeState => e !== null);
    if (!eyes.length) return;

    const lockTarget =
      this.tonguePhase !== 'idle' ? this.tongueTargetWorld : this.excitement > 0.35 ? cameraWorldPos : focusTargetWorld;

    this.watching = lockTarget !== null;
    for (const eye of eyes) {
      if (lockTarget) {
        // Binocular lock-on: converge both conical turrets cleanly toward the target within safe rim clamps
        const parent = eye.node.parent;
        if (parent) {
          parent.updateWorldMatrix(true, false);
          const local = parent
            .worldToLocal(this.tmpVec.copy(lockTarget))
            .sub(eye.node.position)
            .applyQuaternion(this.tmpQ1.copy(eye.restQuat).invert());
          const yaw = -eye.side * MathUtils.clamp(Math.atan2(local.z, eye.side * local.x), -0.73, 0.92);
          const pitch = eye.side * MathUtils.clamp(Math.atan2(local.y, Math.hypot(local.x, local.z)), -0.54, 0.58);
          eye.yaw = MathUtils.lerp(eye.yaw, yaw, 1 - Math.exp(-dt * 13));
          eye.pitch = MathUtils.lerp(eye.pitch, pitch, 1 - Math.exp(-dt * 13));
        }
      } else {
        // Independent asynchronous chameleon saccades (each eye scans a different quadrant!)
        eye.nextSaccade -= dt;
        if (eye.nextSaccade <= 0) {
          eye.nextSaccade = (reducedMotion ? 2.4 : 0.9) + Math.random() * 2.1;
          eye.targetYaw = (Math.random() - 0.5) * 1.35 - eye.side * 0.15;
          eye.targetPitch = (Math.random() - 0.5) * 0.65;
        }
        const snap = reducedMotion ? 5 : 15;
        eye.yaw = MathUtils.lerp(eye.yaw, eye.targetYaw, 1 - Math.exp(-dt * snap));
        eye.pitch = MathUtils.lerp(eye.pitch, eye.targetPitch, 1 - Math.exp(-dt * snap));
      }

      // Apply safe clamped swivel around rest orientation
      const qYaw = this.tmpQ1.setFromAxisAngle(AXIS_Y, eye.yaw);
      const qPitch = this.tmpQ2.setFromAxisAngle(AXIS_Z, eye.pitch);
      eye.node.quaternion.copy(eye.restQuat).multiply(qYaw).multiply(qPitch);
    }
  }

  private updateTongue(dt: number, _time: number): void {
    if (this.tonguePhase === 'idle') {
      this.tongueRoot.visible = false;
      return;
    }

    this.tongueTimer += dt;
    this.root.updateMatrixWorld(true);
    const originWorld = new Vector3();
    this.tongueRoot.getWorldPosition(originWorld);
    const fullDist = Math.max(
      0.16,
      originWorld.distanceTo(this.tongueTargetWorld) / Math.max(0.1, this.modelRoot.scale.x),
    );

    if (this.tonguePhase === 'aim') {
      const p = Math.min(1, this.tongueTimer / 0.3);
      this.tongueRoot.visible = p > 0.58;
      this.tongueRoot.lookAt(this.tongueTargetWorld);
      const peek = 0.028 + p * 0.067;
      this.tongueShaft.scale.set(1, 1, peek);
      this.tongueTip.position.set(0, 0, peek);
      if (this.tongueTimer >= 0.3) {
        this.tonguePhase = 'shoot';
        this.tongueTimer = 0;
      }
    } else if (this.tonguePhase === 'shoot') {
      const p = Math.min(1, this.tongueTimer / 0.085);
      const ext = MathUtils.lerp(0.095, fullDist, 1 - Math.pow(1 - p, 2.6));
      this.tongueRoot.visible = true;
      this.tongueRoot.lookAt(this.tongueTargetWorld);
      this.tongueShaft.scale.set(0.85, 0.85, ext);
      this.tongueTip.position.set(0, 0, ext);
      if (p >= 1) {
        this.strikesCount++;
        this.prey = null;
        this.releasePrey = this.tongueCaughtCallback?.(this.tongueTip) ?? null;
        this.tongueCaughtCallback = null;
        this.tonguePhase = 'retract';
        this.tongueTimer = 0;
      }
    } else if (this.tonguePhase === 'retract') {
      const p = Math.min(1, this.tongueTimer / 0.16);
      const ext = MathUtils.lerp(fullDist, 0.02, p * p);
      this.tongueRoot.visible = true;
      this.tongueRoot.lookAt(this.tongueTargetWorld);
      this.tongueShaft.scale.set(0.95, 0.95, ext);
      this.tongueTip.position.set(0, 0, ext);
      if (p >= 1) {
        this.tongueRoot.visible = false;
        this.releasePrey?.();
        this.releasePrey = null;
        this.tonguePhase = 'chew';
        this.tongueTimer = 0;
      }
    } else if (this.tonguePhase === 'chew') {
      this.tongueRoot.visible = false;
      if (this.tongueTimer >= 0.65) {
        this.tonguePhase = 'idle';
        this.tongueTimer = 0;
      }
    }
  }

  public dispose(): void {
    this.releasePrey?.();
    this.skin.dispose();
    this.modelRoot.traverse((obj) => {
      if (obj instanceof Mesh) obj.geometry.dispose();
    });
    for (const d of this.disposables) d.dispose();
  }
}
