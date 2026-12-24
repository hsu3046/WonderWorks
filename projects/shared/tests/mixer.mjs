// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// A mixer that plays nothing. It keeps the last value of each layer and every hit.
import assert from 'node:assert/strict';

export function listen(compose) {
  const layers = [], hits = [];
  const layer = options => {
    const made = {options, loudness: 0, hz: options.hz, side: 0,
      level(v) { assert.ok(Number.isFinite(v) && v >= 0 && v <= 1, `Layer level ${v}`); this.loudness = v; },
      tone(v) { assert.ok(v > 20 && v < 16000, `Layer tone ${v}`); this.hz = v; },
      pan(v) { assert.ok(Math.abs(v) <= 1, `Layer pan ${v}`); this.side = v; }};
    layers.push(made);
    return made;
  };
  const hit = kind => options => {
    for (const key of ['level', 'length', 'hz']) assert.ok(options[key] > 0 && Number.isFinite(options[key]), `Hit ${key} ${options[key]}`);
    assert.ok(options.level <= 1 && !(options.delay < 0) && !(options.to <= 0), 'Hit out of range');
    hits.push({kind, ...options});
  };
  const score = compose({noise: layer, drone: layer, strike: hit('strike'), burst: hit('burst'), muffle() {}});
  let before;
  return {layers,
    /** Play one frame and return the hits it asked for. */
    play(now, seconds = 1 / 60) { hits.length = 0; score(now, before ?? now, before ? seconds : 0); before = now; return [...hits]; }};
}
