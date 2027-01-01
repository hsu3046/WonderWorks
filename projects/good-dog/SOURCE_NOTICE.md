# Good Dog

Original code © 2026 [AIB Inc.](https://www.aib.vote) · GNU GPL v3. Asset sources follow.

## Starting point

This study began as an attempt to rebuild the look of [a video posted by @himanswhho on X](https://x.com/himanswhho/status/2137968870078169543/video/1) from its published technical notes. No code, model, texture, sound or interface element was taken from it. The layout, the menu, the meadow and the movement were made for this work.

## Dog

- The body was generated for this work. Reference views came from Higgsfield, the mesh from Tripo Studio, both under the project's own accounts. `tools/rig_dog.py` reduces the mesh in Blender and adds the skeleton. The result is `public/dog.glb`.
- The coat, eyes, collar and tag are built in code (`src/coat.ts`, `src/dog.ts`). The model carries no fur.
- The movement is calculated, not recorded (`src/motion.ts`).

## Butterflies and sparrows

- Both are built and moved in code (`src/butterflies.ts`, `src/plumage.ts`, `src/sparrows.ts`). No model, texture or recording was used.
- The butterflies follow four real kinds: cabbage white, clouded yellow, small copper and swallowtail. Their wings are painted at start.
- The birds follow the Eurasian tree sparrow (*Passer montanus*). Photographs served only to compare proportions and colours. None is included.

## Textures

The WebP files in `public/ground/` come from [Poly Haven](https://polyhaven.com/en/license) (CC0). They reuse the local conversions from Wonderworks Pond and Moonlit River.

| Map | Creators | Local use |
| --- | --- | --- |
| [Bark Brown 02](https://polyhaven.com/a/bark_brown_02) | Rob Tuytel | Trunks, fence and barn |
| [Forest Ground 04](https://polyhaven.com/a/forest_ground_04) | Rob Tuytel and Rico Cilliers | Soil of the path |
| [River Small Rocks](https://polyhaven.com/a/river_small_rocks) | Rob Tuytel and Rico Cilliers | Pebble shore and bed of the pond. `tools/bake_stones.py` finds its height again from the normal map |
| [Rock Boulder Dry](https://polyhaven.com/a/rock_boulder_dry) | Dimitrios Savva and Rico Cilliers | Surface of the loose stones |

Sky, grass, flowers, reeds, leaves, far trees and the shapes of the loose stones (`src/stones.ts`) are generated at start. The pond (`src/pond.ts`) is calculated while it is shown.

`public/ground/ridges.webp` is the original [mountain panorama from Through the Seasons](../foliage/public/landscape/SEASONS.md), © 2026 AIB Inc., GNU GPL v3. The meadow mirrors it around the horizon and blends it with the live sky and haze.

## Methods

- Hair light: S. Marschner and others, *Light Scattering from Human Hair Fibers* (2003), in the short form given by B. Karis, *Physically Based Hair Shading in Unreal* (2016).
- [Three.js](https://threejs.org/) (MIT) supplies the renderer and the AgX tone curve.
