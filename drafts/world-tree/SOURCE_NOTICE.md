# The World Tree · 한겨울의 세계수

© 2026 [AIB Inc.](https://www.aib.vote). The original modelling code, shaders, interface, procedural sound effects and tools are licensed under the [GNU GPL v3](LICENSE). The poster and the silent recording were rendered from this scene.

The forest, paths, deer, spirits, glowing stones, ornaments and mountain ranges were built for this work in TypeScript and GLSL. The markings on the stones are invented botanical designs. The design is a fictional midwinter forest.

## Materials

| Files in `public/assets` | Source | Credit |
| --- | --- | --- |
| `bark.webp`, `bark-normal.webp` | [Bark Brown 02](https://polyhaven.com/a/bark_brown_02), local 1K derivatives from Koi Pond | Rob Tuytel · Poly Haven · CC0 |
| `boulder-colour.webp`, `boulder-normal.webp` | [Boulder 01](https://polyhaven.com/a/boulder_01), local derivatives from Mountain Fog | Rico Cilliers · Poly Haven · CC0 |
| `leaves.webp`, `leaves-detail.webp` | Mountain Fog foliage atlas, including [Fir Sapling Medium](https://polyhaven.com/a/fir_sapling_medium) | Foliage and atlas by AIB Inc. · fir model by Rob Tuytel and Rico Cilliers · Poly Haven · CC0 |
| `moon.webp` | [CGI Moon Kit](https://svs.gsfc.nasa.gov/4720), local derivative from Moonlit River | NASA Scientific Visualization Studio |

The [CC0 1.0 dedication](https://creativecommons.org/publicdomain/zero/1.0/) applies to the listed Poly Haven materials. The Moon texture retains its NASA credit. The local texture set requires no remote requests.

## Code and methods

- [Three.js](https://threejs.org/) r186. Copyright © 2010–2026 three.js authors. [MIT license](public/THREE-LICENSE.txt).
- Wonderworks shared wind, renderer preparation and sound mixer by AIB Inc. under the GNU GPL v3. The source distribution includes the referenced modules.
- Existing Wonderworks studies informed the branch and foliage design, water reflections, winter weather, animation, depth effects and offline build. See [the design notes](docs/DECISIONS.md) for the specific adaptations.
- The authoring scripts locate Chrome with Golden Temple’s `tools/lib/chrome.mjs` (© 2026 Leon Lin, MIT). Its license is included alongside the helper in the independent source archive. Puppeteer Core and FFmpeg are external authoring tools.
- All live audio comes from the wind, water, rustling and impact synthesis in this work. There is no recorded soundtrack.
