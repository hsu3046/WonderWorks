# When the Maples Burn · Local realtime optimizations

Original Golden Temple © Leon Lin, MIT. See LICENSE. Original attribution and source are preserved.

Local additions and modifications © 2026 AIB Inc. (https://www.aib.vote), GPL-3.0-only; see the workspace LICENSE. Original portions remain available under MIT.

The upstream copy is recorded in ../../docs/golden-temple/source-manifest.json. That manifest intentionally describes the pristine upstream, not the modified working tree. Local backup: out/original/src (ignored, not a distribution dependency).

Default dev/preview enables realtime optimizations. `?opt=0` selects the original preview rendering policy; offline still/film/final paths retain full detail. No new dependencies.

- `core/realtime.js`: refresh policy, adaptive rendering budget.
- `core/geometry-lod.js`: bounded vertex clustering, foliage spatial cells.
- `core/atlas-cache.js`: exact procedural atlas/mip cache and fingerprinted LOD index cache.
- `core/sdf-cache.js`, `tools/bake-sdf.mjs`: lossless preview mesh cache with original generation fallback. Generated files include provenance manifest.
- `core/metrics.js`: optional `?bench=1` diagnostic; no measurements uploaded.
- Existing main, sky, post, lighting and world modules: realtime integration, ownership/cleanup and hot-loop allocation improvements.

Controls: Pause/Play, Free camera, Balanced/High detail; 1–0 selects shots, Space pauses, drag orbits. High detail fixes rendering resolution at 100%; it does not disable LOD or sky caches. Balanced adjusts the stationary camera between 65% and 100% of the preview buffer during playback. and returns to full resolution on pause. Eight consecutive 100–500 ms frame intervals trigger the existing 65% floor, subject to the four-second resize cooldown. Recovery stays gradual. Balanced alternates sun shadows and planar reflections only while playing with a stationary free camera. High detail disables this alternation. The pond overview opens in free camera mode and key 1 retains the lantern close-up. `?opt=0` is the full original comparison path.

Only viewport changes resize the canvas. Adaptive playback adjusts the internal scene and reflection targets, and the existing final pass draws to the stable canvas. LOD and indoor particle sizes follow the internal height.

The local entrance.webp is an unmodified browser capture of the opening view with controls hidden. It covers initialization until the first frame. Shared fixes guard the silk shader against undefined azimuth and preserve the cube face when returning from a nested water pass. They also apply to offline renders.

Validation and limitations: ../../docs/golden-temple/OPTIMIZATION_RESULTS.md.


Golden Temple — Original code by [@LexnLin](https://x.com/LexnLin) (Leon Lin), as identified by the project owner. Upstream: https://github.com/Leonxlnx/golden-temple. Original MIT license retained. Local realtime adaptations © 2026 AIB Inc., GNU GPL v3. Gallery poster captured from the locally rendered scene.

## Gallery orbit update

Balanced starts at 85% of a viewport-sized buffer capped at 1920 × 1080 pixels in total. The stationary architecture pass resolves 4× MSAA before reuse. Dragging caps the world pass at 530,000 pixels and playing a moving shot caps it at 620,000. The free camera returns to its adaptive budget 350 ms after input stops. Load with `?detail=high` for the 2048px map and 4x MSAA. The live detail switch changes resolution, geometry density and refresh policy without recreating the renderer. Eligible indexed meshes use the MeshoptSimplifier bundled with Three.js. A free orbit reuses the previous reflection with its stored projection between refreshes. Shot playback and paused inspection still invalidate on view changes.

In a local 1352×695 Chromium run, 36 moving frame intervals averaged 124 ms before and 60 ms after the orbit and geometry changes. This is a short local sample, not a frame rate guarantee.

## December 2026 · Interactive preview

The live viewer groups distant forest instances by direction and builds bounded meshoptimizer index variants for repeated tiles and merged surfaces. Balanced mode reduces reflection-only details and schedules shadow refreshes independently of water animation. For a stationary free camera the preview caches opaque architecture with its depth buffer. Animated geometry, post-processing and water remain live. Camera and projection changes, resizing, full-detail mode and shadow refreshes invalidate reuse. Capture paths retain the authored renderer.

Run `node scripts/measure-maples.mjs 4175` from the repository root against the built gallery. The [local audit](../../docs/FULL-AUDIT-REPORT.md) records viewport, timing method, startup cost and camera movement results.

## Preview startup

The preview computes terrain, vegetation and geometry simplification in workers when supported. Low-core machines and blocked workers retain local builders. Only fixed indoor reflections use the compressed RGBA16F maps in public/generated/probes. Each comes from the project's own hall or interior and has 384 × 512 texels. Missing maps or unsupported decompression trigger live generation. The sky and pond still use the active world.

After changing indoor lighting or architecture, rebuild the local gallery and serve it on port 4175. Run `node projects/golden-temple/tools/bake-probes.mjs /tmp/wonderworks-new-probes` from the root, using a fresh output directory. The script opens the live probe path with `?liveprobes`. Inspect both images in the scene before replacing the shipped files. Run `npm test --prefix projects/golden-temple` to check the binary layout.

## Shader preparation

- Shaders compile for the buffer the scene is drawn into, through `projects/shared/runtime/quality.ts`. Preparing them for the canvas built most of them twice.
- The baked interior light is applied before compilation, because it changes the shaders of the rooms it lights.
- `warmPreview` draws the opening view behind the loading screen, once into the moving buffer and once into the 4x buffer used while the camera rests. A shader finishes compiling at its first draw into each kind of buffer, so the first visit used to freeze for 47 seconds before the first picture and 11 seconds after it.
- `Pipeline.drawBase` was split out of `drawWorld` for this. What it draws is unchanged.

## Sound

`src/sound.ts` adds pines, pond water, crickets, wind bells and a distant temple bell to the live viewer through `projects/shared/runtime/sound.ts`. The wind bells are two recordings, a small one for the upper eaves and a larger one for the lower eaves ([sources](../gallery/SOURCE_NOTICE.md#music-and-sound)). Everything else is made in code. Bells hang where the pagoda and hall eaves are, and the camera's position sets how near they sound. The hall dulls everything outside. Sound is off until its button is pressed. Capture paths are unchanged.
