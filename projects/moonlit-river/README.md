# Moonlit River

A rainforest river at night. The water is solved while you watch, so it splits around the rocks, breaks and carries its foam downstream. Wind, water, trees and sound share one set of gusts.

| Control | Action |
| --- | --- |
| Drag the water | Stir it |
| Drag a rock | Move it. The river finds a new way |
| Drag the banks, the trees or the sky | Look around. Hold Shift, or use the right button, to look from anywhere |
| Scroll or pinch | Come closer |
| Controls → Show the calculation | Paint the speed of the water, its foam or the wind over the scene. Drag the line to compare it with the finished picture |
| Arrow keys, + and − | Look around and zoom |
| 1 to 4 | Overlook, Riverbank, Rapids, Moon |
| Space | Pause or resume |
| R | Put everything back |

Sound starts off. With reduced motion the river starts paused and the viewpoints change at once.

## How it works

| File | Role |
| --- | --- |
| [flow.ts](../shared/runtime/flow.ts) | Shallow-water solver on the graphics card, shared with other works |
| [wind.ts](../shared/runtime/wind.ts) | Gusts that the water, leaves and sound all read |
| [river.ts](src/river.ts) | The river: inflow, turbulence, breaking water, wet ground |
| [skin.ts](src/skin.ts) | Short waves and foam, carried by the river on a finer grid |
| [land.ts](src/land.ts) | Riverbed, sandbar and banks as one function |
| [water.ts](src/water.ts), [spray.ts](src/spray.ts) | The surface: refraction, reflection, glitter, foam and drops |
| [light.ts](src/light.ts), [sky.ts](src/sky.ts) | Moon, shadows and sky |
| [ground.ts](src/ground.ts), [stones.ts](src/stones.ts), [forest.ts](src/forest.ts) | Sand, rocks and trees |
| [picture.ts](src/picture.ts) | Drawing order, glow and night vision |
| [reveal.ts](../shared/runtime/reveal.ts), [charts.ts](src/charts.ts) | The calculation, painted on the scene beside the finished picture |
| [hand.ts](src/hand.ts), [view.ts](src/view.ts) | Touch and camera |
| [sound.ts](src/sound.ts) | Synthesized river, leaves, crickets and splashes |

The river is 76 m long and 38 m wide on a grid of 1024 × 512 cells. It advances 240 steps a second. A rock is pressed into the riverbed as a height map, and when it moves the level around it stays where it was, so the river answers at once instead of starting over.

Waves shorter than about 15 cm do not fit on that grid. They and the foam have a grid of their own, 2048 × 1024 cells, which takes the speed of the water from the river 60 times a second. Waves stand over the stones on the bed and spread from your hand. Foam is born where the water breaks, collects on the crests and is torn into threads by the current.

Run the repository setup once, then use `npm run dev --prefix projects/moonlit-river` and open port 4390. `npm test --prefix projects/moonlit-river` checks the terrain, the rocks, the wind and the pace of the finer water.

[Sources and licenses](SOURCE_NOTICE.md) · Code © 2026 [AIB Inc.](https://www.aib.vote/) under the [GPL v3](LICENSE)
