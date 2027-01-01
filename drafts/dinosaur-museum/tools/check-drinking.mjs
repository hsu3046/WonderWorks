// SPDX-License-Identifier: GPL-3.0-only
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { model } from './load-test.mjs';
import { members } from '../src/families.ts';
import { fitAnimal } from '../src/fitted.ts';
import { drinking } from '../src/drink.ts';
import { walker, footprint } from '../src/gait.ts';
import { habitats, wildSpecimen } from '../src/habitat.ts';
import { bank, surface } from '../src/river.ts';
import { specimens } from '../src/specimens.ts';

const noop = () => {},
  effects = { land: noop, shadow: noop };
for (const id of ['brachio', 'diplo']) {
  const s = wildSpecimen(specimens.find((a) => a.id === id));
  for (const folder of ['', 'fast/']) {
    const rig = await model(id);
    const walk = walker(rig, s, footprint(s), effects, noop, members(s, true)[0], true, habitats[id].slice(1));
    const { coat } = fitAnimal(rig, await model(folder + id + '-life'), id);
    const neck = [0, 1, 2, 3].map((i) => rig.getObjectByName('neck' + i)),
      head = rig.getObjectByName('head');
    const waves = [];
    const drink = drinking(id, neck, head, (x, z, t) => waves.push({ x, z, t }));
    const vertices = coat.geometry.attributes.position;
    const front = [];
    for (let i = 0; i < vertices.count; i++) if (vertices.getZ(i) > 12.55) front.push(i);
    const p = new Vector3();
    const foot = ['backL', 'backR', 'frontL', 'frontR'].map((k) => rig.getObjectByName(k + 'FootPivot'));
    let base,
      low = Infinity,
      swallow = -Infinity;
    const depth = id === 'brachio' ? [0.125, 0.17] : [0.06, 0.1];
    const submerged = [0, 0];
    let contact = 0,
      seen = 0,
      stops = 0;
    // Exercise the first visit in detail, then subsequent laps to catch
    // movement of the nearest planted stride relative to the river bank.
    for (let i = 0; i < 900 * 12; i++) {
      const t = i / 12;
      const frame = walk(t, 1, t);
      if (frame.sip === undefined) {
        drink(undefined, t);
        if (base) {
          assert.equal(waves.length, 2, id + ' must touch the water twice');
          assert(contact / 12 > 5.5 && contact / 12 < 6.5, id + ' water contact duration ' + contact / 12);
          for (const seconds of submerged) assert(seconds > 1.95, id + ' insufficient immersion ' + seconds);
          submerged.fill(0);
          contact = 0;
          waves.length = 0;
          assert(swallow > 0.1, id + ' failed to raise snout between sips');
          swallow = -Infinity;
          base = null;
        }
        continue;
      }
      assert.equal(frame.idle, 1);
      for (const bone of [...neck, head]) bone.rotation.set(0, 0, 0);
      drink(frame.sip, t);
      rig.updateMatrixWorld(true);
      if (!base) {
        stops++;
        base = foot.map((b) => b.getWorldPosition(new Vector3()));
        for (const v of base) assert(bank(v.x, v.z) > 0.25, 'foot in water');
      }
      foot.forEach((b, j) => assert(b.getWorldPosition(p).distanceTo(base[j]) < 0.001, 'foot drift'));
      const tip = new Vector3(0, Infinity, 0);
      for (const k of front) {
        coat.getVertexPosition(k, p).applyMatrix4(coat.matrixWorld);
        if (p.y < tip.y) tip.copy(p);
      }
      low = Math.min(low, tip.y);
      if (Math.abs(frame.sip) < 0.3) swallow = Math.max(swallow, tip.y);
      if (surface - tip.y >= depth[0]) submerged[frame.sip < 0 ? 0 : 1] += 1 / 12;
      if (tip.y < surface) {
        assert(bank(tip.x, tip.z) < -0.55, id + ' muzzle on dry land at ' + t);
        seen++;
        contact++;
      }
      const wave = waves.at(-1);
      if (wave?.t === t) {
        assert(Math.abs(tip.y - surface) < 0.05, id + ' mistimed ripple');
        assert(Math.hypot(tip.x - wave.x, tip.z - wave.z) < 0.15, id + ' misplaced ripple');
      }
    }
    assert(stops >= 4 && seen > stops * 10 && low > surface - depth[1] && low < surface - depth[0]);
    console.log(
      id,
      folder || 'full',
      stops,
      'visits, maximum contact depth (cm)',
      Math.round((surface - low) * 100),
    );
  }
}
