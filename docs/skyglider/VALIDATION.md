# Skyglider validation — 2026-10-02

## Passed

- Strict TypeScript compilation and Vite production build. Final bundle: approximately 692 KB JS / 179 KB gzip, with the standard 500 KB chunk-size warning. Three.js is the dominant dependency.
- Three numerical tests: 2,001 samples of the whole glide route stay more than 3 scene units above terrain; branch/climb/launch handoffs share exact coordinates and have bounded movement; terrain samples are finite and cover water/elevated ground.
- SHA-256 verification for all 38 manifest entries and existence of every glTF buffer/image reference. Included research/runtime assets total 24,385,200 bytes, before textual credits/manifest.
- Codex in-app browser, accelerated WebGL2: initial scene, trunk climb, takeoff and membrane extension, flight and return to the branch; no console errors or warnings in the final inspected run.
- 1280×720 desktop and 390×844 responsive layout. Mobile `document.documentElement.scrollWidth === innerWidth === 390`.
- Pause freezes scene time, position and frame counter; `pending === false`. Recorded frame 7644 / time 127.4549 remained identical across a 1.2-second observation.
- Field-guide modal sets `pending === false`, then restores rendering on close without changing the user's pause preference.
- Button-focused R and H shortcuts work; H can restore the hidden controls. Arrow-key taps after clicking Take flight produce visible simulation input: two left taps yielded steer ≈ -0.8955, one up tap yielded lift ≈ 0.3495. Short taps are preserved even when down/up occur between render frames.
- Sun/golden-hour toggles update the scene and pressed state.
- One 1.8023-second flight sample advanced 107 rendered frames (~59.4 fps). This is a short local observation, not a sustained performance guarantee.

## Evidence

Local, ignored files under `docs/validation/skyglider/`: `desktop.jpg`, `mobile.jpg`, `climbing.jpg`, `flight.jpg`, `golden-hour.jpg`, `pause.json`, `keyboard.json`, `runtime.json`. These are actual rendered browser captures, not generated reference images.

## Limits

- Native iPhone/iPad touch, pinch and device thermals are untested. Narrow viewport testing is not a physical-device test.
- Scene photo generation completed without a JavaScript error, but the in-app browser did not expose a completed download event and no file appeared in the checked Downloads location. End-to-end photo download remains unverified in a standard browser.
- General collision against all branch/castle geometry is not implemented. The guided path has terrain clearance; this is not a free-roaming game.
- Realism is improved through actual PBR/plant/HDR assets, but the procedural animal, mountains, architecture and water remain an interpretation. This is not a claim of matching the reference's close-up fidelity or rendering engine.
- No production gallery integration, external publishing or Git push was performed.

## User check

Open the local preview and press **Take flight**. Check the climb-to-glide transition, hold **A/D** to bank and **W/S** to change height, drag/zoom, press **R** to return, and toggle the sun button. Once airborne, choose **Land nearby** or press **L**; try pausing midway, then continue to the ground and return with **R**. Test the photo button in a standard desktop browser if a saved PNG is needed.

## Landing and climbing refinement — 2026-10-02

- Root causes: the tour overwrote altitude each frame and imposed a permanent four-unit terrain clearance, with no ground state. Climbing scaled the wings and straight limbs together along X rather than articulating joints. Eyes were protruding spheres with permanent white catchlight meshes.
- Added an explicit landing/ground state, terrain-aware curved approaches, five reserved forest clearings, visible desktop/mobile landing action and **L** shortcut. Grounded camera orbit and **R** return remain available.
- Replaced compressed limbs with separately posed upper/lower segments, alternating planted/recovering feet, folded membranes and smoothly blended torso/head/tail poses. Reduced and embedded eyes, added subtle lids/dark eye fur and removed emissive glints. Climb camera follows the dorsal side; grounded tail bends clear of the ground.
- Final strict TypeScript + Vite build passes: 699.41 KB JS / 181.54 KB gzip; the existing 500 KB bundle warning remains.
- All **6** numerical tests pass. New coverage samples 243 landing plans from the tour with lateral offsets and lowered altitude (501 samples per plan), checks dry touchdown/terrain clearance and zero vertical touchdown speed, checks flat foot placement around clearings, and verifies planted-foot cancellation and continuous step wrap.
- Actual desktop landing: clicked **Land nearby** at flight time ~9.09 s; after a 7.97 s approach, mode was `grounded`, position `[-2, 54.39894838202612, 84]`, foot reference clearance `0.72`, displayed airspeed `0`. The character remained at the clearing.
- Mobile 390×844: landing and pause controls fit between x=31.34 and x=358.66; document width remains 390 with no horizontal overflow. Touch arrows are hidden during landing. Native touch hardware remains untested.
- Keyboard **L** starts landing even from paused flight. Pausing during landing left frame=2163, simulation time=36.012734 and landing elapsed=0.150134 unchanged over 900 ms, with no RAF pending. **R** then restored `perched`, exact `[0,80,64]`, no landing plan and zero steering/lift. No console warnings/errors in that checked run.
- New ignored browser captures: `climbing-v2.jpg`, `mobile-landing-controls.jpg`, `landing-v2.jpg`, `flight-controls-v2.jpg` under `docs/validation/skyglider/`. The animal is still original procedural geometry, not a newly acquired rigged scan/model.

## Squirrel anatomy and groom refinement — 2026-10-03

