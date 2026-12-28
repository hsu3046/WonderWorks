// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// What can be picked up from the floor: magazines, boxes of shells, first-aid kits and the shotgun. A bright rim, a ring of light and a small sign over each one say where it
// lies, down the whole corridor and behind whoever stands in front of it.
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { tex } from '../shared/studio';
import { stepAround } from './furniture.ts';
import { keepPlayer } from './ward.ts';

/** More than this many never lie around. The oldest makes room. */
const PLACES = 10,
  /** Seconds in the air. */
  FLIGHT = 0.5,
  /** From this near it is picked up. */
  REACH = 0.95;

export type Find = 'magazine' | 'shells' | 'shotgun' | 'kit';
interface Lying {
  kind: Find;
  from: T.Vector3;
  to: T.Vector3;
  turn: number;
  age: number;
}

function painted(shape: T.BufferGeometry, color: number) {
  const g = shape.index ? shape.toNonIndexed() : shape,
    { r, g: green, b } = new T.Color(color);
  g.setAttribute('color', new T.Float32BufferAttribute(Array.from({ length: g.getAttribute('position').count }, () => [r, green, b]).flat(), 3));
  return g;
}
const piece = (color: number, w: number, h: number, d: number, x: number, y = 0, z = 0, turn = 0) =>
  painted(new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * 0.22).rotateY(turn).translate(x, y, z), color);
const round = (color: number, radius: number, long: number, x: number, y: number, z: number) =>
  painted(new T.CylinderGeometry(radius, radius, long, 12).rotateZ(Math.PI / 2).translate(x, y, z), color);

function magazine() {
  // It lies on its side, half as large again as a real one.
  const parts = [
    piece(0x4d5359, 0.17, 0.036, 0.062, 0),
    piece(0x17181a, 0.017, 0.044, 0.078, 0.09),
    piece(0xd08b34, 0.02, 0.018, 0.044, -0.092),
    ...[-0.045, -0.02, 0.005, 0.03].map((x) => piece(0xd08b34, 0.009, 0.038, 0.012, x)),
  ];
  return mergeGeometries(parts)!;
}

/** An open box with four shells in it and one beside it. */
function shellBox() {
  return mergeGeometries([
    piece(0x8d1f17, 0.19, 0.07, 0.13, 0, 0.012),
    piece(0xd9cdb4, 0.192, 0.022, 0.132, 0, 0.012),
    ...[-0.06, -0.02, 0.02, 0.06].flatMap((x) => [
      painted(new T.CylinderGeometry(0.015, 0.015, 0.05, 12).translate(x, 0.055, 0.02), 0xc02c20),
      painted(new T.CylinderGeometry(0.016, 0.016, 0.014, 12).translate(x, 0.085, 0.02), 0xd8a04a),
    ]),
    round(0xc02c20, 0.016, 0.07, 0.04, -0.012, 0.13),
    round(0xd8a04a, 0.0172, 0.018, 0.083, -0.012, 0.13),
  ])!;
}
/** A first-aid kit with the sign for it, a white cross on green. */
function firstAid() {
  return mergeGeometries([
    piece(0xe9e7dd, 0.3, 0.1, 0.21, 0, 0.012),
    piece(0x9aa19d, 0.304, 0.008, 0.214, 0, 0.022),
    piece(0x2b2f2e, 0.1, 0.014, 0.018, 0, 0.012, 0.118),
    piece(0x1f9d55, 0.13, 0.006, 0.13, 0, 0.063),
    piece(0xffffff, 0.09, 0.006, 0.03, 0, 0.067),
    piece(0xffffff, 0.03, 0.006, 0.09, 0, 0.067),
  ])!;
}
/** The shotgun on its side, as long as it is. */
function longGun() {
  return mergeGeometries([
    piece(0x3f464d, 0.26, 0.052, 0.088, 0.02),
    round(0x4a525a, 0.017, 0.48, -0.34, 0, -0.03),
    round(0x23272b, 0.016, 0.42, -0.31, 0, 0.008),
    piece(0x17191b, 0.2, 0.056, 0.056, -0.33, 0, 0.01),
    piece(0x17191b, 0.23, 0.044, 0.056, 0.24, 0, 0.005),
    piece(0x17191b, 0.05, 0.046, 0.14, 0.35, 0, 0.035),
    piece(0x17191b, 0.075, 0.046, 0.19, 0.13, 0, 0.12, 0.26),
    piece(0x17191b, 0.07, 0.046, 0.16, -0.31, 0, 0.11, 0.26),
    ...[0, 1, 2, 3].map((i) => piece(0xb52a1f, 0.02, 0.026, 0.056, -0.05 + i * 0.034, 0.036, 0)),
  ])!.translate(0.1, 0, 0);
}

