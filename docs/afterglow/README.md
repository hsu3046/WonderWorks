# Afterglow · Study 28

The original [reference by Dominik Kundel](https://x.com/dkundel/status/2131537806073684464/video/1?t=14) is a continuous 40-second drive. The 14-second view informed the framing of the left windshield pillar, the reflection across the lake and the rising wooded bank on the right. The route and scenery are procedural. The web player renders the drive live. The native offline render stays local.

## Driving the lake circuit

The default browser scene begins at the lighthouse. Drive with the arrows or WASD, or choose Cruise to tour the lake hands-free. Use C for cruise, H for steering assistance, G for the route map and R to restore the right lane and forward view. Space pauses both the car and the soundtrack. On touch screens, use the steering buttons on the left and the brake and accelerator on the right. The old 40-second scene remains available from the opening screen or with `?film`.

The circuit is an original fictional landscape. All measurements describe the model. The 34 stakes in `src/live/lake.ts` define a periodic cubic B-spline. The horizontal arc length is 3,073 m, the elevation varies by about 32 m and the steepest grade is 6.4%. Distances in the physics model, location labels, road mesh and map share one origin. The car starts 56 m before the coordinate wrap so the first bend looks over the lighthouse. Use `?at=171` to start near the arch bridge, `?at=1164` at the lookout, `?at=1515` under the shelter and `?at=2380` beside the wharf. Add `&paused` to expose the controls.

- `motor.ts` integrates speed, position across the road and relative heading in steps of at most 1/120 s. Rolling and aerodynamic resistance, pedals and grade determine speed. A bicycle model converts front tyre angle to heading change. Steering assistance eases toward the right lane on release. With assistance off, the shoulder still guides the car clear of the rails. Cruise samples the next 52 m and slows before tighter curves. Either pedal overrides it.
- `cockpit.ts` positions the driver's eye and mirror in the same moving frame. Front wheel angle drives the steering wheel. Pedal load, speed, braking and lateral acceleration affect the dials and suspension. Reduced motion attenuates body movement. The ambient clock runs at rest so a parked driver can watch the water.
- `scenery.ts` builds the 132 m bridge, timber lookout, hillside gallery, wharf, lighthouse, fences and chevrons. `forest.ts` keeps one set of instances ordered by road distance. At the wrap the GPU submits ranges from both ends of this buffer. The view, map and rear camera stay in continuous world coordinates.
- `drive.wgsl` uses a full-circle mountain panorama for the circuit. Shadows remain fixed to the landscape as the car changes direction. Screen-space water reflections fall back to the sky beyond the view. The sun defaults to a fixed 7.6° above the horizon. Use `?sun=4` to change it.
- `sound.ts` retains the score's tempo. A continuous recording tracks speed and pedal load through smoothed gain and pitch changes. It falls silent at rest and gains presence under the shelter. The 40 s audio loops run independently of road position.

Run `npm test --prefix projects/afterglow` for the continuous driving and original scene tests. For a visual check, drive across the origin, brake and pull away, turn the wheel, open the route map, then let cruise carry the car past all eight locations. Check both the road and mirror on returning to the lighthouse.

## Original offline renderer

The native renderer lives in `projects/afterglow/renderer` and uses C++17, Apple SIMD and an Objective-C++ Metal host. There is no external scene engine.

1. `world.hpp` builds terrain, a two-lane road, rail segments, split branches, needle and leaf masks, rocks, grass and fallen leaves from seeded distributions. A 10 m slab index bounds draw submission.
2. `render.mm` advances 15.6 metres per second along the longitudinal axis, with the eye 1.38 m above the road. Look-ahead follows the bends. A second camera renders the view behind the vehicle for the side mirror.
3. `light.metal` traces a distant mountain heightfield and sky into a shared angular texture. Geometry is rasterized into a 16,384 × 4,096 directional shadow atlas and an HDR scene buffer. The lake samples the distant field through rippled normals. The road uses a variable wetness map and a microfacet specular term.
4. The air pass samples the light volume along the view ray. The lens pass integrates veiling light, a horizontal streak, ghosts, windshield dust and subtle lateral colour separation. The solar disc is sampled over the shutter so that occluders attenuate the flare. The driver’s view includes shaded screen-space instruments, wheel, pillar and cowl.
5. The renderer averages 32 spatial and shutter samples per frame. FFmpeg encodes a local 3840 × 1608 H.264 master and a 1920 × 804 web copy, both at 24 fps. The rear view is drawn once per frame. Distant mountains have rotational parallax only. Lake reflections approximate the environment and omit nearby objects.

## Original 40-second WebGPU scene

The browser generates the world with TypeScript and renders it with WebGPU. A 546 KiB binary contains two needle and leaf coverage masks plus tree roots and signed heights. Regenerate it with `make public/valley.bin` on macOS. The sign selects the tree species. Tree crowns, undergrowth and rocks use their own seeded distributions. The original scene keeps a shared clock for motion and sound.

Live closes the 624 m drive with a 120 m curve matched in position, direction and curvature. The last section blends into the first height profile and carries the same tree offsets. Copies of the surrounding instances extend across both ends for the forward and mirror views. The renderer shifts the preceding camera back by one lap at the wrap so temporal antialiasing and shutter blur continue. The road, lake, wheel and shadow lookups all repeat with this route.

The WGSL compute pass builds mountain normals once per session. Snow, layered forest silhouettes and mist share a panorama with the lake reflections. The sky texture and directional shadow atlas refresh each time the moving sun crosses a 0.04° step, about ten times a second during playback. Shading, the visible sun and temporal history continue between those steps. During playback the renderer projects nearby tree crowns along the sun's azimuth to vary direct light, scattering and reflections smoothly through each clearing. The sun query parameter sets the elevation independently.

The twelve tree variants keep the same trunks and outer foliage as the car approaches. Secondary leaf clusters widen gradually from 96 to 48 m ahead of the car (66 to 33 m on coarse pointers). Fine twigs follow at half those distances. The smallest needle and leaf masks stay at 8 × 8 texels so filtering preserves coverage. Both cameras test the full spread of each crown against the sides of the view before skipping an offscreen tree. The shadow atlas uses the complete trees.

A seamless, mipmapped texture encodes small surface normals, gravel and fractures. The road samples it along the lane and in world space for worn paint, tyre paths and damp asphalt. Boulders use triplanar mapping for mineral layers and moss. The HDR pass records distance for fog, temporal reprojection, disocclusion checks and motion blur.

The final lens pass adds flare, cabin reflections, the rear camera in the left mirror and colour grading. The steering wheel turns with the signed road curvature four metres ahead, using a 2.78 m wheelbase and a 16.4 to 1 steering ratio. Steering and canopy lighting derive from route position so seeking reproduces the same view. Open `?t=25.25&sun=2&paused` for the right bend or `?t=31&paused` for the left bend.

Live projects the scene to the viewport. The window seal partly covers the lower edge of the side mirror. The mirror, rear view, door trim and A-pillar share an anchor 1.5% of the viewport width beyond the left edge. The wheel's horizontal scale is 1.25 with its upper edge fixed to preserve the view of the road. The camera follows small road undulations and damped front and rear axle impacts. The tachometer and speedometer follow the road gradient and upcoming curvature. Each needle has a slight tremor at its own frequency. Both respond to vertical suspension motion and stop when the drive pauses.

The [WNYC driver’s view](https://www.wnyc.org/story/left-turns/) and [Jeff Parsons’ A-pillar photograph](https://wjbq.com/a-sun-journal-writer-finds-an-expert-to-get-to-the-bottom-of-the-auburn-walmart-poles/) informed the side window geometry. The seal turns down beside the mirror. The opposite edge continues to the cowl. A triangular trim panel joins the two, with a broad mirror support outside the glass. The proportions are a visual fit to these views.

Desktop rendering targets 60 frames per second with a 1920 pixel long edge and a 1920 × 1080 pixel budget. Coarse-pointer devices target 30 with a 1280 pixel long edge and a 1280 × 720 pixel budget, fewer air samples and a smaller shadow atlas. The resolution adapts to sustained load. Paused frames settle for eight samples, then stop. Live requires a secure context and a hardware WebGPU adapter. The player reports missing WebGPU support or device loss without switching to video.

## Original soundtrack

The drive uses two 40-second stereo loops. The Higgsfield instrumental uses a 7.6-second crossfade from the final strings into the piano. The driving sound adapts [gecop's CC0 in-car recording](https://freesound.org/people/gecop/sounds/521766/) with an eight-second overlap at a separate point in the loop. The front and rear contacts modulate the recorded bass. The music retains its tempo while road audio follows drive speed. Both pause when the tab is hidden.

On entry the renderer settles on a still frame. A click, tap or Space resumes the audio context and waits for both decoded tracks before advancing the drive. The speaker can be muted before starting. The `?film&paused` option opens the original transport controls directly.

## Gallery

The web player uses the project TypeScript and Vite toolchain. `npm run build` from the repository root consumes the rendered assets without running Metal. The gallery links to the project on GitHub. Use the repository root for builds that include the shared slider CSS. The local master and binary under `out/` stay outside Git.

The gallery card uses a separate short preview. Offline recordings and their poster stay under `projects/afterglow/out/`.

© 2026 [AIB Inc.](https://www.aib.vote) · GNU GPL v3