- Supplied shaded/wireframe references informed a new continuous body asset, rounded haunches, slimmer forelegs, smaller cupped ears, tapered muzzle, recessed oval eyes, pale underside and banded gray-brown fur. The existing flight/landing system is retained.
- Body GLB: 10,230 vertices, 20,456 triangles, 14 bones, 576,956 bytes. SHA-256: `3998743ee30b1ffa20d89701fb696cf160de4db4efe52330bdb15681856fc8c4`. Marching-cube corner degeneracies are removed after welding; the result is one connected, closed manifold.
- Body fur shares the same skeleton/bind matrix and interpolated influences as the skin. Rear-view inspection caught black bands caused by double-sided ribbon normal reversal; the fur material now retains outward volume normals on both faces. Rear views were checked again after this correction.
- Strict TypeScript and the final two-entry Vite production build pass. Shared renderer/character chunk: 652.09 KB / 167.26 KB gzip; valley entry: 50.57 KB / 16.75 KB gzip; character inspection entry: 23.12 KB / 5.93 KB gzip. The standard 500 KB chunk warning remains.
- All **8 tests** pass. New coverage verifies a single closed skin, nondegenerate triangles, normalized bone weights, foot/landing clearance, a shared skin/fur skeleton, and 85 gait/deployment combinations without nonfinite positions, out-of-bounds deformation or long joint spikes. The six existing route, terrain, landing and foot-contact tests still pass.
- Actual browser checks: three-quarter/side/front/back/underside; resting, climbing and spread-wing poses; animated pose and pause; trunk climbing in the valley at displayed altitude 87; climb-to-glide transition; landing. The first inspected landing completed its 7.4214 s approach at `[-2, 54.39894838202612, 84]`, mode `grounded`, body-reference clearance `0.72`, airspeed `0` and no pending RAF after pause.
- After the inspection-page framing change reloaded the dev pages, the final code was also landed at the waterfall glade: `[-22, 68.74676094455884, -264]`, 7.2291 s approach, clearance `0.72`. **Back to the oak** restored `perched`, exact `[0,80,64]`, no landing plan and `pending === false` while paused. These final landing/home states are recorded in `runtime-v3.json`.
- Inspection page at actual 539×612 viewport fits the full side silhouette and controls with `scrollWidth === innerWidth === 539`. Its resting render reports 226,298 triangles / 57 calls including the floor and details. After pausing animation: `pending === false`; no continuous idle render loop. This is geometry/state evidence, not a sustained frame-rate or mobile-device measurement.
- No console errors or warnings in the inspected final character and valley runs. The original 390×844 scene UI check above predates this character revision; native mobile and this revision's sustained performance remain untested.
- Added local captures: `squirrel-v3-quarter.jpg`, `squirrel-v3-side.jpg`, `squirrel-v3-belly.jpg`, `climbing-v3.jpg`, `flight-v3.jpg`, `landing-v3.jpg`, with runtime evidence in `runtime-v3.json` under ignored `docs/validation/skyglider/`. The close inspection page is included as `character.html` in the build.

User check: open `/character.html`, compare **Side / Face / Belly**, then choose **Climbing → Animate** and **Gliding**. In the valley, use **Take flight → Land nearby** to inspect the same animal in context.

## Eye and facial-nap follow-up — 2026-10-03

- User reported artificial eyes and awkward fur when zoomed out, then clarified that the fur meant facial hair. Changes focus on the eyes and short facial nap; the existing long whisker lines, body/tail groom and movement system remain.
- Cause: a uniform glossy eye dome lacked an integrated aperture/iris/lids. High-contrast silver tips on thin facial ribbons became subpixel flecks at distance, with no camera-dependent transition to the underlying surface.
- Eyes now use smaller, shallower cheek-fitted caps, tapered corners, brown iris pigment, integrated upper/lower lids and reduced specular/clearcoat intensity. Facial hairs lie closer to the head and have lower contrast. A derivative-filtered nap/bump on the skin supports continuous strand collapse based on projected pixel size.
- Strict build and all **8 existing geometry/route/pose tests** pass. Final shared character/renderer bundle: 657.45 KB / 169.09 KB gzip; character entry: 23.19 KB / 5.95 KB gzip. Existing bundle-size warning remains.
- Actual 539×612 inspection: face camera distances **2.2921**, **5.8779** and **15.0736**, near/far screenshots, camera rotation, animated climb and pause. No shader/console errors. Resting and paused views report no pending RAF. `Face` now frames the head rather than the whole body, with a closer minimum zoom.
- Valley renderer also loads and renders the new materials successfully; no console/shader warnings or errors were observed. No new sustained performance, physical-device or deployment claim.
- Local evidence under ignored `docs/validation/skyglider/`: `face-v4-before-near.jpg`, `face-v4-before-far.jpg`, `face-v4-after-near.jpg`, `face-v4-detail.jpg`, `face-v4-after-far.jpg`, `face-v4-distant.jpg`. The final face preset changed framing, so these are visual inspection records, not an identical-camera quantitative image comparison.

User check: press **Face**, then scroll away and back. Compare the eye's edge/reflection and forehead/muzzle grain at both distances. **Climbing → Animate** checks the same details during the gait.

## Facial density and whisker follow-up — 2026-10-03

- User feedback: the face was too bare, and whiskers looked like a regular, straight comb. The previous facial length/width/lift and contrast reductions removed too much visible groom; whiskers used mirrored, evenly stepped roots/endpoints with fixed-width lines.
- Added 10,000 face-weighted follicles to the same skinned groom, restored moderate strand length/lift/banding, swept the cheek hairs back and tapered the muzzle/eye-edge hair. The original body and tail sampling seeds and the filtered distance transition remain in place.
- Replaced the line fan with 17 independently seeded, skin-fitted cubic whiskers. Root spacing, length, sweep, curl and tone vary by shaft, with world-space thickness tapering toward the tip. One static head-attached mesh, no new animation loop or dependency.
- Strict TypeScript, all 8 existing tests and the two-entry production build pass. Shared bundle: 658.83 KB / 169.60 KB gzip; the existing 500 KB chunk warning remains.
- Actual in-app browser checks at 711×612: Face close-up, two successive zoom-out distances and animated climbing. Facial hairs are visible close up; whiskers recede at distance and remain attached during the head pose. No console warnings/errors observed in the model study. These are visual checks, not a sustained performance measurement.
- Actual rendered captures in ignored `docs/validation/skyglider/`: `face-v5-before.jpg`, `face-v5-near.jpg`, `face-v5-mid.jpg`, `face-v5-far.jpg`, `face-v5-climbing.jpg`.

User check: **Face** shows cheek/forehead coverage and irregular whisker curves. Zoom out, then choose **Climbing → Animate** to inspect the attachment in motion.

## Upper wing fur, nose and bounding run — 2026-10-03

