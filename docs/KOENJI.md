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
| 27.27–30.35 s | Open both sets of doors, reveal the woman, then let the sunlight fill the frame and hold white |

## Collision reunion

The local export is `local-assets/koenji/Koenji-1723-Reunion-v7.mp4`. A continuous passage of the supplied track runs from 39.50 to 68.13 seconds with a short reverberation tail. The authoring server loads `koenji/local-assets/collision.wav`. The ZIP and gallery build use only synthesized effects. If autoplay is blocked the opening still waits for Play with sound. Reduced motion and explicit time links remain paused. Replay returns to the beginning after the whiteout.

The camera travels about 75 m in 48 footfalls. The train stops at 26.81 s. The first doors reveal a [standing passenger](../projects/november/koenji/reunion-character.png) 1.61 m inside the car. The figure is an illustrated cutout on a 1.78 m high plane. Its shoes meet the carriage floor. Hanging straps, the passenger and the [skyline](../projects/november/koenji/reunion-sky.png) sit at different depths. The camera dips slightly to put her eyes in the upper third of the frame. The lens projects a warm glow from the opening and fades to full white by 29.94 s. The [illustration prompts](#reunion-illustration) document the assets.

The motor, axle pairs, displaced air and brakes in `rail.ts` follow the same deceleration curve as the train mesh. The first paint uses an inline dark background and a responsive still of the opening shot. Check it by delaying script loading, then allowing the WebGL frame to replace the still on readiness.

## Implementation and verification

The camera and train use absolute film time. Local +X points north and −Z points west. The projection uses a wider vertical angle in portrait. Like Last Train, the scene uses the shared studio renderer helpers and canvas lettering. Repeated shapes are instanced by material. The sun shadow map covers the full run and stays fixed while the train brakes. Only opaque station components cast shadows. The final pass combines depth-based contact shading and a reduced-resolution blur of bright surfaces.

Use `?t=0` to start paused or `?t=11.8` to inspect the arriving train. In `?capture&t=0` mode, `window.renderAt(seconds)` returns the current JPEG as base64 without controls. Sample frame indices 0–1820 divided by 60. The stereo signal returned by `soundtrack()` in `ambience.ts` uses 48 kHz interleaved float samples. For a regression check, run `node --test projects/november/koenji/walk.test.mjs`.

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


### Full-length cutout

The built-in image generation tool used the original v6 reference for both edits.

> Edit this reference illustration to make a character-only full-body cutout for compositing in the same Japanese animated film. Preserve this EXACT adult woman's character design and the reference expression, the same teary joyful eyes, smile, hair silhouette, linework, golden light, skin tone, soft cel shading and clothing. Continue the illustration down from the waist. Show the complete standing woman head to toe with anatomically natural adult proportions, 7.3 heads tall. A tall slim 25-year-old Japanese woman seen straight on at standing eye height, looking directly at us with a beautiful genuine open smile and sparkling teary eyes, one hand holding her dark teal bag strap at her chest exactly as in the reference, other hand naturally relaxed beside her body. Keep the red scarf softly flying to frame right, the creamy blouse with sleeves rolled up, a dark charcoal navy high-waisted pleated midi skirt softly moving at her calves, and low brown leather shoes. Her weight rests on one foot with her other foot a small step forward. Warm honey sunset rim light, breeze in her chestnut hair, exquisite high quality completely hand drawn cinematic 2D anime. The subject fills almost the whole height with just a small clear margin above her hair and below her shoes. Portrait format. Absolutely transparent background, isolated woman alone, remove sky, entire train interior, handles and floor. No rectangular backdrop, no text, no shadow on ground, no borders. Do not crop any part of the person or the scarf.

### Background through the carriage window

> Make a clean background plate of the view OUTSIDE the train, using this reference's same painted sky and sunset seen BEHIND the woman. It is essential that you completely REMOVE the person, hair, clothing, bag, strap, ALL train interior, train windows, all window frames, handles and rails. Fill the entire image with only this sunset cityscape, one wide exquisite Japanese 2D animated feature film background illustration. Panoramic wide landscape 16:9. View of the Tokyo rooftops from an elevated Tokyo commuter train at golden hour. The same poetic warm pink, gold, lavender and peach sunlit clouds fill the upper 55 percent of the frame, the low glowing setting sun off to the left at one third of the frame and just above the skyline, rich violet building silhouettes and rooftops softly backlit fading into the distance below, a few aerials and distant red lattice tower to the right. Beautiful evening halo from the left, sky still rosy. No close objects, no person, no train parts, no foreground cables, absolutely no type or logos. Full bleed.
