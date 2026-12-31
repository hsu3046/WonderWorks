// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// A mixer that plays nothing. It keeps the last value of each layer and every hit.
// Recordings never load, unless the test asks for them with `recorded`.
import assert from 'node:assert/strict';

export function listen(compose, {recorded = false} = {}) {
  const layers = [], loops = [], hits = [];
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
  const loop = (url, seconds) => {
    assert.ok(seconds > 0, `Loop of ${seconds} seconds`);
    const made = Object.assign(layer({hz: 15000}), {url, ready: recorded, rate: 1,
      speed(v) { assert.ok(v >= .5 && v <= 2, `Loop speed ${v}`); this.rate = v; }});
    loops.push(made);
    return made;
  };
  const takes = (...urls) => take => {
    assert.ok(urls.length > 0 && take.level >= 0 && take.level <= 1 && !(take.delay < 0), 'Take out of range');
    if (recorded) hits.push({kind: 'take', url: urls[0], ...take});
    return recorded;
  };
  const tracks = [];
  const track = url => {
    const made = {url, loudness: 0, hz: 20000, changes: [],
      play(part, change = {}) {
        const [from, to] = part.loop;
        assert.ok(part.from >= 0 && from >= 0 && to > from, `Track part ${JSON.stringify(part)}`);
        if (part !== this.part) this.changes.push({part, ...change});
        this.part = part;
      },
      level(v) { assert.ok(v >= 0 && v <= 1, `Track level ${v}`); this.loudness = v; },
      tone(v) { assert.ok(v > 20 && v <= 20000, `Track tone ${v}`); this.hz = v; }};
    tracks.push(made);
    return made;
  };
  const playlist = urls => {
    const speaker = track(urls);
    speaker.play = () => { if (!speaker.changes.length) speaker.changes.push({urls}); };
    return speaker;
  };
  const score = compose({noise: layer, drone: layer, track, playlist, loop, takes, strike: hit('strike'), burst: hit('burst'), muffle() {}});
  let before;
  return {layers, tracks, loops,
    /** Play one frame and return the hits it asked for. */
    play(now, seconds = 1 / 60) { hits.length = 0; score(now, before ?? now, before ? seconds : 0); before = now; return [...hits]; }};
}