/** The shape once more, a little larger and seen from inside: a rim that stays two pixels wide far away. */
function rim() {
  const material = new T.MeshBasicMaterial({ color: new T.Color(0xffc069).multiplyScalar(2.2), side: T.BackSide });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `vec3 transformed = position + normal * max(.006, .0032 * length((modelViewMatrix * instanceMatrix * vec4(0., 0., 0., 1.)).xyz));`,
    );
  };
  return material;
}

/** What it is, in a drop that points down at it. */
function sign(kind: Find) {
  const map = tex(128, 128, (c) => {
    c.beginPath();
    c.arc(64, 50, 40, Math.PI * 0.8, Math.PI * 0.2);
    c.lineTo(64, 122);
    c.closePath();
    c.lineJoin = 'round';
    c.fillStyle = '#17120ad8';
    c.fill();
    c.lineWidth = 7;
    const [line, inside] = { magazine: ['#ffc46e', '#ffdca4'], shells: ['#ff7a55', '#ffd0bd'], shotgun: ['#ff7a55', '#ffd0bd'], kit: ['#4fe08c', '#e9fff1'] }[kind] as [string, string];
    c.strokeStyle = line;
    c.stroke();
    c.fillStyle = inside;
    if (kind === 'kit') {
      c.fillRect(41, 42, 46, 16);
      c.fillRect(56, 27, 16, 46);
      return;
    }
    if (kind === 'shotgun') {
      c.translate(64, 50);
      c.rotate(-0.42);
      c.fillRect(-34, -7, 54, 5);
      c.fillRect(-24, 0, 20, 7);
      c.fillRect(2, -8, 22, 12);
      c.rotate(0.35);
      c.fillRect(18, -4, 9, 20);
      return;
    }
    if (kind === 'shells') {
      for (const x of [51, 77]) {
        c.fillRect(x - 8, 32, 16, 26);
        c.fillRect(x - 10, 60, 20, 9);
      }
      return;
    }
    for (const x of [46, 64, 82]) {
      c.beginPath();
      c.roundRect(x - 6, 30, 12, 38, [6, 6, 1, 1]);
      c.fill();
    }
  });
  return new T.MeshBasicMaterial({ map, transparent: true, depthTest: false, depthWrite: false, opacity: 0.94 });
}

