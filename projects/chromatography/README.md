# Ink Flow Simulator

Explore 42 fountain pen inks on six papers. Draw a line, overlap two washes, then watch how colour gathers at the edge as the paper dries. The studio renders its own paper, swatches, particles and recording.

## Open the studio

Open **Chromatography.html** in a browser. The live simulation needs WebGL 2 with four simultaneous colour outputs and floating-point colour buffers. A 30-second recording is available on other devices. **Ink-Notes.html** is a separate illustrated guide with a searchable ink catalogue. Both files work offline. Only the external reviews require a connection.

Draw on the opening study, **Tide**, or choose **New sheet**. The first ink is Emerald of Chivor. Select the ink name to read its properties, open the original review or choose **See writing samples**.

### Ink tests

Open **Ink tests** beside **Handwriting** in the header. **New sheet** sits to the left of **Handwriting**. **Studies** holds **Studio guide** and **Field notes**. The viewer opens on **Writing on paper**. Its 27 plates cover comparisons, individual papers, colours and five earlier tests. The older comparisons retain their original labels. Select **Videos** for the six silent recordings. The play button on a plate also opens its film. Choose **Still** to return to the image.

- Tap a detail, pinch, use the wheel or press **+** and **−** to zoom. Drag the enlarged image to inspect a stroke. Tap the percentage or press **0** to fit the image.
- Swipe at normal size or use the page arrows to change plates. The keyboard arrows move across an enlarged image. At normal size the left and right keys change plates.
- **Expand view** hides the list and caption. Close with **Esc** or the cross to return to your sheet. Ink continues to dry while the viewer is open. The sheet, selected tools, side, zoom and undo history stay in place.
- With JavaScript enabled, **Browse ink tests** also works in the recorded preview if WebGL is unavailable.

### Width and drying

- The tip of the fountain pen or brush points to the start of the stroke. The brush hairs pick up the chosen ink colour and spread on contact. Both tools follow the selected width and zoom.
- Select **Fountain pen**. Move the **Width** slider to change the tip and its response to pressure. The readout shows the closest grade and the nominal diameter in paper pixels. Select a mark for its preset width. You can keep moving between the marks.
- Draw the same loop several times, slowing on the downstroke and lifting quickly. A nib delivers less water than a brush, so the centre stays closer in colour to the edge. A fine tip leaves a thin, continuous line. The broad tip responds to direction. Flex opens further under pressure. A stylus can also change the angle of contact through tilt.
- The simulation keeps running as you draw or browse the ink library. Choose **Slow** to watch the fibres slowly take up ink and the edge deepen in colour. **Fast** is the starting setting for a new installation. Choose **Instant** to dry wet ink in place immediately. It stays selected and dries new strokes about an eighth of a second after you lift. Undo restores the previous speed and wet sheet after a manual finish. Each subsequent stroke and its automatic finish count as one edit.
- On a small screen, tap the drying icon to choose a speed directly. The last speed and width are saved with the drawing when the browser permits it.

| Mark | EF | F | M | B | Flex |
|---|---:|---:|---:|---:|---:|
| Nominal diameter in px | 2.72 | 4.2 | 6.9 | 11.3 | 12.2 |

### Experiments

- **Brush** · Set Kon-peki to 86 px, 61% ink load and 21% water. Paint one uninterrupted line. Pause for two seconds halfway through another, keeping the mouse button down. The pool follows the fibres. When you move again, the brush draws some of the darker ink along the stroke.
- **Water** · Compare the same brush stroke with 0%, 35%, 70% and 90% water. Dilute strokes wet slightly more of the surrounding fibres and stay damp longer. Ink delivery ends when you lift the brush. The parts you painted first start settling first.
- **Layers** · Set Kon-peki to 64% water. Make one, two and four passes on three separate lines. The layers hold more liquid. The outline settles after a small expansion while the colours keep mixing inside it.
- **Dropper** · Aim with the small ring. A drop falls from the tip of the pipette. The shadow disappears on impact and the wet fibres catch the light. Hold to dispense another drop about every 0.68 seconds. Moving the pointer sets the next target. Flight time stays the same at every drying speed. Reduced motion places one drop at a time without the fall.
- **Studies → Wet on wet** · Choose a second ink, then drag the water tool across the boundary. Watch the two colours mix along the wet path.
- **Mix** · Select an ingredient to replace it. Adjust the proportions of two or three inks. **Compare mixes** puts a premix, wet layers and dry layers on one sheet. **Recipes** contains three lilac mixtures from Mountain of Ink.
- **Shimmer** · Auto keeps the shimmer of the bottled ink, chooses a matching colour for plain inks and updates the choice when a mixture changes. Select **As bottled**, pick one of four metals or choose **None**. Changes apply to the next stroke. Choose **Shake** if the flakes have settled. Individual flakes catch the light at different times. Reduced motion and PNG export keep the reflections still.
- **Paper** · Write with Kon-peki, choose **Show back** and switch between Tomoe River, Rhodia Nº 18 and Wow Office Works. The same strokes replay on different fibres. A soft shadow is visible through thin paper. When ink reaches the reverse, sharper spots retain the colour of the dye. The comparison keeps the visible side and zoom.
- **Dots** · Choose Dots under Paper to see blue-grey points at a spacing of 24 paper pixels.

