# Mountain Fog

© 2026 [AIB Inc.](https://www.aib.vote/) · Original code, shaders, terrain, grass, heather, pines and synthesized sound are under the [GPL v3](LICENSE).

## Inspiration

The subject and the first view follow a [16-second video](https://x.com/sunset_evm/status/2134200976764715426) of a real-time foggy moor by [@sunset_evm](https://x.com/sunset_evm), posted on December 19, 2026. That work draws a Gaussian splat. This one uses none of its code, frames, models or data: the land is shaped by a script, the fog is solved in the browser and every object is a mesh. The people and animals in the video are left out.

## Models and textures

All of these come from [Poly Haven](https://polyhaven.com/) under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).

| Asset | By | Used for |
| --- | --- | --- |
| [Rock Face 01](https://polyhaven.com/a/rock_face_01) | Dario Barresi | Crags |
| [Rock Face 02](https://polyhaven.com/a/rock_face_02) | Dario Barresi, Rico Cilliers | Slabs |
| [Boulder 01](https://polyhaven.com/a/boulder_01) | Rico Cilliers | Loose rocks |
| [Aerial Grass Rock](https://polyhaven.com/a/aerial_grass_rock), [Mossy Rock](https://polyhaven.com/a/mossy_rock) | Rob Tuytel | Turf and bare rock |
| [Fir Sapling Medium](https://polyhaven.com/a/fir_sapling_medium) | Rob Tuytel, Rico Cilliers | Distant firs |

[bake-rocks.py](scripts/bake-rocks.py) reduces the rocks. [bake-foliage.py](scripts/bake-foliage.py) photographs the firs into one atlas and models the boughs, pines, grass and heather. [bake-land.py](scripts/bake-land.py) shapes the glen and cuts its gullies.

## Methods

The fog follows the shallow-water equations with a weak gravity, as a thin layer of cold air would. Its fine wisps are noise carried by that solution, not a second simulation. [Three.js](https://threejs.org/) is MIT licensed.
