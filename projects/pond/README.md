# Koi Pond

A living water garden. A Three.js interpretation inspired by [@SouranyPhomhome](https://x.com/SouranyPhomhome), with a cedar bridge, cherry blossoms, lily pads, a breathing frog and three koi (Kohaku, Showa, Ogon) and two goldfish (Oranda and Shubunkin) from [Nachat Aquarium](https://cda-social.github.io/aquarium/models-gallery.html) by @nachat_dayo (CC0 1.0, see vendor/fish/LICENSE.txt).

## Run

```sh
npm install
npm run dev
npm run build
```

Use the full Wonderworks checkout for the shared controls and build tools.

## Explore

- Drag to orbit, scroll or pinch to zoom. Tap the pond for ripples.
- Garden / Waterline / Dive in / Lily pads: smooth camera transitions.
- Feed the fish: scatter food and attract the fish.
- Tune the garden: sunlight, dusk, rain, water clarity, breeze and swimming activity.
- Sound: breeze, rain, birds, crickets and water, made in code. It is off until pressed, and dulls under water.
- Space: pause. 1–4: viewpoints. F: feed. Escape: close settings.
- Save a moment: export the current canvas as PNG.

Reflection/refraction use half-float targets. The garden and water patterns are generated in code; detailed fish meshes and textures are credited below. The supplied reference video is not redistributed. Water optics and animal behavior are artistic approximations, not a fluid or ecological simulation.

GNU GPL v3 · © 2026 [AIB Inc.](https://www.aib.vote). Three.js and its addons retain their MIT license. Google Fonts: DM Sans and Italiana (SIL Open Font License), with local fallback fonts.

## Animal assets

The [live pond](src/fish-species.ts) uses five Nachat Aquarium models with their head and cover textures, low-detail meshes and motion library (CC0 1.0). Older somitsu fish files remain in the asset library under CC BY 4.0.

The Montane Brown Frog model is by ffish.asia / floraZia.com (CC BY 4.0). See [model sources, modifications and separate scenery terms](public/models/ATTRIBUTION.md).

Optional Blender preparation: `scripts/ASSETS.md`. Existing Blender working studies are retained in `assets/`; the large supplied originals stay in the parent workspace.

## Garden surfaces and swimming

Photographic stone, bark and forest-soil PBR maps: Poly Haven, CC0 (`public/textures/ATTRIBUTION.md`). Stone uses triplanar mapping; bark keeps cylindrical UVs. Trees have staggered, curved boughs; leaves and grass retain procedural geometry with veins, pigment variation and wind bending.

Body waves travel toward the tail. Per-fish stroke phase/effort drives body and fin deformation, with acceleration/gliding, turning bank, deeper travel and restrained vertical motion. Fish bodies cast shadows onto the bed.

### Living garden controls

Fish choose independent paths and depths. In **Lily pads**, move the pointer near the frog or tap it to make it jump to a nearby pad. Dragging still orbits the view; pause freezes the animals and airborne particles together. Butterflies, slender dragonflies and water striders inhabit the garden, alongside drifting cherry petals and dandelion seeds.

Regression check (Node 25+): `node --test tests/*.test.ts`.

The meadow includes 78,000 green grass blades, rooted dandelions and fallen cherry petals. Small translucent water striders leave paired capillary wakes at their rowing feet. Frog jumps preload the folded hind legs before a quick kick, using existing Blender-authored morph targets.

## Flower assets

Koi Pond uses Blood Iris, Japanese Anemone, Japanese Gentian, Japanese Primrose, Japanese Wood Poppy and Japanese Trout Lily from [TreeGen Studio v2.12.1](https://github.com/SamG-Coder/ProcThreeTree/tree/v2.12.1). The [local 3D generator](vendor/treegen/README.md) includes 92 wildflower presets. Copyright (c) 2026 SamG-Coder and contributors, [MIT](public/TreeGen-LICENSE.txt).

To rebuild the offline collection, run the following in this project with Node 24+, the existing project dependencies and the WebP CLI `cwebp`. The first command works independently of the WebP CLI. Use the same output directory for both commands.

```sh
node flower-kit/export.mjs ../../local-assets/treegen
node flower-kit/catalog.mjs ../../local-assets/treegen
```

Open `flowers.html` beside `models/`, `manifest.json` and `TreeGen-LICENSE.txt`. All previews are rendered from the exported models. The album lives outside the release assets so the pond does not load a collection of GLBs.