### Save and navigate

**Save PNG** exports the whole visible side at 3600 × 2700 without the controls. Zoom does not affect the export. The browser keeps the latest sheet and settings in local storage when available. Storage limits, a different browser or moving the file may prevent recovery. Export a PNG to keep a particular appearance before changing versions.

| Input | Action |
|---|---|
| Mouse, stylus, touch | Draw with speed and dwell, pen pressure or several fingers independently |
| 1 · 2 · 3 · 4 | Fountain pen · Brush · Dropper · Water |
| Arrow keys, Shift | Move on the focused sheet. Hold Shift for larger steps |
| Enter and arrow keys | Draw with the keyboard |
| F · Esc | Hide tools · Leave the current mode |
| Wheel, −/+, P | Zoom, then toggle pan with P or drag with the middle button |
| ⌘/Ctrl + Z · Add Shift | Undo · Redo |
| ⌘/Ctrl + S | Save PNG |

Open with `?preview` to leave the stored drawing untouched. Use `?renderer=recording` to view the recording.

## Development and build

Use Node.js 24. Within Wonderworks, `runtime` and `node_modules` link to the shared checkout. The portable source archive contains the three runtime files it needs. In an extracted copy, run `npm ci` in the project directory to prepare missing dependencies from the lockfile.

```sh
npm run dev
npm run check
npm test
npm run offline
```

`npm run build` creates `dist/index.html` and the assets for hosting. `npm run offline` also builds `dist/Chromatography.html` and `dist/Ink-Notes.html`. The standalone studio bundles Three.js, the swatches, the recording and licence notices. The inline script can exceed Vite’s default 500 kB size advisory.

## Verification and recording

`npm test` covers the catalogue, every two-ink pairing, the sample paths, pressure and all 401 positions on the pen slider. Browser checks use the existing Chrome and Puppeteer Core setup in Wonderworks. In an independent checkout set `CHROME` to the browser executable and `INK_PUPPETEER` to the absolute path of an available Puppeteer Core module. Recording and media verification use FFmpeg and FFprobe.

```sh
npm run test:gpu
node tests/run.mjs wash
node tests/run.mjs paper pen-paper edges dynamics layers spread writing shimmer viewer
INK_SHOTS="$PWD/dist" node tests/run.mjs paper pen-paper dynamics spread
node tests/run.mjs pooling motion expression dilution
node tests/run.mjs fallback
node tests/notes.mjs
INK_ARTIFACT="$PWD/dist/Chromatography.html" node tests/interface.mjs
INK_ARTIFACT="$PWD/dist/Chromatography.html" node tests/fallback.mjs
```

