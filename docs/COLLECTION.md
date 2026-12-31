# Wonderworks collection

Wonderworks is a browser gallery and motion workshop for beginners and experienced creators. Preserve the authored rendering, controls and visual quality of each simulation. If the required graphics path cannot run, show its recording and label it clearly. Themes, actions, technologies and runtime environments are independent tag sets. One work can have multiple tags in each group. The gallery lists 57 works in exhibition order. Aquarium is 36, Studio 8277 is 37, From Quarks to the Cosmos is 38, Soft Serve is 39, Moonlit River is 40, Mountain Fog is 41, Dusk in a Bukchon Alley is 42, Twenty Ways to Move is 43, Pythagora Switch is 44, Ink Flow Simulator is 45, The World’s Tallest Structures is 46 and Christmas Beneath the World Tree is 47. Gacha Yokocho is 48, Plush Parlor is 49, Galileo’s Drop is 50, Reefbreak is 51, Parallax is 52, Handcraft is 53, Chameleon is 54, Kuroshio is 55, Good Dog is 57, Small Hours is 58 and Highline is 59. Number 56 is reserved for a work that is still in preparation. Exhibition numbers are permanent. A reserved or withdrawn number can leave a gap in the public sequence, as 35 does. The collection uses a responsive grid. The credits, original links in the attribution list and licensed downloads stay available.

## Browse

- Each work receives four nonempty arrays. Use concise established labels from `projects/gallery/src/tags.ts`. Add a new tag only for a useful distinction. A tag describes a capability and never loads a module.
- Search by name, exhibition number, tag, technique or credited artist. For example, `/ja/?find=경복궁#collection` uses a Korean title in the Japanese gallery. The language links in the footer keep the current filters, search and anchor. The guides have their own footer links to the same page in each language.
- Selected tags narrow the grid to works with all of those tags. Tag order follows frequency, then alphabetical order.
- A local example is `/?tag=Water&tag=Observe#collection`. Use `group` to open a category. Legacy `q`, `match` and `view` settings are removed. Use More for details and Fruit Jelly variations. Launch opens the work, Code opens its GitHub folder and Guide opens its entry in Prompts & Skills.
- Every visible card loops its muted recording. Pausing a card keeps it paused across scrolling. Cards release their videos when hidden or offscreen. Use the preview button, hold a preview or press Space on its link to toggle playback, including with reduced motion. More reveals WebGPU requirements and the Fruit Jelly variation controls.

## Inside a work

The top-left logo returns to the collection. Previous and next works are available in Settings. The top right holds playback, sound, photo and settings, in that order when available. Settings contains fullscreen on supported browsers. The original scene, instruments and gestures continue to run inside each project. The [controls guide](CONTROLS.md) covers the shortcuts and exceptions.

The gallery keeps a poster in place until the work signals its first frame. Large downloads use observed byte counts against the recorded first load in `loads.json`. The cathedral, book and scale journey report their own preparation progress. Other scenes use an indeterminate bar. A long wait offers a retry. An unavailable entry module leaves a localized error, a retry and the way back to the collection.

## Add a work

Use the repository tools on Node 24. Once dependencies are available, run `npm run work:new -- paper-sun "Paper Sun"`. This creates a private directory in `drafts/paper-sun` without installing packages. Existing destinations are refused. Use `npm run dev --prefix drafts/paper-sun` and `npm run build --prefix drafts/paper-sun`. Complete the artwork, metadata and source notice. A metadata-only draft does not contain scene code. Never overwrite a work in another checkout.

The starter uses TypeScript, Vite, Three.js and WebGL 2. It shares the gallery's installed toolchain via local links. Keep the entire work portable. Store models and textures under its public folder with relative paths. Use glTF/GLB for geometry, KTX2 for compressed maps when a Basis decoder is provided, and keep the Blender authoring project outside the delivery bundle unless its license allows redistribution.

1. Confirm the work is ready to list and the destination under `projects/` is unused. Move the finished directory there. The runtime and dependency links work under both parents. Mark the entry in `work.ts` as published and fill in subtitle, description, controls, license and attribution. The public ID is the folder name for new works.
2. Import the default entry in `projects/gallery/src/published.ts` from `../../paper-sun/work.ts` and append it to entries. Record the verified ID separately at the end of the release baseline in `scripts/check-site.mjs`. Do not reorder or renumber existing works.
3. Place the reviewed 3:2 JPEG poster and 30-second silent MP4 at `projects/gallery/public/media/previews/paper-sun.{jpg,mp4}`. Follow [recording instructions](VIDEO-PREVIEWS.md). A new recorded interaction needs its own shot plan in `scripts/preview-actions.mjs`. Run `npm run update:dates` to record the film's length and the work's date.
4. Add the effect question, principle, two source paths and symbols relative to the GitHub folder, build instructions, two optional follow-ups and a visual check to `projects/gallery/src/lessons.ts` before running `npm run check:registry` and `npm run check:release`. Add the Korean and Japanese title, subtitle, description and specs to `projects/gallery/src/locales/ko.ts` and `ja.ts`, and the guide without its source paths to `lessons.ko.ts` and `lessons.ja.ts`. Until then the work appears there in English and the release check names it. Cards, guides, metadata, sitemap and search index consume the same registration. Confirm the linked source directory is present. Changes in the gallery tree are local until separately released.

5. Check the home page and Prompts & Skills together. Start from the intended release revision and compare its published IDs with the current target branch. An old checkout can pass its own tests while missing recent works. Use the same build for both pages. In English, Korean and Japanese, each home card must link to the matching guide in the same position on the guide index. Check the affected work’s poster, demo, source references, prompts, individual Markdown and combined `prompts.md`. The registration and lessons generate these files. Never edit `dist/` by hand. Report the revision, matched counts and the changed work IDs.

