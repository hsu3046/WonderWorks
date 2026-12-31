// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { daylight, lamp, material, mesh, random, tex } from '../shared/studio';
import rightUrl from './people/hand.glb?url';
import leftUrl from './people/left.glb?url';
import { IN, OUT, PULL, SLIDE, type Rounds } from './ammo.ts';
import { buildShotgun, type Finishes } from './shotgun.ts';
import { BACK, FORTH, type Shells } from './shells.ts';
import type { Step } from './handling.ts';

function finish(color: number, metal: number, roughness: number, grain: T.Texture) {
  const mat = material(color, roughness, metal);
  mat.map = mat.bumpMap = grain;
  mat.bumpScale = 0.0008;
  return mat;
}

function buildProp() {
  const prop = new T.Group(),
    rng = random(371);
  const scuffs = tex(512, 512, (c) => {
    c.fillStyle = '#d2d0cc';
    c.fillRect(0, 0, 512, 512);
    for (let j = 0; j < 52000; j++) {
      c.fillStyle = j % 3 ? '#3935341f' : '#ffffff69';
      c.fillRect(rng() * 512, rng() * 512, 1, 0.8 + rng() ** 8 * 11);
    }
    for (let j = 0; j < 95; j++) {
      const x = rng() * 512,
        y = rng() * 512;
      c.strokeStyle = j % 2 ? '#544f4e8a' : '#ffffff87';
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + rng() * 27 - 9, y + rng() * 42);
      c.stroke();
    }
  });
  scuffs.anisotropy = 4;
  const black = finish(0x26282a, 0.28, 0.5, scuffs),
    steel = finish(0x575d64, 0.61, 0.32, scuffs),
    edge = finish(0x82878a, 0.48, 0.38, scuffs),
    bright = finish(0x9da2a6, 0.7, 0.3, scuffs),
    shadow = material(0x0f1113),
    amber = finish(0xd68a37, 0.28, 0.42, scuffs),
    glow = new T.MeshBasicMaterial({ color: new T.Color(1.5, 0.82, 0.22) });
  // One draw per finish, for what stays in the hand and for the slide, which runs back.
  const slide = new T.Group(),
    /** The magazine, which comes out of the grip along this line. */
    feed = new T.Group(),
    still = new Map<T.Material, T.BufferGeometry[]>(),
    moving = new Map<T.Material, T.BufferGeometry[]>(),
    loose = new Map<T.Material, T.BufferGeometry[]>();
  let batches = moving;
  slide.name = 'slide';
  prop.add(slide, feed);
  function bake(mat: T.Material, g: T.BufferGeometry) {
    if (!batches.has(mat)) batches.set(mat, []);
    batches.get(mat)!.push(g.index ? g.toNonIndexed() : g);
  }
  function panel(
    mat: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    r = 0.002,
    roll = 0,
    pitch = 0,
  ) {
    bake(mat, new RoundedBoxGeometry(w, h, d, 1, r).rotateX(pitch).rotateZ(roll).translate(x, y, z));
  }
  /** A part of the pistol, brought to the width of a real one: 25.5 mm of slide to 186 mm of length. */
  const slim = 0.58;
  const part = (mat: T.Material, x: number, y: number, z: number, w: number, ...rest: [number, number, ...number[]]) =>
    panel(mat, x * slim, y, z, w * slim, ...rest);
  function pad(
    mat: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    roll = 0,
    pitch = 0,
  ) {
    bake(mat, new T.SphereGeometry(1, 16, 12).scale(w, h, d).rotateX(pitch).rotateZ(roll).translate(x, y, z));
  }
  // Original Q-17 silhouette. Broken planes and thin edge highlights keep
  // the dark prop legible as the hallway moves behind it.
  // The slide is open on the right between its two halves, where the cases leave.
  part(steel, 0, 0.017, -0.0035, 0.091, 0.082, 0.129, 0.008);
  part(steel, 0, 0.017, -0.2195, 0.091, 0.082, 0.159, 0.008);
  part(steel, -0.027, 0.017, -0.104, 0.037, 0.082, 0.09, 0.006);
  part(steel, 0.01, -0.008, -0.104, 0.071, 0.032, 0.09, 0.003);
  part(black, 0, 0.015, 0.062, 0.087, 0.074, 0.017, 0.007);
  part(shadow, 0, 0.014, 0.071, 0.068, 0.051, 0.005, 0.004);
  part(steel, 0, 0.01, 0.074, 0.056, 0.038, 0.006, 0.004);
  part(black, 0, 0.012, 0.078, 0.041, 0.022, 0.004);
  part(amber, 0, 0.012, 0.0805, 0.023, 0.004, 0.001);
  part(black, 0, 0.018, -0.306, 0.084, 0.071, 0.039, 0.007);
  part(black, 0, 0.055, -0.2, 0.055, 0.012, 0.104, 0.004);
  part(steel, 0, 0.061, -0.2, 0.042, 0.004, 0.084);
  part(shadow, 0, 0.064, -0.2, 0.012, 0.002, 0.078);
  part(black, 0, 0.057, -0.277, 0.035, 0.009, 0.032);
  part(glow, 0, 0.066, -0.267, 0.008, 0.009, 0.005);
  part(edge, 0.0455, 0.028, -0.047, 0.004, 0.009, 0.034);
  for (const s of [-1, 1]) {
    part(black, s * 0.028, 0.062, 0.033, 0.025, 0.023, 0.03, 0.003, -s * 0.1);
    part(glow, s * 0.027, 0.067, 0.0485, 0.008, 0.004, 0.002);
    for (const [z, d] of [[-0.0035, 0.117], [-0.2195, 0.147]] as const)
      part(edge, s * 0.037, 0.0565, z, 0.003, 0.002, d);
    part(amber, s * 0.046, 0.017, -0.244, 0.003, 0.04, 0.012);
    part(black, s * 0.046, 0.017, -0.215, 0.003, 0.04, 0.004);
    for (let i = 0; i < 8; i++) {
      const z = 0.041 - i * 0.008;
      part(black, s * 0.046, 0.02, z, 0.004, 0.044, 0.004, 0.001, 0, -0.21);
      part(edge, s * 0.0475, 0.02, z - 0.002, 0.002, 0.043, 0.001, 0.0004, 0, -0.21);
    }
    for (let j = 0; j < 4; j++)
      part(shadow, s * 0.046, 0.026, -0.156 - j * 0.015, 0.004, 0.024, 0.009, 0.002, 0, -0.23);
  }
  batches = still;
  // The barrel stays when the slide runs back: its block closes the port, its bore is the muzzle.
  part(bright, 0.014, 0.03, -0.104, 0.05, 0.05, 0.088, 0.004);
  const tube = (mat: T.Material, radius: number, from: number, to: number) =>
    bake(mat, new T.CylinderGeometry(radius, radius, from - to, 24).rotateX(Math.PI / 2).translate(0, 0.022, (from + to) / 2));
  tube(bright, 0.0145, -0.15, -0.329);
  tube(shadow, 0.0095, -0.32, -0.3295);
  part(black, 0, -0.022, -0.105, 0.102, 0.066, 0.355, 0.01);
  panel(black, 0, -0.111, 0.02, 0.06, 0.168, 0.107, 0.014, 0, -0.26);
  batches = loose;
  panel(black, 0, -0.196, 0.044, 0.064, 0.013, 0.116, 0.004, 0, -0.2);
  panel(steel, 0, -0.112, 0.022, 0.036, 0.172, 0.082, 0.006, 0, -0.26);
  pad(amber, 0, -0.026, 0.0, 0.0125, 0.0125, 0.034, 0, -0.1);
  batches = still;
  // Trigger and guard.
  panel(black, 0, -0.082, -0.126, 0.024, 0.062, 0.009, 0.003, 0, 0.1);
  panel(black, 0, -0.114, -0.077, 0.024, 0.009, 0.092, 0.003);
  panel(black, 0, -0.109, -0.123, 0.024, 0.017, 0.009, 0.003, 0, -0.75);
  panel(steel, 0, -0.066, -0.076, 0.012, 0.028, 0.01, 0.003, 0, 0.18);
  panel(steel, 0, -0.087, -0.08, 0.012, 0.022, 0.008, 0.003, 0, -0.3);
  // Slide stop and magazine release, on the side of the thumb.
  panel(steel, -0.031, -0.021, -0.045, 0.004, 0.007, 0.05, 0.002);
  panel(steel, -0.033, -0.019, -0.027, 0.006, 0.008, 0.014, 0.002);
  panel(steel, -0.031, -0.066, -0.028, 0.006, 0.014, 0.011, 0.002);
  for (const s of [-1, 1]) {
    part(shadow, s * 0.046, -0.0245, -0.112, 0.012, 0.003, 0.322);
    part(steel, s * 0.051, -0.035, -0.194, 0.006, 0.023, 0.165, 0.003);
    panel(steel, s * 0.03, -0.033, -0.094, 0.004, 0.006, 0.018, 0.002);
    for (const z of [-0.257, -0.128, 0.035]) {
      pad(edge, s * 0.0313, -0.034, z, 0.002, 0.005, 0.005);
      pad(shadow, s * 0.0325, -0.034, z, 0.0015, 0.0027, 0.0027);
    }
  }
  const badge = tex(512, 128, (c) => {
    c.fillStyle = '#c8c4b8';
    c.font = 'bold 52px monospace';
    c.fillText('Q–17  //  AIB', 18, 61);
    c.font = '26px monospace';
    c.fillText('QUARANTINE    025', 19, 101);
    for (let i = 0; i < 290; i++) c.clearRect(rng() * 512, rng() * 128, 1 + rng() * 6, 1 + rng() * 3);
  });
  badge.anisotropy = 4;
  const label = mesh(
    slide,
    new T.PlaneGeometry(0.091, 0.028),
    new T.MeshBasicMaterial({ map: badge, transparent: true, depthWrite: false }),
    -0.0457 * slim - 0.0004,
    0.019,
    -0.078,
  );
  label.rotation.y = -Math.PI / 2;
  for (const [mat, geometries] of still) mesh(prop, mergeGeometries(geometries), mat);
  for (const [mat, geometries] of moving) mesh(slide, mergeGeometries(geometries), mat);
  for (const [mat, geometries] of loose) mesh(feed, mergeGeometries(geometries), mat);
  const red = finish(0x7d1712, 0.05, 0.55, scuffs),
    finishes: Finishes = { black, steel, edge, bright, shadow, amber, glow, red };
  return { prop, slide, feed, finishes };
}

