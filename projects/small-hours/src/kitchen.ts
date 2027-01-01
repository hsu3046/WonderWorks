// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// The first room: a kitchen counter with flour, spilt coffee, a towel and a music box.
import * as T from 'three';
import {bakeSurface, buildCounter} from './counter';
import {departure, step} from './drive';
import {clamp, coffee, dice, flour, kitchen, mix, music, smooth, spill} from './layout';
import {Pool} from './pool';
import {buildProps, lumps} from './props';
import {buildRoom, lampAt, surroundings} from './room';
import {LENGTH, waltz} from './sound';
import {follower, polish, type Building} from './stage';
import {area, Tracks} from './tracks';

export function* buildKitchen(renderer: T.WebGLRenderer, loader: T.TextureLoader, phone: boolean): Building {
  const scene = new T.Scene();
  scene.background = new T.Color(0x070504);
  scene.environment = surroundings(renderer);
  scene.environmentIntensity = .50;
  yield .1;
  const surface = bakeSurface();
  yield .3;
  const tracks = new Tracks(renderer, Math.min(renderer.capabilities.maxTextureSize, phone ? 2048 : 4096), area);
  const room = buildRoom(phone ? 1536 : 3072);
  yield .5;
  const props = buildProps(loader);
  yield .7;
  const counter = buildCounter(surface, tracks.target.texture, loader, phone ? .32 : .19);
  yield .9;
  const pool = new Pool(renderer, surface, tracks.target.texture, phone ? .34 : .5);
  for (const o of [room.group, props.group]) polish(o, scene.environment);
  scene.add(lumps(flour, dice(23)), room.group, props.group, counter, pool.mesh);
  const aim = follower(room.lamp, 50);
  const level = (x: number, z: number) => lampAt.y / Math.hypot(x - lampAt.x, lampAt.y, z - lampAt.z);
  let lid = 0;
  return {
    place: kitchen, scene, tune: waltz, stars: props.stars,
    loose: {level: .33, dust: flour, pool: coffee, splash: (x, z, power) => pool.ring(x, z, power), stain: (x, z, r) => tracks.spot(x, z, r), light: level},
    show: {x: music.x, y: 4.6, z: music.z, reach: 1},
    view: {x: [-148, 158], z: [-46 + 1.4, 1e3], title: -2.32, rise: -.01},
    dark: (x, z) => clamp(1.25 - 1.25 * level(x, z) ** 2.1, .10, 1),
    exposure: ride => mix(1.0, 1.55, smooth(0, 1, clamp(1 - (ride.x + 145) / 90, 0, 1))) * mix(1, 1.12, smooth(70, 140, ride.x)),
    follow: ride => tracks.follow(ride),
    move(ride, time, dt, awake) {
      pool.flow(ride, dt);
      room.snow(time);
      // The music box wakes when the car comes home.
      lid += ((awake >= 0 ? 1 : .30) - lid) * (1 - Math.exp(-dt * 1.6));
      props.box.lid.rotation.z = -lid * 1.72; props.box.glow.intensity = 7 + 70 * (awake >= 0 ? Math.min(1, awake * .8) : 0);
      if (awake >= 0 && awake < LENGTH + 1) { props.box.drum.rotation.z -= dt * 6.283 / LENGTH; props.box.dancer.rotation.y += dt * 1.5; }
    },
    draw(ride, {camera, sight, size, hidden}) {
      aim.set(ride.x + sight.x * 26, 0, clamp(ride.z + sight.z * 26, -42, 42));
      pool.reflect(scene, camera, [counter, props.clear[0]!, ...hidden], size);
    },
    paint: () => tracks.paint(),
    wipe: () => tracks.wipe(),
    rehearse() {
      // One rut and one wave, so that the first real ones do not wait for the driver.
      const scout = departure(kitchen);
      scout.spring = 1;
      for (let i = 0; i < 40; i++) { step(scout, {gas: true, back: false, turn: 0, boost: false}, 1 / 120); tracks.follow(scout); }
      tracks.paint(); tracks.wipe();
      pool.ring(spill.x, spill.z, 0); pool.flow(scout, 1 / 60);
    },
  };
}