## Runtime

`projects/shared/runtime/quality.ts` holds what every Three.js work needs for a clean first frame, whether or not it uses the stage below.

- `smoothEdges(composer)` multisamples the composer buffer that holds the scene. The canvas's own `antialias` never reaches that buffer. Screens up to 650px wide keep their frame rate and skip it.
- `await warm(renderer, scene, camera, target)` compiles the shaders and draws the scene once without blocking the page. Set the camera and visibility of the first frame before calling it, and do not draw until it resolves. `target` is the buffer the scene is drawn into: a program built for the canvas is not reused for a buffer.
- `await compile(...)` does the first half only. Use it while geometry is still being replaced, then draw each buffer once and `await settled(gl)`. Golden Temple does this.

`projects/shared/runtime/stage.ts` owns the draw loop, adaptive resolution, pointer and keyboard input, speed, reset, reduced motion, visibility, guide suspension and resource cleanup. The artwork receives a scene, camera, renderer and abort signal. It returns an update function taking elapsed seconds, delta seconds and input. Listen for abort to release artwork-specific resources. The gallery supplies shared Phosphor controls, guide, fullscreen and focus restoration. Standalone pages keep accessible text labels. The optional assets and effects modules provide model and texture loading, scene-local caching, atmospheric light, fog and particles.

`projects/shared/runtime/sound.ts` makes sound effects in code, and plays recorded effects and music in parts. [Sound effects](SOUND-EFFECTS.md) explains where to get recordings and how to prepare them.

- Give the work a `<button id="sound">` and call `createSound(button, compose)`. `compose` receives a mixer and returns the score, a function of this frame, the last one and the seconds between them. Keep it in the work's own `sound.ts`. Layers such as wind or an engine last and follow the scene. `strike` and `burst` are single hits.
- Call `sound.update(running, () => state)` once a frame. The state is read only while sound is on. Put counters in it, such as collisions so far, and compare them with the last frame to trigger a hit. Turning sound on never replays what was missed.
- A work that draws only while something moves, such as The Listening Shelf, passes `onDemand: true`. A gap between its frames is then a rest and not a pause, and the first change after it is heard.
- Sound is off until the visitor presses the button. The module owns the audio device, limits loud moments, and rests while the scene is paused or the tab is hidden. A bell that was ringing rings on from the same place afterwards. Report `running` as false only for a pause, not at the end of a game, or its last sound is cut.
- Add the work to `bindSound` in `projects/shared/scene-panel.js`, which shows the gallery's speaker button. Add `Web Audio` to its tags and technology.
- `mixer.track(url)` plays music. It downloads when the visitor turns sound on. Describe each part as the second it starts from and the stretch that then repeats, and call `play(part)` every frame. A change can fade, wait, or start on the next bar line. Cut the file so that the last 40 ms of a loop fade into what comes before its start. Flying Squirrel and Seaside Skate use it. A work with its own audio device, such as Zombie Ward, calls `createTrack`. Record a new piece in the music notice.
- `mixer.loop(url, seconds)` repeats a recording, such as wheels or a waterfall, and follows the scene with `level`, `speed`, `tone` and `pan`. `mixer.takes(...urls)` plays recordings of one event. Both download when the visitor turns sound on. Until then, and if a file is missing, `loop.ready` is false and `takes` returns false, so keep a sound made in code to stand in. A file belongs in the work's `sounds` folder and its source in the notice.
- `nature.ts` holds gusts, birds, crickets and water drops for outdoor works.
- Fruit Jelly has no build step. `prepare-works.mjs` strips the types from `sound.ts` for it, and its score is `jelly/jelly-shared/sound.js`. Opened outside the gallery it has no sound button.
- Export `compose` and test it with `projects/shared/tests/mixer.mjs`, which plays nothing and checks every level and pitch.
- Check a new score by recording it, not only by reading it: look for clipping, silence when paused, and clicks.

`projects/november/shared/` is the runtime of the November studies. `studio.ts` holds the page, input and draw loop. `film.ts` is the one projector for authored films: transport, sound on the film clock, the viewer's look and the lens. Describe a film's exposure, halo, grain, hum and cues in its `main.ts`. Put anything only that film does in its own folder as an `Effect`, as `abduction/blink.ts` and `last-train/tape.ts` do. Do not copy these files into a work.

Ocean Shoal, Pendulum, Afterglow and Kyoto require WebGPU for live rendering. The gallery starts their original code by default. If WebGPU is missing or the renderer reports failure, it plays the existing silent 30-second recording with native controls and the original aspect ratio. The guide links to the recording. Use `?renderer=recording` on the work URL to check playback. Never record this fallback as the source of a new preview.

Keep the required renderer explicit in the registry. The environment tags describe live capabilities. A recording does not imply that another 3D backend is supported. For these four works the source projects retain the native WebGPU requirement. Seaside Skate keeps its authored WebGL 2 and WebGPU paths. Other works retain their own rendering, including Canvas, CSS and film. Select the graphics API for the work's fidelity requirements. The shared template is a starting point. Do not create reduced-detail replacement scenes for unsupported devices.

## Local checks

`npm run check:release` runs registry, type and unit checks, the full build, static metadata, guide, GitHub source path and ffprobe checks, then desktop and mobile Chrome checks on a temporary loopback server. Use `npm run check:release -- --built` to repeat the output checks after checking and building the same revision. The command does not upload or deploy. Run `node scripts/check-session.mjs 4175 skyline` against a local preview to check a single work’s controls, image export and narrow-screen layout. Project skills in `.agents/skills` document creation, preview and release checks.

© 2026 AIB Inc. (https://www.aib.vote) · GNU GPL v3. Retain third-party notices.
