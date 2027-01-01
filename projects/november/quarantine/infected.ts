// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { mix, smooth, tex } from '../shared/studio';
import { bodyHits, headShape } from './aim';
import { boneCount, dress, rowTexels, type Person } from './cast';
import { measure, partNames, ragdoll, type Ball, type Block, type Ragdoll, type Wall } from './ragdoll';
import { blocks as furniture } from './furniture.ts';
import { BACK, END, HALL, solid, WINDOW_SIDE } from './ward.ts';
import { hound, houndBind } from './hound';
import { HOUND, wardrobe } from './wardrobe.ts';
import type { Arrival } from './waves.ts';

// People in the order of the cast: patient, guard, nurse, worker, doctor and hazmat worker. They share the
// tempo of the wave and differ in how they carry themselves through each step.
interface Bearing {
  stature: number;
  build: number;
  /** Forward bend of the back and how far the head hangs or lifts. */
  bow: number;
  hang: number;
  tilt: number;
  /** Side to side: shift of the hips, roll of the shoulders, twist of the back. */
  shift: number;
  roll: number;
  twist: number;
  /** Share of each step spent on the floor, height of the swinging foot, gap between the feet. */
  planted: number;
  lift: number;
  width: number;
  /** Length the standing leg keeps, 1 being straight, and how much the weaker leg gives way. */
  leg: number;
  limp: number;
  /** Lift of the leading and the other arm, bend of both elbows, gap from the body. */
  lead: number;
  trail: number;
  elbow: number;
  gap: number;
  /** Which arm leads: 1 is the person's left. The weaker leg is on the other side. */
  hand: 1 | -1;
}
const bearings: Bearing[] = [
  // Shuffles on bare soles, folded over, the free arm out in front.
  {
    stature: 1, build: 0.98, bow: 0.1, hang: 0.1, tilt: 1.25, shift: 1, roll: 0.9, twist: 1,
    planted: 0.6, lift: 0.028, width: 0.82, leg: 0.965, limp: 0.25, lead: 0.42, trail: -0.08,
    elbow: -0.16, gap: -0.02, hand: 1,
  },
  // Heavy, rocks from foot to foot with arms held wide.
  {
    stature: 1.01, build: 1.03, bow: -0.05, hang: -0.02, tilt: 0.6, shift: 1.7, roll: 1.5, twist: 0.8,
    planted: 0.57, lift: 0.05, width: 1.12, leg: 0.98, limp: 0, lead: 0.2, trail: 0.02, elbow: 0.08,
    gap: 0.12, hand: -1,
  },
  // Hurries off the bare foot and dips towards it.
  {
    stature: 0.945, build: 0.98, bow: 0.03, hang: 0.02, tilt: 1.7, shift: 1.1, roll: 1.05, twist: 1.35,
    planted: 0.58, lift: 0.045, width: 0.76, leg: 0.975, limp: 1, lead: 0.34, trail: -0.2,
    elbow: -0.04, gap: 0.02, hand: 1,
  },
  // Long and stiff, both arms out.
  {
    stature: 1.055, build: 1, bow: -0.04, hang: -0.08, tilt: 0.75, shift: 0.8, roll: 0.75, twist: 0.75,
    planted: 0.54, lift: 0.065, width: 0.95, leg: 0.988, limp: 0, lead: 0.34, trail: 0.26, elbow: 0.16,
    gap: 0.03, hand: -1,
  },
];
const sides = ['L', 'R'] as const;
// A stooped physician drags a foot. The bulky suit rocks from side to side.
bearings.push(
  { ...bearings[0]!, stature: 1.038, bow: 0.185, hang: -0.12, limp: 0.66, tilt: 1.35, lead: 0.62, trail: -0.15, gap: 0.055 },
  { ...bearings[1]!, stature: 1.04, build: 1.065, bow: 0.046, roll: 1.75, gap: 0.14, lead: 0.36, trail: 0.23, lift: 0.06 },
);

const down = new T.Vector3(0, -1, 0),
  vertical = new T.Vector3(0, 1, 0),
  sideways = new T.Vector3(1, 0, 0),
  level = new T.Quaternion();
const point = (p: [number, number, number]) => new T.Vector3(...p);

