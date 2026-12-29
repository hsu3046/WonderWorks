# Ink Flow Simulator

© 2026 [AIB Inc.](https://www.aib.vote) · GNU General Public License, version 3 only. See [LICENSE](LICENSE).

The simulation, input paths, user interface, procedural paper, chip atlas and recording were made for this work. Each swatch and each frame comes from the local renderer. No photographs, scans of handwriting, audio or embedded web pages from a third party are distributed.

## Research

The ink and paper names identify the materials reviewed by Kelli McCown at [Mountain of Ink](https://mountainofink.com/). The studio uses condensed observations and independently chosen display coefficients. The three lilac mixtures refer to the proportions in [Adventures in Ink Mixing](https://mountainofink.com/blog/ink-mixing). The [research notes](docs/INK.md) link to the individual reviews and distinguish observations, fitted colours and assumptions. Product names and trademarks remain the property of their owners. This experiment makes no claim of endorsement or physical compatibility.

The first four writing comparisons use the pens and paper pairings in [The Copy Paper Conundrum](https://mountainofink.com/blog/copy-paper-conundrum). The other four draw on [Janine Scribbles](https://janinescribbles.com/2017/03/03/robert-oster-signature-fire-ice/), [LizEF](https://www.reddit.com/r/fountainpens/comments/1ftol6c/), [By Stalówka](https://bystalowka.wordpress.com/2018/02/02/diamine-autumn-oak/), [Pen 138](https://pen138.blogspot.com/2015/02/ink-review-diamine-autumn-oak.html), [Le Plein d’Encre](https://www.lepleindencre.com/robert-oster-signature-caffe-crema/) and [Mountain of Ink](https://mountainofink.com/blog/robert-oster-caffe-crema). These sources inform the colour and paper settings. The writing paths are original.

DrawME by AIB Inc. informed the separation of water, suspended material and bound stain. The original WebGL 2 implementation here computes face transfers on a grid. DrawME's Swift and Metal files and its reference materials are not redistributed.

## Software

The work uses the GPL v3 Wonderworks runtime from AIB Inc. In a linked checkout, `runtime` points to the shared directory. A portable source archive includes the required TypeScript modules. Three.js is used under the MIT License, reproduced below.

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

## Handwriting

The stroke extraction and layout follow Han Seung Woo's *폰트로 손글씨를 쓰는 방법* (2026-12-29) and the supplied handwriting-kit. The browser traces characters locally. Stroke order is estimated.

Each unmodified font remains under the SIL Open Font License 1.1, with its own copyright and license in public/fonts.

- Nanum Brush Script Regular, NHN Corporation, supplied kit, OFL-NanumBrush.txt
- Gowun Batang Regular, The Gowun Batang Project Authors, supplied kit, OFL-GowunBatang.txt
- [Yomogi Regular](https://github.com/google/fonts/tree/main/ofl/yomogi), The Yomogi Project Authors, OFL-Yomogi.txt
- [Caveat](https://github.com/google/fonts/tree/main/ofl/caveat), The Caveat Project Authors, OFL-Caveat.txt