- `paper` samples surface and embedded colour on six sheets, compares several inks and a blend over the same fibres, then checks both sides and exact replay on both grids. With `INK_SHOTS` set, it writes `Paper-and-ink.png`.
- `pen-paper` renders eight ink and nib combinations on both sides of three papers. It compares the first four rows with twelve review samples on both grids. With `INK_SHOTS` set, it writes `Writing-on-paper.png`. See [the sampling method and limitations](docs/INK.md#reproducible-checks).
- `spread` measures the coloured width over eight seconds at three speeds on two screen sizes and checks the dry gaps between fine lines. `wash` compares free water, dye and absorbed moisture at four dilutions.
- `writing` compares dry line profiles for the five nib grades and a brush on both grids. It also checks how much pen ink remains after a wet brush moves through it.
- `layers` measures the water, dye, shimmer and wet area after up to six passes and checks that flakes stay in place as the light moves. `edges` samples the centre and both margins of a brush stroke.
- `shimmer` checks dot contrast at three sizes and verifies that moving reflections stay on the same mica particles. It also checks plain ink and the reverse of the sheet.
- `dynamics` checks transport, the change in edge colour and the water film after a drop lands. With `INK_SHOTS` set to an existing directory, `dynamics` and `spread` save `Ink-drops.png` and `Ink-timing.png` there.
- `pooling`, `motion`, `expression` and `dilution` each render a ten-second recording and a PNG. They compare dwell times, drying and drops, nibs and layered shimmer, and four water ratios respectively.
- `viewer` checks all 27 plates and six recordings, off-screen loading, pointer and keyboard controls, touch gestures, return to the same drawing and ten screen sizes. Run `INK_ARTIFACT="$PWD/dist/Chromatography.html" node tests/viewer.mjs` for the offline edition.
- `interface` checks the English controls, mouse and touch width selection, stylus response, saving, replay, legacy sheets and responsive layouts.

The browser runner opens a temporary loopback port and closes it on completion. `node tests/run.mjs proof` renders the paper comparisons and high-resolution images. `node tests/run.mjs film` records the silent 1200 × 800 preview at 30 fps in H.264. Both use new temporary directories. `node tests/run.mjs atlas` regenerates `public/inks.webp`. Inspect new renders before replacing the assets.

## Structure and sources

- [Field notes and model](docs/INK.md) · [Sources and credits](SOURCE_NOTICE.md) · [GNU GPL v3](LICENSE)
- `src/catalog.ts`, `src/inkLabels.ts` and `src/mix.ts` contain material profiles, display labels, mixing references and optical density calculations.
- `src/writing.ts` keeps the separate pen colours, copy paper estimates and writing sources. The studio and field notes share these links.
- `src/testSheets.ts` orders the test plates and recordings in `docs/plates/`. Run `node scripts/test-strip.mjs` with FFmpeg after changing images or their order. The hosted viewer loads the thumbnail strip and selected media on demand. The portable build embeds them directly, sharing the existing studio film. The high-resolution Manyo Haha plate replaces the smaller copy in the viewer.
- `src/pointers.ts` draws the nib and brush. `src/brush.ts` and `src/drop.ts` model contact, dwell, flight and impact. `src/studies.ts` draws the sample sheets.
- `src/engine.ts` and `src/shaders/` handle the transport of water and colour, absorption, sheen and shimmer.
- `src/pad.ts` records and replays actions and time steps when changing the paper or undoing an action.
- `src/main.ts` and `src/desk.ts` handle the studio, input, performance and local storage.

Earlier drawings with a separate nib and width retain the selected grade and use the nearest available width within that grade for new strokes. Recorded marks keep their original inputs, including any forces from earlier versions. New sheets rest flat. The player reads older 12-value marks using their original water and dye quantities, 13-value marks with dilution, 15-value drops with impact spread and 16-value brush marks with pickup and direction. Replaying them with a revised paper or transport model can change the rendered appearance.

The studio interprets ink reviews for display. It cannot establish the chemical compatibility of real inks or their suitability for a pen.

© 2026 [AIB Inc.](https://www.aib.vote) · GNU GPL v3

## Handwriting

Choose an ink or mix, then open **Handwriting**. Select a sample or type up to 64 characters across five lines. Adjust the size and tap the paper preview to position the text. **Write on new sheet** starts a clean page on the current stock. **Add to sheet** writes over the current front, except on the interactive ink chart. One Undo restores the previous page.

The studio lazily loads local fonts, traces each glyph and feeds pressure-varying strokes to the fountain pen. Nanum Brush Script and Gowun Batang cover Korean, Yomogi covers Japanese including kanji, and Caveat provides an English handwriting style. Stroke order is estimated from the shapes. The preview shows placement before the wet simulation. Ink load, dilution, drying, paper and shimmer affect the final image. The draft stores the marks, so replay does not depend on the fonts.