/** Lengths, offsets and inverse bind matrices, once per person. */
function skeleton({ rig, far: { geometry } }: Person) {
  const at = (name: string) => point(rig.head[name]!);
  const inverse = rig.bones.map((name) => {
    const turn = new T.Quaternion();
    // A resting limb hangs straight down; the model stands with its arms and legs apart.
    if (/^(arm|fore|hand|thigh|calf)/.test(name))
      turn.setFromUnitVectors(down, point(rig.tail[name]!).sub(at(name)).normalize());
    return new T.Matrix4().compose(at(name), turn, new T.Vector3(1, 1, 1)).invert();
  });
  const offset = rig.bones.map((name) => {
    const parent = rig.parent[name];
    if (!parent) return new T.Vector3();
    if (/^(fore|hand|calf|foot)/.test(name))
      return new T.Vector3(0, -at(name).distanceTo(at(parent)), 0);
    return at(name).sub(at(parent));
  });
  const legs = sides.map((side) => {
    const ankle = at('foot' + side),
      hip = at('thigh' + side);
    return {
      ankle,
      hip: hip.clone().sub(at('hips')),
      upper: hip.distanceTo(at('calf' + side)),
      lower: at('calf' + side).distanceTo(ankle),
      // The two ends of the sole that can carry the body, seen from the ankle.
      heel: new T.Vector3(0, -ankle.y, -0.06),
      ball: new T.Vector3(0, -ankle.y, rig.tail['foot' + side]![2] - ankle.z - 0.012),
    };
  });
  // Every point of the skin goes with the bone that holds most of it, and a small bone with the next larger part.
  const face = new T.Box3(), chest = new T.Box3(), vertex = new T.Vector3();
  const skin = partNames.map((): T.Vector3[] => []),
    { position, skinIndex, skinWeight } = geometry.attributes;
  for (let i = 0; i < position!.count; i++) {
    let most = 0;
    for (let k = 1; k < 4; k++) if (skinWeight!.getComponent(i, k) > skinWeight!.getComponent(i, most)) most = k;
    let bone = skinIndex!.getComponent(i, most);
    vertex.fromBufferAttribute(position!, i);
    const name = rig.bones[bone];
    if (name === 'head' || name === 'jaw') face.expandByPoint(vertex);
    if (name === 'chest' && vertex.y > 1.17 && vertex.y < 1.4) chest.expandByPoint(vertex);
    const p = vertex.clone().applyMatrix4(inverse[bone]!);
    while (!partNames.includes(rig.bones[bone]!)) {
      p.add(offset[bone]!);
      bone = rig.bones.indexOf(rig.parent[rig.bones[bone]!]!);
    }
    skin[partNames.indexOf(rig.bones[bone]!)]!.push(p);
  }
  const centre = face.getCenter(new T.Vector3()).sub(at('head')),
    radii = face.getSize(new T.Vector3()).multiplyScalar(0.5).addScalar(0.012);
  return { inverse, offset, legs, centre, radii, width: chest.max.x - chest.min.x, height: face.max.y, build: measure(partNames.map((name) => offset[rig.bones.indexOf(name)]!), skin) };
}

/** Collision planes in the local space of the body at the instant of impact. */
function surroundings(model: T.Group) {
  const home = (v: T.Vector3) => v.applyAxisAngle(vertical, -model.rotation.y),
    walls: Wall[] = [{ n: vertical, d: 0 }];
  const { x: mx, z: mz } = model.position,
    size = model.scale.x,
    back = Math.abs(mz) > END ? HALL.back : HALL.back + 4;
  for (const [x, z, d] of [[1, 0, Math.abs(mz) > END ? -HALL.side : WINDOW_SIDE.falling], [-1, 0, -BACK], [0, 1, -back], [0, -1, -back]] as const)
    walls.push({ n: home(new T.Vector3(x, 0, z)), d: (d - x * mx - z * mz) / size });
  // The pieces of wall and the furniture that a falling body can reach.
  const u = home(new T.Vector3(1, 0, 0)),
    v = home(new T.Vector3(0, 0, 1)),
    blocks: Block[] = [...solid, ...furniture]
      .filter(({ x0, x1, z0, z1 }) => mx > x0 - 2.8 && mx < x1 + 2.8 && mz > z0 - 2.8 && mz < z1 + 2.8)
      .map(({ x0, x1, z0, z1 }) => ({ u, v, u0: (x0 - mx) / size, u1: (x1 - mx) / size, v0: (z0 - mz) / size, v1: (z1 - mz) / size }));
  return { walls, blocks };
}

