// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Magazines on the floor. A bright rim, a ring of light and a small sign over each one say where it
// lies, down the whole corridor and behind whoever stands in front of it.
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { tex } from '../shared/studio';
import { stepAround } from './furniture.ts';
import { doors, DOOR } from './ward.ts';

/** More than this many never lie around. The oldest makes room. */
const PLACES = 8,
  /** Seconds in the air. */
  FLIGHT = 0.5,
  /** From this near it is picked up. */
  REACH = 0.95;

interface Lying {
  from: T.Vector3;
  to: T.Vector3;
  turn: number;
  age: number;
}

function magazine() {
  const piece = (color: number, w: number, h: number, d: number, x: number, y = 0, z = 0) => {
    const g = new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * 0.22).translate(x, y, z).toNonIndexed(),
      { r, g: green, b } = new T.Color(color);
    g.setAttribute('color', new T.Float32BufferAttribute(Array.from({ length: g.getAttribute('position').count }, () => [r, green, b]).flat(), 3));
    return g;
  };
  // It lies on its side, half as large again as a real one.
  const parts = [
    piece(0x4d5359, 0.17, 0.036, 0.062, 0),
    piece(0x17181a, 0.017, 0.044, 0.078, 0.09),
    piece(0xd08b34, 0.02, 0.018, 0.044, -0.092),
    ...[-0.045, -0.02, 0.005, 0.03].map((x) => piece(0xd08b34, 0.009, 0.038, 0.012, x)),
  ];
  return mergeGeometries(parts)!;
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

/** Three rounds in a drop that points down at the magazine. */
function sign() {
  const map = tex(128, 128, (c) => {
    c.beginPath();
    c.arc(64, 50, 40, Math.PI * 0.8, Math.PI * 0.2);
    c.lineTo(64, 122);
    c.closePath();
    c.lineJoin = 'round';
    c.fillStyle = '#17120ad8';
    c.fill();
    c.lineWidth = 7;
    c.strokeStyle = '#ffc46e';
    c.stroke();
    c.fillStyle = '#ffdca4';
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
    shape = magazine(),
    things = new T.InstancedMesh(shape, metal, PLACES),
    rims = new T.InstancedMesh(shape, rim(), PLACES),
    beams = new T.InstancedMesh(upright, light(shine, 1.7), PLACES),
    pools = new T.InstancedMesh(flat(0.8), light(spot, 1.5), PLACES),
    rings = new T.InstancedMesh(flat(1), light(ring, 1.8), PLACES),
    signs = new T.InstancedMesh(new T.PlaneGeometry(1, 1), sign(), PLACES),
    all = [things, rims, beams, pools, rings, signs];
  // Over everything else in the corridor, but under the pistol, which has a scene of its own.
  signs.renderOrder = 5;
  // Only the eye sees this layer. The wet floor mirrors the light and not the sign.
  signs.layers.set(1);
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
    fade = new T.Color();
  // Before the first picture, so that its program is the one for coloured copies.
  rings.setColorAt(0, fade);
  function put(mesh: T.InstancedMesh, i: number, scale: number) {
    mesh.setMatrixAt(i, place.compose(at, turn.setFromEuler(angles), size.setScalar(scale)));
  }

  return {
    get count() {
      return lying.length;
    },
    clear() {
      lying.length = 0;
    },
    /** Out of the pocket of somebody who falls at `x`, `z`, towards the player and never out of reach. */
    drop(x: number, z: number, player: { x: number; z: number }) {
      const inside = x > 2.2,
        door = doors.reduce((best, one) => (Math.abs(one - z) < Math.abs(best - z) ? one : best)),
        far = Math.hypot(player.x - x, player.z - z) || 1,
        near = Math.min(0.8, far * 0.4),
        limit = (v: number, most: number) => Math.min(most, Math.max(-most, v));
      const to = inside
        ? new T.Vector3(1.75, 0, door)
        : new T.Vector3(limit(x + ((player.x - x) / far) * near, 1.85), 0, limit(z + ((player.z - z) / far) * near, 21.9));
      this.lay(to, new T.Vector3(inside ? 2.6 : x, 0.95, inside ? door + limit(z - door, DOOR.half - 0.2) : z));
    },
    /** One that lies there from now on, or lands there. */
    lay(to: T.Vector3, from = to) {
      if (lying.length === PLACES) lying.shift();
      // Not under a bed, where nobody can get at it.
      stepAround(to, 0.12);
      to.y = 0.04;
      lying.push({ from, to, turn: to.x * 7 + to.z * 3, age: from === to ? FLIGHT : 0 });
    },
    /** Pick up what is in reach as long as `take` has room for it. */
    collect({ x, z }: { x: number; z: number }, take: () => boolean): number {
      let found = 0;
      for (let i = lying.length - 1; i >= 0; i--) {
        const { to, age } = lying[i]!;
        if (age < FLIGHT || Math.hypot(to.x - x, to.z - z) > REACH || !take()) continue;
        lying.splice(i, 1);
        found++;
      }
      return found;
    },
    /** Draw them, without any motion of the light if `calm`. Calls `landed` with the place of each one that has just reached the floor. */
    show(dt: number, time: number, camera: T.Camera, calm: boolean, landed: (at: T.Vector3) => void) {
      lying.forEach((one, i) => {
        const before = one.age;
        one.age += dt;
        const way = Math.min(1, one.age / FLIGHT),
          height = 4 * 0.35 * way * (1 - way);
        at.copy(one.from).lerp(one.to, way);
        at.y = one.from.y + (one.to.y - one.from.y) * way * way + height;
        angles.set((1 - way) * 5, one.turn + (1 - way) * 7, 0);
        put(things, i, 1);
        put(rims, i, 1);
        if (before < FLIGHT && way === 1) landed(one.to);
        // The light comes up once it lies still, and breathes.
        const up = Math.min(1, Math.max(0, one.age - FLIGHT) * 2.5),
          breath = calm ? 0 : Math.sin(time * 3.4 + one.turn),
          lit = Math.max(1e-4, up * (0.86 + 0.14 * breath));
        at.copy(one.to).setY(0.02);
        angles.set(0, Math.atan2(camera.position.x - at.x, camera.position.z - at.z), 0);
        put(beams, i, lit);
        put(pools, i, lit);
        // A ring runs outwards every second and a half and fades on its way.
        const run = (time / 1.5 + one.turn) % 1,
          wave = calm ? 0.4 : run < 0 ? run + 1 : run;
        put(rings, i, Math.max(1e-4, up * (0.25 + 0.85 * wave)));
        rings.setColorAt(i, fade.setScalar((1 - wave) ** 1.5));
        // The sign keeps its size on the screen. Close by it would only be in the way.
        const away = camera.position.distanceTo(at),
          tall = Math.min(0.85, Math.max(0.13, away * 0.046)) * up * T.MathUtils.smoothstep(away, 1.3, 2.4);
        at.y = 0.3 + tall * 0.5 + 0.025 * breath;
        signs.setMatrixAt(i, place.compose(at, camera.quaternion, size.setScalar(Math.max(1e-4, tall))));
      });
      for (const mesh of all) {
        mesh.count = lying.length;
        mesh.instanceMatrix.needsUpdate = true;
      }
      if (rings.instanceColor) rings.instanceColor.needsUpdate = true;
    },
  };
}
