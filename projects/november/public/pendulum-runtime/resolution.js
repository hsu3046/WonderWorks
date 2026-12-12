// Wonderworks integration © 2026 AIB Inc. — GPL-3.0-only
// Limit total work on large displays as well as the scale on narrow ones.
// The HTML controls are independent of the WebGPU drawing buffer.
export function renderRatio(width, height, dpr, limit, mode, baking, scale) {
  const native = Math.min(dpr, limit);
  if (mode === 'native') return native;
  const fast = mode === 'fast';
  const pixels = fast ? 900000 : baking ? 960000 : 1750000;
  const ratio = Math.min(native, fast ? 1 : 2, Math.sqrt(pixels / (width * height)));
  return ratio * scale;
}

// Ignore individual compilation stalls. Back off within a second under
// sustained load, then require several seconds of headroom before going up.
export function resolutionController() {
  let scale = 1, elapsed = 0, count = 0, stable = 0, warmup = 8;
  function reset(restart = false) {
    if (restart) scale = 1;
    elapsed = count = stable = 0;
    warmup = 8;
  }
  function sample(ms) {
    if (warmup > 0) { warmup--; return false; }
    if (ms <= 0 || !Number.isFinite(ms)) return false;
    elapsed += Math.min(100, ms);
    count++;
    if (elapsed < 650 || count < 8) return false;
    const mean = elapsed / count;
    stable = mean < 17.5 ? stable + elapsed : 0;
    elapsed = count = 0;
    const next = mean > 22 ? Math.max(.55, scale - (mean > 32 ? .2 : .1))
      : stable > 5000 ? Math.min(1, scale + .05) : scale;
    if (next === scale) return false;
    scale = next;
    reset();
    return true;
  }
  return { get scale() { return scale; }, reset, sample };
}
