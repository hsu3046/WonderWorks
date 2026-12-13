# Objects Kit

水槽で使っている石・流木・水草・砂の 3D モデル（glb）です。どれも画像入りの glb 1 つで、three.js・Unity・Godot・Unreal・Blender など、glb を読めるものならそのまま使えます。CC0 1.0 で、改変・再配布・商用利用が自由です。

The stones, driftwood, plants and sand of our aquarium tanks, as 3D models. Each one is a single glb file with its textures inside, so anything that reads glb (three.js, Unity, Godot, Unreal, Blender, …) can use it as-is. CC0 1.0 (public domain).

| | |
|---|---|
| `objects/` | The models: `<id>.glb` (textures inside). |
| `example.html`, `example.js` | The example page: the objects in this download. It uses three.js (loaded from cdn.jsdelivr.net; MIT License, © three.js authors, not covered by CC0 and not included here). Open it over http (below). |

In this download:

{{LIST}}

## View the example / 見本を見る

`example.html` reads `example.js` and the glb files next to it, so open it over http, not by double-clicking (browsers block that for `file://`; the page then shows how). For example, in this folder:

```sh
python -m http.server 8000
```

and open http://localhost:8000/example.html (or run `npx serve`, or use VS Code's Live Server). three.js is loaded from the internet (cdn.jsdelivr.net).

`example.html` は隣のファイルを読むので、ダブルクリックではなく http で開いてください（ダブルクリックで開くと、開き方の説明が出ます）。たとえばこのフォルダで `python -m http.server 8000` を動かし、http://localhost:8000/example.html を開きます。three.js はインターネットから読みます。

## The models

- Sizes are real, in metres. +Y is up.
- y = 0 is the sand surface. Each model's origin is on the sand under its centre. Stones and driftwood go a little below y = 0: that part is meant to be buried in the sand, as in the tanks. Plants stand on y = 0; the carpet plants are a 12 cm square patch.
- Sand (`coral_sand`, `river_sand`) is a 40 × 40 cm tile, 6 cm thick, with a flat top: lay copies side by side (every 0.4 m) to cover a larger floor without seams.
- Materials are plain glTF PBR (base colour, normal map, roughness; the plants use alpha cut-outs and are double-sided). Brightness and shading in crevices are in the vertex colours.
- The models do not move. In the tanks the plants sway in the water and the light has extra touches (caustics, light through the leaves); those are not in the glb.

| id | | size above the sand (W × H × D) | triangles |
|---|---|---|---|
| `r0` `r1` `r2` `r3` | Basalt rocks: large, flat slab, round boulder, angular block | 96 × 44 × 51, 43 × 7 × 27, 27 × 11 × 21, 16 × 8 × 15 cm | 24k, 30k, 13k, 6k |
| `k1` – `k5` | Fuzan stones (porous volcanic stone) | 56 × 35 × 50 … 25 × 15 × 26 cm | 18k–24k |
| `w1` `w2` `w3` | Driftwood: branch, thick Y, thick S | 55 × 29 × 10, 39 × 21 × 12, 44 × 14 × 8 cm | 10k each |
| `sword` `swordUp` | Amazon sword: spreading / upright | 62 × 30 × 55, 33 × 33 × 24 cm | 9k each |
| `vallis` `rotala` `ludwigia` `hygro` `crypt` | Vallisneria, Rotala, Ludwigia rubin, Hygrophila, Cryptocoryne | 55 × 62 × 44, 17 × 22 × 17, 21 × 22 × 17, 18 × 24 × 17, 26 × 14 × 20 cm | 3k–7k |
| `anubias` `fern` `moss` | Anubias nana, Java fern, Java moss (in the tanks they grow on stones and wood) | 12 × 7 × 11, 20 × 9 × 28, 14 × 2 × 15 cm | 2k–9k |
| `hair` `hc` `montecarlo` | Carpet plants: dwarf hairgrass, dwarf baby tears, Monte Carlo (a 12 cm patch) | 14 × 8 × 14, 14 × 2 × 14, 16 × 3 × 16 cm | 17k, 26k, 12k |
| `coral_sand` `river_sand` | Sand tiles | 40 × 6 × 40 cm | 10 |

## Use with three.js

Serve your page over http (browsers block module imports from `file://`).

```html
<script type="importmap">
  { "imports": {
      "three": "https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js",
      "three/addons/": "https://cdn.jsdelivr.net/npm/three@0.187.0/examples/jsm/" } }
</script>
<script type="module">
  import * as THREE from 'three';
  import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

  // ...renderer, scene, camera and lights (an environment map helps)...
  const loader = new GLTFLoader();

{{LOADS}}

  renderer.setAnimationLoop(() => renderer.render(scene, camera));
</script>
```

Move, turn and scale the loaded objects freely. In other engines, import the glb files as they are.
