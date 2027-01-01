# Seaside Skate

Single-player skateboarding by the sea. Steer, push and brake with the arrow keys or WASD. Press Space for an ollie, and P or Escape to pause.

| Keys | Trick |
| --- | --- |
| J, K, L | Kickflip, Pop Shove-it, Heelflip |
| J+K, K+L, J+L | 360 Flip, Varial Heelflip, Hardflip |
| Hold I in the air, after a direction or on its own | Indy, Mute, Melon, Nosegrab, Tailgrab |
| Hold left or right in the air | 180 and 360 spins |
| Hold U on the ground | Manual, balanced with forward and back |
| Land on a rail, with a direction or at an angle | 50-50, Boardslide, Nosegrind, 5-0 |

Z, X, C, V and B do the same as J, K, L, I and U for a right hand on the arrow keys. On touchscreens, drag to steer and tap to jump. In the air, swipe left, down or right for a flip, diagonally for a combined one, and up to grab. The settings panel lists every control and trick. Each jump with Space or a tap also teaches one trick: time slows down while a card shows its keys, until every trick on the list has been done once.

The original seaside park concept was inspired by @tobi / Shopify. The local game uses an original procedural skate park and skate physics, and an original skater whose movements are calculated in code. The gallery images and silent video are recordings of this game.

