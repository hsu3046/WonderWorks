// SPDX-License-Identifier: GPL-3.0-only
import type { flightShadows } from './shadows';
import type { splashes } from './river.ts';
import { flight } from './flight';
import { drinking } from './drink';
import { members, coatTint } from './families';
import { habitats, wildSpecimen } from './habitat';
import { loadDetail, progressive, releaseLevels } from './detail';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { tailMotion } from './tail';
import { traffic } from './traffic';
import { sparring } from './encounter';
import { suspension } from './suspension';
import { flesh, hideMaterial } from './living';
import { fitAnimal, fittedSpecies } from './fitted';
import { fossilMaterial } from './fossil';
import { file } from './files';
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { specimens, number } from './specimens';

import { groundEffects, walker, footprint } from './gait';
import type { Landing } from './impact';
import type { Clip, Play } from './sound';

// First call, repetition interval, pitch and the call associated with the mount.
const calls: Record<string, [number, number, number, Clip]> = {
  rex: [0.59, 14.5, 0.92, 'roar'],
  trike: [5.39, 11.8, 0.88, 'grunt'],
  pteranodon: [3.43, 10.35, 1.27, 'cry'],
  stego: [6.1, 17.6, 1.08, 'bellow'],
  raptor: [7.92, 25.5, 0.93, 'cry'],
  brachio: [1.31, 18.4, 0.68, 'bellow'],
  spino: [8.1, 16.2, 0.77, 'roar'],
  anky: [2.22, 13.8, 0.74, 'grunt'],
  allo: [5.27, 14.45, 1.17, 'roar'],
  pachy: [3.78, 19.2, 1.28, 'grunt'],
  para: [2.51, 16.25, 0.81, 'bellow'],
  carno: [4.3, 18.7, 1.07, 'roar'],
  galli: [6.1, 24.3, 0.89, 'cry'],
  dilo: [8.7, 13.8, 1.25, 'roar'],
  styra: [5.26, 15.7, 0.92, 'grunt'],
  compy: [5.85, 22.9, 1.46, 'cry'],
  diplo: [10.2, 20.05, 0.78, 'bellow'],
};

// Ease into a look, hold briefly, then relax. The second movement has a
// different length and direction so a head turn need not be a nod as well.
function look(t: number, start: number, peak: number, end: number) {
  return T.MathUtils.smoothstep(t, start, peak) * (1 - T.MathUtils.smoothstep(t, peak + 0.48, end));
}
// Follow a neighbour with a single unhurried look. The skull moves first.
function watch(scan: number, delay = 0) {
  const u = Math.abs(scan) - delay;
  return Math.sign(scan) * T.MathUtils.smoothstep(u, 0.025, 0.36) * (1 - T.MathUtils.smoothstep(u, 0.57, 0.89));
}
function glance(t: number) {
  const u = t % 14.6;
  return look(u, 0.52, 1.79, 4.8) - 0.88 * look(u, 7.26, 9.46, 11.6);
}
function elevation(t: number) {
  const u = t % 16.3;
  return 0.85 * look(u, 5.54, 7.9, 10.4) - look(u, 0.43, 2.25, 4.67);
}