- User requested a furry upper wing surface, a less artificial nose, running based on the supplied video, and slightly longer, softer fur. Inspected real video contact sheets from the first three seconds and the later tree approach: paired front/hind contact, body gathering and extension, a suspended interval and delayed tail motion informed the run.
- Causes: the membrane had a flat tan material without groom; the nose was a smooth protruding ellipsoid. The approach reused alternating climbing steps rather than a bounding gait. A browser check also showed that the pre-existing approach path floated above and away from the visible departure branch.
- Added 6,500 short curved dorsal strands per wing and a filtered directional base coat. GPU hair deformation uses the same wrist/ankle/root patch as the backing membrane. A denser backing grid prevents hairs on the analytical surface from leaking through the underside. Both layers fold and hide together; follicles are prepared once.
- Replaced the nose button with a shallow rounded triangular pad, cheek-fitted depth, subtle nostril recesses, a central cleft and filtered pores. Added nose clearance to the facial groom. The eyes and irregular whisker arrangement remain intact.
- Body fur is approximately 14% longer on average and tail fur approximately 10% longer, with narrower body ribbons, softer curvature, reduced tip contrast and rougher reflections. Existing subpixel filtering and outward ribbon normals remain in place.
- Added distance-driven bounding: front catch, hind push, airborne extension, body compression, foot recovery and delayed tail response. Climbing retains its existing alternating cycle. The authored departure branch and route now share geometry and an analytical branch-top calculation, so the bounding feet return to the branch between hops. This is contact for that authored path, not a general collision system.
- Strict TypeScript and the two-entry production build pass: shared character/renderer chunk **670.46 KB / 172.70 KB gzip**, character entry **23.24 KB / 5.96 KB gzip**, valley entry **50.60 KB / 16.75 KB gzip**. The existing 500 KB chunk warning remains. No dependencies were installed.
- All **12 tests** pass. Added checks for bounding stance cancellation, paired contact/airborne phases and periodic continuity; 61 running samples verify foot clearance and finite bounded skin deformation; both wing patches preserve limb attachments, dorsal normals and folded visibility. A further 241 departure samples meet the same tapered branch surface used by the rendered world. Existing route, landing and skin-manifold checks continue to pass.
- Actual 1280×720 in-app browser checks: face close-up, gliding top/underside, zoomed-out coat, animated side-view running and the main departure through climb/takeoff. Captured 60 real running frames over 1.968 seconds and 185 main-scene frames over 9.502 seconds. Final main-scene status reached “Catching the wind” at displayed altitude 92 with **Land nearby** available. No console warnings/errors were observed in the final inspected character and valley pages. These captures are visual evidence, not a sustained performance or native-device measurement.
- Final ignored evidence under `docs/validation/skyglider/`: `running-v6.mp4`, `running-v6-contact.jpg`, `wings-v6-top.jpg`, `nose-v6-face.jpg`, and `departure-v6-final-contact.jpg`; the original screencast frames/timestamps are in `run-v6/` and `departure-v6-final/`. The running video precedes only the final nose-fitting and departure-branch changes; its coat and gait match the final implementation. Source-video contact sheets are in ignored `docs/reference/skyglider/`.

User check: open `/character.html`, choose **Side → Running → Animate** to compare gathering, takeoff and landing. Choose **Gliding → Top** and zoom out to inspect wing coverage; choose **Resting → Face** for the nose. In the valley, **Take flight** shows the same bounding gait leading into the tree climb and glide.

## Chest-up glide attitude — 2026-10-03

- User requested slightly more upward rotation of the upper body during flight because the tail dominated the rear view. The model previously followed the route pitch with no additional chest-up attitude.
- Added a 0.24-radian (13.75°) nose-up rotation to the shared body group as the membranes open. Skin, groom, limbs and membranes rotate together. The correction fades with climbing and touchdown; tail geometry is unchanged.
- Strict production build and all 12 existing tests pass. Actual Side/Gliding inspection and the paused valley flight at the hanging bridge show the raised chest/head. Neither inspected page reported console warnings/errors. Saved actual screenshots: `docs/validation/skyglider/gliding-side-v7.jpg` and `flight-pitch-v7.jpg`.

## Trunk head clearance and outward leap — 2026-10-03

- User reported the head entering the tree while climbing, and awkward movement/position when jumping from it. Reproduction with the actual skinned head and rendered trunk dimensions measured **1.2596 scene units of penetration at 2.4 seconds**. The old path interpolated fixed coordinates independently of the tapered, leaning trunk and kept the snout horizontal until arrival. At the old release boundary, the moving tour began before the vertical climb pose had turned, without a gather/push-off stage.
- `CLIMB_TRUNK` now supplies the rendered beam and a surface contact frame. The approach stands the body before arrival; climbing follows the trunk's axis, radius and outward normal. The head remains outside the bark. The authored trunk's radial mesh resolution is 32; unrelated branches and vegetation keep their placement.
- Departure is now **8.2 seconds**: 2.4-second approach, climb to 6.2 seconds, gathering until 6.65, then outward leap. Forepaws release, the hind pair pushes, legs tuck and membranes unfold. The foot cycle fades before gathering. Facing turns after radial separation, and the push-off arc joins the tour with matching position, velocity and orientation. The shared flight chest lift, landing and running remain active.
- Strict TypeScript and production build pass: shared chunk **671.09 KB / 172.97 KB gzip**, valley entry **51.96 KB / 17.42 KB gzip**, character entry **23.25 KB / 5.97 KB gzip**. Existing 500 KB chunk warning remains; no dependency changes.
- All **14 tests** pass. New coverage evaluates the actual skinned head at 137 departure poses, requiring more than .04 scene units outside the tapered trunk, and checks gathering, outward separation, continuous stage velocities, the tour's matching exit velocity and bounded orientation changes. Existing terrain-route, branch-contact, landing, manifold, bound and membrane tests pass. Branch-only foot contact is now checked before acquisition starts at 1.4 seconds; trunk acquisition uses its own frame.
- Final actual in-app browser capture: 427 screencast frames over **10.5868 seconds**, covering approach, climb, gathering, push-off and full glide. Reviewed contact sheet and final runtime logs; no new warning/error during that recording or after a fresh final reload. A transient development reload error appeared earlier while the departure export was being moved between modules; it is absent from the final reload.
- Ignored evidence: `docs/validation/skyglider/departure-v8-final.mp4`, `departure-v8-final-contact.jpg`, `climbing-v8-final.jpg`, `leap-v8-final.jpg`, and original frames/timestamps under `departure-v8-final/`. This is an authored departure solution, not a general tree collision solver or a performance guarantee.

User check: press **Take flight** from the oak. Check the face outside the trunk throughout climbing, the brief gathering at the top, hind-leg push and wing opening after leaving the bark. **Back to the old oak** replays the sequence.

## 2026-10-03 — Crown takeoff and illustrated valley (v9)

