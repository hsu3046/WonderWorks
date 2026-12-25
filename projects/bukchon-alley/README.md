# Dusk in a Bukchon Alley

Walk a lane in Jae-dong, Seoul, a minute after sunset. A timber gate, an old juniper and a public hanok share one corner with new brick houses, a road climbs the hill to the north and a street bends away to the east. Move the clock into the night and watch windows and lamps take over from the sky.

| Control | Action |
| --- | --- |
| Drag | Look around |
| W, A, S and D, or a tap on the ground | Walk |
| Shift | Turn the fast walk on or off |
| Arrow keys | Look around |
| Scroll or pinch | Zoom |
| Space | Play or pause the walk |
| 1 to 9 and 0 | Jump to one of the first ten views; the settings list all twelve |
| Time slider | Choose a time from 17:00 to 19:30 |
| R | Return to the current view |
| M | Turn sound on or off |
| H | Hide the controls |

The address opens a view and a time directly, for example `?view=door&time=390`. Time counts minutes after noon, and the view IDs are in [plan.ts](src/plan.ts). Sound starts off.

## How it is made

The lane is not a scan and holds no photograph of the place. Python scripts in [model](model/) build every roof tile, rafter, brick and leaf in Blender. The camera of each reference photograph was solved from points in the picture, and the model was adjusted until both lined up from the same spot.

| Step | Files |
| --- | --- |
| Shapes of the lane | [kit.py](model/kit.py), [roof.py](model/roof.py), [gate.py](model/gate.py), [hanok.py](model/hanok.py), [union.py](model/union.py), [shop.py](model/shop.py), [stone.py](model/stone.py), [tree.py](model/tree.py), [far.py](model/far.py), [props.py](model/props.py), [street.py](model/street.py) |
| Streets beyond it | [beyond.py](model/beyond.py), [fronts.py](model/fronts.py), [openings.py](model/openings.py) |
| Surfaces and lettering | [textures.py](model/textures.py), [ground_map.py](model/ground_map.py), [foliage.py](model/foliage.py), [signs.py](model/signs.py), [encode.py](model/encode.py) |
| Generated pictures | [prompts.json](model/prompts.json), [pictures.py](model/pictures.py) |
| Light and packing | [bake.py](model/bake.py), [pack.py](model/pack.py), [build.py](model/build.py) |
| Page | [lane.ts](src/lane.ts), [surface.ts](src/surface.ts), [glass.ts](src/glass.ts), [sky.ts](src/sky.ts), [leaves.ts](src/leaves.ts), [light.ts](src/light.ts), [finish.ts](src/finish.ts), [rejoin.ts](src/rejoin.ts) |

Blender Cycles measures two kinds of light at every vertex: how much of the sky it sees and how much the lamps give it. The page keeps them apart and mixes them by the clock, so any time of the evening costs the same to draw. Reflections, relief and contact shadows are computed live.

Seventeen surfaces, from split granite and glazed tile to juniper bark, are computed from noise as colour, slope and height. A finer grain takes over at arm's length. One map of stains, runs and grime lies over the whole lane in metres, so dirt gathers where rain would leave it: at the foot of walls, under copings and between roof tiles. Over that lie seven generated pictures of old asphalt, plaster, concrete, stone, roof clay, timber and brickwork, evened out to one brightness. Each is read twice from different places and blended in patches, so its cracks and stains do not repeat every few metres.

The lane does not stop where the photographs do. Houses along the hill road and the eastern street wear eight generated sheets of fronts and garden walls. Their windows and doors are cut out of the wall and set back, so light, shade and reflections fall into them, and each window comes on at its own time of the evening. Behind the last roofs stands a ring of generated city, hills and towers with a radius of 95 metres. Near roofs slide past it as you walk, and it is lit by the same sky.

To rebuild `lane.bin` with Blender 5.2, run these two commands from this folder. The bake takes several minutes on a GPU.

```sh
blender -b --factory-startup -P model/build.py -- bake baked.npz 160
blender -b --factory-startup -P model/build.py -- pack baked.npz src/assets
```

After a change to one part, `bake new.npz 160 baked.npz` measures only what moved and keeps the rest. Set `CPU=1` to leave the graphics card free for such a small part.

[textures.py](model/textures.py) and [ground_map.py](model/ground_map.py) draw into a folder, and [encode.py](model/encode.py) compresses that folder into `src/assets`. [pictures.py](model/pictures.py) does the same for the generated pictures.

## Run locally

Run the repository setup once, then use `npm run dev --prefix projects/bukchon-alley` and open port 4239. `npm test --prefix projects/bukchon-alley` checks the packed model, the walk and the controls.

## What is real and what is not

The layout, proportions and materials follow the lane as photographed on a December evening. The street plates and the number of the public hanok at 19-12 are kept. The number of the private house next door, every shop name, logo and workshop plate, and the menus are invented. People and license plates are left out. Backs of buildings, courtyards and rooms that cannot be seen from the lane are guesses. The hill road and the eastern street bend as the real ones do, but the houses along them and the city behind are invented.

[Sources and licenses](SOURCE_NOTICE.md) · Code © 2026 [AIB Inc.](https://www.aib.vote/) under the [GPL v3](LICENSE)
