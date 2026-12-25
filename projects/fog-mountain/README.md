# Mountain Fog

A mountain glen early in the morning. The fog is a layer of cold, heavy air that is solved while you watch, so it fills the hollows, goes round the hills and closes again behind your hand. Wind, fog, trees, grass and sound share one set of gusts. It is the sister work of [Moonlit River](../moonlit-river/README.md) and runs on the same flow solver.

| Control | Action |
| --- | --- |
| Drag the fog | Part it |
| Drag the hills or the sky | Look around. Hold Shift, or use the right button, to look from anywhere |
| Scroll or pinch | Come closer |
| Controls → Show the calculation | Paint the depth of the fog, its speed or the wind over the scene. Drag the line to compare it with the finished picture |
| Arrow keys, + and − | Look around and zoom |
| 1 to 4 | Hilltop, Fog line, Pines, High |
| Space | Pause or resume |
| R | Put everything back |

Sound starts off. With reduced motion the fog starts paused and the viewpoints change at once.

## How it works

| File | Role |
| --- | --- |
| [flow.ts](../shared/runtime/flow.ts) | Shallow-water solver on the graphics card, shared with Moonlit River |
| [wind.ts](../shared/runtime/wind.ts) | Gusts that the fog, plants and sound all read |
| [fog.ts](src/fog.ts) | The fog layer: where it gathers, thins out and is pushed |
| [picture.ts](src/picture.ts), [puffs.ts](src/puffs.ts) | Walks each line of sight through the fog and gathers its light |
| [land.ts](src/land.ts), [bake-land.py](scripts/bake-land.py) | The glen as a map of heights |
| [light.ts](src/light.ts), [sky.ts](src/sky.ts) | Sun, the long shadows of the ridges, and sky |
| [ground.ts](src/ground.ts), [stones.ts](src/stones.ts), [plants.ts](src/plants.ts) | Turf, crags, grass, heather and trees |
| [twice.ts](src/twice.ts) | Draws depth first, so hidden leaves cost no light |
| [reveal.ts](../shared/runtime/reveal.ts), [charts.ts](src/charts.ts) | The calculation, painted on the scene beside the finished picture |
| [hand.ts](src/hand.ts), [view.ts](src/view.ts) | Touch and camera |
| [sound.ts](src/sound.ts) | Synthesized wind, needles and birds |

The land covers 2 × 2 km. The fog moves over it on a grid of 512 × 512 cells, 2.4 times faster than life. Its shape above that grid comes from drifting 3D noise. The picture takes up to 76 steps through the fog for each line of sight at half resolution, and frames are combined to smooth the result.

Run the repository setup once, then use `npm run dev --prefix projects/fog-mountain` and open port 4391. `npm test --prefix projects/fog-mountain` checks the land, the viewpoints and the controls.

[Sources and licenses](SOURCE_NOTICE.md) · Code © 2026 [AIB Inc.](https://www.aib.vote/) under the [GPL v3](LICENSE)
