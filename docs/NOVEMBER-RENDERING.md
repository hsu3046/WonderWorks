# Rendering notes for the November collection and Golden Temple

The comparison point is `c9caedb`. Each study keeps its own simulation, frame budget and input handling. All measurements below came from a local checkout.

| Work | Visible change | Work removed or deferred |
| --- | --- | --- |
| The Abduction | Rain-dark asphalt picks up more sky at grazing angles. | The enamel generator shares a lookup table for edge wear and writes pixels directly. Bloom stays at half the scene dimensions after a resize. The ground reflection shares the scene’s world matrices. |
| Last Train | Ripples distort the reflection radially around each raindrop. | A scene traversal serves all mirrors for each sampled pose, including the incoming loop frame. Distant outlets skip the damped sine calculation beyond eight scene units. |
| WHITEOUT | Snowflakes have soft edges and move laterally at different phases in the gusts. | The vertex shader wraps three fixed layers of 1,875 flakes in total. Only the centre, drift and opacity change on each frame. Camera framing uses the existing orthographic bounds. |
| Seaside Skate | Choppy water softens the reflection while low viewing angles preserve detail along the shore. | Only a newly laid skid segment uploads its positions. The colour upload covers changed alpha values, skipping stable frames. The regression test checks these ranges and the fade. |
| Cocoon | Lit silk catches a fine highlight along the rim. | The macro lens uses four neighbouring samples for small blur radii and retains the full 16-sample spiral for broad defocus. |
| CD Collection | The case picks up a softer clearcoat highlight and the disc shows a brighter iridescent edge. | Cases share the same ring, groove, pin and disc geometry. Album printing and hinged lids remain independent. |
| Pendulum | Stained panes have more surface variation. The lead strips stand slightly proud of the glass. | Default sunlight loads without the live radiosity solver. Subdivision retains transformed vertices between rounds and reuses face storage. Both pendulums reuse their wire vectors. |
| Quarantine | Worn plaster is rougher and retains more detail when viewed down the hall. | Repeated opaque boxes are instanced for the main and reflected views. The original surface meshes retain their world transforms for picking. Painted panels stay separate. |
| Membrane | The organelles drift at different speeds inside the moving boundary. | Each organelle retains its radial coordinate and node. The spring solver calculates its damping factor once per tick. Only a zoom change requires a second projection update after resize. |
| Tension | Dew beads refract the background at an air-to-water ratio of 0.751. | Each bead now takes four floats for position and radius instead of a 16-float matrix. The camera projection only changes with framing. |
| Golden Temple | Pond ripples stay well-defined behind the crest, including on drivers that reject negative bases in GLSL `pow`. | Rings outside their three-metre support skip the wave math. The main and mirrored view each reuse the world scale for the bounding sphere and projected LOD error. |

## Local measurements

In a GPU-enabled Chrome session at 1050 × 700, a WebGL2 probe counted draw calls and bytes passed to `bufferSubData` over 1.25 seconds, starting 350 ms after each scene signalled readiness. The sampler included indexed and instanced draws. It did not measure texture traffic, GPU time, WebGPU submissions or mobile power.

| Scene and state | Before | After |
| --- | ---: | ---: |
| Quarantine, idle corridor, draws per rendered frame | 186 | 59 |
| Tension, Dawn web before input, streamed bytes per frame | 181,968 | 81,168 |
| WHITEOUT, waiting to drive, streamed bytes per frame | 22,500 | 0 |

For Pendulum, a separate 1920 × 1080 WebGPU run timed navigation to the hidden loading indicator. The baseline took 3.27 s. Two subsequent runs took 2.70 s and 2.67 s with precomputed lighting. The cached record count remained 1,235,998 with key 3936493015. A sun azimuth change to 205° completed a fresh bake. With the lighting file deliberately blocked, a fresh session completed the live fallback in about 24.5 s. Download time for the pinned modules and other GPU workloads can substantially change these times. These small samples do not establish production Core Web Vitals or frame-rate guarantees.

## Golden Temple under sustained load

The steady free camera in Balanced mode used to submit either the whole shadow scene or a mirrored pond scene every frame. When the moving average exceeds 65 ms, the new scheduler updates each map once per four frames. Animated water and the main view still draw every frame. Below 45 ms it returns to alternating the two passes. Camera input, shot playback and High detail bypass this limit. The tradeoff is slower updates to reflected foliage and moving shadows in a stationary view.

On the same M1 Pro, a 1200 × 800 Chrome window used a 1175 × 783 backing buffer. After waiting 6.5 seconds for the adaptive budget to settle, two 6.5-second samples compared the original and new scheduling policies. The median frame interval changed from 118 to 92 ms, the 95th percentile from 143 to 121 ms and estimated WebGL draws per sampled frame from 688 to 517. These are individual local samples. The first world build still took about 22 seconds in a separate run and the scene remains demanding.

## Seaside Skate mirrored sea and contact shade

The sea now mirrors the piers, the ring and the skater. Contact shade darkens the feet of the rails, folds of cloth and the ground under the board. Both work on WebGPU and WebGL2. The mirrored view and the main view share one shadow map per frame.

On an M1 Pro in Chrome, a scripted ride at 1280 × 800 and a device pixel ratio of 2 drew batches of 12 frames and waited for the GPU after each batch. The median rose from about 2.2 ms to 3.1 ms per frame over four runs of each version. A slow device drops the shade first and the mirrored view second. No phone was measured.

## Verification

From the repository root, run the study checks with existing project dependencies.

```sh
npm run check --prefix projects/november
node --test projects/november/*/*.test.mjs
npm test --prefix projects/golden-temple
```

The TypeScript check passed, as did 43 November tests and 17 Golden Temple tests. The ten November scenes opened locally in Chrome. Paused frame checks included The Abduction at 43, 60 and 68 seconds, Last Train at 21, 47 and 52.15 seconds, and Cocoon at 13, 17 and 20 seconds.

For future changes, keep the world root of the two films at identity and update world matrices after sampling the camera and animation. Check both sides of the Last Train dissolve. For Pendulum, verify the default cache and a live lighting change independently. Changes to baked geometry or irradiance require refreshing the fixture as described in [the Pendulum source notice](../projects/november/pendulum/SOURCE_NOTICE.md).
