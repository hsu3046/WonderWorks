# Afterglow · Study 28

The original [reference by Dominik Kundel](https://x.com/dkundel/status/2131537806073684464/video/1?t=14) is a continuous 40-second drive. The 14-second view informed the framing of the left windshield pillar, the reflection across the lake and the rising wooded bank on the right. The route and scenery are procedural. The web player renders the drive live. The native offline render stays local.

## Driving the lake circuit

The drive begins at the lighthouse. Hold Space, W or ↑ to accelerate and S or ↓ to brake. Steer with A and D or the left and right arrows. Use C or the Cruise button for automatic driving, G for the route map and R to restore the right lane and forward view. P or a tap on the windshield pauses and resumes the scene. On touch screens, use the steering buttons on the left and the pedals on the right.

The circuit is an original fictional landscape. All measurements describe the model. The 34 stakes in `src/live/lake.ts` define a periodic cubic B-spline. The horizontal arc length is 3,073 m, the elevation varies by about 32 m and the steepest grade is 6.4%. Distances in the physics model, location labels, road mesh and map share one origin. The car starts 56 m before the coordinate wrap so the first bend looks over the lighthouse. Use `?at=171` to start near the arch bridge, `?at=1164` at the lookout, `?at=1515` under the shelter and `?at=2380` beside the wharf. Add `&paused` to expose the controls.

- `motor.ts` integrates speed, position across the road and relative heading in steps of at most 1/120 s. Rolling and aerodynamic resistance, pedals and grade determine speed. A bicycle model converts front tyre angle to heading change. Manual steering returns to straight ahead without following the lane. The vehicle tops out at 99 km/h. Cruise samples the next 52 m and slows before tighter curves. Steering or using either pedal cancels cruise.
- `dials.ts` draws the gauge faces and digit atlas once. The left dial follows engine speed with an 820 RPM idle and five automatic gears. The right shows vehicle speed. Each pointer shares its input with the corresponding digital readout.
- `cockpit.ts` positions the driver's eye and mirror in the same moving frame. Front wheel angle drives the steering wheel. Pedal load, speed, braking and lateral acceleration affect the dials and suspension. Reduced motion attenuates body movement. The ambient clock runs at rest so a parked driver can watch the water.
- `scenery.ts` builds the 132 m bridge, timber lookout, hillside gallery, wharf, lighthouse, fences and chevrons. `forest.ts` keeps one set of instances ordered by road distance. At the wrap the GPU submits ranges from both ends of this buffer. The view, map and rear camera stay in continuous world coordinates.
- `drive.wgsl` uses a full-circle mountain panorama for the circuit. Shadows remain fixed to the landscape as the car changes direction. Screen-space water reflections fall back to the sky beyond the view. The sun defaults to a fixed 7.6° above the horizon. Use `?sun=4` to change it. On the bridge, the sky sets the lens glow independently of passing cables. An analytic haze integral keeps cable shadows on the deck. Reduced camera jitter and a four-tap filter smooth fine edges before drawing the dashboard.
- `sound.ts` retains the score's tempo. A continuous recording tracks speed and pedal load through smoothed gain and pitch changes. It falls silent at rest and gains presence under the shelter. The 40 s audio loops run independently of road position.

Run `npm test --prefix projects/afterglow` for the continuous driving and original scene tests. For a visual check, drive across the origin, brake and pull away, turn the wheel, open the route map, then let cruise carry the car past all eight locations. Check both the road and mirror on returning to the lighthouse.

## Original offline renderer

The native renderer lives in `projects/afterglow/renderer` and uses C++17, Apple SIMD and an Objective-C++ Metal host. There is no external scene engine.

1. `world.hpp` builds terrain, a two-lane road, rail segments, split branches, needle and leaf masks, rocks, grass and fallen leaves from seeded distributions. A 10 m slab index bounds draw submission.
2. `render.mm` advances 15.6 metres per second along the longitudinal axis, with the eye 1.38 m above the road. Look-ahead follows the bends. A second camera renders the view behind the vehicle for the side mirror.
3. `light.metal` traces a distant mountain heightfield and sky into a shared angular texture. Geometry is rasterized into a 16,384 × 4,096 directional shadow atlas and an HDR scene buffer. The lake samples the distant field through rippled normals. The road uses a variable wetness map and a microfacet specular term.
4. The air pass samples the light volume along the view ray. The lens pass integrates veiling light, a horizontal streak, ghosts, windshield dust and subtle lateral colour separation. The solar disc is sampled over the shutter so that occluders attenuate the flare. The driver’s view includes shaded screen-space instruments, wheel, pillar and cowl.
5. The renderer averages 32 spatial and shutter samples per frame. FFmpeg encodes a local 3840 × 1608 H.264 master and a 1920 × 804 web copy, both at 24 fps. The rear view is drawn once per frame. Distant mountains have rotational parallax only. Lake reflections approximate the environment and omit nearby objects.

## WebGPU rendering

The browser generates the world with TypeScript and renders it with WebGPU. A 546 KiB binary contains two needle and leaf coverage masks plus tree roots and signed heights. Regenerate it with `make public/valley.bin` on macOS. The sign selects the tree species. Tree crowns, undergrowth and rocks use their own seeded distributions.

The WGSL compute pass builds mountain normals once per session. Snow, layered forest silhouettes and mist share a panorama with the lake reflections. The sky texture and directional shadow atlas refresh when the sun angle changes.

The map icon between sound and full screen toggles a transparent route outline with a heading arrow in the upper right. The map stays visible when the toolbar fades. Press G to toggle it from the keyboard.

The cabin shader draws the outboard vent and twin center vents behind the steering wheel. The door handle, seam and speaker grille follow the side window sill. Metal highlights sample the sunset and reflected scene, and fine perforations soften at lower resolutions. Stitching stops at the wheel's metal marker. Parked wipers follow the curve of the windshield. The radio faceplate shares the dial texture atlas and sits beside a recessed storage pocket. The radio, wipers and storage are visual details.

The twelve tree variants keep the same trunks and outer foliage as the car approaches. Secondary leaf clusters widen gradually from 96 to 48 m ahead of the car (66 to 33 m on coarse pointers). Fine twigs follow at half those distances. The smallest needle and leaf masks stay at 8 × 8 texels so filtering preserves coverage. Both cameras test the full spread of each crown against the sides of the view before skipping an offscreen tree. The shadow atlas uses the complete trees.

A seamless, mipmapped texture encodes small surface normals, gravel and fractures. The road samples it along the lane and in world space for worn paint, tyre paths and damp asphalt. Boulders use triplanar mapping for mineral layers and moss. The HDR pass records distance for fog, temporal reprojection, disocclusion checks and motion blur.

The final lens pass adds flare, cabin reflections, the rear camera in the left mirror and colour grading. The steering wheel uses a 16.4 to 1 steering ratio. The camera follows road undulations and damped axle impacts. The window seal, rear view, door trim and A-pillar share an anchor just beyond the left edge of the viewport.

The [WNYC driver’s view](https://www.wnyc.org/story/left-turns/) and [Jeff Parsons’ A-pillar photograph](https://wjbq.com/a-sun-journal-writer-finds-an-expert-to-get-to-the-bottom-of-the-auburn-walmart-poles/) informed the side window geometry. The seal turns down beside the mirror. The opposite edge continues to the cowl. A triangular trim panel joins the two, with a broad mirror support outside the glass. The proportions are a visual fit to these views.

Desktop rendering targets 60 frames per second with a 1920 pixel long edge and a 1920 × 1080 pixel budget. Coarse-pointer devices target 30 with a 1280 pixel long edge and a 1280 × 720 pixel budget, fewer air samples and a smaller shadow atlas. The resolution adapts to sustained load. Paused frames settle for eight samples, then stop. Live requires a secure context and a hardware WebGPU adapter. The player reports missing WebGPU support or device loss without switching to video.

## Original soundtrack

The drive uses two 40-second stereo loops. The Higgsfield instrumental uses a 7.6-second crossfade from the final strings into the piano. The driving sound adapts [gecop's CC0 in-car recording](https://freesound.org/people/gecop/sounds/521766/) with an eight-second overlap at a separate point in the loop. The front and rear contacts modulate the recorded bass. The music retains its tempo while road audio follows drive speed. Both pause when the tab is hidden.

On entry the renderer settles on a still frame. A click, tap or Space resumes the audio context and waits for both decoded tracks before advancing the drive. The speaker can be muted before starting.

## Gallery

The web player uses the project TypeScript and Vite toolchain. `npm run build` from the repository root consumes the rendered assets without running Metal. The gallery links to the project on GitHub. The local master and binary under `out/` stay outside Git.

The gallery card uses a separate short preview. Offline recordings and their poster stay under `projects/afterglow/out/`.

© 2026 [AIB Inc.](https://www.aib.vote) · GNU GPL v3