function plume(fire: boolean) {
  const rng = random(fire ? 458 : 28);
  const map = tex(256, 256, (c) => {
    c.translate(128, 128);
    function puff(x: number, y: number, r: number, hot: boolean) {
      const gradient = c.createRadialGradient(x, y, 0, x, y, r);
      gradient.addColorStop(0, hot ? '#ffffed' : '#c3b6aa66');
      gradient.addColorStop(0.26, hot ? '#ffdc86cc' : '#a7a4a241');
      gradient.addColorStop(1, hot ? '#ff631000' : '#a19d9900');
      c.fillStyle = gradient;
      c.fillRect(x - r, y - r, r * 2, r * 2);
    }
    if (fire) {
      c.globalAlpha = 0.47;
      puff(0, 0, 126, true);
      c.globalAlpha = 1;
      // The centre is hotter than the halo. Break up the edge with short,
      // asymmetric tongues so repeated flashes do not look like a lens flare.
      for (let j = 0; j < 36; j++) {
        const a = rng() * Math.PI * 2,
          d = rng() ** 2 * 54;
        puff(Math.sin(a) * d, Math.cos(a) * d, 5 + rng() * 22, true);
      }
      for (let j = 0; j < 20; j++) {
        c.rotate(rng() * Math.PI);
        c.save();
        c.scale(0.03 + rng() * 0.14, 1);
        puff(0, -24, 32 + rng() * 65, true);
        c.restore();
      }
      puff(0, 0, 52, true);
    } else
      for (let i = 0; i < 95; i++) {
        const angle = rng() * Math.PI * 2,
          d = 75 * rng();
        puff(Math.cos(angle) * d, Math.sin(angle) * d, 12 + rng() * 40, false);
      }
  });
  const sprite = new T.Sprite(
    new T.SpriteMaterial({
      map,
      blending: fire ? T.AdditiveBlending : T.NormalBlending,
      transparent: true,
      depthWrite: false,
      depthTest: !fire,
    }),
  );
  sprite.visible = false;
  return sprite;
}