- Request: climb to the tree crown before flying, repair awkward branches, use distant illustrations/textures to improve beauty and reduce rendering load.
- Departure is now **10.5 seconds**: branch approach 0–2.4s; climb 2.4–7.65; lift above the stem and mount the highest bough 7.65–8.5; gather 8.5–8.95; leap forward, tuck and open through 10.5. `TOP_BRANCH` shares the rendered/contact surface, and gathering compensates planted feet. Hermite tour handoff preserves position, velocity and orientation; no general tree collision solver is claimed.
- Hero oak: curved tapered boughs, secondary twigs, capped contact beams, a rounded crown joint and equal-radius twig transitions. Replaced disconnected individual leaf planes with coherent alpha-cut foliage clusters. The first whole-tree crop exposed trunk/card boundaries, so a dedicated foliage-only image now supplies foreground clusters.
- Generated three transparent illustrations using the built-in tool; deployed alpha WebP versions total about 1.4 MB. Panorama replaces twenty procedural cone peaks with a 128-triangle backdrop; three horizontal repeats preserve source aspect ratio. Distant broadleaf trees use four triangles per tree, retaining the complete scanned model/materials nearby. Static tree wood, bridge and architecture are merged by material. Small scanned ground details are drawn nearby, retaining their original transforms on return. Seed draws are preserved so unrelated object placements remain stable.
- LOD hysteresis: broadleaf enter 72m / exit 92m; ground details enter 38m / exit 48m. Camera checks and instance-buffer uploads occur inside the existing RAF, with camera movement gating and membership-only uploads; no new animation loop or dependency.
- Same initial camera, 1,279 forest trees, 1280×720 CSS viewport / 2048×1152 drawing buffer: **5,446,102 → 1,787,338 submitted triangles** (~67% fewer), **491 → 119 draw calls** (~76% fewer). Final early glide submitted 704,534 triangles / 102 calls. Counts include the scene's shadow and post-processing submissions; these do not establish sustained FPS, thermal or battery results.
- Strict TypeScript and production build pass. **18 tests pass**, including crown surface/stance, actual skinned-head clearance at 137 departure poses, stage/tour continuity, grove hysteresis, ground-detail transform restoration and precise static batching bounds/material/triangle preservation. Existing route, landing, bounds, manifold and membrane checks remain passing. The existing >500 KB shared-bundle warning remains (672.31 KB / 173.37 KB gzip).
- Actual final IAB recording: **504 frames / 12.8692 seconds** spanning running, climbing, crown mount/gather, leap and full glide. Pausing reaches `pending:false`; landing from the paused flight resumes and completes on the oak clearing with 0.72 foot clearance. Returning to the oak restores the initial position and Take flight action. No new console warnings/errors in the inspected final capture/landing session.
- Ignored evidence: `docs/validation/skyglider/art-v9-final.jpg`, `crown-v9-final.jpg`, `glide-v9-final.jpg`, `landing-v9-final.jpg`, `departure-v9-final.mp4`, `departure-v9-final-contact.jpg`, frames/timestamps under `departure-v9-final/`, and `art-v9-diagnostics.json`. Prompts/source/deployed asset paths are in `ILLUSTRATION_ASSETS.md`.
- Local worktree only. No installation, commit, push, PR or deployment. Original checkout remains clean and its source files were untouched.

## 2026-10-03 — Illustrated water and wildflower meadows (v10)

- Request: natural waterfalls, remove rectangular sea boundaries, use more illustrations for water and flower fields.
- Root causes: an exposed 1,800m square water plane; six cascades built from overlapping straight rectangular sheets with arbitrary start heights and no terrain-following course; no flower-field art. Replaced the sea with a 2,400m-radius, 160-triangle circle fading radially from1,850m into existing fog. World-space painted water color, analytical normals and a static terrain-derived shoreline lookup supply texture and irregular coastal foam.
- Cascades now find the actual front cliff lip and open water from the shared terrain sampler. A continuous subdivided ribbon hugs the lip/cliff across its width; an alpha illustration supplies broken filaments and soft spray edges. Shared-clock grain, circular impact foam and 480 soft depth-tested mist points complete the flow. Removed the duplicate flat veil. No fluid simulation, separate reflection target, dynamic geometry upload or new RAF.
- Seven organic meadow regions use a painted top-down tile blended into gentle terrain; nearby crossed cards add daisies, buttercups and lilac bells. The meadow mask preserves landing centers and opens31 existing forest-tree positions. **1,492 authored tufts**, nearby membership65/85m hysteresis, shader sway. Ground paint remains at distance. Increased the initial sparse tuft distribution after actual landing inspection, and broadened the slope blend using normalized terrain normals.
- Four built-in image generation assets deployed as alpha-preserving WebP where applicable, **2,174,886 bytes total**. PNG originals retained. Full prompts, hashes, resolutions and saved paths: `ILLUSTRATION_ASSETS_V10.md`; GPL3 AIB Inc. credits and existing external CC0 notices retained.
- A browser shader compile error exposed a missing newline between the meadow function and Three.js's #define. Corrected the shader prefix and confirmed a fresh reload without warnings/errors. Also reconnected UniformsUtils.merge/cloned scalar clocks to the shared time for foam/spray, preventing frozen layers while retaining pause/hidden behavior.
- Strict TypeScript and production build pass. **21 tests pass**: continuous cascade terrain clearance/lip/waterline endpoints, circular boundary, shared foam/spray clocks and preserved meadow landing pads plus all previous route/contact/landing/groom/LOD tests. Existing shared-bundle warning remains (673.12KB /173.58KB gzip); no dependency installed.
- Final actual in-app browser recording: **611 frames /24.7748s**, journey pace1.6×, reaching flight39.8528s across oak departure, bridge, waterfall valley and castle/meadow approach. Drawing buffer940×1105; no viewport override. First view1,725,803 submitted triangles /113 calls,1,248 forest trees,360 nearby flower tufts; high approach788,761tri/94calls,118 nearby tufts. These are per-view renderer submissions including shadow/postprocess; prior1280×720 proofs use a different viewport and are not a direct performance comparison. No sustained FPS/thermal/battery claim.
- Landing from paused flight resumed and ended at the waterfall glade with0.72 foot clearance and192 nearby tufts. Paused diagnostics showpending:false. Inspected final capture/landing/return console has no new warning/error. Basic camera orbit, oak reset and default1.0× pace restored; main preview remains open and animating.
- Ignored proof: `water-v10-final-initial.jpg`, `cascade-v10-final.jpg`, `meadow-v10-final.jpg`, `meadow-v10-final-side.jpg`, `water-meadow-v10-final.jpg`, `water-v10-final-contact.jpg`, `water-v10-final.mp4`, `water-v10-diagnostics.json`, frames/timestamps under `water-v10-final/`. Earlier v10 iteration proofs are not final. Local worktree only; no commit, push, PR, install or deployment. Original checkout clean and unchanged.

## 2026-10-03 — Coastal horizon and stable cascades (v11)