function signMap(i: number) {
  const canvas = document.createElement('canvas');
  canvas.width = 1000;
  canvas.height = 235;
  const c = canvas.getContext('2d')!;
  c.fillStyle = '#12272a';
  c.fillRect(0, 0, 1000, 235);
  c.textBaseline = 'middle';
  c.textAlign = 'center';
  c.fillStyle = '#f9ce89';
  c.font = 'bold 94px Georgia,serif';
  c.fillText(number(i), 104, 123);
  c.fillRect(199, 58, 3, 119);
  c.fillStyle = '#fff8e3';
  c.font = 'bold 96px sans-serif';
  c.fillText(specimens[i].name, 600, 114, 696);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const models = new Map<string, Promise<T.Group>>();
function source(id: string) {
  if (!models.has(id))
    models.set(
      id,
      loader
        .loadAsync(file('models/' + id + '.glb'))
        .then((glb) => glb.scene)
        .catch((error) => {
          models.delete(id);
          throw error;
        }),
    );
  return models.get(id)!;
}
// In r186 the shadow pass updates WebGLObjects after the renderer increments
// its frame counter. The next colour pass can then reuse the previous pose.
// Refresh only the affected skeletons, once, on the frame after a shadow draw.
function followPose(mesh: T.SkinnedMesh) {
  let shadowFrame = -1;
  mesh.onAfterShadow = (renderer) => {
    shadowFrame = renderer.info.render.frame;
  };
  mesh.onBeforeRender = (renderer) => {
    if (shadowFrame === renderer.info.render.frame - 1) mesh.skeleton.update();
  };
}
export async function mounts(
  scene: T.Scene,
  play: Play,
  onLanding: Landing,
  wings: ReturnType<typeof flightShadows>,
  outdoor = false,
  fast = false,
  water?: ReturnType<typeof splashes>,
) {
  const crossing = traffic();
  const groups = specimens.map((s) => members(s, outdoor));
  const effects = groundEffects(
    scene,
    onLanding,
    outdoor,
    groups.reduce((n, g) => n + g.length, 0),
    water,
  );
  const wires = outdoor ? null : suspension(scene);
  const collection = outdoor ? specimens.map(wildSpecimen) : specimens;
  const obstacles = collection.map(footprint);

  const fallback = outdoor ? await hideMaterial() : undefined;
  const material = fallback?.material ?? (await fossilMaterial());
  // The small skeletons need more reflected light to read against the sand.
  const smallBone = material.clone();
  smallBone.onBeforeCompile = material.onBeforeCompile;
  smallBone.color.setHex(0xffe7bc);
  const metal = new T.MeshPhongMaterial({ color: 0x253536, specular: 0x667778 });
  const rim = new T.MeshPhongMaterial({ color: 0xb08745, specular: 0xf5b963 });
  const targets: T.Mesh[] = [];
  let toggleRex: (() => boolean) | undefined;
  const params = new URLSearchParams(location.search);
  const toneStudy = params.get('view') === 'hide';
  const folder = fast ? 'fast/' : '';
  const detail = outdoor ? loadDetail(folder) : undefined;
  type SkinSource = T.SkinnedMesh<T.BufferGeometry, T.MeshStandardMaterial>;
  const skins: {
    id: string;
    animal: ReturnType<typeof fitAnimal>;
    source: SkinSource;
    length: number;
    select?: ReturnType<typeof progressive>;
  }[] = [];
  async function setCompact(compact: boolean) {
    if (!outdoor || fast === compact) return;
    const path = compact ? 'fast/' : '';
    const levels = loadDetail(path);
    const next = await Promise.all(
      skins.map(async ({ id }) => {
        const model = await source(path + id + '-life');
        const mesh = model.getObjectByProperty('isSkinnedMesh', true) as SkinSource;
        if (!mesh?.geometry.hasAttribute('skinWeight') || !mesh.material.isMeshStandardMaterial)
          throw Error(id);
        return mesh;
      }),
    );
    const indices = await levels;
    const retired = new Set(skins.map((item) => item.source));
    skins.forEach((item, i) => {
      item.source = next[i];
      item.animal.reskin(item.source);
      const list = indices.get(item.id);
      item.select = list ? progressive(item.animal.coat, list, item.length) : undefined;
    });
    for (const old of retired) {
      releaseLevels(old.geometry);
      for (const map of new Set([
        old.material.map,
        old.material.normalMap,
        old.material.roughnessMap,
        old.material.metalnessMap,
      ]))
        map?.dispose();
    }
    fast = compact;
  }
  const fossils: T.Mesh[] = [];
  let stationary = true;
  const jobs = collection.map(async (s, i) => {
    const [model, fitted, levels] = await Promise.all([
      source(s.id),
      outdoor && fittedSpecies.has(s.id)
        ? source(folder + s.id + '-life').catch((error) => {
            console.warn('Using the original surface for ' + s.id, error);
            return undefined;
          })
        : undefined,
      detail,
    ]);
    if (!outdoor) {
      const sign = new T.Group(),
        [x, z, yaw] = s.label;
      sign.position.set(x, 0, z);
      sign.rotation.y = yaw;
      // Both faces are read from eye height. The post terminates in a shoe
      // under the bottom rail, completely outside either printed surface.
      const board = new T.Group();
      const height = 0.311;
      board.position.y = 1.075;
      const underside = board.position.y - height / 2;
      const post = new T.Mesh(new T.CylinderGeometry(0.034, 0.043, underside, 16), metal);
      post.position.y = underside / 2;
      post.castShadow = true;
      const collar = new T.Mesh(new T.CylinderGeometry(0.099, 0.134, 0.042, 24), rim);
      collar.position.y = 0.021;
      const socket = new T.Mesh(new T.CylinderGeometry(0.052, 0.046, 0.066, 16), rim);
      socket.position.y = underside - 0.055;
      const shoe = new T.Mesh(new T.BoxGeometry(0.207, 0.033, 0.077), metal);
      shoe.position.y = underside - 0.0165;
      sign.add(post, collar, socket, shoe, board);
      const backing = new T.Mesh(new T.BoxGeometry(1.241, height, 0.061), metal);
      backing.castShadow = true;
      const trim = new T.Mesh(new T.BoxGeometry(1.224, 0.299, 0.016), rim);
      trim.position.z = 0.031;
      const front = new T.Mesh(
        new T.PlaneGeometry(1.204, 0.283),
        new T.MeshBasicMaterial({ map: signMap(i), toneMapped: false }),
      );
      front.position.z = 0.041;
      // An invisible margin keeps the narrow plate easy to tap.
      const hit = new T.Mesh(
        new T.PlaneGeometry(1.29, 0.47),
        new T.MeshBasicMaterial({ visible: false, side: T.DoubleSide }),
      );
      // Both loops approach these signs. Give the reverse its own upright text.
      const rear = front.clone();
      rear.rotation.y = Math.PI;
      rear.position.z = -0.041;
      const backTrim = trim.clone();
      backTrim.position.z = -0.031;
      board.add(backing, trim, front, backTrim, rear, hit);
      sign.traverse((o) => {
        if (o instanceof T.Mesh) {
          o.userData.exhibit = i;
          targets.push(o);
        }
      });
      scene.add(sign);
    }
    // Clone the unarticulated rig before installing the individual leg pivots.
    // Geometry, material, nameplate and catalogue entry stay shared.
    const runners = groups[i];
    const rigs = runners.map(() => clone(model) as T.Group);
    return rigs.map((rig, k) => {
      const runner = runners[k];
      const follower = outdoor && k > 0 && runner?.behind !== undefined;
      const juvenile = follower && runner.scale < 0.7;
      const tint = outdoor ? coatTint(s.id, k, juvenile) : undefined;
      const length = Number(s.length);
      // Delay full skin detail on the smaller members until close inspection.
      const detailSize = length * (follower ? 0.63 : 1);
      const obstacle = k ? footprint(s) : obstacles[i];
      if (k) obstacles.push(obstacle);
      const [px, pz, angle] = s.pose;
      const flying = s.id === 'pteranodon';
      rig.scale.setScalar(runner?.scale ?? s.scale ?? 1);
      rig.position.set(px, flying ? 7.62 : 0, pz);
      rig.rotation.y = angle;
      if (flying) rig.rotation.z = 0.29;
      if (k === 0) wires?.attach(rig, s.id);
      const tiny = s.id === 'compy' || s.id === 'raptor';
      const ivory = flying ? material.clone() : tiny ? smallBone : material;
      if (flying) {
        ivory.color.setHex(0xffecbf);
        ivory.emissive.setHex(0x654019);
        ivory.onBeforeCompile = material.onBeforeCompile;
      }
      rig.traverse((o) => {
        if (o instanceof T.Mesh) {
          if (outdoor) {
            o.visible = false;
            return;
          }
          o.castShadow = true;
          o.receiveShadow = true;
          fossils.push(o);
          if (o instanceof T.SkinnedMesh) followPose(o);
          o.material = ivory;
          o.userData.exhibit = i;
          targets.push(o);
        }
      });
      scene.add(rig);
      const walk = flying
        ? null
        : walker(
            rig,
            s,
            obstacle,
            effects,
            play,
            runner,
            !!fitted,
            outdoor ? habitats[s.id].slice(1) : undefined,
          );
      const clock = walk && crossing.add(walk, obstacle, s.id);
      const [firstCall, interval, pitchScale, voice] = calls[s.id];
      const first = firstCall + k * (flying ? 6.31 : follower ? 2.43 : 1.39);
      const basePitch = pitchScale / (juvenile ? Math.pow(runner.scale, 0.32) : (runner?.scale ?? 1));
      let lastCall = -1,
        lastReply = -1,
        lastRattle = -1;
      const callPoint = new T.Vector3();
      const joint = (id: string) => rig.getObjectByName(id);
      const neck = [0, 1, 2, 3].map((n) => joint('neck' + n)!);
      const tail = walk && tailMotion(rig, s.id, walk, i * 1.67 + k * 2.23, play);
      const head = joint('head')!,
        jaw = joint('jaw');
      const left = joint('armL'),
        right = joint('armR');
      const speed =
        [0.82, 0.62, 0.83, 0.74, 2.3, 0.43, 0.76, 0.65, 1.06, 0.49, 1.2, 0.67, 1.12, 1.33, 1.16, 0.83, 2.94][
          i
        ] *
        (1 + k * 0.047);
      const duel = s.id === 'pachy' ? sparring(rig, k === 1, play) : null;
      let detailed = false;
      if (outdoor) {
        // Keep just one visible, pickable skin per animal. Only T. rex
        // needs a second surface on hand for the model comparison.
        let fittedCoat: ReturnType<typeof fitAnimal> | undefined;
        if (fitted) {
          try {
            fittedCoat = fitAnimal(rig, fitted, s.id, fallback?.hide, tint);
            const index = levels?.get(s.id);
            skins.push({
              id: s.id,
              animal: fittedCoat,
              source: fitted.getObjectByProperty('isSkinnedMesh', true) as SkinSource,
              length: detailSize,
              select: index ? progressive(fittedCoat.coat, index, detailSize) : undefined,
            });
          } catch (error) {
            console.warn('Keeping the original surface for ' + s.id, error);
          }
        }
        detailed = !!fittedCoat;
        const animal = fittedCoat?.coat ?? flesh(rig, s.id, material, k);
        // Applied after binding so the jaw and attachments follow the skull.
        if (juvenile) head.scale.multiplyScalar(1.095);
        followPose(animal);
        if (fittedCoat && s.id === 'rex') {
          if (toneStudy) {
            const { soften } = fittedCoat;
            let soft = !params.has('original');
            soften(soft);
            toggleRex = () => {
              soft = !soft;
              soften(soft);
              return soft;
            };
          } else {
            const original = flesh(rig, s.id, material, k);
            followPose(original);
            const show = (active: boolean) => {
              detailed = active;
              animal.visible = active;
              original.visible = !active;
              return active;
            };
            show(!params.has('classic'));
            toggleRex = () => show(!detailed);
          }
        }
      }
      if (flying) wings.add(rig);
      const fly = flying ? flight(rig, k, outdoor, play) : null;
      const long = s.id === 'brachio' || s.id === 'diplo';

      const drink =
        outdoor && long && !follower && detailed ? drinking(s.id, neck, head, water?.sip) : undefined;
      const span = length * rig.scale.x;
      const stagger = (i * 0.618 + k * 0.382) % 1;
      let lastPose = -Infinity;
      return (time: number, life: number, camera: T.Camera) => {
        if (outdoor && walk && clock) {
          // Keep travel continuous on every frame. Only distant joint poses
          // are sampled less often. Re-evaluate immediately when approaching.
          const distance = rig.position.distanceTo(camera.position);
          const near = Math.max(36, span * 2.55);
          const rate = distance < near ? 0 : distance < near + 26 ? (fast ? 20 : 28) : fast ? 12 : 18;
          if (
            rate &&
            time > lastPose &&
            Math.floor(time * rate + stagger) === Math.floor(lastPose * rate + stagger)
          ) {
            walk.advance(clock.time);
            return;
          }
          lastPose = time;
        }
        const t = time * speed + i * 1.87 + k * 2.13;
        fly?.(time, life);
        const stride = walk?.(clock?.time ?? time, life, time);
        const beat = stride?.beat ?? 0;
        const spacing =
          flying && outdoor ? interval * (1.9 + 0.33 * k) : follower ? interval * (1.73 + 0.16 * k) : interval;
        const index = Math.floor((time - first) / spacing);
        const since = time - first - spacing * index;
        // Shorter, higher versions of the existing call follow the gliding animal.
        // On alternate passes the beak opens again for a lighter answering note.
        const reply = flying && index % 2 === 0 && since >= 1.1;
        const pitch = reply ? 1.52 : basePitch * [1, 1.075, 0.96][Math.max(0, index) % 3];
        const seconds = (since - (reply ? 1.1 : 0)) * pitch;
        const short = voice === 'cry';
        const call =
          index < 0 || stride?.sip !== undefined
            ? 0
            : T.MathUtils.smoothstep(seconds, 0, short ? 0.09 : 0.24) *
              (1 - T.MathUtils.smoothstep(seconds, short ? 0.4 : 0.87, short ? 1.08 : 2.26));
        // Skip a call that would start with the snout under water.
        if (stride?.sip !== undefined) lastCall = index;
        if (index >= 0 && (reply ? lastReply : lastCall) !== index && life > 0.12) {
          head.getWorldPosition(callPoint);
          const volume = flying
            ? reply
              ? 0.43
              : 0.71
            : short
              ? s.id === 'compy'
                ? 0.18
                : 0.38
              : voice === 'roar'
                ? 0.9
                : 0.64;
          play(
            voice,
            callPoint.x,
            callPoint.z,
            volume * (flying && k ? 0.68 : juvenile ? 0.46 : follower ? 0.72 : 1),
            pitch,
          );
          if (reply) lastReply = index;
          else lastCall = index;
        }
        if (lastRattle < 0 && life > 0.11) {
          play('rattle', rig.position.x, rig.position.z, runner ? 0.11 : 0.46, 0.74 + i * 0.037 + k * 0.057);
          lastRattle = 0;
        }
        const jolt = Math.floor(time * speed * 0.4);
        if (jolt > lastRattle && life > 0.85 && (stride?.idle ?? 0) < 0.4) {
          play(
            jolt % 2 ? 'scrape' : 'rattle',
            rig.position.x,
            rig.position.z,
            runner ? 0.04 : 0.14,
            0.72 + speed * 0.18,
          );
          lastRattle = jolt;
        }
        if (life === 0) lastRattle = lastCall = lastReply = -1;
        // A glance starts at the skull. Successively more proximal neck joints
        // follow it, then settle at slightly different times. Leave quiet gaps.
        const lookTime = time * (long ? 0.72 : tiny ? 1.64 : 1) + i * 2.37 + k * 4.27;
        const turn = stride?.bend ?? 0;
        // At a stop the skull leads a deliberate look to one side. The
        // neck follows in sequence, then the eyes return to the path.
        const scan = stride?.scan ?? 0;
        const idle = stride?.idle ?? 0;
        const lookSide = watch(scan);
        const lower = Math.abs(watch(scan, 0.08));
        const aim = long ? 0.35 : s.id === 'trike' ? 0.25 : 0.43;
        const nod = long ? 0.24 : s.id === 'trike' || s.id === 'anky' ? 0.115 : 0.21;
        for (let j = 0; j < 4; j++) {
          const a = t - j * 0.22;
          const gaze = lookTime - (4 - j) * (long ? 0.21 : 0.125);
          const share = [0.14, 0.22, 0.3, 0.34][j];
          neck[j].rotation.x =
            life *
            share *
            (nod * (elevation(gaze) * (1 - idle) + 0.84 * lower) +
              0.033 * Math.sin(a * 1.49) -
              0.095 * call +
              0.032 * beat);
          neck[j].rotation.y =
            life *
            share *
            (aim * (glance(gaze) * (1 - idle) + 1.32 * watch(scan, (4 - j) * 0.027)) +
              0.05 * Math.sin(0.92 * a) +
              (long ? 0.82 : 0.44) * turn);
        }
        // Damp the trunk motion along a long neck so the gaze stays steady.
        neck[0].rotation.z = -(stride?.roll ?? 0) * (long ? 0.67 : 0.38);
        neck[0].rotation.y -= (stride?.twist ?? 0) * 0.46;
        head.rotation.y =
          life * (0.22 * glance(lookTime) * (1 - idle) + 0.33 * lookSide + 0.067 * Math.sin(t * 0.84 - 0.81));
        head.rotation.z =
          life * (0.052 * Math.sin(t * 1.3) - 0.073 * glance(lookTime) * (1 - idle) - 0.13 * lookSide);
        head.rotation.x =
          (s.id === 'trike' ? (outdoor ? 0.062 : -0.32 - 0.135 * life) : 0) +
          life *
            (0.13 * elevation(lookTime) * (1 - idle) + 0.1 * lower + 0.044 * Math.cos(t * 1.4) - call * 0.11);
        if (jaw)
          jaw.rotation.x =
            life *
            (outdoor
              ? 0.34 * call + 0.019 * Math.cos(t * 3.74) + 0.006
              : 0.37 * call + 0.073 * Math.cos(t * 3.74) - 0.178);
        // The continuous lip surface only allows a small jaw movement.
        if (jaw && detailed && s.id === 'rex') jaw.rotation.x *= 0.19;
        if (left && right) {
          left.rotation.x = life * (0.34 * Math.sin(t * 2.52) - 0.21);
          right.rotation.x = life * (0.32 * Math.sin(t * 2.52 + 0.9) - 0.18);
        }
        // Head display, browsing and club swing are separate from the gait.
        const bounce = duel?.(time, life) ?? 0;
        if (tail && stride && clock) {
          const swing = tail(
            follower && s.id === 'stego' ? time + k * 4.85 : time,
            clock.time,
            life,
            stride,
            bounce,
          );
          head.rotation.y -= swing * 0.32;
          neck[0].rotation.y -= swing * 0.22;
          neck[0].rotation.x += Math.abs(swing) * 0.13;
        }
        drink?.(stride?.sip, time);
        if (s.id === 'para') {
          neck[0].rotation.x -= life * call * 0.27;
          head.rotation.x -= life * call * 0.21;
        }
        if (s.id === 'trike' || s.id === 'styra') {
          const u = (time + (s.id === 'styra' ? 4 : 0) + k * 2.71) % (15.4 + k * 0.9);
          const dip = look(u, 1.63, 3.73, 6.39);
          neck[0].rotation.x += life * dip * (outdoor ? 0.224 : s.id === 'trike' ? 0.41 : 0.29);
          head.rotation.x += life * dip * (outdoor ? 0.21 : s.id === 'trike' ? 0.33 : 0.24);
          head.rotation.y += life * dip * 0.29 * Math.sin(3.61 * u);
        }
      };
    });
  });
  const moves = (await Promise.all(jobs)).flat();
  return {
    targets,
    toggleRex,
    setCompact,
    obstacles,
    update(time: number, night: number, camera: T.Camera, lightMix = night, quality = 1) {
      crossing.update(night ? time : 0);
      wires?.reel(lightMix);
      if (!outdoor && stationary !== (night === 0)) {
        stationary = night === 0;
        for (const bone of fossils) bone.receiveShadow = stationary;
      }
      effects.begin(camera);
      if (!outdoor)
        material.emissive.setRGB(0.015 + 0.008 * night, 0.009 + 0.009 * night, 0.004 + 0.012 * night);
      smallBone.emissive.setRGB(0.065 + 0.05 * night, 0.048 + 0.036 * night, 0.029 + 0.011 * night);
      for (const move of moves) move(time, night, camera);
      for (const item of skins) item.select?.(camera, quality);
      effects.finish(time, night, camera);
      water?.update(time, camera);
    },
  };
}
