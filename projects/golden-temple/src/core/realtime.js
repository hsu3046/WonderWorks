// Realtime policy; offline rendering never opts in. © 2026 AIB Inc. GPL-3.0-only.
export function realtimeOptions(query, mode, quality) {
  const enabled = mode === 'dev' && quality === 'preview' && query.get('opt') !== '0';
  return { enabled, sky: enabled && query.get('skycache') !== '0', lod: enabled && query.get('lod') !== '0',
    reflectionMs: enabled ? 1000/20 : 0, shadowMs: enabled ? 1000/20 : 0 };
}

// Changes to the view key invalidate immediately. Animation refreshes at a bounded rate.
export class RenderGate {
  constructor(intervalMs) { this.intervalMs=intervalMs; this.last=-Infinity; this.key=null; this.time=null; }
  // Balanced alternates the expensive passes. A changed key (cut, pan,
  // resize or camera movement) always takes precedence.
  needs(now, time, key, due = true) {
    if (this.key !== key || (due && time !== this.time && now-this.last>=this.intervalMs)) {
      this.last=now; this.time=time; this.key=key; return true;
    }
    return false;
  }
  invalidate() { this.key=null; this.last=-Infinity; }
}

// Interleaving moving shots increased tail latency. Keep normal updates
// during camera input, shot playback and full-detail inspection.
export function canInterleave(playing, adaptive, shot, viewDirty) {
  return playing && adaptive && shot === -1 && !viewDirty;
}

// The steady pond view has two auxiliary world renders. On a slow GPU keep
// the animated surface live every frame and spread the two maps across four.
// A camera change still invalidates the corresponding RenderGate immediately.
export class WorldPassBudget {
  phase = 0;
  limited = false;
  next(steady, averageMs) {
    if (!steady) {
      this.phase = 0;
      this.limited = false;
      return 'both';
    }
    if (averageMs > 65) this.limited = true;
    else if (averageMs < 45) this.limited = false;
    const phase = this.phase;
    this.phase = (phase + 1) % 4;
    if (this.limited) return phase === 0 ? 'shadow' : phase === 2 ? 'mirror' : 'reuse';
    return phase % 2 === 0 ? 'shadow' : 'mirror';
  }
}

export function postPlan(bloom, clarity) {
  return { down: bloom > 0 ? 7 : clarity !== 0 ? 4 : 0, up: bloom > 0, local: clarity !== 0 };
}

// Hysteresis and a cooldown prevent resize oscillation. Manual detail mode bypasses this.
export class ResolutionBudget {
  constructor(scale = 1) {
    this.scale = scale;
    this.average = 33;
    this.samples = 0;
    this.changedAt = 0;
    this.slowFrames = 0;
  }
  observe(ms, now) {
    if (!Number.isFinite(ms) || ms <= 0 || ms > 500) {
      this.slowFrames = 0;
      return this.scale;
    }
    this.average = this.average * .9 + ms * .1;
    this.samples++;
    // At 10 fps or below, four 45-frame steps take at least 18 seconds.
    // Require consecutive slow frames so a shader compile or a cut cannot
    // force minimum resolution. Keep normal recovery and the resize cooldown.
    this.slowFrames = ms >= 100 ? this.slowFrames + 1 : 0;
    const overloaded = this.slowFrames >= 8;
    if (now - this.changedAt < 4000 || (!overloaded && this.samples < 45)) return this.scale;
    let next = this.scale;
    if (overloaded) next = .65;
    else if (this.average > 42) next = Math.max(.65, this.scale - .1);
    else if (this.average < 25) next = Math.min(1, this.scale + .05);
    if (next !== this.scale) {
      this.scale = Math.round(next * 100) / 100;
      this.changedAt = now;
      this.samples = 0;
      this.slowFrames = 0;
    }
    return this.scale;
  }
}

// Fit the original 720p pixel budget to the live viewport, independent of capture settings.
export function previewSize(width, height, dpr) {
  const w = Math.max(1, width), h = Math.max(1, height);
  const ratio = Math.min(dpr || 1, 2, Math.sqrt(1280 * 720 / (w * h)));
  return [Math.max(1, Math.floor(w * ratio)), Math.max(1, Math.floor(h * ratio))];
}

// Changing the canvas backing store can synchronously drain queued GPU work.
// Keep it at the viewport budget. The final full-screen pass samples the
// scaled scene texture directly into this stable drawing buffer.
export function resizePreview(ctx, pipeline, width, height, scale) {
  const canvas = ctx.renderer.domElement;
  if (canvas.width !== width || canvas.height !== height) {
    ctx.renderer.setSize(width, height, false);
  }
  const w = Math.max(1, Math.round(width * scale));
  const h = Math.max(1, Math.round(height * scale));
  if (pipeline.w === w && pipeline.h === h) return false;
  pipeline.setSize(w, h);
  for (const resize of ctx.resizeTargets) resize(w, h);
  return true;
}