- Request: distant land/sea boundary looks absent; waterfalls shake/flicker. The cylinder's flat mountain base intersected the sea at a straight line. Added a static 256×24 coastal foothill strip (12,288 triangles), with variable-radius bays, independent rolling hills, a rear ridge that conceals the panorama crop, submerged edges and a wet-stone tidal band. New 578,036-byte forest/canopy illustration supplies distant woodland detail without extra tree models; original panorama/CC0 stone are reused. Prompt, original PNG, hash and production path: `ILLUSTRATION_ASSETS_V11.md`.
- Waterfall root cause: the old ribbon sampled analytic noise, while the visible terrain interpolates ~3m Float32 grid triangles. Interior samples of all six old ribbons entered the visible rock, up to **4.727m**. The new `terrain-surface.ts` shares the rendered grid dimensions and reproduces PlaneGeometry's two Float32 writes and triangle split. Water vertices use 1.1m vertical clearance and a 24×96 grid. Tests sample actual waterfall triangle interiors against planes from the visible terrain buffers; minimum observed clearance **0.4136m**, with every cascade above .30m. Depth testing stays enabled.
- The old shader shifted silhouette UVs and strongly animated alpha. Fixed the painted UV silhouette and alpha; animate only low-contrast downward illumination, with screen-derivative filtering at distance. Foam/spray and pause lifecycle retain the shared clock. No new animation loop, runtime simulation, shadow pass or dynamic geometry upload.
- Strict TypeScript and production build pass; **23 tests pass**. New regression coverage checks actual triangle interiors and coast closure/submerged boundaries, alongside existing character/contact/landing/LOD coverage. The first sampler test caught a 0.000145m mismatch from Float32 local coordinates being translated after their first quantization; matching that write order fixed the sampler. Coast rear-ridge trigonometric lower bound is at least57m. Shared chunk673.12KB/173.58KB gzip, valley64.74KB/21.85KB gzip; existing >500KB warning remains. No dependency installed.
- Final actual IAB capture: **514 frames /24.8269s**, speed1.6×, spanning departure, bridge, waterfall valley and castle approach; final flight40.07808s. CSS1280×720 /drawing buffer2048×1152. Initial1,760,596 submitted triangles/118calls; high approach814,132tri/96calls. These include shadow/postprocessing submissions, not sustained FPS or thermal measurements. Camera orbit confirms the curved forested coast from the side; no new final-session console warning/error.
- Additional fixed-perch capture: **127 frames /6.5690s**, active scene clock and unchanged camera. The unobstructed water-column ROI(668,360,685,433) showed max mean consecutive RGB difference0.4572/255 and max mean difference from its first frame0.6637/255; JPEG compression is included. This local image check supports absence of broad opacity flashing, not a guarantee for all hardware. Continuous streams also verified from moving-camera captures.
- Evidence: `docs/validation/skyglider/coast-v11-final.jpg`, `cascade-v11-final.jpg`, `water-coast-v11-final.jpg`, `water-v11-final-contact.jpg`, `water-v11-final.mp4`, final frames/diagnostics under `water-v11-final/`, and stationary frames/stability JSON inside its `stationary/` folder. Earlier `water-v11-flight/` captures precede the final forest illustration and are not final proof.
- Default1.0× pace, oak position/camera and active animation restored. Worktree only; original checkout clean. No commit, push, PR, install or deployment.

User check: open the local preview, take flight past **Valley of waterfalls**, then drag sideways near the castle to inspect the forested bays. Watch the falls while moving the camera: the water column should remain continuous and its silhouette steady.

## 2026-10-03 — Coherent coastal panorama and climbing tail (v12)

- Request: mountains and coastal hills clash; tail disappears below the surface when climbing. The v11 top-down forest tile stretched on the slope, and a separate smooth ridge cut across the painted mountain bases. Replaced the strip with one edited mountain/coast panorama: coherent forested foothills, rocky coves and islands, matching mountain palette/haze/detail. Old panorama/canopy files remain but are not loaded; the12,288-triangle strip and its obsolete test were removed. New alpha WebP313,954bytes. Full source/edit prompt/output/hash: `ILLUSTRATION_ASSETS_V12.md`.
- The low painted sea band fades into real water using geometry UV .10–.13. The real sea renders before the transparent panorama(-2 then-1): foreground water still depth-occludes underwater art, while painted headlands cover farther water. No separate terrain texture is stretched over hills. Coastline confirmed from actual castle-side orbit, including coves/rocks.
- Tail root cause: when the whole body stood vertically, the long rigid tail still pointed behind/downward, entering the departure branch by **1.600m at3.15s**. CLIMB_START_HEIGHT raises bark acquisition from80.2 to81.4 so hips/root clear the branch. A continuous tailLift curls the brush outward/upward during acquisition, fading over the next4.5m of height before it hangs normally. Length/coat/flight shape remain unchanged. The valley passes this weight explicitly; standalone previews default to no branch-specific lift.
- New regression:92 departure poses from1.4–10.5s, three idle-clock phases, every solid tail vertex and every guard-hair tip against the ground and authored RUN_BRANCH/CLIMB_TRUNK/TOP_BRANCH volumes. Solid tail requires positive .02m wood clearance; flexible tips may brush bark by up to15cm. Actual ground clearance stays above1m. All previous contact, actual skinned-head clearance, route/landing, skin, membrane, LOD and waterfall interior tests remain passing.
- Strict TypeScript/production build and **23 tests pass**. Existing >500KB shared chunk warning remains:673.21KB/173.64KB gzip; valley63.14KB/21.27KB gzip. No dependency installed.
- Final actual IAB proof:613frames/24.9383s at1.6× pace, CSS588×691/backing940×1105, through running, stand/acquisition, climbing with raised then hanging tail, crown departure, bridge/cascades and castle approach. Final flight40.06624s; paused pending:false. Additional side orbit verifies the unified background; no new final-session console warning/error. Default oak camera/position,1.0× pace and active animation restored. The normal viewport was retained.
- Ignored evidence: `docs/validation/skyglider/coast-tail-v12-final.jpg`, `coast-tail-v12-final.mp4`, frames/timestamps, coast/tail close views, contact sheet and diagnostics under `coast-tail-v12-final/`. Earlier `coast-tail-v12/` capture preceded the final water/backdrop compositing order.
- Local worktree only, original checkout clean. No commit, push, PR, install or deployment.

User check: take flight and watch the first bark acquisition; the brush should fold above the lower bough and then trail visibly below the hips. Near the castle, drag sideways to inspect the mountain-to-forest-to-water transition.


## Supplied local scenery — 2026-10-03

`npm run build` and all26tests pass for the Skyglider project. Existing673.21KB shared Three/glider chunk warning remains; new valley code69.10KB /23.17KB gzip. Added tests cover actual compacted GLB vertex references/image bounds, the135k shared-geometry budget, all landing reservations and guided-route clearance of landmark volumes, plus upward-facing/terrain-clear stream triangle interiors.

Actual IAB checks rendered all8selected models individually, then followed the flight past the new castle and landed in both eastern and fern clearings. New models, flower beds and ground art are visible. Final source fern landing was grounded with normal feet clearance; the bridge opening and shallow water remain visible. Flowers changed from120near at the oak to0during flight and60in the eastern grove; returning to the oak restored120. Main console error/warning log is empty. Character preview still loads normally and its resource list contains zero `/assets/local/` requests. No FPS/battery claim is made.

Evidence: `docs/validation/skyglider/local-assets/departure-garden-final.png`, `fern-bridge-final.jpg`, `high-kingdom.png`; initial multi-region flight plus eastern landing in `flight/`, final bridge/fern landing in `final-flight/`. Captures are segmented and include UI pauses; frame timestamps/counts are in `capture-summary.json`. Default1.0pace, oak camera, visible UI and active animation restored. No installs, commit, push or deployment. Original checkout and asset sources unchanged. See `LOCAL_ASSETS.md` and runtime `assets/local/processing.json` for source hashes, placements and sizes.


## 2026-10-03 — Measured building proportions

