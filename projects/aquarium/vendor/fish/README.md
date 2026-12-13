# Fish Kit

魚の 3D モデルと、泳ぐ・暴れる・跳ねるなどの動き（three.js 用）です。CC0 1.0 で、改変・再配布・商用利用が自由です。
使い方は、この README をあなたの AI エージェントに読ませて「このプロジェクトに魚を泳がせて」と頼んでください。
Unity 用の Unity キットもあります（下の「移植」）。

3D fish models with swimming and fighting motion for three.js. CC0 1.0 (public domain).
To use it, have your AI agent (Claude Code, Codex, …) read this README and ask, for example, “make a fish swim in this project”.
There is also a Unity kit (see “Porting” below).

three.js is a separate library (MIT License, © three.js authors) and is not covered by CC0, and it is not included in this kit: `fish-kit.js` imports your own copy, and `example.html` loads it from cdn.jsdelivr.net. See `LICENSE.txt`.

| | |
|---|---|
| `example.html`, `example.js` | The example page: the fish in this download with every motion, built with `fish-kit.js`. Open it over http (below). |
| `fish/` | Models `<name>.glb` (a few thousand triangles), `<name>_lo.glb` (lighter, for distance), and the head images `<name>_head.webp` / `_cover.webp` shown when the mouth and gill covers open (`_blind.webp`: the eyeless side of a flatfish). |
| `fish-kit.js` | Loads the models and drives the motion (ES module, three.js r187). |
<!--if:unity-->
| `unity/` | The Unity kit (see `unity/README.md`). |
<!--/if-->
<!--if:making-->
| `making/` | How to make a new fish the same way. |
<!--/if-->

## View the example / 見本を見る

`example.html` reads `example.js`, `fish-kit.js` and the files next to it, so open it over http, not by double-clicking (browsers block that for `file://`; the page then shows how). For example, in this folder:

```sh
python -m http.server 8000
```

and open http://localhost:8000/example.html (or run `npx serve`, or use VS Code's Live Server). three.js is loaded from the internet (cdn.jsdelivr.net).

`example.html` は隣のファイルを読むので、ダブルクリックではなく http で開いてください（ダブルクリックで開くと、開き方の説明が出ます）。たとえばこのフォルダで `python -m http.server 8000` を動かし、http://localhost:8000/example.html を開きます。three.js はインターネットから読みます。

## Use

Serve your page over http (browsers block module imports from `file://`).

```html
<script type="importmap">
  { "imports": {
      "three": "https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js",
      "three/addons/": "https://cdn.jsdelivr.net/npm/three@0.187.0/examples/jsm/" } }
</script>
<script type="module">
  import * as THREE from 'three';
  import { loadFish, createFish } from './fish-kit.js';

  // ...renderer, scene, camera and lights...
  await loadFish('./fish/', ['{{FIRST}}']);   // the ids of the fish you use (below)
  const fish = createFish('{{FIRST}}');       // typical size; createFish('{{FIRST}}', 40) for 40 cm
  scene.add(fish.object);
  fish.setMotion('swim');

  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    fish.update(clock.getDelta());
    renderer.render(scene, camera);
  });
</script>
```

The fish faces +Z with its back up, centred on the body, in metres. `fish.object.rotation.y = -Math.PI / 2` makes it face left.

## API

- `loadFish(folder, ids)`: loads the models. Pass the ids of the fish in this download.
- `createFish(id, lengthCm?)`: returns a fish. Each call makes a new one.
- `fish.object`: the three.js object to add to the scene.
- `fish.update(dt)`: call every frame.
- `fish.setMotion(id)`: changes the motion smoothly.
- `fish.drive = { speed, turnRate }`: makes the body swim at that speed (m/s) and turn rate (rad/s). Moving `fish.object` forward by `fish.currentSpeed` is up to you.
- `fish.getMouth()`: returns the mouth position, for attaching a line.
- `fish.pectAuto`: `true` (default) flaps the pectoral fins like a real fish while swimming; `false` uses the simpler fin motion.
- `FishActor.softFins`: `true` (default) draws the fins semi-transparent; set it before `createFish`. `false` draws them opaque (cut out), which is lighter: semi-transparent fins cost one more draw per fish, which adds up with many fish.
- `SOFT_FINS`: the numbers of the semi-transparent fins, which you can change at any time: `SOFT_FINS.k.value` fin opacity except the pectoral fins (default 0.95, 1 = opaque), `SOFT_FINS.kPect.value` pectoral fin opacity (0.75), `SOFT_FINS.root.value` how much of the fin fades from opaque at the base (0.3 = 30%), `SOFT_FINS.rootTail.value` the same for the tail fin (0.8), `SOFT_FINS.cut.value` parts fainter than this are not drawn (0.03).
- `fish.dispose()`: removes the fish.
- `FISH`: the list of fish `fish-kit.js` knows (id, Japanese / English name, size). Only the fish below have their files in `fish/`.
- `MOTIONS`: the list of motions.

