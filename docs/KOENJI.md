# Kōenji · 17:23

Run `npm run dev --prefix projects/november` and open [the station run](http://127.0.0.1:4190/koenji/). The shared Vite configuration discovers the new entry. The gallery catalog also drives the standalone ZIP. [Visual sources and modelling limits](../projects/november/koenji/SOURCE_NOTICE.md)

## Shot plan

The reunion edit runs for 30.35 seconds. Dragging, scrubbing and portrait framing remain available.

| Time | Camera and scene |
| --- | --- |
| 0–10.5 s | Look north over track 4 toward the shops and slowly lift the gaze to the sunset |
| 10.5–12.3 s | Turn toward the approaching motor and catch the cab |
| 12.3–19.4 s | Push off at the chorus, sprint past the vending machines and stay right of the stairs |
| 19.4–25.6 s | Cross between columns and run alongside the decelerating train |
| 25.6–27.27 s | Shorten the last steps at the first doorway |
| 27.27–30.35 s | Open both sets of doors and start the whiteout as soon as the woman appears |

## Collision reunion

The local export is `local-assets/koenji/Koenji-1723-Reunion-v10.mp4`. A continuous passage of the supplied track runs from 39.50 to 68.13 seconds with a short reverberation tail. The player loads `koenji/collision.mp3` (256 kbps stereo) in development, in the gallery and in the standalone download. The mix already contains the train and footsteps. If the file fails to load or decode, the player synthesizes just the station effects. The gallery thumbnail video is silent. The original master and local WAV stay out of the repository. If autoplay is blocked the opening still waits for Play with sound. Reduced motion and explicit time links remain paused. Replay returns to the beginning after the whiteout.

The camera travels about 75 m in 48 footfalls. The train stops at 26.81 s. The first doors reveal a [standing passenger](../projects/november/koenji/reunion-character.png) 1.61 m inside the car. The 1.735 m figure uses a fixed 2.5D surface. A raised hand, the face and the leading boot project toward the viewer, and the scarf trails behind. Its shoes meet the carriage floor. Hanging straps, the passenger and the [skyline](../projects/november/koenji/reunion-sky.png) sit at different depths. The camera dips slightly to put her eyes in the upper third of the frame. The whiteout begins at the first glimpse of her through the gap at 27.40 s. The light builds as the doors slide apart and reaches full white at 29.12 s. The [illustration prompts](#reunion-illustration) document the assets.

The motor, axle pairs, displaced air and brakes in `rail.ts` follow the same deceleration curve as the train mesh. The first paint uses an inline dark background and a responsive still of the opening shot. Check it by delaying script loading, then allowing the WebGL frame to replace the still on readiness.

## Implementation and verification

The camera and train use absolute film time. Local +X points north and −Z points west. The projection uses a wider vertical angle in portrait. Like Last Train, the scene uses the shared studio renderer helpers and canvas lettering. Repeated shapes are instanced by material. The sky shader subtracts the camera position from world-space vertices. To check the alignment, isolate the sky and look along the directional light vector at 0, 12, 25 and 28.6 seconds. The sun disc should stay centred as the camera translates. The sun shadow map covers the full run and stays fixed while the train brakes. Only opaque station components cast shadows. The final pass combines depth-based contact shading and a reduced-resolution blur of bright surfaces.

Use `?t=0` to start paused or `?t=11.8` to inspect the arriving train. In `?capture&t=0` mode, `window.renderAt(seconds)` returns the current JPEG as base64 without controls. Capture uses viewport pixels up to 2560 × 1440. Sample frame indices 0–1820 divided by 60. The stereo signal returned by `soundtrack()` in `ambience.ts` uses 48 kHz interleaved float samples. For a regression check, run `node --test projects/november/koenji/walk.test.mjs`.

## Earlier versions

### Second lighting and materials pass

- `finishes.ts` generates repeatable surface detail for paint, metal, concrete and shop façades. The nearest tactile tiles have raised studs aligned with the printed pattern.
- `sunset.ts` separates the warm sky and lavender ambient light from the highlights, samples depth for the sun shafts and ties dust positions to film time. `glazing.ts` captures the platform once for the display glass and train windows. This approximation keeps moving objects out of the live reflection calculation.
- `drinks.ts` combines 72 lathed containers into one mesh. `labels.ts` draws the 24 packages and `kiosk.ts` places matching prices, warm and cold selectors, payment equipment and promotional cards.
- Check the opening lightbox at 0 s, train windows at 4.9 s, both displays at 11 s, LED boards at 17 s and street signs at 20 s. The local second export is `local-assets/koenji/Koenji-1723-v2.mp4`. Its soundtrack and cut length match the first export.

### Daylight and walking pass

The third export is `local-assets/koenji/Koenji-1723-v3.mp4`. It uses a fresh stereo track generated from `ambience.ts`. The running time and 60 fps sampling are unchanged.

- `walk.ts` defines a 29-step route shared with the audio. Each landing records time, westward distance and weight. Separate curves guide the shoulders and gaze. A short time window smooths turns, and step phase drives lateral displacement, eye height and horizon correction. Motion remains repeatable when seeking.
- `umbrella.ts` models the eight folds, hem, tie, hardware and bent grip. `platform.ts` adds column shoes, fasteners, conduits, unlit fluorescent tubes and service panels. Paint, cladding, concrete, stone chips and worn edges are generated locally.
- `sunset.ts` uses sky visibility for the flare, pulls focus from the umbrella to the platform, and simulates a short shutter during pans. Pausing the interactive player removes directional motion blur for inspection. The vending display and indicator lamps retain their light.

Check the umbrella and its shadow at the start, the turn toward the train around 4.5 s, the shorter strides at 10–11.5 s and the turn back to the light at 18–20 s.


## Reunion illustration

Generated with the built-in image generation tool. The original v6 reference is `projects/november/koenji/reunion.png`.

> Create one square full-bleed hand-drawn Japanese theatrical anime key illustration for a profoundly moving reunion, standalone still. A completely original Japanese adult woman age 25, standing just INSIDE a Tokyo commuter train, seen from the platform looking straight into her eyes. She looks directly at us with sudden recognition, a genuine joyful luminous open smile and glistening moist eyes, a tiny tear sparkling at the lash line. She has deep dark chestnut shoulder-length hair, side-swept wispy bangs and fine flyaway strands catching the sunset with a soft breeze, expressive warm brown eyes. She wears a classic cream button front blouse, a muted vermilion red lightweight scarf fluttering to the right and a dark teal shoulder bag strap over one shoulder. One hand near her chest gently holding the bag strap. Realistic adult human proportions with beautiful precise anime draftsmanship. She is absolutely centered horizontally, straight on. Frame from the top of her head to the hips with some space above the hair, her eyes should be 34 percent from the top and exactly halfway across the image. Her face is large enough to read, the crown of her hair is at about 12 percent of image height. Behind her the soft and luminous interior of a Japanese suburban railway car, a few cream hanging strap handles near the top corners, a strip of window with blazing golden late afternoon sky, softly blurred city in warm backlight. Absolutely no seats or benches visible anywhere, no other people, NO door frames or sliding doors or foreground elements, no border, no text, no letters, no logos. Cinematic delicately inked 2D cel animation, exquisite hair highlights, controlled few-tone face shading, watercolor painted background in lavender shadows and honey sunshine, brilliant warm light outlining her silhouette, tiny floating sunlit particles. Her face is clear and slightly shaded, maintain rich dark hair, no white haze over face. Not 3D or photorealistic.


### Reunion passenger

The built-in image generation tool produced the final transparent figure for the 2.5D surface. The original v6 reference informed the skyline edit.

> Create a single isolated full-body character asset for a high-end Japanese animated romance short, on a truly transparent background. Portrait 2:3, maximum detail and maximum resolution. One original adult Japanese woman age 26 seen straight on at standing eye height. Use a gorgeous cinematic 2.5D anime feature look: finely modeled soft three-dimensional shading within a delicate hand-drawn silhouette, exquisite subtle colored linework, natural face anatomy, carefully sculpted cheeks, delicate nose shadow, luminous detailed irises, warm peach subsurface light in her ears and cheeks, clear beautiful highlights in the dark hair, convincing layered painterly fabric volume, subtle occlusion shadows and natural folds. No photorealism and no plastic doll appearance. Anatomically realistic slim adult proportions 7.4 heads high, full length from the crown to every shoe with tiny transparent margins. Body is very slightly turned, her weight on one foot, leaning forward a little in a spontaneous single step of recognition with her face straight toward the viewer. Both feet are clearly visible. She recognizes someone she loves after a long absence as the doors open. She looks straight into our eyes with a genuine, intimate and delighted smile, gently parted lips, softly flushed cheeks and warm bright dark hazel eyes with a hint of tears catching the light. Her right hand on viewer's left has just lifted into a small relaxed open-palmed hello beside her shoulder, natural delicate five fingers, away from face. Her other hand holds the handle of a small cognac leather handbag by her side. Distinct soft oval face, dainty earrings, dark espresso hair in a loose high ponytail lightly caught by a breeze flowing to the viewer's right, side-swept wispy fringe, curled strands framing her cheeks. Wearing an elegant unbuttoned deep peacock teal tailored wool coat with a soft drape down to mid-thigh, a fine warm ivory ribbed knit top, a narrow crimson silk scarf at her neck whose two loose ends trail gracefully toward the right, a softly pleated champagne-beige midi skirt, and brown leather ankle boots. Golden evening train window light from behind on viewer's LEFT, vivid amber rim lights kissing hair and coat, cool lavender shaded side, gentle reflected light on the face so the smile and eyes stay crisp and bright. Rich deep shadows contrasting bright warm highlights. No surrounding glow on the transparent background. Compose the face near the horizontal center of image. Entire silhouette, full ponytail, waving hand, scarf tips and feet inside frame. Single figure only, no scenery, no particles, no ground or cast shadow, no text, no graphic outline or border, no props other than her bag.

### Background through the carriage window

> Make a clean background plate of the view OUTSIDE the train, using this reference's same painted sky and sunset seen BEHIND the woman. It is essential that you completely REMOVE the person, hair, clothing, bag, strap, ALL train interior, train windows, all window frames, handles and rails. Fill the entire image with only this sunset cityscape, one wide exquisite Japanese 2D animated feature film background illustration. Panoramic wide landscape 16:9. View of the Tokyo rooftops from an elevated Tokyo commuter train at golden hour. The same poetic warm pink, gold, lavender and peach sunlit clouds fill the upper 55 percent of the frame, the low glowing setting sun off to the left at one third of the frame and just above the skyline, rich violet building silhouettes and rooftops softly backlit fading into the distance below, a few aerials and distant red lattice tower to the right. Beautiful evening halo from the left, sky still rosy. No close objects, no person, no train parts, no foreground cables, absolutely no type or logos. Full bleed.
