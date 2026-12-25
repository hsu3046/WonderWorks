# Moonlit River

© 2026 [AIB Inc.](https://www.aib.vote/) · Original code, shaders, terrain and synthesized sound are under the [GPL v3](LICENSE).

## Inspiration

The mood and the framing follow a [16-second video](https://x.com/sunset_evm/status/2134045921650397626) of a real-time jungle river by [@sunset_evm](https://x.com/sunset_evm), posted on December 19, 2026. That work draws a photo-guided Gaussian splat. This one uses none of its code, frames, models or data: the terrain is written by hand, the water is solved in the browser and every object is a mesh. The person and the dog in the video are left out.

## Models and textures

All of these come from [Poly Haven](https://polyhaven.com/) under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).

| Asset | By | Used for |
| --- | --- | --- |
| [Boulder 01](https://polyhaven.com/a/boulder_01) | Rico Cilliers | Rocks in the river |
| [Namaqualand Boulder 04](https://polyhaven.com/a/namaqualand_boulder_04) | Jenelle van Heerden | Rocks in the river |
| [Rock Moss Set 02](https://polyhaven.com/a/rock_moss_set_02) | Kless Gyzen | Pebbles |
| [River Small Rocks](https://polyhaven.com/a/river_small_rocks) | Rob Tuytel, Rico Cilliers | Riverbed |
| [Damp Sand](https://polyhaven.com/a/damp_sand) | eye-candy.xyz | Sandbar |
| [Pachira Aquatica 01](https://polyhaven.com/a/pachira_aquatica_01), [Island Tree 02](https://polyhaven.com/a/island_tree_02) | Rob Tuytel, Rico Cilliers | Tree crowns |
| [Anthurium Botany 01](https://polyhaven.com/a/anthurium_botany_01), [Calathea Orbifolia 01](https://polyhaven.com/a/calathea_orbifolia_01), [Fern 02](https://polyhaven.com/a/fern_02) | Rob Tuytel, Rico Cilliers | Undergrowth |
| [Shrub 02](https://polyhaven.com/a/shrub_02) | Rico Cilliers | Undergrowth |

[bake-foliage.py](scripts/bake-foliage.py) photographs the plants into one atlas and [bake-rocks.py](scripts/bake-rocks.py) reduces the rocks. The first script also models the palm and tree fern fronds, the vines and the reeds.

The face of the Moon is cropped from a map by the [NASA Scientific Visualization Studio](https://svs.gsfc.nasa.gov/4720).

## Methods

The water follows the shallow-water equations on a staggered grid. The foam and spray are visual rules driven by that solution, not a second simulation. [Three.js](https://threejs.org/) is MIT licensed.
