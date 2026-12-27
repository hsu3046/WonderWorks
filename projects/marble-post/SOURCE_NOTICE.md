# 피타고라스위치 · ピタゴラスイッチ · Pythagora Switch

© 2026 [AIB Inc.](https://www.aib.vote/) · [GNU GPL v3](LICENSE)

The room, desk, artwork, packaging, stamps, postal cat, course, simulation, custom shaders, icons and contact sound design were made for this work. The browser renders the scene and combines recorded samples with synthesized contact sounds. No music, recording, character, logo or footage from a television programme is included. The fictional postal service and products have no affiliation with NHK.

The 2027 greeting, red sheep, display numerals and green landscape stamp are original Canvas drawings. The illustrated denomination follows the [USPS First-Class Mail 1 oz letter price](https://www.usps.com/ship/first-class-mail.htm) of 82 cents checked on December 26, 2026. This fictional artwork has no postal value.

## Audio

- **Marble Express** is an instrumental generated specifically for this project via Higgsfield using ElevenLabs Music v2.5. The local edit (`public/sound/express.mp3`) reprises four bars for the train. The closing accent lands as the postcard reaches its apex. There is no reference recording in the request.
- The rolling marble, wooden dominoes, metal contacts, toy train and paper effects in `public/sound` were generated from text via Higgsfield using Mirelo SFX 2.0. The five WAVs are filtered, resampled as needed and edited into hits and motion beds in `src/soundtrack.ts`.
- The generated audio is identified separately from the GPL source code. Check the applicable provider and account terms before further redistribution. The browser needs neither external audio requests nor an API key.

## Materials

The following [Poly Haven](https://polyhaven.com/license) files are CC0. File names in `public/materials` retain their source prefixes.

- [Wood Table](https://polyhaven.com/a/wood_table) by Dimitrios Savva supplies the tabletop colour at 2K and its OpenGL normal and roughness maps at 1K.
- [Plywood](https://polyhaven.com/a/plywood) by Rob Tuytel supplies colour, OpenGL normal and roughness maps at 1K.
- [Artist Workshop](https://polyhaven.com/a/artist_workshop) by Oliksiy Yakovlyev supplies the 1K high dynamic range indoor illumination.

The plaster, plank and wood AVIF pairs were brought from AIB Inc.’s [Dusk in a Bukchon Alley](../../projects/bukchon-alley/SOURCE_NOTICE.md) under the GPL v3. Their packed relief maps use two normal components. The postprocessing pipeline is adapted from that work. The geometry batching approach follows Studio 8277. The local reflection capture follows Soft Serve. The sound and first-frame helpers come from Wonderworks’ shared runtime. The use of travel distance for sounds follows Commerce Globe.

## Software

- [Three.js](https://threejs.org/) and its add-ons are © 2010–2026 three.js authors, MIT. The license is reproduced below.
- [Rapier](https://rapier.rs/) by Dimforge is an authoring dependency under [Apache 2.0](https://www.apache.org/licenses/LICENSE-2.0). Its WebAssembly solver is used to produce the local poses. It is not bundled into the browser player.
- The drawing routines request fonts already available on the device. No font binaries are distributed.
- [Reference notes and original design](docs/ARCHITECTURE.md) describe the sources of inspiration, modelling decisions and numerical limits.

## Three.js license

The MIT License

Copyright © 2010-2026 three.js authors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
