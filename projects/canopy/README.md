# Under the Canopy

A standalone Three.js study of a bird crossing a sunlit opening in the forest.

From the Wonderworks root, run `node scripts/link-tools.mjs` if the shared tools are already installed. Start with `npm run dev --prefix projects/canopy` and open http://127.0.0.1:4191/. WebGL 2 is required. The page has no network asset dependencies.

Click, tap or press Space to pause and resume. Sound defaults to on. If autoplay is blocked, tap the scene or press Space to start sound. The speaker button or M toggles mute. R resets the picture and audio. Opening `?t=12` starts paused at 12 seconds. Reduced-motion mode also starts paused.

The 108-second stereo track spans six flights. To rebuild it from the Higgsfield / ElevenLabs Music v2.5 score and synthesized effects, run `node --experimental-strip-types audio/mix.mjs` in this directory with FFmpeg available.

Run `npm test --prefix projects/canopy` and `npm run build --prefix projects/canopy` to verify the path and build the standalone site and its single-file edition in `dist/Under-the-Canopy.html`. See [scene notes](../../docs/CANOPY.md) for framing, animation and limitations.

© 2026 AIB Inc. (https://www.aib.vote) · GNU GPL v3. Three.js is distributed under the MIT license. The user-supplied reference recording is excluded from the source and build.
