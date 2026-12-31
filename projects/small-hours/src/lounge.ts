// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The second room: a living room floor with a rug like a meadow, embers, a sleeping cat and a tree.
import * as T from 'three';
import {buildCat} from './cat';
import {departure, step} from './drive';
import {buildFire, fireAt} from './fire';
import {deep, ground, living, tree} from './living';
import {clamp, mix, smooth, type Footing} from './place';
import {buildParquet, bakeOpen} from './parquet';
import {buildStars} from './props';
import {buildRug, combedArea} from './rug';
import {carol} from './sound';
import {polish, type Building} from './stage';
import {buildToys} from './toys';
import {Tracks} from './tracks';
import {buildTree} from './tree';
import {buildWalls, moonlight, parlour} from './walls';

const foot: Footing = {y: 0, matter: 'wood'};
export function* buildLiving(renderer: T.WebGLRenderer, loader: T.TextureLoader, phone: boolean): Building {
  const scene = new T.Scene(), env = parlour(renderer);
  scene.background = new T.Color(0x060507);
  scene.environment = env;
  scene.environmentIntensity = .62;
  yield .1;
  const open = bakeOpen(), tracks = new Tracks(renderer, Math.min(renderer.capabilities.maxTextureSize, phone ? 1536 : 3072), combedArea, true);
  yield .2;
  const rug = buildRug(tracks.target.texture, open, phone);
  yield .35;
  const fire = buildFire(phone ? 1024 : 2048), moon = moonlight(phone ? 1024 : 2048);
  const walls = buildWalls(loader);
  yield .5;
  const cat = buildCat(phone);
  yield .65;
  const fir = buildTree(phone);
  yield .8;
  const toys = buildToys(phone), candy = new T.Group();
  yield .9;
  const stars = buildStars(candy, living.stars, (x, z) => ground(x, z, .5, foot).y + .3 * deep(x, z));
  scene.add(buildParquet(open, loader), rug.group, fire.group, moon.light, moon.light.target, moon.sky, walls, cat.group, fir.group, toys.group, candy);
  polish(scene, env);
  const level = (x: number, z: number) => clamp(34 / Math.hypot(x - fireAt.x, 30, z - fireAt.z), 0, 1);
  let beat = 1;
  return {
    place: living, scene, tune: carol, stars,
    loose: {level: 0, dust: () => 0, pool: () => 0, splash() {}, stain() {}, light: level},
    show: {x: tree.x - 3, y: 6.7, z: tree.z + 15, reach: 1.8},
    view: {x: [-196, 149], z: [-76, 79], title: -2.32, rise: -.01},
    voices: {fire: {x: fireAt.x, z: fireAt.z, reach: 46}, cat: {x: 14, z: -20, reach: 26}, train: {x: tree.x, z: tree.z, reach: 60}},
    dark: (x, z) => clamp(1.05 - .8 * level(x, z) * beat, .3, 1),
    exposure: ride => mix(1.25, 1.55, smooth(60, 140, Math.abs(ride.x - 20))),
    follow: ride => tracks.follow(ride),
    move(ride, time, dt, awake) {
      beat = fire.burn(time);
      fir.live(time, dt, ride.found, awake < 0 ? -1 : Math.min(12, Math.floor(awake / (carol.count * carol.beat))));
      toys.live(time);
      cat.live(time, dt, ride, ride.boost > 0);
    },
    draw(ride, {camera, sight}) {
      fire.aim.set(clamp(ride.x + sight.x * 24, -140, 140), 2, clamp(ride.z + sight.z * 24, -56, 70));
      rug.move(camera, sight);
      cat.see(camera.position); fir.see(camera.position);
    },
    paint: () => tracks.paint(),
    wipe: () => tracks.wipe(),
    rehearse() {
      const scout = departure(living);
      Object.assign(scout, {x: -80, z: 20});
      scout.spring = 1;
      for (let i = 0; i < 40; i++) { step(scout, {gas: true, back: false, turn: 0, boost: false}, 1 / 120); tracks.follow(scout); }
      tracks.paint(); tracks.wipe();
    },
  };
}