interface Figure {
  kind: number;
  slot: number;
  close: boolean;
  x: number;
  z: number;
  yaw: number;
  /** How far the body has come down, and how long it lies there. */
  settle: number;
  /** What others can fall on, once it has begun to fall. */
  balls?: Ball[];
  paws?: T.Matrix4[];
}

export function infectedCrowd(scene: T.Scene, view: T.PerspectiveCamera, cast: Person[]) {
  const frames = cast.map((person, kind) => kind === HOUND ? undefined : skeleton(person)),
    dogBind = houndBind(cast[HOUND]!.rig),
    outfits = wardrobe(Math.random);
  let capacity = 32,
    rows = new Float32Array(rowTexels * 4 * capacity),
    used = 0;
  const free: number[] = [],
    figures = new Set<Figure>();
  const table = () => {
    const t = new T.DataTexture(rows, rowTexels, capacity, T.RGBAFormat, T.FloatType);
    t.needsUpdate = true;
    return t;
  };
  const bones = { value: table() };
  // One mesh for each body and distance. The list of slots says whom to draw.
  const batches = cast.map((person, kind) => {
    const make = (close: boolean) => {
      const { material, geometry: source } = close ? person.near : person.far;
      dress(material, bones, person.rig, close, kind);
      const mesh = new T.Mesh<T.InstancedBufferGeometry, T.Material>(
        new T.InstancedBufferGeometry(),
        material,
      );
      mesh.frustumCulled = false;
      mesh.matrixAutoUpdate = false;
      const slots = new T.InstancedBufferAttribute(new Float32Array(0), 1),
        batch = { mesh, source, slots, seen: 0, mirrored: 0 };
      // The wet floor blurs what it shows, so its pass takes the light bodies only.
      mesh.onBeforeRender = (_renderer, _scene, camera) => {
        mesh.geometry.instanceCount = camera === view ? batch.seen : batch.mirrored;
      };
      scene.add(mesh);
      return batch;
    };
    return { near: make(true), far: make(false) };
  });
  const shadowPicture = new T.MeshBasicMaterial({
    transparent: true,
    depthWrite: false,
    map: tex(64, 64, (c) => {
      const gradient = c.createRadialGradient(32, 32, 0, 32, 32, 32);
      gradient.addColorStop(0, '#120c08bc');
      gradient.addColorStop(1, '#120c0800');
      c.fillStyle = gradient;
      c.fillRect(0, 0, 64, 64);
    }),
  });
  const plane = new T.PlaneGeometry(1.15, 0.85).rotateX(-Math.PI / 2);
  let shadows = new T.InstancedMesh(plane, shadowPicture, 1);
  function allocate() {
    for (const { near, far } of batches)
      for (const batch of [near, far]) {
        const g = new T.InstancedBufferGeometry();
        for (const [name, attribute] of Object.entries(batch.source.attributes))
          g.setAttribute(name, attribute);
        g.setIndex(batch.source.getIndex());
        batch.slots = new T.InstancedBufferAttribute(new Float32Array(capacity), 1).setUsage(T.DynamicDrawUsage);
        g.setAttribute('slot', batch.slots);
        g.instanceCount = 0;
        batch.mesh.geometry.dispose();
        batch.mesh.geometry = g;
      }
    scene.remove(shadows);
    shadows.dispose();
    shadows = new T.InstancedMesh(plane, shadowPicture, capacity * 5);
    shadows.instanceMatrix.setUsage(T.DynamicDrawUsage);
    shadows.frustumCulled = false;
    shadows.count = 0;
    scene.add(shadows);
  }
  allocate();
  function claim() {
    const slot = free.pop() ?? used++;
    if (slot >= capacity) {
      capacity *= 2;
      const more = new Float32Array(rowTexels * 4 * capacity);
      more.set(rows);
      rows = more;
      bones.value.dispose();
      bones.value = table();
      allocate();
    }
    return slot;
  }
  function release(figure: Figure) {
    if (figures.delete(figure)) free.push(figure.slot);
  }

  const posed = new T.Matrix4(),
    spot = new T.Vector3(),
    swivel = new T.Quaternion();
  function writePose(slot: number, nodes: T.Object3D[], wear: readonly number[], seed: number, trim: number,
    inverse: T.Matrix4[], raise = 0, injury?: T.Vector4) {
    let out = slot * rowTexels * 4;
    bones.value.addUpdateRange(out, rowTexels * 4);
    bones.value.needsUpdate = true;
    for (let i = 0; i < boneCount; i++) {
      const world = nodes[i]!.matrixWorld;
      const e = posed.multiplyMatrices(world, inverse[i]!).elements;
      for (let row = 0; row < 3; row++) {
        rows[out++] = e[row]!;
        rows[out++] = e[row + 4]!;
        rows[out++] = e[row + 8]!;
        rows[out++] = e[row + 12]! + (row === 1 ? raise : 0);
      }
    }
    rows.set(wear, out);
    rows[out + 6] = seed;
    rows[out + 7] = trim;
    // A new occupant of a recycled slot always starts with an intact skin.
    if (injury) injury.toArray(rows, out + 8);
    else rows.fill(0, out + 8, out + 12);
  }
  function create(id: number, { x, z, speed, lane, bulk = 1 }: Arrival) {
    const { kind, outfit } = outfits.next();
    const figure: Figure = { kind, slot: claim(), close: false, x, z, yaw: 0, settle: 0 };
    figures.add(figure);
    if (kind === HOUND) {
      return hound(id, { x, z, speed, lane }, (joints, settle) => {
        const root = joints[0]!.matrixWorld.elements;
        figure.x = root[12]!;
        figure.z = root[14]!;
        figure.yaw = Math.atan2(root[8]!, root[10]!);
        figure.settle = settle;
        // Keep only the matrices while alive, so settled bodies release their skeleton.
        if (settle) figure.paws = undefined;
        else figure.paws ??= [6, 9, 12, 15].map(i => joints[i]!.matrixWorld);
        writePose(figure.slot, joints, outfit, id * 0.47, 0, dogBind);
      }, () => release(figure), surroundings);
    }
    const way = bearings[kind]!,
      frame = frames[kind]!,
      rig = cast[kind]!.rig,
      { bones: names, parent } = rig;
    const lean = Math.sin(id * 43.7),
      tempo = 1 + 0.12 * Math.sin(id * 5.1),
      chance = (n: number) => T.MathUtils.euclideanModulo(Math.sin(id * 12.9898 + n * 78.233) * 43758.5453, 1);
    const model = new T.Group();
    model.position.set(x, 0, z);
    const build = bulk * way.build * (0.965 + 0.07 * chance(1));
    model.scale.set(build, way.stature * (0.978 + 0.044 * chance(2)), build);
    const nodes = names.map((_, i) => {
      const node = new T.Object3D();
      node.position.copy(frame.offset[i]!);
      return node;
    });
    const node = (name: string) => nodes[names.indexOf(name)]!;
    names.forEach((name, i) => (parent[name] ? node(parent[name]!) : model).add(nodes[i]!));
    const hips = node('hips'),
      waist = node('waist'),
      chest = node('chest'),
      neck = node('neck'),
      head = node('head'),
      jaw = node('jaw');
    hips.rotation.order = 'YXZ';
    const limbs = sides.map((letter, i) => {
      const side = i ? -1 : 1;
      return {
        side,
        ...frame.legs[i]!,
        // What the pose in progress asks of this leg.
        aim: new T.Vector3(),
        pitch: 0,
        arm: node('arm' + letter),
        fore: node('fore' + letter),
        wrist: node('hand' + letter),
        thigh: node('thigh' + letter),
        calf: node('calf' + letter),
        foot: node('foot' + letter),
      };
    });
    const [red, green, blue, trim] = outfit,
      worn = 0.84 + 0.32 * chance(3),
      wear = [red * worn, green * worn, blue * worn, 0.72 + 0.5 * chance(5)];
    const seed = chance(6);
    const injury = new T.Vector4(0, 0, 0, 0);
    let struckSide = 0;
    let reaction = 0,
      time = id * 1.78,
      stride = time;
    // Keep the nurse's limp on the bare foot. Others can reach with either arm.
    const hand = kind !== 2 && chance(4) < 0.45 ? -way.hand : way.hand,
      before = model.position.clone(),
      pace = new T.Vector3();
    function pose(dt: number, speed: number, distance: number) {
      const proximity = T.MathUtils.clamp(2 - distance, 0, 1),
        grab = 1 - smooth(0.7, 1.3, distance),
        near = 1 - smooth(1.5, 4.5, distance);
      time += dt;
      const rate = tempo * (4.4 + speed * 1.9);
      const previous = stride;
      stride += dt * rate;
      // The turn of each sole wraps at +/- pi/2. Ignore steps in place or during knockback.
      const plantedNow = Math.floor(previous / Math.PI + 0.5) !== Math.floor(stride / Math.PI + 0.5)
        && speed > 0.1 && model.position.distanceToSquared(before) > (dt * 0.12) ** 2;
      const gait = Math.sin(stride),
        sway = Math.cos(stride);
      const stagger = reaction * reaction * (1 - 0.89 * reaction ** 19);
      reaction = Math.max(0, reaction - dt * 3.2);
      // How fast the floor really passes below, seen by the figure. In a queue it is less than the wave's speed.
      if (dt > 0) {
        spot.subVectors(model.position, before).divideScalar(dt).applyAxisAngle(vertical, -model.rotation.y);
        pace.lerp(spot.divide(model.scale).setY(0).clampLength(0, 2), 1 - Math.exp(-dt * 9));
      }
      before.copy(model.position);
      const favour = Math.max(0, hand * sway) * way.limp;
      hips.position.set(-0.032 * way.shift * sway, 0, -0.082 * stagger);
      hips.rotation.set(0, 0, 0.042 * way.shift * sway + 0.09 * hand * favour);
      const rocking = 0.055 * Math.sin(stride * 2),
        // In a hurry they lean into it.
        bowed = 0.14 + way.bow + 0.2 * smooth(1, 2, speed) + lean * 0.06 + rocking - 0.27 * stagger,
        turned = 0.16 * way.twist * sway + struckSide * 0.38 * stagger,
        rolled = 0.084 * way.roll * gait + 0.04 * hand - 0.16 * hand * stagger - 0.17 * hand * favour;
      // The back bends along its length instead of at one hinge.
      waist.rotation.set(bowed * 0.45, turned * 0.4, rolled * 0.45);
      chest.rotation.set(bowed * 0.55, turned * 0.6, rolled * 0.55);
      const nod =
          -0.13 + way.hang + 0.085 * Math.cos(stride * 2.1) - 0.29 * stagger,
        shake = 0.12 * Math.sin(time * 3) - 0.12 * sway,
        cock = hand * 0.14 * way.tilt + 0.09 * Math.sin(time * 5.3) + 0.16 * hand * stagger;
      neck.rotation.set(nod * 0.4, shake * 0.4, cock * 0.4);
      head.rotation.set(nod * 0.6, shake * 0.6, cock * 0.6);
      // Slack from afar; it works and snaps once somebody is in reach.
      const chew = Math.max(0, Math.sin(time * 2.7 + lean * 9)) ** 2;
      jaw.rotation.x = 0.02 + near * (0.02 + 0.1 * chew) + 0.09 * stagger;
      // Each foot stays where it lands while the body passes over it, then swings to its next place.
      let waistline = Infinity;
      for (const leg of limbs) {
        const weak = leg.side === -hand ? way.limp : 0,
          sound = leg.side === hand ? way.limp : 0;
        const planted = way.planted - 0.07 * weak + 0.05 * sound;
        const turn = T.MathUtils.euclideanModulo((stride - (leg.side * Math.PI) / 2) / (2 * Math.PI), 1),
          swing = Math.max(0, (turn - planted) / (1 - planted));
        const along = swing ? -1 + 2 * smooth(0, 1, swing) : 1 - (2 * turn) / planted;
        const reach = (planted * Math.PI) / rate,
          stretch = Math.min(1.2, (pace.length() * reach) / 0.35);
        // The heel leaves first and lands first.
        const off = 0.5 * stretch + 0.06,
          strike = -0.2 * stretch;
        leg.pitch = swing
          ? mix(off, strike, smooth(0, 0.75, swing))
          : off * (1 - smooth(-1, -0.3, along)) + strike * smooth(0.7, 1, along);
        const pivot = leg.pitch > 0 ? leg.ball : leg.heel;
        leg.aim
          .copy(pivot)
          .negate()
          .applyAxisAngle(sideways, leg.pitch)
          .add(pivot)
          .addScaledVector(pace, reach * along);
        leg.aim.x += leg.ankle.x * way.width;
        leg.aim.y += leg.ankle.y + (way.lift * (1 - 0.6 * weak) + 0.02 * stretch) * Math.sin(Math.PI * swing);
        leg.aim.z += leg.ankle.z + 0.02;
        const far = Math.hypot(
            leg.aim.x - hips.position.x - leg.hip.x,
            leg.aim.z - hips.position.z - leg.hip.z,
          ),
          length = (leg.upper + leg.lower) * way.leg,
          height = Math.sqrt(Math.max(0.2, length * length - far * far));
        waistline = Math.min(waistline, leg.aim.y - leg.hip.y + height);
      }
      hips.position.y = waistline - 0.02 * favour;
      for (const leg of limbs) {
        const { side, arm, fore, wrist, thigh, calf, foot, upper, lower } = leg;
        // Bend the knee until the ankle meets its place.
        spot
          .copy(leg.aim)
          .sub(hips.position)
          .applyQuaternion(swivel.copy(hips.quaternion).invert())
          .sub(leg.hip);
        const span = Math.min(spot.length(), (upper + lower) * 0.9995),
          fold = (span * span - upper * upper - lower * lower) / (2 * upper * lower),
          flex = Math.acos(T.MathUtils.clamp(fold, -1, 1));
        const down = upper + lower * Math.cos(flex),
          back = lower * Math.sin(flex),
          apart = Math.asin(T.MathUtils.clamp(spot.x / down, -0.6, 0.6));
        const swing = Math.atan2(spot.z, spot.y) - Math.atan2(-back, -down * Math.cos(apart));
        thigh.rotation.set(Math.atan2(Math.sin(swing), Math.cos(swing)), 0, apart);
        calf.rotation.set(flex, 0, 0);
        foot.quaternion
          .copy(hips.quaternion)
          .multiply(thigh.quaternion)
          .multiply(calf.quaternion)
          .invert()
          .multiply(swivel.setFromAxisAngle(sideways, leg.pitch));

        const lead = side === hand,
          reach = lead ? way.lead + lean * 0.16 : way.trail;
        // Close by, the elbows fold and bring both hands up between the faces.
        arm.rotation.set(
          -0.5 - reach + 0.33 * side * gait - 0.36 * proximity + 0.5 * grab + 0.52 * stagger,
          -0.1 * side,
          side * (0.24 + way.gap - 0.1 * proximity + 0.13 * sway + 0.46 * stagger),
        );
        fore.rotation.set(
          -0.61 + way.elbow + 0.25 * Math.sin(stride + side) - 0.5 * proximity - 0.3 * grab,
          -side * 0.55,
          -side * 0.22,
        );
        // Loose wrists lift again as the hands come up to grab.
        wrist.rotation.set(
          0.34 + 0.12 * Math.sin(stride * 1.3 + side) - 0.5 * proximity,
          0,
          side * 0.1 * Math.sin(time * 2.1 + side),
        );
      }
      model.updateMatrixWorld(true);
      // Stand on the lower foot.
      let lowest = Infinity;
      for (const { foot, heel, ball } of limbs)
        for (const sole of [heel, ball])
          lowest = Math.min(lowest, spot.copy(sole).applyMatrix4(foot.matrixWorld).y);
      const lift = -lowest;
      hips.position.y += lift / model.scale.y;
      write(lift);
      // Dull eyes drift. Close by they find the viewer and tremble.
      const drift = 1 - 0.8 * near;
      look(
        0.0042 * drift * Math.sin(time * 0.9 + lean * 5) + 0.0005 * near * Math.sin(time * 23),
        0.0016 * drift * Math.sin(time * 0.7) - 0.0006,
      );
      figure.x = model.position.x;
      figure.z = model.position.z;
      figure.yaw = model.rotation.y;
      return plantedNow;
    }
    /** Hand the bones to the GPU, all of them `raise` metres higher than their nodes. */
    function write(raise: number) {
      writePose(figure.slot, nodes, wear, seed, trim, frame.inverse, raise, injury);
    }
    /** Where the eyes look, sideways and up. */
    function look(x: number, y: number) {
      const at = (figure.slot + 1) * rowTexels * 4 - 8;
      rows[at] = x;
      rows[at + 1] = y;
    }

    let doll: Ragdoll | undefined;
    /** Life leaves the body where a bullet meets it. Both vectors are those of the corridor. */
    function drop(at: T.Vector3, flight: T.Vector3, through: boolean) {
      const { walls, blocks } = surroundings(model);
      model.updateMatrixWorld(true);
      doll = ragdoll(
        frame.build,
        hips.position,
        partNames.map((name) => (name === 'neck' ? neck.quaternion.clone().multiply(head.quaternion) : node(name).quaternion)),
        pace,
        {
          at: model.worldToLocal(at.clone()),
          // More than a real bullet has: in films it throws people. Not everybody falls backwards.
          way: flight.clone().applyAxisAngle(vertical, -model.rotation.y).multiplyScalar(through ? 5 + 14 * chance(9) : 60),
          head: through,
        },
        walls,
        through ? 0.08 : 0.12 + 0.12 * chance(7),
        2 * chance(8) - 1,
        blocks,
      );
    }
    /** Fall on. Says whether the floor has just been hit hard and whether everything has come to rest. */
    function fall(dt: number) {
      const others: Ball[] = [],
        inward = posed.copy(model.matrixWorld).invert();
      for (const { balls, x: ox, z: oz } of figures)
        if (balls && balls !== figure.balls && Math.hypot(ox - figure.x, oz - figure.z) < 2.3)
          for (const { x: bx, y: by, z: bz, r } of balls) {
            spot.set(bx, by, bz).applyMatrix4(inward);
            others.push({ x: spot.x, y: spot.y, z: spot.z, r: r / model.scale.x });
          }
      const thud = doll!.step(dt, others);
      doll!.hips(hips.position);
      partNames.forEach((name, i) => {
        const { quaternion } = node(name);
        doll!.turn(i, quaternion);
        // The neck takes its share of what turns the head.
        if (name === 'neck') {
          head.quaternion.copy(quaternion);
          head.quaternion.premultiply(swivel.copy(quaternion.slerp(level, 0.6)).invert());
        }
      });
      // Hands and jaw go slack.
      const slack = 1 - Math.exp(-dt * 7);
      for (const { wrist } of limbs) wrist.quaternion.slerp(level, slack * 0.6);
      jaw.rotation.x += (0.12 - jaw.rotation.x) * slack;
      model.updateMatrixWorld(true);
      write(0);
      look(0.0008 * lean, 0.0012);
      // The shadow lies under the body, as long as the body is.
      const crown = head.getWorldPosition(spot),
        [left, right] = limbs.map(({ calf }) => calf.getWorldPosition(new T.Vector3())),
        dx = crown.x - (left!.x + right!.x) / 2,
        dz = crown.z - (left!.z + right!.z) / 2;
      hips.getWorldPosition(spot);
      figure.x = spot.x;
      figure.z = spot.z;
      figure.yaw = Math.atan2(dx, dz);
      figure.settle = T.MathUtils.clamp(1.2 - spot.y, 0, 1) * Math.min(1, Math.hypot(dx, dz) / 1.1);
      figure.balls = doll!.parts.flatMap(({ balls, x: middle, q }) =>
        balls.map(({ at, r }) => {
          const { x, y, z } = spot.copy(at).applyQuaternion(q).add(middle).applyMatrix4(model.matrixWorld);
          return { x, y, z, r: r * model.scale.x };
        }),
      );
      return { thud, still: doll!.still };
    }
    pose(0, 0, 10);
    return {
      model,
      /** Shots in the body that are left. */
      hp: bodyHits(frame.width * build, frame.height * model.scale.y),
      /** How far a heavy blow still throws it, in metres. */
      push: { x: 0, z: 0 },
      /** Metres a second: the usual, and right now. */
      speed,
      stride: speed,
      lane,
      pose,
      drop,
      fall,
      flinch: () => {
        reaction = 1;
      },
      // Keep the mark in bind space so it follows the skeleton and both levels of detail.
      wound(hit: T.Vector3, face: boolean, shotgunPower?: number) {
        const bone = face ? head : chest;
        const local = bone.worldToLocal(hit.clone());
        struckSide = Math.abs(local.x) < 0.035 ? hand : Math.sign(local.x);
        // Positive radii mark the surface. Only a shotgun tears the silhouette.
        let radius = face ? 0.055 : 0.078;
        if (shotgunPower !== undefined && face) {
          // Break out one side of the crown, leaving the jaw attached.
          local.lerp(frame.centre, 0.52);
          local.x += struckSide * 0.03;
          local.y += frame.radii.y * 0.34;
          radius = -frame.radii.y * (0.99 + 0.23 * (shotgunPower - 1));
        } else if (shotgunPower !== undefined) radius = 0.145 * shotgunPower;
        else if (face) local.lerp(frame.centre, 0.16);
        local.add(point(rig.head[face ? 'head' : 'chest']!));
        injury.set(local.x, local.y, local.z, radius);
      },
      /** Which outfit rack to use. */
      kind,
      dog: false as const,
      impact: (out: T.Vector3) => chest.localToWorld(out.set(0, 1.3 - rig.head.chest![1], 0.15)),
      // localToWorld already includes the adjustment made at the hips to plant the feet.
      skull: headShape(head, frame.centre, frame.radii),
      /** Leave the body where it lies. The returned call takes it away. */
      settle: () => () => release(figure),
      dispose: () => release(figure),
    };
  }

  const placed = new T.Matrix4(),
    seat = new T.Vector3(),
    size = new T.Vector3(),
    turn = new T.Quaternion();
  /** Choose what the coming frame draws. Call after the camera has moved. */
  function show() {
    const { x, z } = view.position,
      { x: pitch, y: angle, z: roll } = view.rotation;
    // When the player falls sideways, even a narrow screen sees more of the corridor.
    const width = Math.abs(Math.cos(roll)) * view.aspect + Math.abs(Math.sin(roll)),
      half = Math.atan(Math.tan((view.fov * Math.PI) / 360) * width),
      cos = Math.cos(half),
      sin = Math.sin(half);
    for (const { near, far } of batches) near.seen = near.mirrored = far.seen = far.mirrored = 0;
    let marks = 0;
    // Distant bodies first, so that the reflection can carry on with the close ones.
    for (const close of [false, true])
      for (const f of figures) {
        const dx = f.x - x,
          dz = f.z - z,
          distance = Math.hypot(dx, dz);
        if (!close) f.close = distance < (f.close ? 3.4 : 3);
        if (f.close !== close) continue;
        const ahead = (-Math.sin(angle) * dx - Math.cos(angle) * dz) * Math.cos(pitch) + Math.abs(Math.sin(pitch)),
          beside = Math.abs(Math.cos(angle) * dx - Math.sin(angle) * dz);
        if (ahead < -1.4 || beside * cos - ahead * sin > 1.4) continue;
        const { near, far } = batches[f.kind]!;
        if (close) near.slots.array[near.seen++] = f.slot;
        else far.seen++;
        far.slots.array[far.mirrored++] = f.slot;
        placed.compose(
          seat.set(f.x, 0.019, f.z),
          turn.setFromAxisAngle(vertical, f.yaw),
          size.set(1, 1, f.kind === HOUND ? 1.95 : 1 + f.settle * 1.24),
        );
        shadows.setMatrixAt(marks++, placed);
        if (f.paws && distance < 7) {
          for (const paw of f.paws) {
            seat.set(0, 0, 0.045).applyMatrix4(paw);
            const contact = 1 - T.MathUtils.smoothstep(seat.y, 0.072, 0.151);
            if (contact === 0) continue;
            seat.y = 0.02;
            placed.compose(seat, turn, size.set(0.17 * contact, 1, 0.32 * contact));
            shadows.setMatrixAt(marks++, placed);
          }
        }
      }
    for (const { near, far } of batches) near.slots.needsUpdate = far.slots.needsUpdate = true;
    shadows.count = marks;
    shadows.instanceMatrix.needsUpdate = true;
  }

  /** Send the pictures to the GPU ahead of the first wave. */
  function upload(renderer: T.WebGLRenderer) {
    for (const { near, far } of cast)
      for (const { material } of [near, far])
        for (const picture of [material.map, material.normalMap]) if (picture) renderer.initTexture(picture);
  }
  return { create, show, upload, lineUp: outfits.lineUp };
}
export type Infected = ReturnType<ReturnType<typeof infectedCrowd>['create']>;

/** The fallen keep their last pose until the final fall of this wave has settled. */
export function settledBodies() {
  const remains: (() => void)[] = [];
  return {
    add: (enemy: Infected) => {
      remains.push(enemy.settle());
    },
    clear: () => {
      for (const remove of remains.splice(0)) remove();
    },
  };
}
