# Highline

© 2026 [AIB Inc.](https://www.aib.vote) · [GNU GPL v3 only](LICENSE) for the original code, wing and pilot meshes, flight model, terrain preparation, shaders, interface, procedural sound and renderings. The following sources retain their respective terms.

## Swiss survey data

Derived local terrain, texture atlases, lighting, contours, lake beds and footprints by AIB Inc. Sources are used under the [swisstopo terms for free geodata and geoservices](https://www.swisstopo.admin.ch/en/terms-of-use-free-geodata-and-geoservices). All maps are cropped, resampled and interpreted for rendering. They use a local metre grid relative to LV95 E 2640000 N 1169000. These are artistic derivatives for play. They must not be used for aviation, navigation or training.

| Source | Derivatives |
| --- | --- |
| [swissALTIRegio](https://www.swisstopo.admin.ch/en/height-model-swissaltiregio) · ©swisstopo and contributors below | terrain.bin, chart.webp, sunlight.webp, ceiling.webp, surface material relief |
| [swissALTI3D](https://www.swisstopo.admin.ch/en/height-model-swissalti3d) · ©swisstopo | 2025 two-metre tiles for the four near-field sites, sites.bin |
| [SWISSIMAGE](https://data.geo.admin.ch/api/stac/v0.9/collections/ch.swisstopo.swissimage/items/swissimage) · ©swisstopo | Reprojected and recoloured orthophoto derivatives bern.webp, lake.webp and sites.webp, woodland density in terrain.bin and sites.bin |
| [swissBATHY3D](https://www.swisstopo.admin.ch/en/height-model-swissbathy3d) · ©swisstopo | Brienz and Thun depth and distance-to-shore fields in basins.bin |
| [swissBUILDINGS3D 3.0](https://www.swisstopo.admin.ch/en/landscape-model-swissbuildings3d-3-0-beta) · ©swisstopo | 2021 data converted to oriented footprints and approximate heights in towns.bin |

### swissALTIRegio source designation

Bundesamt für Landestopografie swisstopo; Tarquini S., I. Isola, M. Favalli, A. Battistini, G. Dotta (2023). TINITALY, a digital elevation model of Italy with a 10 meters cell size (Version 1.1). Istituto Nazionale di Geofisica e Vulcanologia (INGV). https://doi.org/10.13127/tinitaly/1.1; DGM Österreich, geoland.at; DGM1, Bayerische Vermessungsverwaltung – www.geodaten.bayern.de; DGM1, Baden-Württemberg: LGL, www.lgl-bw.de, dl-de/by-2-0”; RGEAlti, Institut National de l’information géographique et forestière, données originales tétéchargées sur https://geoservices.ign.fr/rgealti#telechargement5m, mise à jour du juillet 2023

## Other WonderWorks projects

The implementation incorporates the following GPL v3 code and assets from AIB Inc. The private draft imports these directly from the collection. No external music, sound recordings, movie frames or textures from reference films are used.

- [Mountain Fog](../../projects/fog-mountain/SOURCE_NOTICE.md) supplies seeded land noise, rocks, rock normals and the grass and fir atlas. Its treatment of light through mist informed the skyline-based atmospheric scattering.
- [Moonlit River](../../projects/moonlit-river/SOURCE_NOTICE.md) supplies the ripple and chop slope fields and riverbed texture. The water shader adapts the microfacet highlights, subpixel slope variance and time-varying sun flecks to open lakes.
- [Dreaming of the Amazon](../../projects/watershed/SOURCE_NOTICE.md) supplies the 3D cloud volume, procedural surface fields, branch meshes and leaf sprays. The lake mirror, wave trains and lens treatment adapt its rendering techniques.
- [Skyglider](../../projects/skyglider/public/assets/ATTRIBUTION.md) supplies the pure-sky HDR. The model utilities and feather construction come from [World Tree](../../projects/world-tree). Shared WonderWorks runtime modules handle wind, render passes, warm-up and Web Audio.
- The wing is an original numerical surface. [Advance Epsilon DLS](https://www.advance.swiss/en/products/paragliders/epsilon-dls) served as a scale reference. The AIB logo on the upper surface comes from the supplied `assets/logo.svg`.

### Poly Haven assets

All under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). The project's imported atlases and model library include the following.

| Asset | Author |
| --- | --- |
| [Rock Face 01](https://polyhaven.com/a/rock_face_01) | Dario Barresi |
| [Rock Face 02](https://polyhaven.com/a/rock_face_02) | Dario Barresi, Rico Cilliers |
| [Boulder 01](https://polyhaven.com/a/boulder_01) | Rico Cilliers |
| [Aerial Grass Rock](https://polyhaven.com/a/aerial_grass_rock), [Mossy Rock](https://polyhaven.com/a/mossy_rock) | Rob Tuytel |
| [Fir Sapling Medium](https://polyhaven.com/a/fir_sapling_medium), [River Small Rocks](https://polyhaven.com/a/river_small_rocks) | Rob Tuytel, Rico Cilliers |
| [Kloofendal 48d Partly Cloudy, Pure Sky](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky) | Greg Zaal, Jarod Guest |

## Three.js and addons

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
