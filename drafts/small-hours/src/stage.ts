// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// A room as main.ts sees it: something to stand in, to draw and to wake up. The car, the lens,
// the camera and the loose things that fly go from one room to the next.
import * as T from 'three';
import type {Ride} from './drive';
import type {Place} from './place';
import type {Tune} from './sound';

/** What drops, dust and glitter have to know about the floor. */
export interface Loose {
  /** Where liquid stands. */
  level: number;
  dust(x: number, z: number): number;
  pool(x: number, z: number): number;
  splash(x: number, z: number, power: number): void;
  stain(x: number, z: number, r: number): void;
  /** 1 right under the main light, less elsewhere. */
  light(x: number, z: number): number;
}
export interface Frame { camera: T.PerspectiveCamera; sight: T.Vector3; size: T.Vector2; hidden: readonly T.Object3D[] }
/** A room is built in parts, and says after each how far it has come, so that the page can draw in between. */
export type Building = Generator<number, Stage, void>;
export interface Stage {
  place: Place;
  scene: T.Scene;
  tune: Tune;
  loose: Loose;
  stars: T.Group[];
  /** What the camera turns to once the car has arrived, and how far back it may go for that. */
  show: {x: number; y: number; z: number; reach: number};
  /** Where the camera must not go, and how it looks at the car behind the title. */
  view: {x: readonly [number, number]; z: readonly [number, number]; title: number; rise: number; /** Nothing above this height, for places with a lid. */ roof?: (x: number, z: number) => number; /** How wide the lens is open, 1 if not given. */ iris?: number; /** The title from another side, for tall pictures. */ tall?: number};
  /** Things that can be heard, and how far. */
  voices?: Partial<Record<'fire' | 'cat' | 'train' | 'fall' | 'horn', {x: number; z: number; reach: number}>>;
  /** The car wears its corks here. */
  corks?: boolean;
  /** How much the car's own lamps count there. */
  dark(x: number, z: number): number;
  exposure(ride: Ride): number;
  /** After every step of the rules. */
  follow(ride: Ride): void;
  /** Water lifts and tips the car, but only in the picture: the rules know nothing of waves. */
  float?(ride: Ride, time: number, dt: number): void;
  /** Once a frame, with the car as it is drawn. `awake` counts the seconds since it arrived, or is -1. */
  move(ride: Ride, time: number, dt: number, awake: number): void;
  /** Last thing before the picture. */
  draw(ride: Ride, frame: Frame): void;
  /** Put the marks of the wheels into the floor. */
  paint(): void;
  wipe(): void;
  /** Use every shader once that the first frames may not need. */
  rehearse(): void;
}

/** The light of a room lies over all of it, but its shadows are only drawn sharply where one looks. */
export function follower(lamp: T.SpotLight, half: number, before = 95, behind = 120) {
  const {shadow} = lamp, aim = new T.Object3D(), base = Object.getPrototypeOf(Object.getPrototypeOf(shadow)) as T.LightShadow;
  shadow.updateMatrices = light => {
    aim.updateMatrixWorld();
    const eye = shadow.camera as T.PerspectiveCamera, distance = lamp.position.distanceTo(aim.position);
    eye.fov = 2 * Math.atan(half / distance) * 180 / Math.PI; eye.aspect = 1; eye.near = Math.max(4, distance - before); eye.far = distance + behind;
    eye.updateProjectionMatrix();
    base.updateMatrices.call(shadow, Object.assign(Object.create(light) as T.SpotLight, {target: aim}));
  };
  return aim.position;
}
/** Metal shows nothing but its surroundings, so it needs them brighter than the rest. */
export function polish(root: T.Object3D, env: T.Texture, power = 1.55) {
  root.traverse(part => {
    if (!(part instanceof T.Mesh)) return;
    const m = part.material as T.MeshStandardMaterial;
    if (m.isMeshStandardMaterial && m.metalness > .7) { m.envMap = env; m.envMapIntensity = power; }
  });
}