export function supplies(scene: T.Scene) {
  const lying: Lying[] = [],
    metal = new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.35, roughness: 0.42, emissive: 0x5a3a14, emissiveIntensity: 0.35 }),
    shine = tex(64, 256, (c) => {
      // Bright at the foot, gone at the top and at both sides.
      const image = c.createImageData(64, 256);
      for (let y = 0; y < 256; y++)
        for (let x = 0; x < 64; x++) {
          const side = 1 - Math.abs((x - 31.5) / 32),
            up = (y / 255) ** 2.2;
          image.data.set([255, 255, 255, 255 * side * side * (3 - 2 * side) * up], (y * 64 + x) * 4);
        }
      c.putImageData(image, 0, 0);
    }),
    spot = tex(128, 128, (c) => {
      const round = c.createRadialGradient(64, 64, 0, 64, 64, 64);
      round.addColorStop(0, '#ffffff90');
      round.addColorStop(0.35, '#ffffff38');
      round.addColorStop(1, '#ffffff00');
      c.fillStyle = round;
      c.fillRect(0, 0, 128, 128);
    });
  const ring = tex(256, 256, (c) => {
    c.strokeStyle = '#ffffff';
    for (const [width, alpha] of [[26, 0.12], [15, 0.25], [6, 0.9]] as const) {
      c.lineWidth = width;
      c.globalAlpha = alpha;
      c.beginPath();
      c.arc(128, 128, 110, 0, Math.PI * 2);
      c.stroke();
    }
  });
  const light = (map: T.Texture, power: number) =>
    new T.MeshBasicMaterial({ map, color: new T.Color(0xffb45c).multiplyScalar(power), transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide });
  const flat = (side: number) => new T.PlaneGeometry(side, side).rotateX(-Math.PI / 2),
    upright = new T.PlaneGeometry(0.34, 1.05).translate(0, 0.525, 0),
    edge = rim(),
    copies = (kind: Find, shape: T.BufferGeometry): Record<'thing' | 'rim' | 'sign', T.InstancedMesh> => ({
      thing: new T.InstancedMesh(shape, metal, PLACES),
      rim: new T.InstancedMesh(shape, edge, PLACES),
      sign: new T.InstancedMesh(new T.PlaneGeometry(1, 1), sign(kind), PLACES),
    }),
    kinds: Record<Find, ReturnType<typeof copies>> = {
      magazine: copies('magazine', magazine()),
      shells: copies('shells', shellBox()),
      shotgun: copies('shotgun', longGun()),
      kit: copies('kit', firstAid()),
    },
    beams = new T.InstancedMesh(upright, light(shine, 1.7), PLACES),
    pools = new T.InstancedMesh(flat(0.8), light(spot, 1.5), PLACES),
    rings = new T.InstancedMesh(flat(1), light(ring, 1.8), PLACES),
    shared = [beams, pools, rings],
    all = [...shared, ...Object.values(kinds).flatMap((one) => Object.values(one))];
  // Over everything else in the corridor, but under the pistol, which has a scene of its own.
  for (const { sign: one } of Object.values(kinds)) {
    one.renderOrder = 5;
    one.layers.set(1);
  }
  // Only the eye sees this layer. The wet floor mirrors the light and not the sign.
  for (const one of all) {
    one.count = 0;
    one.frustumCulled = false;
    scene.add(one);
  }
  const place = new T.Matrix4(),
    at = new T.Vector3(),
    turn = new T.Quaternion(),
    size = new T.Vector3(),
    angles = new T.Euler(),
    fade = new T.Color(),
    /** Turns the amber of the light into the green of first aid. */
    green = new T.Color(0.12, 2.1, 2.6),
    amber = new T.Color(1, 1, 1);
  // Before the first picture, so that their programs are the ones for coloured copies.
  for (const one of shared) one.setColorAt(0, fade);
  function put(mesh: T.InstancedMesh, i: number, scale: number) {
    mesh.setMatrixAt(i, place.compose(at, turn.setFromEuler(angles), size.setScalar(scale)));
  }

  return {
    /** How many of these lie around. */
    count: (kind: Find) => lying.filter((one) => one.kind === kind).length,
    clear() {
      lying.length = 0;
    },
    /** Out of the pocket of somebody who falls at `x`, `z`, towards the player and never out of reach. */
    drop(x: number, z: number, player: { x: number; z: number }, kind: Find = 'magazine') {
      const far = Math.hypot(player.x - x, player.z - z) || 1,
        near = Math.min(0.8, far * 0.4),
        to = new T.Vector3(x + ((player.x - x) / far) * near, 0, z + ((player.z - z) / far) * near);
      keepPlayer(to);
      this.lay(to, new T.Vector3(x, 0.95, z), kind);
    },
    /** One that lies there from now on, or lands there. */
    lay(to: T.Vector3, from = to, kind: Find = 'magazine') {
      // Ammunition is what there is enough of.
      if (lying.length === PLACES) lying.splice(Math.max(0, lying.findIndex((one) => one.kind === 'magazine' || one.kind === 'shells')), 1);
      // Not under a bed, where nobody can get at it.
      stepAround(to, 0.12);
      to.y = 0.04;
      lying.push({ kind, from, to, turn: to.x * 7 + to.z * 3, age: from === to ? FLIGHT : 0 });
    },
    /** Pick up what is in reach as long as `take` has room for it. */
    collect({ x, z }: { x: number; z: number }, take: (kind: Find) => boolean): Find[] {
      const found: Find[] = [];
      for (let i = lying.length - 1; i >= 0; i--) {
        const { to, age, kind } = lying[i]!;
        if (age < FLIGHT || Math.hypot(to.x - x, to.z - z) > REACH || !take(kind)) continue;
        lying.splice(i, 1);
        found.push(kind);
      }
      return found;
    },
    /** Draw them, without any motion of the light if `calm`. Calls `landed` with the place of each one that has just reached the floor. */
    show(dt: number, time: number, camera: T.Camera, calm: boolean, landed: (at: T.Vector3) => void) {
      const counts: Record<Find, number> = { magazine: 0, shells: 0, shotgun: 0, kit: 0 };
      lying.forEach((one, i) => {
        const { thing, rim: outline, sign: over } = kinds[one.kind],
          n = counts[one.kind]++;
        const before = one.age;
        one.age += dt;
        const way = Math.min(1, one.age / FLIGHT),
          height = 4 * 0.35 * way * (1 - way);
        at.copy(one.from).lerp(one.to, way);
        at.y = one.from.y + (one.to.y - one.from.y) * way * way + height;
        angles.set((1 - way) * 5, one.turn + (1 - way) * 7, 0);
        put(thing, n, 1);
        put(outline, n, 1);
        if (before < FLIGHT && way === 1) landed(one.to);
        // The light comes up once it lies still, and breathes.
        const up = Math.min(1, Math.max(0, one.age - FLIGHT) * 2.5),
          breath = calm ? 0 : Math.sin(time * 3.4 + one.turn),
          lit = Math.max(1e-4, up * (0.86 + 0.14 * breath));
        at.copy(one.to).setY(0.02);
        angles.set(0, Math.atan2(camera.position.x - at.x, camera.position.z - at.z), 0);
        const hue = one.kind === 'kit' ? green : amber;
        put(beams, i, lit);
        put(pools, i, lit);
        beams.setColorAt(i, hue);
        pools.setColorAt(i, hue);
        // A ring runs outwards every second and a half and fades on its way.
        const run = (time / 1.5 + one.turn) % 1,
          wave = calm ? 0.4 : run < 0 ? run + 1 : run;
        put(rings, i, Math.max(1e-4, up * (0.25 + 0.85 * wave)));
        rings.setColorAt(i, fade.copy(hue).multiplyScalar((1 - wave) ** 1.5));
        // The sign keeps its size on the screen. Close by it would only be in the way.
        const away = camera.position.distanceTo(at),
          tall = Math.min(0.85, Math.max(0.13, away * 0.046)) * up * T.MathUtils.smoothstep(away, 1.3, 2.4);
        at.y = 0.3 + tall * 0.5 + 0.025 * breath;
        over.setMatrixAt(n, place.compose(at, camera.quaternion, size.setScalar(Math.max(1e-4, tall))));
      });
      for (const mesh of shared) mesh.count = lying.length;
      for (const kind of Object.keys(kinds) as Find[]) for (const mesh of Object.values(kinds[kind])) mesh.count = counts[kind];
      for (const mesh of all) mesh.instanceMatrix.needsUpdate = true;
      for (const mesh of shared) mesh.instanceColor!.needsUpdate = true;
    },
  };
}
