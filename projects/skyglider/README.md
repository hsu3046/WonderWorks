# Flying Squirrel

A flying-squirrel journey through a warm storybook valley, by golden afternoon or lantern-lit dusk. Original browser study inspired by the supplied `halJf1qJTKzrYRpJ.mp4` reference.

**© 2026 AIB Inc. (https://www.aib.vote) · GNU GPL v3**. The homes, castle, balloons, boats, painted sky and flowers were generated for this piece; the stream bridge and gazebos come from user-supplied models with separate source rights. See [asset credits](public/assets/ATTRIBUTION.md).

## Run

```sh
cd projects/skyglider
npm ci
npm run dev
```

Open **http://127.0.0.1:4182/**. Standalone build: `npm run build`; numerical safety checks: `npm test`.

## Explore

- **W A S D**: walk along the bough and on the grass; in the air, turn and change height. Touch screens show four arrows instead.
- **Arrow keys**, or a drag: look around. Scroll or pinch to come closer.
- **Shift**: change between walking and running.
- **Space**: take flight. From the bough the squirrel runs, climbs and leaps into an 82-second guided glide. From the grass it leaps, and a warm gust carries it back up to the tour. It also breaks off a landing that is still high enough.
- **L**: come down. Keep steering as long as you like; let go, and the squirrel lands in the gap between the trees that is nearest to where it is heading.
- **N**: afternoon or lantern-lit dusk. **M**: sound. **H**: hide and show the buttons. **?**: settings.
- The gear in the lower right corner holds everything else: the switches, the pace, a photo, full screen, this list and the credits. In the gallery it is the gallery's own gear.

Sound starts with the first key or press, because browsers keep a page silent until then. After that only its switch decides. Where the system asks for less motion, nothing moves until the visitor does. Hidden tabs stop the single requestAnimationFrame loop.

## What is included

- A mail-carrier flying squirrel with chestnut fur, caramel side stripes, hazel eyes that look around and blink, a red neckerchief, a leather satchel, a ringed plume of a tail and a soft, rounded gliding membrane. It bounds, climbs, leaps, glides and lands with planted paws.
- Rounded sandstone cliffs with moss, soft firs, blossom and apricot trees, daisies, poppies and lavender, and two painted skies.
- Thatched cottages, mushroom houses, treehouses and a bright castle with windows that light up at dusk; more than 300 lanterns share one baked light map.
- Hot-air balloons, sailing boats, chimney smoke, butterflies by day and fireflies by night.
- Three-dimensional terrain, suspension bridge, waterfalls that gather speed as they drop, mist, pollen and circling birds.
- TypeScript strict + Three.js WebGL2 + Vite. Browser WebGL2 hardware acceleration is required.

This is a focused visual flight experience. Manual climbing controls, collecting items, combat, a complete game physics system, physical fur simulation and the reference's original assets are not implemented. Water uses approximate reflections and procedural flow, rather than a full fluid simulation.

The gallery lists this project as Flying Squirrel. Research, design decisions and validation: `../../docs/skyglider/`.

## Assets

Everything needed to run is checked in. Where each file comes from, the prompts and the rebuild steps: [`docs/skyglider/STORYBOOK_WORLD.md`](../../docs/skyglider/STORYBOOK_WORLD.md) and `public/assets/storybook/manifest.json`. `scripts/prepare-storybook.mjs` turns generated models into the light runtime files. `scripts/fetch-assets.py` and `scripts/prepare-local-scenery.mjs` belong to earlier versions and would bring the removed scenery files back; do not run the latter over the current `local/` folder.

Inspect the squirrel at **http://127.0.0.1:4182/character.html**. It has six views, four poses and an optional animation loop. Try **Side → Running → Animate**, **Gliding → Top**, or **Resting → Face**. It uses the same model factory as the valley. To regenerate the body after sculpt changes: `node --experimental-strip-types scripts/build-squirrel.mjs <generated.glb>` (needs Blender; see `../../docs/skyglider/HERO_MODEL.md`).

Trees, small plants and buildings are instanced or merged per material. The near and far shapes of a tree dissolve into each other, and small plants rise one after another as you come closer.