- Cause: roof/chimney/tower-inclusive target heights made houses and castle read as miniature; manually assigned reservation radii did not follow actual model size.
- Measured all eight processed GLBs with node transforms. Houses are10.8225×20×10.8019, castle39.4076×60×37.3826, both gazebos5.6897×7.2×6.7586, before yaw. These are scene dimensions; supplied models do not specify physical units.
- Expanded bases now check actual bottom vertices against visible terrain; adjusted nearby placements and excluded building footprints from flowers. Runtime counts:2gazebos,1bridge,8cherries,7houses,1castle,126hydrangeas,183azaleas,4butterflies. Source assets and character scale unchanged.
- `npm run build` passed; all27tests passed, including new GLB extent/ground contact/model separation/guided-route clearance regression and existing character/water/landing checks. Existing673.21KB shared chunk warning remains.
- Actual IAB flight at1.6pace to high settlement and actual landing at waterfall glade: castle/house scale visually confirmed, grounded clearance .72, consolewarn/error empty. No sustained FPS claim. Evidence: `docs/validation/skyglider/scenery-scale/{castle-final.png,house-final.png,diagnostics.json,frames.json,landing/frames.json}`.
- Restored oak departure, default camera,1.0pace, visible UI and active animation. Manual review: Space to fly past the departure houses and high castle; L to land at a clearing and drag to inspect building bases; R returns to the oak.


## 2026-10-03 — Walking on the bough and ground

- Before this feature, the perched position was overwritten every frame and the grounded position never integrated movement. WASD/arrows now walk in both states; flight steering remains unchanged. Bough movement stays on a six-unit supported path. Departure snapshots the walked position/facing and blends into the authored climb, then joins the existing tour endpoints.
- Ground controls are camera-relative, diagonals normalize to3.2scene units/s, and turning does not rotate the view. Movement rejects water, steep ground and world boundaries; substeps and stable tree/rock/landmark proxies stop penetration. Pause/modal/blur/visibility clear input. Mobile arrow labels switch by flight/walking mode.
- The original standing-foot probe rectangle did not cover the extended walking forepaw (observed−.0989terrain clearance in the high meadow). A whole-body maximum terrain probe then visibly floated the animal on curved slopes. Final solution: body follows its local plane, and each paw independently samples visible terrain, with recovery lift preserved. No extra RAF, fur rebuild or dependency.
- `npm run build` and all31tests passed. New regressions cover all five landing sites, diagonal speed, pause, obstacle/water/cliff stops, key release, bough bounds, walked departure continuity and actual skeleton paw contact. Existing climb/head/tail/water/building/landing tests still pass. Shared chunk warning persists at673.42KB.
- Actual IAB key input moved along the bough, then completed climb/takeoff/landing. At the fern clearing, D taps moved from[-104,49.109347229,-104] to[-103.214016189,49.449531667,-109.825107585], distance5.8779. Final slope pose is visible in `docs/validation/skyglider/walking/ground-final.png`; `branch-final.png`, `final-before.json`, `final-after.json` retain evidence. Paused W taps and modal W leave position unchanged with no pending RAF (`paused.json`).
- A temporary HMR-only missing speed-label error during editing was fixed by adding the intended element to the HTML; the final fresh page load is checked separately from that historic log. Restored oak departure, default camera,1.0pace, visible interface and active animation.
- Manual check: W/A move along the bough toward the trunk; S/D return toward the tip. Space flies from the walked point. L lands; WASD/arrows then walk relative to the current view. Drag changes view, P pauses, R returns to the oak. Ground launch still uses the oak rather than arbitrary jumping.


## 2026-10-03 — Catalog release integration

- Integrated latest main at0c09367 without conflicts, retaining Fulgur/Webcrawler and all previous credits. Added Skyglider as study10 with a real-scene poster/movie, standalone source archive, public route and same-origin ready/play/pause preview protocol.
- Root strict checks and79tests passed (65scene tests plus14crawler tests). Full production build verifies10studies,12canonical pages and ten standalone source archives.
- Cold shader preparation exceeded the gallery's25-second deadline. Skyglider now allows60seconds; the browser retest reached “Live scene” and rendered with no warning/error. The preview hides controls and pauses with the parent lifecycle.
- Supplied private reference media and validation recordings remain excluded from Git/source archives. Separate asset rights are preserved. Evidence: ignored `docs/validation/skyglider/release/local-gallery-preview-final.png`.


## 2026-12-26 — Storybook valley, day and night

- `npm test` (35 tests), `npm run check` and `npm run build` pass. New tests cover model size, ground contact and fit inside the unchanged obstacle discs, balloons, boats and cliff homes staying clear of the guided flight and the shore, open landing clearings, model budgets, tree detail switching, both ends of the light, and separate shader programs for differently lit materials.
- The 1,311 walking obstacles were compared with the previous version entry by entry: identical.
- First view: 4.59 MB in 28 requests, before 42.09 MB in 78. The dusk painting (107 KB) is requested only when night is chosen.
- Frame rate, built pages, same guided flight, 1360×768 at 1.6×, headless Chrome with Metal, versions measured in turn on a busy computer: 90 against 54, 67 against 40 and 68 against 39 frames per second by day; by night 40 against 39 and 48 against 41. On a quieter computer: 82 against 79 by day. Day and night in the same page at four moments of the flight differ by about 3% on average, within the noise.
- Looked at from the oak, at 13, 18, 24, 26, 30, 36, 44, 47, 54 and 60 seconds of the flight, at the rope bridge, treehouse, a cottage, the landing clearings and on a 390×844 screen, in both modes. Comparing small steps of the flight from 12 to 36 seconds showed no sudden appearance.
- Button and **N**: cross-fade, remembered after a reload, works while paused, immediate with reduced motion. Landing works in both modes. No console errors.
- Not checked: real phones, Safari, Firefox, and the assembled gallery build.

## 2026-12-26 — Mail carrier hero

