# Chameleon

Original code and authored models © 2026 [AIB Inc.](https://www.aib.vote) · GNU GPL v3. Asset sources and the separate music credit follow.

## Scene

- `public/chameleon.glb` is an original veiled chameleon sculpt built with Blender 5.2.2 LTS. The 457,468-triangle source was reduced to a 56,000-triangle body with a 2048 px tangent-space normal map, 1024 px surface and pigment maps, a 38-bone rig and two articulated eye turrets. See [build notes](docs/REALISM.md).
- `public/flora.glb` is the original plant and rock kit from `tools/build_flora.py`. The scene adds leaves, veins, moss and branch details at runtime.
- The four settings are artistic habitats. The rapid changes in skin colour and the matching percentages are creative interpretations for the game.
- The interface uses original inline SVG icons. Three.js, TypeScript, Vite and the Wonderworks shared runtime supply the rendering, build and sound tools. The scene requires WebGL 2.

## Habitat images

The local WebP files in `public/habitat/` are derived from [Poly Haven CC0 assets](https://polyhaven.com/en/license).

| Map | Creators | Local use |
| --- | --- | --- |
| [Rainforest Trail](https://polyhaven.com/a/rainforest_trail) | Dimitrios Savva and Jarod Guest | Rainforest and night conservatory panorama and lighting |
| [Autumn Forest 03](https://polyhaven.com/a/autumn_forest_03) | Andreas Mischok | Autumn panorama and lighting |
| [Klippad Sunrise 2](https://polyhaven.com/a/klippad_sunrise_2) | Greg Zaal | Desert panorama and lighting |
| [Bark Brown 02](https://polyhaven.com/a/bark_brown_02) | Rob Tuytel | Bark colour and OpenGL normal |
| [Forest Ground 04](https://polyhaven.com/a/forest_ground_04) | Rob Tuytel and Rico Cilliers | Ground colour and OpenGL normal |
| [Rock Boulder Dry](https://polyhaven.com/a/rock_boulder_dry) | Dimitrios Savva and Rico Cilliers | Rock colour and OpenGL normal |

The environment images were tone-mapped and resized to 2048 × 1024. The 1K material maps reuse the local conversions from Wonderworks Pond.

## Music and effects

- [Beneath the Moving Leaf](https://suno.com/song/cdbed537-5f12-4109-bb2e-6bfc68bec9d9) is the instrumental generated with Suno for this work, second take. The local AAC edit plays the introduction once and loops from 3.684 to 98.9831 seconds. The score has separate usage terms. The code license does not grant rights to redistribute the recording.
- `public/sound/birds.mp3`, `wind.mp3` and `insects.mp3` are the OpenAI Sound loops from [Tension](../november/tension/SOURCE_NOTICE.md), copied unchanged. Their periods are 31, 20 and 21 seconds respectively.
- OpenAI Sound generated a separate canopy bird layer and dry leaf foley for Chameleon. The local edits are `canopy.m4a` and `leaf-1.m4a` through `leaf-3.m4a`. The 27-second canopy loop has a two-second overlap.
- The Web Audio mix follows the camera and habitat. Tongue strikes, insect wings, steps and other small cues combine local clips and procedural sounds. Audio starts muted. The Music slider controls the score independently.
