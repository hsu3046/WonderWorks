# 세계수 아래의 크리스마스 · Christmas Beneath the World Tree

© 2026 [AIB Inc.](https://www.aib.vote). The original modelling code, shaders, interface, procedural sound effects and tools are licensed under the [GNU GPL v3](LICENSE). The poster, silent preview, four scored films and 4K stills were rendered from this scene.

The forest, paths, animal movement, spirits, glowing stones, ornaments and mountain ranges were built for this work in TypeScript and GLSL. The markings on the stones are invented botanical designs. The design is a fictional midwinter forest.

## Materials

| Files in `public/assets` | Source | Credit |
| --- | --- | --- |
| `bark.webp`, `bark-normal.webp` | [Bark Brown 02](https://polyhaven.com/a/bark_brown_02), local 1K derivatives from Koi Pond | Rob Tuytel · Poly Haven · CC0 |
| `boulder-colour.webp`, `boulder-normal.webp` | [Boulder 01](https://polyhaven.com/a/boulder_01), local derivatives from Mountain Fog | Rico Cilliers · Poly Haven · CC0 |
| `leaves.webp`, `leaves-detail.webp` | Mountain Fog foliage atlas, including [Fir Sapling Medium](https://polyhaven.com/a/fir_sapling_medium) | Foliage and atlas by AIB Inc. · fir model by Rob Tuytel and Rico Cilliers · Poly Haven · CC0 |
| `moon.webp` | [CGI Moon Kit](https://svs.gsfc.nasa.gov/4720), local derivative from Moonlit River | NASA Scientific Visualization Studio |
| `environment.webp` | Two local light probes rendered from this scene by `scripts/bake-light.mjs`, including the surfaces and moon above | AIB Inc. and the sources credited above |

The [CC0 1.0 dedication](https://creativecommons.org/publicdomain/zero/1.0/) applies to the listed Poly Haven materials. The Moon texture retains its NASA credit. The local texture set requires no remote requests.

## Wildlife

The four earlier static assets for this project were generated with [Tripo 3D](https://studio.tripo3d.ai/) through [Higgsfield](https://higgsfield.ai/). Their web versions are bundled in `public/animals`. The separate GLB archive preserves the source files and generation settings. The code license does not change the applicable terms for generated assets.

| Stem | Subject | Triangles |
| --- | --- | ---: |
| `owl` | Snowy owl | 17,750 |
| `fox` | Red fox | 23,912 |
| `hare` | Mountain hare in winter coat | 17,614 |
| `squirrel` | Eurasian red squirrel with cone | 17,014 |
| `stag` | European red deer | 31,186 |

The new stag was generated and exported directly through [Tripo Studio MCP](https://www.tripo3d.ai/help/mcp/getting-started-with-tripo-studio-mcp) using the project owner's separate Studio account. The two coats, light on the antlers, breathing and leg motion share the same geometry. `scripts/bake-stag.mjs` reads its meshopt-compressed GLB with Three.js's decoder.

The current revision reshapes the squirrel eye sockets, smooths the fur lighting across the stag and squirrel meshes and binds each hare hind foot independently. These are local changes to the web renditions. The original GLBs are preserved.

The converter in `scripts/bake-wildlife.mjs` keeps the indexed topology, quantises vertex attributes and prepares colour and normal maps with cwebp. The scene adds variation in posture and movement. Bullfinches, waxwings, ravens and golden eagles were modelled and animated in code for this work.

## Recorded music and effects

- `public/audio/first-star.mp3` is the original 144-second instrumental *First Star*, generated for this project on [Higgsfield](https://higgsfield.ai/) with ElevenLabs Music v2.5. The player overlaps the harp release with the opening for a 140-second cycle.
- `public/audio/sleigh.mp3` is a level-adjusted, filtered version of the nine-second sleigh bell recording generated in Higgsfield with Mirelo Text to SFX 2. The calls, clearing and arrival each play a portion of that take.
- The applicable provider terms for the generated recordings and models remain separate from the code license.

## Code and methods

- [Three.js](https://threejs.org/) r186. Copyright © 2010–2026 three.js authors. [MIT license](public/THREE-LICENSE.txt).
- Wonderworks shared wind, renderer preparation and sound mixer by AIB Inc. under the GNU GPL v3. The source distribution includes the referenced modules.
- Existing Wonderworks studies informed the branch and foliage design, water reflections, winter weather, animation, depth effects and offline build. See [the design notes](docs/DECISIONS.md) for the specific adaptations.
- The authoring scripts locate Chrome with Golden Temple’s `tools/lib/chrome.mjs` (© 2026 Leon Lin, MIT). Its license is included alongside the helper in the independent source archive. Puppeteer Core and FFmpeg are external authoring tools.
- The wind, stream, footsteps, wingbeats, bird calls and other effects are synthesized locally. The four scored films use these effects, timed from the camera and animals on each frame. The embedded fallback preview is silent.