- Replaced the squirrel with the mail carrier model (`squirrel-v4.glb`, 1,409,724 bytes; the previous model was about 0.58 MB). Origin, licence, build steps and hash are in `HERO_MODEL.md`. Controls, physics, route and gait timing are unchanged.
- `npm test` 32/32, `npm run check` and `npm run build` passed.
- Tests rewritten because they described the old model (`tests/squirrel.test.ts`): asset name, a `self` shim for the texture loader, manifold check that welds texture seams by position, four skinned layers instead of two, bounds while running and climbing (ears, tuft and satchel reach higher), tail clearance through the tail's own bones, and the gliding membrane (rounded convex edge, domed when open, folded drape at rest instead of hidden). The limits for head clearance, tail clearance, skin stretch and paw planting were not loosened.
- Reviewed in the running piece: rest, run, climb, treetop, launch, opening, glide, landing, standing and walking on the ground; and in the study page from the front, three-quarter, side, back, top and below, in golden and lantern light. No console errors.
- Defects found and fixed during review: folded texture charts (pale speckles on a foreleg), relief turned inside out where surfaces nearly touch (black ovals behind the ankles in flight), fur glitter at a distance, scarf sinking into the shoulders, head tucked too far while climbing.
- Frame time against the previous `main`, both versions in one browser taking turns, 1280×800, two runs, milliseconds at the 10th/25th/50th percentile:

  | View | New, run 1 | Main, run 1 | New, run 2 | Main, run 2 |
  | --- | --- | --- | --- | --- |
  | Rest | 6.3 / 9.0 / 14.0 | 8.0 / 12.2 / 16.7 | 6.4 / 13.1 / 22.5 | 9.2 / 12.9 / 20.5 |
  | Glide | 6.6 / 10.1 / 15.9 | 6.2 / 9.8 / 17.3 | 5.5 / 7.7 / 10.7 | 4.4 / 6.9 / 9.7 |

  Other programs kept the computer busy during both runs, so the numbers scatter; glide may cost up to about 1 ms more. The pose calculation takes 0.52 ms a frame in glide (0.60 before) and 0.52 ms at rest (almost nothing before, because the membrane used to be hidden there).
- Not checked: real phones, Safari, and frame rate on an idle computer.
- Known limits: from directly behind at rest the tail hides most of the body; the underside of the membrane is dark when lit only from above; a small gap shows under the scarf from low behind.
- Evidence (ignored by Git): `docs/validation/squirrel-hero/before/` and `after/`, same file names.

## 2026-12-26 — Shadow, distance and falling water

Three remarks on the merged build: the flying animal's shadow was too strong, trees appeared suddenly in the distance, and the falls stood still.

- Causes: one shadow map drew the animal equally sharp and dark at every height; near and far trees had different outlines and changed places in a single frame, in batches every three metres of travel; the falls were a still picture whose brightness alone moved by 16%, and not at all from afar.
- Changes are described in `STORYBOOK_WORLD.md` under “Shadows, distance and falling water”. Flight, walking, landing, obstacles and the animal's own files were not touched.
- `npm test` (39 tests), `npm run check` and `npm run build` pass. New tests: both tree shapes are present for the whole exchange and no tree is lost, the far fir keeps the near outline, the shadow weakens and widens with height and returns before touchdown, and the fall never slows down on its way.
- Sudden changes counted in four seconds of real-speed flight at 30 frames per second (12-pixel squares that change much more than in the frames around them): 81 → 2 by day and 45 → 3 at dusk between 17 and 21 s. Between 45 and 49 s 152 → 138; what remains there is the castle and a blossom tree passing close to the camera, not an exchange.
- Fall: a one-column slice over four seconds shows level lines before (still) and curved, steepening lines now (falling and speeding up), also from about 250 m.
- Compared side by side by day and at dusk: landing approach from 18 m to standing, dive, tree exchange, falls near, far and at the foot, and four views of the far shore. The contact shadow while standing is unchanged.
- Frame rate, built pages, versions in turn, 1360×768 at 1.6×, headless Chrome with Metal, first 12 seconds: day 80 and 100 before, 94 and 97 now; dusk 92 and 88 before, 91 and 90 now. The computer was busy, so read this as “no difference seen”. Forced to finish each frame, a drawn frame took about 0–3% longer than before.
- No console messages in the built page in two runs with take-off, dusk and landing.
- Known: the exchange is a fine screen pattern, which can be seen as slight grain on a still picture; the animal can still fly through trees when steered low.
- Not checked: real phones, Safari, Firefox, and the assembled gallery build.

## 2026-12-26 — Walking, take-off and landing motion

- Reported as awkward: walking, taking off and coming down. Causes found in the code:
  - Walking set every body term (rise, pitch, back flex) to zero, so only the legs moved under a rigid trunk, at 2.8 steps a second. The one-piece trunk could not bend.
  - Landing opened and folded by a share of the whole descent (64% to 99%), so a long approach drifted half folded for seconds; horizontal speed eased to zero at both ends, which stopped the flight on pressing **L** and sank straight down at the end. The height profile jumped at up to 48 units/s over a cliff edge.
  - The leap rose and opened at the same time, without a drive or a stretch between them.
- Changed: a hips bone in the model (`squirrel-v4.glb`, 1,409,856 bytes, 18 bones); walking as a short bound of 1.9 units (1.7 hops a second) with foot locking; the landing and the leap as described in `ARCHITECTURE.md`. Walking speed, keys, obstacles and clearances are unchanged. Landing approaches now also avoid trees, and the camera rises over them.
- `npm test` 39/39, `npm run check` and `npm run build` passed.
- Tests rewritten because they described the old gait: planted feet, bounding and walking. Numeric limits were kept or tightened; the tail-against-wood check now starts at 0.9 s instead of 1.4 s and found a contact at 1.2 s, now fixed. New tests: no planted paw moves more than 0.002 units between frames through starts, turns and stops; a released key settles within 0.75 s; joining speed, open wings until touchdown, hind feet first; top of the leap, sink and lift; climbing surges.
- Landings planned from 59 points of the tour against the real obstacle list: the squirrel passes through no tree. On three of them the trailing camera has to rise over one; one of these was filmed. Planning takes about 5 ms.
- Filmed at exact playback speed (30 frames for every second of scene time) before and after: walking start, stop and turns on the grass and on the bough, take-off, and landings in four clearings. No console errors. The pose calculation still takes 0.53 ms a frame (0.55 before).
- Not checked: real phones, Safari, and frame rate on an idle computer.
- Known limits: where a tall crown stands behind the approach the camera climbs over it, so the squirrel is small for about a second; hopping along an obstacle at an angle is slower than the hop looks.
- Evidence (ignored by Git): `docs/validation/squirrel-hero/motion/`.

## 2026-12-26 — Leaps, landing and floating

- Reported as awkward: the big jumps (legs hardly part, no feeling of a leap), limbs that close mechanically on landing, and a stutter instead of floating on the way down. Causes found:
  - The body moved from one hold to the next without a crouch or a push, legs hanging, and turned on the spot at the top of the trunk.
  - The tour measured its own length in 400 steps, so its speed swung between 10.3 and 17.7 units/s, by up to 7.3 in one frame. A pressed key added its full speed at once, plus a jump of a third to half a unit.
  - All four limbs folded together in about 0.2 s, and choosing to land held the squirrel still for one frame and could turn it round on the spot.
