// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Observe the real Web Audio graph without changing its output or needing
// permission to record system audio. The browser itself stays muted.
import { withChrome, wait } from './browser.mjs';
import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
await withChrome(async tab => {
  const { page, open, dir, snap } = await tab({ width: 1120, height: 690, motion: 'reduce' });
  await page.evaluateOnNewDocument(() => {
    const connections = new WeakMap(),
      voices = [];
    const { connect } = AudioNode.prototype;
    AudioNode.prototype.connect = function (node, ...args) {
      connections.set(this, node);
      return connect.call(this, node, ...args);
    };
    const { start, stop } = AudioBufferSourceNode.prototype;
    const played = new WeakMap();
    AudioBufferSourceNode.prototype.start = function (when = 0, offset = 0, ...args) {
      if (this.buffer && this.buffer.duration > 45) {
        const src = this,
          pre = connections.get(src),
          mix = connections.get(pre),
          fader = connections.get(mix);
        const entry = { when, offset, rate: src.playbackRate.value, src, fader, stop: Infinity };
        played.set(src, entry);
        voices.push(entry);
      }
      return start.call(this, when, offset, ...args);
    };
    AudioBufferSourceNode.prototype.stop = function (when = 0) {
      const entry = played.get(this);
      if (entry) entry.stop = when;
      return stop.call(this, when);
    };
    const buffers = new Set();
    const orig = BaseAudioContext.prototype.decodeAudioData;
    BaseAudioContext.prototype.decodeAudioData = async function (...args) {
      const value = await orig.apply(this, args);
      buffers.add(value);
      return value;
    };
    window.audioTest = () => {
      const active = voices.filter(
        v =>
          v.when <= v.src.context.currentTime &&
          v.stop > v.src.context.currentTime &&
          v.src.context.state === 'running',
      );
      const v = active.at(-1);
      const p = document.getElementById('progress');
      const enabled = id => document.getElementById(id).getAttribute('aria-pressed') === 'true';
      return {
        t: p.valueAsNumber / 1000,
        seconds: +p.max / 1000,
        decoded: buffers.size,
        scheduled: voices.length,
        playing: active.length,
        enabled: enabled('sound'),
        music: enabled('music'),
        toggle: !document.getElementById('music').hidden,
        position: v ? v.offset + (v.src.context.currentTime - v.when) * v.rate : null,
        musicGain: v ? v.fader.gain.value : null,
      };
    };
  });
  await open();
  const read = () => page.evaluate(() => window.audioTest());
  const reports = [];
  const record = async (name, expected, enabled = true) => {
    await wait(220);
    const snapshot = await read();
    reports.push({ name, ...snapshot });
    assert.equal(snapshot.enabled, enabled, name);
    assert.equal(snapshot.toggle, enabled, name);
    assert.equal(snapshot.playing, expected, name + ' ' + JSON.stringify(snapshot));
    if (expected && snapshot.seconds === 46)
      assert.ok(Math.abs(snapshot.position - snapshot.t) < 0.15, 'Audio clock ' + JSON.stringify(snapshot));
    return snapshot;
  };
  const seek = t =>
    page.$eval(
      '#progress',
      (bar, t) => {
        bar.valueAsNumber = Math.round(t * 1000);
        bar.dispatchEvent(new Event('input'));
      },
      t,
    );
  assert.equal((await record('silent launch', 0, false)).decoded, 0);
  await page.click('#sound');
  await page.waitForFunction(() => window.audioTest().decoded === 6, { timeout: 30000 });
  await record('enabled during still', 0);
  await page.click('#play');
  const start = await record('start', 1);
  assert.ok(start.musicGain > 0.99);
  await snap('mix');
  await page.mouse.move(560, 340);
  await page.mouse.down();
  await page.mouse.move(685, 395, { steps: 12 });
  await record('orbit while pressed', 1);
  await page.mouse.up();
  // Suppress a few display refreshes during the gesture while real Web
  // Audio continues. Releasing a late frame must not re-cue the music.
  await page.evaluate(() => {
    const original = window.requestAnimationFrame;
    const until = performance.now() + 210;
    window.requestAnimationFrame = callback =>
      original.call(window, function delayed(now) {
        if (now < until) return original.call(window, delayed);
        window.requestAnimationFrame = original;
        callback(now);
      });
  });
  await page.mouse.wheel({ deltaY: -90 });
  await page.keyboard.press('KeyO');
  await page.keyboard.press('KeyF');
  await page.evaluate(
    () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
  );
  const after = await record('zoom, desk and follow', 1);
  assert.ok(
    after.t > start.t && after.scheduled === start.scheduled,
    'Camera movement restarted the score ' + JSON.stringify({ start, after }),
  );
  await page.keyboard.press('KeyB');
  const silent = await record('effects only', 1);
  assert.ok(!silent.music && silent.musicGain < 0.01);
  await page.click('#music');
  assert.ok((await record('restore', 1)).musicGain > 0.99);
  await page.click('#play');
  await record('pause', 0);
  await seek(21.96);
  await page.click('#play');
  await record('seek to cradle', 1);
  await page.click('#guide');
  await record('dialog', 0);
  await page.click('#close');
  await record('resume', 1);
  for (const d of [24, 48, 96, 240, 46]) {
    await page.click('#speed');
    const s = await record('duration ' + d, 1);
    assert.equal(s.seconds, d);
  }
  await page.click('#sound');
  await record('master off', 0, false);
  await page.keyboard.press('KeyM');
  await record('master on', 1);
  await page.click('#loop');
  await seek(45.9);
  if ((await page.$eval('#interface', el => el.dataset.playing)) !== 'true') await page.click('#play');
  await page.waitForFunction(() => window.audioTest().t < 1.5);
  const looped = await record('loop', 1);
  assert.equal(looped.decoded, 6);
  await page.click('#play');
  for (const width of [320, 360, 390, 428, 768]) {
    await page.setViewport({ width, height: 744, deviceScaleFactor: 1 });
    await wait(125);
    const ok = await page.evaluate(() => {
      const list = [...document.querySelectorAll('header .mark,header button')].map(b => b.getBoundingClientRect());
      return list.every(
        (b, i) => b.width > 0 && b.left >= 0 && b.right <= innerWidth && (!i || b.left >= list[i - 1].right - 0.1),
      );
    });
    assert.ok(ok, 'Sound button layout ' + width);
    if (width === 390) await snap('mix-small');
  }
  await writeFile(dir + '/sound.json', JSON.stringify(reports, null, 2) + '\n');
  console.log(reports.length, 'states checked, 6 clips, 5 speeds, 5 header widths');
});