The Sound button turns on the board, the sea and the gulls. The mixer in `sound.ts` blends the [sound effects](#sound-effects) with procedural wind, surf, splashes and board sounds. Sound starts on the first riding key or the Sound button.

Three two-way piers lead back to the original plaza. Ride straight from the start to jump through Sky Ring, weave through the three Tide Run gates, or grind a High Line rail for at least half a second. The striped tabletop by the sea can be jumped from either side. The geometry, signs, gulls and motion were created in code by AIB Inc.

The skateboard, its deck graphic, and the finishes of the concrete, paint, steel and cloth are drawn in code (`board.ts`, `finish.ts`, `rail.ts`). They show no real brand.

© 2026 [AIB Inc.](https://www.aib.vote), GNU GPL v3. External libraries retain their respective licenses.

## Coastal environment

Four original 2172 × 724 WebP views created with the built-in OpenAI image generation tool are stored alongside `coast.ts` in `projects/november/commerce-globe/`. The four sectors overlap at the horizon. The near water is generated procedurally in `ocean.ts` and samples a small reflection map of the same coast.

### riviera.webp

```text
Generate one very high definition 3:1 extra-wide landscape environment texture for an original seaside skate game. A single continuous ultra-clear cinematic daylight coastal vista, very fine crisp detail, sunlit photoreal 3D game environment with vibrant but natural color and precise outlines. Deep focus, high resolution. No painterly blurring. Eye is 3m above the sea looking straight out across an expansive sunny Mediterranean bay. Perfectly level horizontal panoramic projection, no fisheye. Horizon line at 66% of the image height from the top. Bright azure summer sky grading to a pale sky-blue band above the horizon, scattered airy sunlit white clouds. Sun high from upper left outside frame. Bottom third entirely turquoise-blue seawater with gently rippling blue reflections. The feature is a gorgeous, very detailed sunny seaside town on a coastal island, broad and close across the bay. Its long crescent of warm ivory sandy beach and pale foamy surf, unbroken promenade with individual tall palms and rocky breakwater are clearly visible BELOW all architecture. Sunlit cream and apricot Mediterranean arcades and terracotta tile villas climb verdant hills backed by layered blue mountains. A cluster of 3 sparkling light blue glass midrise apartments with crisp balconies a little LEFT of center. Beach and palms center, dramatic piled rocks at right and one white sailboat off the rocks. Highest ridge at 26 percent down from top. Land fills most of middle 80% of the width, tapering to sea at both ends. IMPORTANT both the leftmost and rightmost 9% of the picture must be empty clear sky and uninterrupted open ocean all the way to the horizon, no clouds, no boats or land there. No foreground objects, no nearby shore, no people, no text, no border, no UI, no branding. Output widest panorama possible, 3:1.
```

### windward.webp

```text
Generate one very high definition 3:1 extra-wide landscape environment texture for an original seaside skate game. A single continuous ultra-clear cinematic daylight coastal vista, very fine crisp detail, sunlit photoreal 3D game environment with vibrant but natural color and precise outlines. Deep focus, high resolution. No painterly blurring. Eye is 3m above the sea looking straight out across an expansive sunny Mediterranean bay. Perfectly level horizontal panoramic projection, no fisheye. Horizon line at 66% of the image height from the top. Bright azure summer sky grading to a pale sky-blue band above the horizon, scattered airy sunlit white clouds. Sun high from upper left outside frame. Bottom third entirely turquoise-blue seawater with gently rippling blue reflections. The feature is a low, rocky green island with a small wind farm, a series of EXACTLY FOUR elegant white three-blade wind turbines set well apart along the grassy crest, bases firmly on land high above a beautiful sunlit ochre craggy cliff shore. Detailed stone strata, bright shrubs and groves of pines. The tallest blade tip is 24 percent down from top. On the left of this island one distant white sailboat for scale. The island spans about 64% of the panorama width including smaller rocky outcrops, open blue water at both ends. No buildings. IMPORTANT both the leftmost and rightmost 9% of the picture must be empty clear sky and uninterrupted open ocean all the way to the horizon, no clouds, no boats or land there. No foreground objects, no nearby shore, no people, no text, no border, no UI, no branding. Output widest panorama possible, 3:1.
```

### offing.webp

```text
Generate one very high definition 3:1 extra-wide landscape environment texture for an original seaside skate game. A single continuous ultra-clear cinematic daylight coastal vista, very fine crisp detail, sunlit photoreal 3D game environment with vibrant but natural color and precise outlines. Deep focus, high resolution. No painterly blurring. Eye is 3m above the sea looking straight out across an expansive sunny Mediterranean bay. Perfectly level horizontal panoramic projection, no fisheye. Horizon line at 66% of the image height from the top. Bright azure summer sky grading to a pale sky-blue band above the horizon, scattered airy sunlit white clouds. Sun high from upper left outside frame. Bottom third entirely turquoise-blue seawater with gently rippling blue reflections. The feature is a peaceful open sea view with very distant, low receding blue mountain islands in atmospheric perspective and a trio of small, elegant white sailing yachts widely spaced across the bay, proud white sails catching sunlight. A very small rocky islet with pines to the far right at 80 percent across. The tips of the masts are around 48 percent down from the top. Emphasize open water and airy towering sunlit cottony cumulus clouds. No buildings. IMPORTANT both the leftmost and rightmost 9% of the picture must be empty clear sky and uninterrupted open ocean all the way to the horizon, no clouds, no boats or land there. No foreground objects, no nearby shore, no people, no text, no border, no UI, no branding. Output widest panorama possible, 3:1.
```

### beacon.webp

```text
Generate one very high definition 3:1 extra-wide landscape environment texture for an original seaside skate game. A single continuous ultra-clear cinematic daylight coastal vista, very fine crisp detail, sunlit photoreal 3D game environment with vibrant but natural color and precise outlines. Deep focus, high resolution. No painterly blurring. Eye is 3m above the sea looking straight out across an expansive sunny Mediterranean bay. Perfectly level horizontal panoramic projection, no fisheye. Horizon line at 66% of the image height from the top. Bright azure summer sky grading to a pale sky-blue band above the horizon, scattered airy sunlit white clouds. Sun high from upper left outside frame. Bottom third entirely turquoise-blue seawater with gently rippling blue reflections. The feature is a picturesque rocky headland with a single elegant tall white masonry lighthouse with red cap and keeper's cottage near center. Dark green umbrella pine groves, terracotta roof villas on the right, rugged golden rocky cliffs meeting a tiny sandy beach, and receding blue foothills behind. A few seabirds. Highest point is the lighthouse at 25 percent down from the top. Land fills middle 74% of panorama width tapering at both ends to ocean.  IMPORTANT both the leftmost and rightmost 9% of the picture must be empty clear sky and uninterrupted open ocean all the way to the horizon, no clouds, no boats or land there. No foreground objects, no nearby shore, no people, no text, no border, no UI, no branding. Output widest panorama possible, 3:1.
```

## Music

AIB Inc. generated four instrumental hip-hop tracks for Seaside Skate with Suno. The game uses local MP3 audio streams without embedded artwork. The recordings are subject to the service terms and are separate from the code license.

- `sounds/pier-pressure-1.mp3` and `sounds/pier-pressure-2.mp3` — Pier Pressure [1](https://suno.com/song/bf6ebc7c-568c-4e27-b0b2-51bd9aed0645) and [2](https://suno.com/song/f800aca3-717b-4d15-9ad9-6f6c48d67ae8).
- `sounds/concrete-relay-1.mp3` and `sounds/concrete-relay-2.mp3` — Concrete Relay [1](https://suno.com/song/1b9f664d-72be-463a-ac74-cafa743f21db) and [2](https://suno.com/song/6bad6dd3-953a-42aa-b28e-f0e8a2b5b912).

The previous soundtrack `session.mp3` is an instrumental generated for this work with ElevenLabs Music v2.5 via Higgsfield on a paid plan. AIB Inc. cut it so that 24 bars repeat without a gap. It is a separate recording subject to the service terms. See [music and sound](../../gallery/SOURCE_NOTICE.md#music-and-sound).

`cheers.mp3` holds six short shouts: "Great!", "Nice!", "Perfect!", "Awesome!", "Amazing!" and "Let's go!". They were generated for this work with Seed Audio 1.5 via Higgsfield on a paid plan, with four of its preset voices. No voice was cloned for it. AIB Inc. trimmed them, set them to one loudness and added a faint echo. They are subject to the service terms too.

## Sound effects

- AIB Inc. generated two original effects for this work using OpenAI Sound. `sounds/gull.m4a` and `sounds/gull-pair.m4a` are separate calls from one take. `sounds/pier.m4a` is an eight-second crossfade loop from the other, with small waves against pier pilings. The files were filtered, levelled and encoded in AAC for this work. No external field recordings were used for these three files.

- `sounds/wheels.m4a` is cut from [Freesound 398883](https://freesound.org/s/398883/) by PHetish, released under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Checked on 26 December 2026. AIB Inc. made it repeat without a gap.
- `sounds/grind.m4a` and `sounds/landing.m4a` were generated for this work with Mirelo SFX 2.0 via Higgsfield on a paid plan in December 2026. AIB Inc. cut and levelled them, and laid short pieces of the grind end over end so that it can repeat. They are separate recordings subject to the service terms. The code license does not extend to them. They are here to be played inside this work. Do not offer them as standalone files or use them to train AI models.

## Skater

`skater.glb` (1.7 MB, 36,822 triangles, 35 bones) is an original character made for this work with generative tools on paid AIB Inc. accounts. It is not based on a photograph or on a real person, and it shows no brand marks. The skater carries no recorded animation: `stance.ts` and `figure.ts` calculate every pose while the game runs.

1. AIB Inc. chose a concept picture of the character: a 22-year-old man with a black ribbed beanie, coral headphones, a cobalt-blue hoodie, loose indigo jeans and black skate shoes.
2. The Seedream 5.5 image model in Higgsfield redrew that picture as four views in an A-pose, with the prompt below.
3. The multiview model v3.5 in Tripo Studio turned the four views into a textured mesh of 399,810 triangles.
4. Blender scripts written for this work reduced the mesh, unwrapped it, baked its colour, roughness and normals, corrected the colours, laid the soles flat, and added the knit ribs, the drawstrings, the eyelids, the skeleton and its weights.

```text
Character model sheet for 3D modelling: the SAME young man as in the reference picture, redrawn in a strict symmetrical A-pose, four orthographic full-body views side by side on one row, same scale, feet on the same baseline, evenly spaced, nothing overlapping. View 1: exact FRONT. View 2: exact LEFT SIDE profile, facing the left edge of the picture. View 3: exact BACK. View 4: exact RIGHT SIDE profile, facing the right edge of the picture.

Pose: standing upright, both arms straight and raised away from the body at 45 degrees, elbows straight, a wide clear gap of background between each sleeve and the torso, palms facing down, relaxed open hand with five clearly separated fingers. Legs straight and parallel, feet shoulder-width apart and pointing straight forward, a clear gap of background between the two trouser legs from the crotch down to the shoes. Head level, looking straight ahead. In the two side profiles the arms point toward and away from the viewer.

Identity: 22-year-old ADULT man with realistic adult proportions, seven heads tall, long legs (legs are half of the total height), broad adult shoulders, defined jaw, smaller head than in the reference. Warm brown skin, friendly calm face with closed-mouth slight smile, open brown eyes, dark curly hair showing under the front and back of a black ribbed knit beanie with a folded cuff, coral over-ear headphones worn over the beanie, oversized cobalt-blue hoodie with hood lying down on the back, kangaroo pocket, ribbed cuffs and hem. NO drawstrings on the hoodie, plain collar. Loose straight indigo denim jeans with fewer folds, hems ending just above the shoes. Black skate shoes with plain matte black suede sides, coral laces, thick cream rubber soles; shoe sides are completely plain: no stripe, no logo, no text.

Style: high-end animated feature film 3D character render, clean simple shapes, same materials as the reference. Perfectly flat even studio lighting, no cast shadows, no rim light, no dark shading, plain light grey background. No text, no labels, no props, no logos.
```