- Changed: three real leaps in the departure, feet held on bark and bough, eased steering with soft limits, floating, curved landing plans and limbs that fold in turn. See `ARCHITECTURE.md`. Keys, steering range, landing envelope and tree margins are unchanged.
- Largest change of speed from one frame to the next (units/s, 60 frames a second, in the running piece): free glide 3.9 before, 0.1 now; pressing or releasing a key 38 before, 0.4 now; at the limit of the descent 28 before, 0.2 now; one landing after steering 20.6 before, 0.24 now. Over 30 landings planned from the tour the largest is 0.56.
- `npm test` 45/45, `npm run check` and `npm run build` passed.
- Tests changed: `flight` and `landing` use the finer length table; the head and tail clearance checks in `squirrel` now pose the leaps as the piece does. No limit was loosened. The finer tail check found the brush entering the wood during both crouches; it is now lifted clear. New tests: even tour speed, no jerk and staggered folding in landings, no sharp turns after steering, steering, ground clearance and floating (`gliding.test.ts`), and crouch, held paws and stretch in both leaps from three starting places on the bough.
- Landings from 59 points against the real obstacle list: neither the squirrel nor the trailing camera passes through a tree. Planning takes about 3 ms, 16 ms at worst. The pose calculation takes 0.54 ms a frame (0.52 before).
- Filmed at exact playback speed before and after: departure, landings in two clearings, glide with steering. No console errors.
- Not checked: real phones, Safari, and frame rate on an idle computer.
- Known limits: landings take longer because of the wider turns (median 11.9 s, before 9.3 s); ten of 318 steered starts still turn faster than 1.5 rad/s for a moment; at the very end of the 82-second tour the squirrel still changes from gliding to standing on the bough without a landing.
- Evidence (ignored by Git): `docs/validation/squirrel-hero/motion/leap-and-glide/`.

## 2026-12-26 — Trunk joint, plants, music and the way home

- Reported: the trunk looked cut, plants stuck through the squirrel, no music, and the return button was too prominent on the ground.
- Trunk: the curved lower trunk and the straight climbing trunk were two tubes whose end rings lay in different planes, which left a wedge open. They are now one surface; the climbing part keeps its exact shape. The new test `hero-tree` finds open edges in the bark; it fails on the old tree and passes on the new one.
- Plants: ferns, flowers and short grass now give way to the body and to the line of sight to the paws. Filmed on foot from the front, the side and behind.
- Music: the theme and its mixer come unchanged from the branch that introduced them. Measured in the browser at the audio output: silent and not downloaded before the sound button is pressed; then the waltz on the oak, the strings in flight and the waltz again after a landing.
- Way home: a small line of text in the lower left corner while grounded, 76 by 32 pixels at 390×844 with a mouse and 44 high on touch screens. **R** and the click still work.
- `npm test` 46/46, shared tests 44/44, `npm run check` and `npm run build` passed. No console errors.
- Not checked: real phones, Safari, and these changes by night.

## 2026-12-26 — One branch: motion, scenery and music together

- The scenery work (softer shadow, dissolving trees, falling water) and the theme now live on the same branch as the squirrel. All further work on this piece happens there.
- Read again after merging: the per-frame part of `scene.ts`, where both sides had changed the same lines, and the plant shader, where growing in and parting under the squirrel now run one after the other.
- Adjusted to the new motion: the strings and the rush of air start when the hind feet leave the tree (scene second 9.10, before about 9.5), and the thud of the landing sounds when they meet the grass instead of 1.3 s later, after the last hop. The waltz returns 3.6 s after that. The shadow follows the floating body rather than its path. Times were read from the sound calls in the running piece.
- Filmed on the merged version: walking, the whole departure, glide, landing, falls, distant trees and the trunk, by day; glide, falls, trunk and walking by night. No console errors.
- `npm test` 50/50, shared tests 47/47, `npm run check` and `npm run build` passed.
- Not checked: real phones, Safari, and the assembled gallery build.

## 2026-12-26 — Fewer buttons, common keys, free landings and a way back up

- Asked for: as little on the screen as possible with the rest behind the gear, sound from the start, a key for running, no pause and no return button, no leaves through the squirrel, WASD to move and arrows to look, a clear way to fly again, and steering during the descent with a landing at the nearest island.
- Played with real key presses in one run (1180×740): bough, tour, look, steer, land with a key held, walk, run, leap from the grass, tour again, turn back up out of a landing. No console errors, 119 fps headless. The fastest frame of the body was 17.8 units/s, so nothing jumped between the states.
- 200 steered descents and 36 take-offs in numbers, with the real trees: no way in and no way up touches the leaves, and every take-off joins the tour, half of them within 13 seconds, the slowest after 34.
- Walked up to a fir and beside round crowns and looked from four sides. The squirrel stops at the skirt with its nose, and a tree in front of the view thins out.
- Seen while checking and repaired: the stones round the oak and the roots of the oak floated above the slope, and its trunk could be walked through at the foot.
- Phone size 390×844 with touch, day and night; the bare page, and the built page inside the gallery's frame in English and Korean, wrapped by a private copy of that build step.
- `npm test` 56/56, of these six new for the open flight, landing places, the leap and the two paces; shared tests 47/47; `npm run check` and the production build passed.
- Not checked: real phones, Safari, and the gallery's own build.
- Limits: solid things that thin out show a fine dot pattern when they are very close. Steering stops working in the last three seconds before the touch.

## 2026-12-26 — A branch that grows, falls with a source, and a real walk

- Reported: a step in the departure bough, a bough that left the trunk at a right angle, falls that began abruptly on the grass, and an awkward walk and run.
- Bough: the step was the joint of two tubes. Trunk, departure bough and high bough are now one skin each and grow out of the trunk at about 55°. The departure bough rises 12° instead of 7°, and the squirrel leans with it. A new test feels along the bark for steps; it fails on the old tree.
- Falls: each of the six now has a spring and a stream that winds to its lip, with stones, ferns and flowers along it. Plants no longer stick through the falling sheet. The squirrel can wade through a stream; landing places keep 5 m away. New test: water never runs uphill, meets the sheet without a gap or a fold, and stays above the ground.
- Gait: frame times on foot were no worse than in flight, so the cause was the motion itself: walking was the running bound played slowly. Walking now sets one foot after the other with a level back, and a run takes longer, calmer bounds (3 units, before 2.7). Tests check that two feet always carry a walk, that a run leaves the ground, and that planted paws do not slide.
- The table for even speed on the tour is twice as fine: the higher bough had brought the deviation to 4.05 %, now 1.2 %.
- Filmed: walk and run from the side; oak and falls from several sides by day, and from the front by night; wading; and one run with real key presses from the bough to a landing and back to the tour. No console errors, 119 fps at 1180×740.
- Cost, previous and present build taken in turns at 2220×1245 while another program kept the processor busy: 9.3 to 9.9 ms before and 9.5 to 10.5 ms now for a frame of the bough or the flight; 6 more draw calls.
- `npm test` 59/59, shared tests 47/47, `npm run check` and `npm run build` passed.
- Not checked: real phones, Safari, and the gallery's own build.
