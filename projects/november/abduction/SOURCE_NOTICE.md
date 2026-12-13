# The Abduction

Reference by [javpixel_art on X](https://x.com/javpixel_art/status/2125403467942654008).

A 76-second shot through a wet filling station toward a herd and a hovering saucer. The camera, van, shop displays, cattle, reflected lights, volumetric beam and ambient effects are local creations. The timeline follows eleven sampled moments in the original.

The distant trees, hills and clouds use `pasture.webp`, a panorama generated for this study with OpenAI ImageGen and encoded as WebP.

The separate instrumental `score.mp3` was generated via Higgsfield with ElevenLabs Music v2.5. See [music and sound](../../gallery/SOURCE_NOTICE.md#music-and-sound).

Local implementation and gallery integration © 2026 [AIB Inc.](https://www.aib.vote), GNU GPL v3. External code and artwork retain the licenses identified above. The poster and silent preview are recordings of the locally running scene.

## Run this study

With Node.js 24 or later, run `npm ci`, `npm test` and `npm run build` in this directory. Serve `dist/` over HTTP or use `npm run dev`. Space toggles playback, the timeline seeks, and the speaker toggles sound. Playback starts paused when reduced motion is requested.

## Playback checks

- At 45 seconds, eight cows are in the pasture. Only one enters the beam. The hatch opens before boarding and closes before launch.
- At 70.92 seconds, the camera falls. It settles at 71.15 seconds, holds for a second, then the eyelids close. Full black lasts from 73.60 to 75.60 seconds. The opening returns at 76 seconds.
- The renderer reuses the tone-mapped frame during the hold and lid movement, invalidates it on resize and skips scene rendering during full black. Seek to the fall and back to verify deterministic playback.
