// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Intervention tests. Change just one initial condition, integrate the full
// machine in isolation and check which later contacts still take place.
import assert from 'node:assert/strict';
import { simulate } from '../src/physics.ts';
import { cue } from '../src/cues.ts';
import { end } from '../src/track.ts';

const cases = [
  ['one gap', 'tile11', ['tile10', 'tile12'], ['coach', 'button']],
  ['two gaps', 'tile11+tile12', ['tile9', 'tile10'], ['tile21', 'tide']],
  ['pan held', 'pan', ['tide', 'pan'], ['honey', 'bob0']],
  ['second pendulum held', 'bob1', ['honey', 'bob0'], ['bob3', 'jade']],
  ['latch held', 'scale', ['jade', 'scale'], ['coach', 'button']],
  ['plunger blocked', 'button', ['coach', 'button'], ['button', 'anvil']],
];
for (const [title, target, before, after] of cases) {
  let high = 0;
  const contacts = await simulate(end, (t, bodies) => {
    if (t === 0)
      for (const id of target.split('+')) {
        const body = bodies.get(id);
        if (id.startsWith('tile')) body.setEnabled(false);
        else if (id === 'bob1' || id === 'scale') body.lockRotations(true, true);
        else body.lockTranslations(true, true);
      }
    high = Math.max(high, bodies.get('letter').translation().y);
  });
  const at = ([a, b]) => contacts.find(p => p.includes(a) && p.includes(b))?.[0];
  const entry = at(before),
    exit = at(after);
  assert.ok(entry > 0, title + ' did not receive its input');
  if (target === 'tile11') {
    // Centres are 6 cm apart across one missing piece. A tile is 6.1 cm high.
    assert.ok(exit > entry && high > 29);
    assert.ok(at(['tile21', 'tide']) > cue.blue + 0.05, 'The wider gap takes longer to cross');
    console.log(title, 'bridged at', entry.toFixed(4), 's, button at', exit.toFixed(4), 's, card rises');
  } else {
    assert.equal(exit, undefined, title + ' transmitted motion unexpectedly');
    assert.ok(high < 7.02, title + ' released the spring');
    console.log(title, 'input at', entry.toFixed(4), 's, no delivery');
  }
}