Fish in this download:

{{LIST}}

Motions: `swim` (cruise), `power` (full speed), `turn`, `hover`, `range` (opens mouth, gills and fins), `bite` (head shakes), `hooked` (fighting), `tired` (on its side), `air` (out of the water), `landed` (flopping on the floor).

## 移植 / Porting

- **Unity**：Unity キットを使ってください。ギャラリーのダウンロードで「Unity キットも入れる」にチェックすると、`unity/` フォルダが入ります。使い方は `unity/README.md` にあります。
- **Godot・Unreal など**：Unity キットの `unity/FishKit/`（C#）と `fish-kit.js` を AI エージェントに読ませて移植してください。Unity キットは `fish-kit.js` を移したもので、glb の読み方・読み込み後の形の準備・動かし方が分かれているので、それをなぞると移しやすくなります。

- **Unity**: use the Unity kit. Tick “Also include the Unity kit” when you download from the gallery to get the `unity/` folder; see `unity/README.md`.
- **Godot, Unreal and others**: have your AI agent read the Unity kit's `unity/FishKit/` (C#) next to `fish-kit.js` and port it. The Unity kit is a port of `fish-kit.js` with reading the glb, preparing the mesh and the motion in separate parts, so following it is the easiest way.

### Details for your agent

There are no skeletons and no animation clips: the motion is code, run every frame. Port the code, not an animation (do not convert the glb to FBX: that drops the vertex data the motion uses). `fish-kit.js` is readable, unminified JavaScript; its top lists the sections (search for `// ====`).

How the motion works, in three layers:

| Layer in `fish-kit.js` | What it does | Port it as |
|---|---|---|
| `FishActor` → `update(dt)` (section “Public API”) | Each frame, decides speed, turning, roll, mouth and gill opening… for the current motion, then passes them to the mesh (`swim`, `flex`, `flutter`, `finMove`, `mouth`, `gill`, `lookAtViewer`, `lieOnFloor`). | A script / component on the fish. |
| `SWIM_HEAD`, `SWIM_BODY` (section “Shaders”) | The vertex shader: bends the body in a wave, moves each fin and opens the jaw and gill covers, from those values and the vertex data below. | A vertex-displacement shader (Unity HLSL, Godot `vertex()`, Unreal World Position Offset). |
| Section “Preparing the mesh”, called from `loadOne` (section “Loading and building”) | Run once after loading: reshapes fin edges, snout and tail, cuts the lips apart, adds the jaw and gill-cover plates, and makes the per-vertex data the shader reads (`flutter`, `finH`, `pectUV`, eye pivots…). | Load-time mesh processing. **Needed for all fin motion**, not only the mouth and gills. |

Things a port must know:

- **Reading the glb**: textures are WebP and the file lists `EXT_texture_webp` as required; the motion also needs the custom vertex attributes `_FIN` (which part a vertex belongs to) and `_PIV` (fin pivot) and the node's `extras.swim` (per-fish numbers). Many importers (e.g. Unity's glTFast) refuse the file or drop these, so read the glb yourself (it is plain glTF 2.0 binary) and convert WebP if the engine cannot read it. three.js lower-cases the attribute names (`_fin`, `_piv`).
- **Axes**: in the glb the snout points to +X; the shader works in that space. `_PIV` is in Blender axes (Z up): use `(x, z, -y)`. `fish-kit.js` then scales the fish to its length, turns it to face +Z and centres it (`loadOne`).
- **Per-fish numbers** (speeds, tail beat, fin and mouth tables) are in `fish-kit.js` (`ALL_SPECIES`, section “Per-species head data”…), not in the glb.
- **Material**: draw with alpha test 0.5 and double-sided, even though the glb material says `BLEND`; the semi-transparent fins are an extra pass (section “Soft fins”).
- **Small differences**: the fins' random wobble uses a GPU `sin` hash, so other GPUs give slightly different fin poses; compare with the hash terms set to 0.

Suggested order: (1) show the glb still, (2) port the mesh preparation and the body and fin parts of the shader with fixed values and compare with `example.html`, (3) port `FishActor.update` for the motions, (4) mouth and gill covers, (5) the pectoral-fin flapping (section “Pectoral fins”) and the semi-transparent fins (section “Soft fins”) if you want them.