/**
 * The gloved hands and their sleeves, modelled around this pistol and placed in its coordinates:
 * the right one holds the grip, the left one the closed slide.
 */
export const loadHands = (anisotropy: number) => Promise.all([loadHand(rightUrl, anisotropy), loadHand(leftUrl, anisotropy)]);

async function loadHand(url: string, anisotropy: number): Promise<T.Mesh> {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const { scene } = await loader.loadAsync(url).catch((cause: unknown) => {
    throw new Error('The hands with the pistol could not be loaded. Please try again.', { cause });
  });
  const hand = scene.getObjectByName('hand');
  if (!(hand instanceof T.Mesh)) throw Error('Missing hand');
  const { map } = hand.material as T.MeshStandardMaterial;
  if (map) map.anisotropy = anisotropy;
  return hand;
}

export function firstPerson([right, left]: readonly [T.Mesh, T.Mesh]) {
  // A depth-only clear protects the first-person layer from wall intersections.
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(77, 1, 0.02, 3);
  const pass = new RenderPass(scene, camera);
  pass.clear = false;
  pass.clearDepth = true;
  daylight(scene, 0xe9f1ff, 0x958777, 2.1).position.set(-2, 3, 1);
  const rim = new T.DirectionalLight(0xfff0d5, 3.1);
  rim.position.set(-1, 1, -2);
  scene.add(rim);
  const { prop, slide, feed, finishes } = buildProp(),
    shotgun = buildShotgun(finishes, right),
    flare = plume(true),
    smoke = plume(false);
  scene.add(prop, shotgun.prop, smoke);
  // The right hand holds the frame, so it stays while the slide runs back.
  prop.add(right, left, flare);
  flare.position.set(0, 0.022, -0.389);
  const light = lamp(prop, 0xff9e41, 0, 0.8, 0, 0.11, -0.37);
  flare.material.color.setScalar(3.6);
  const barrel = flare.position.clone(),
    start = flare.position,
    origin = new T.Vector3();
  // The pistol at the hip and along the line of sight, just above the front sight.
  const hip = new T.Vector3(),
    lean = new T.Euler(),
    eye = new T.Vector3(0, -0.0725, -0.43),
    /** Where the left hand is on the slide, and what turns the picture's axes into the pistol's. */
    hold = new T.Vector3(),
    turned = new T.Quaternion();
  let age = 1,
    drift = 0,
    pulled = 0;
  let long = false;
  function shoot() {
    age = 0;
    drift = Math.random() - 0.5;
    flare.material.rotation = drift * 6;
    const held = long ? shotgun.prop : prop;
    held.add(flare, light);
    start.copy(long ? shotgun.muzzle : barrel);
    light.position.copy(start).y += 0.09;
    origin.copy(start).applyQuaternion(held.quaternion).add(held.position);
  }
  /** The shotgun in both hands, with the same light on it and the same steps under it. */
  function pose(
    pump: Pick<Shells, 'age' | 'filling' | 'changing'>, dt: number, narrow: number, raised: number, lowered: number,
    { bob, sway, kick, steady, swing }: Record<'bob' | 'sway' | 'kick' | 'steady' | 'swing', number>,
  ) {
    const { load, click, slid } = shotgun.work(pump, dt),
      { prop: held } = shotgun,
      free = 1 - raised;
    // It jumps harder than the pistol, and working the fore-end rocks it.
    const jump = kick * 1.7,
      rack = pump.age < 3 ? Math.exp(-(((pump.age - (BACK + FORTH) / 2) / 0.075) ** 2)) : 0;
    held.position.set(
      T.MathUtils.lerp(0.135 + 0.09 * narrow, 0, raised) + sway * 0.011 + drift * jump * 0.02 * steady - 0.07 * load,
      T.MathUtils.lerp(-0.19, -0.0585, raised) + bob + 0.045 * jump * steady + 0.05 * load + 0.006 * click - 0.52 * lowered,
      T.MathUtils.lerp(-0.42 + 0.02 * narrow, -0.3, raised) + jump * 0.085 + 0.012 * slid - 0.08 * load,
    );
    held.rotation.set(
      0.09 * free + 0.3 * jump * (1 - 0.55 * raised) + bob * 1.5 + (0.34 * load + 0.035 * click - 0.05 * rack * (1 - 0.5 * raised)) * swing - 0.75 * lowered,
      (0.21 + 0.06 * narrow) * free + drift * jump * 0.06 * steady + sway * 0.012 + 0.3 * load * swing,
      -0.06 * free - sway * 0.024 + drift * jump * 0.2 * steady + (0.07 * rack * (1 - 0.6 * raised) - 0.62 * load) * swing,
    );
  }
  function update(
    dt: number, aspect: number, time: number, steps: Readonly<Step>, reduced: boolean, raised: number,
    { age: changing, ends, open }: Pick<Rounds, 'age' | 'ends' | 'open'>,
    hurt: { pitch: number; yaw: number; roll: number; fall: { lower: number } | null },
    /** Which of the two is in the hands, and how far it is lowered to change it: 0 to 1. */
    pump: Pick<Shells, 'age' | 'filling' | 'changing'> | undefined, lowered: number,
  ) {
    if (camera.aspect !== aspect) {
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
    }
    const narrow = T.MathUtils.smoothstep(aspect, 0.38, 1.15);
    // Both hands steady what is held before the eye.
    const steady = 1 - 0.85 * raised;
    // The arms follow the steps late: the pistol sinks while the body rises and swings from side to side.
    const pace = reduced ? 0 : steps.walking * steady,
      hurry = 1 + 0.7 * steps.running,
      bob = reduced ? 0 : Math.sin(time * 2) * 0.002 * steady - (steps.lift - 0.5) * 0.017 * pace * hurry,
      sway = steps.swing * pace * hurry;
    const impulse = Math.exp(-age * 14) * Math.cos(age * 24);
    const kick = impulse * (reduced ? 0.2 : 1);
    hip.set(0.111 + 0.119 * narrow, -0.225, -0.599 + 0.127 * narrow).lerp(eye, raised);
    lean.set(0.116 * (1 - raised), (0.142 + narrow * 0.104) * (1 - raised), -0.075 * (1 - raised));
    // For a new magazine the grip turns up into view, goes down to the other hand and comes back.
    const { smoothstep: ease, lerp } = T.MathUtils,
      closing = ends > SLIDE,
      busy = changing < 0 ? 0 : ease(changing, 0, OUT) * (1 - ease(changing, closing ? SLIDE + 0.03 : IN + 0.12, ends)),
      down = changing < 0 ? 0 : ease(changing, OUT + 0.14, 0.66) * (1 - ease(changing, 0.72, IN + 0.06)),
      struck = changing > IN ? Math.exp((IN - changing) * 13) * Math.min(1, (changing - IN) * 40) : 0,
      swing = reduced ? 0.4 : 1;
    // A pistol that was shot empty lies over to the left hand, which drags the slide back and lets go.
    const over = closing ? ease(changing, IN + 0.04, PULL - 0.03) * (1 - ease(changing, SLIDE + 0.03, ends)) : 0,
      tug = closing ? ease(changing, PULL, SLIDE) * (1 - ease(changing, SLIDE, SLIDE + 0.05)) : 0,
      shut = closing && changing > SLIDE ? Math.exp((SLIDE - changing) * 15) * Math.min(1, (changing - SLIDE) * 45) : 0;
    prop.position.set(
      lerp(hip.x + sway * 0.01 + drift * kick * 0.032 * steady - 0.035 * busy, 0.06 + 0.13 * narrow, over),
      lerp(hip.y + bob + 0.03 * kick * steady + 0.085 * busy - 0.2 * down + 0.02 * struck, -0.21 + 0.04 * narrow + bob, over) + 0.012 * tug - 0.014 * shut,
      lerp(hip.z + kick * 0.074 - 0.03 * busy, -0.9 + 0.18 * narrow, over) + 0.035 * tug - 0.03 * shut,
    );
    prop.rotation.set(
      lerp(lean.x + 0.25 * kick * (1 - 0.6 * raised) + bob * 1.6 + (0.5 * busy + 0.07 * struck) * swing, 0.33, over) + (0.07 * tug - 0.1 * shut) * swing,
      lerp(lean.y + drift * kick * 0.1 * steady + sway * 0.012 + 0.2 * busy * swing, 0.52, over),
      lerp(lean.z - sway * 0.026 + drift * kick * 0.3 * steady - 0.42 * busy * swing, 0.38, over),
    );
    prop.position.y -= 0.52 * lowered;
    prop.rotation.x -= 0.75 * lowered;
    long = !!pump;
    prop.visible = !pump;
    shotgun.prop.visible = long;
    if (pump) pose(pump, dt, narrow, raised, lowered, { bob, sway, kick, steady, swing });
    const held = pump ? shotgun.prop : prop;
    // The hands lag behind the head on impact. Looking down the sights keeps the barrel centred.
    held.position.x += hurt.yaw * 0.32 * (1 - raised);
    held.position.y -= hurt.pitch * 0.29 * (1 - raised);
    held.rotation.z -= hurt.roll * 0.55 * steady;
    // The grip falls out of sight before the head reaches the tiles.
    const lower = hurt.fall?.lower ?? 0;
    pass.enabled = lower < 1;
    held.position.y -= lower * 0.81;
    held.rotation.x -= lower * 0.84;
    held.rotation.z -= lower * 0.46;
    // The old magazine drops out by its own weight. The next one is pushed in below the picture.
    const fallen = changing > OUT ? 5.4 * (changing - OUT) ** 2 : 0,
      out = changing < OUT || changing >= IN ? 0 : changing < 0.6 ? fallen : 0.2 * (1 - ease(changing, 0.72, IN));
    feed.position.set(0, -0.966 * out, 0.257 * out);
    feed.visible = out < 0.7;
    // The slide is thrown back, opens the port and closes again well before the next shot.
    // After the last round it stays open until there is a new one to take along.
    pulled = open ? 1 : Math.max(0, pulled - dt / 0.04);
    slide.position.z = 0.076 * Math.max((0.92 + 0.13 * tug) * pulled * Math.min(1, age / 0.028), T.MathUtils.clamp(age < 0.04 ? age / 0.028 : 1 - (age - 0.04) / 0.062, 0, 1));
    // The left hand comes up from below and down on the slide. When it lets go, it flies on over the back.
    const reach = ease(changing, IN + 0.02, PULL - 0.02),
      away = 1 - reach,
      gone = Math.max(0, (changing - SLIDE) / (ends - SLIDE));
    left.visible = closing && changing > IN + 0.02 && gone < 1;
    left.position
      .set(-0.22 * away - 0.3 * gone ** 2, -0.6 * away - 0.75 * gone ** 2, 0.1 * away + 0.1 * gone)
      .applyQuaternion(turned.copy(prop.quaternion).invert())
      .add(hold.set(0, 0.16 * Math.sin(Math.PI * reach ** 1.4), 0.076 * (0.92 + 0.13 * tug) + 0.22 * gone));
    const flash = Math.max(0, 1 - age / 0.083) ** 2 * (reduced ? 0.33 : 1);
    flare.visible = flash > 0;
    flare.scale.setScalar((0.29 + Math.abs(drift) * 0.27 + age * 0.34) * (long ? 1.5 : 1));
    // Along the sights it burns right in front of the target.
    flare.material.opacity = flash * (1 - 0.55 * raised);
    light.intensity = flash * (long ? 1.7 : 1.1);
    smoke.visible = age < 0.42;
    if (smoke.visible) {
      smoke.position.copy(origin);
      smoke.position.y += 0.033 + age * 0.31;
      smoke.position.x += age * drift * 0.26;
      smoke.position.z -= age * 0.33;
      smoke.scale.setScalar((0.096 + age * 0.66) * (long ? 1.5 : 1));
      smoke.material.rotation = drift + age * 1.44;
      smoke.material.opacity = Math.max(0, 0.46 - age * 1.1) * (1 - 0.6 * raised);
    }
    age = Math.min(1, age + dt);
    return { flash, kick };
  }
  return { pass, shoot, update };
}
