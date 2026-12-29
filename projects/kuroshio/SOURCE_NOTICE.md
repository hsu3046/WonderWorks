# Kuroshio · 黒潮の海

© 2026 [AIB Inc.](https://www.aib.vote) · Original code, models and artwork under [GNU GPL v3](LICENSE), to the extent rights exist. The independent sources below retain their own terms.

This is a visitor's interpretation of a past exhibition at Okinawa Churaumi Aquarium. It is independent of the aquarium. Animals, routes and viewpoints were staged for the piece. No aquarium photographs, recordings, branding or captured visitors are included.

## Models and surface maps

- The whale sharks, remoras, spotted eagle rays, distant schooling fish, viewing gallery, tunnel and enclosure were constructed for this work. See `src/whale-model.ts`, `src/whales.ts`, `src/eagle.ts`, `src/shoals.ts` and `src/habitat.ts`. The coat patterns, soft shadows, light shafts, particles and surface reflections are generated at runtime.
- Ten fish in `public/fish` come from [なちゃっと水族館 / Nachat Aquarium](https://cda-social.github.io/aquarium/models-gallery.html) by [@nachat_dayo](https://x.com/nachat_dayo), [CC0 1.0](licenses/Fish-Kit-LICENSE.txt). These are the lower-detail meshes and maps used by Wonderworks Aquarium. The file stems are `aji`, `buri`, `isaki`, `kanpachi`, `katsuo`, `kihada`, `kue`, `saba`, `shimaaji` and `tsubameuo`. A recoloured, striped adaptation of the `shimaaji` mesh swims alongside the sharks. All schools and fin movements for this group were authored here.
- [Manta ray](https://tevy.dev/models/manta-ray) and [grey reef shark](https://tevy.dev/models/reef-shark) by tevy, v1, [CC0 1.0](licenses/CC0-1.0.md). `manta.glb` and `reef.glb` contain the original skinned meshes and animation clips with the albedo transcoded from KTX2 to WebP. The runtime blends swimming and gliding, adjusts the cephalic fins, creates a darker variant and lights both animals in the water.
- [Gravelly Sand](https://polyhaven.com/a/gravelly_sand) by Dario Barresi for Poly Haven, [CC0 1.0](licenses/CC0-1.0.md). The 1K diffuse and OpenGL normal maps were encoded as `gravel.webp` and `gravel-normal.webp`.
- `public/people/visitor-0.glb` through `visitor-3.glb` are adaptations of four original AIB Inc. figures in Wonderworks Quarantine. Its [source notice](../../projects/november/quarantine/SOURCE_NOTICE.md) documents the paid Seedream 5.5 and Tripo H3.1 workflow on Higgsfield, retopology, skeletons and rights. We retained only distant body geometry, weights and joint metadata under GNU GPL v3. Poses, sizes, hair, bags, phones and silhouettes are specific to the gallery. These are fictional people. No faces or clothing textures were transferred.

## Runtime, sound and film

- Three.js and its loaders and utilities are [MIT licensed](licenses/THREE-LICENSE.txt). Meshoptimizer is [MIT licensed](licenses/meshoptimizer-LICENSE.md). The shared Wonderworks control symbols in `public/controls.svg` are [Phosphor Icons](https://phosphoricons.com/) under [MIT](licenses/Phosphor-LICENSE).
- The shared Wonderworks runtime, original lighting, shaders and animation logic are © 2026 AIB Inc. · GNU GPL v3.
- **Calm Currents** was supplied by the creator for this work and identified by them as generated under a paid Suno plan. The supplied stereo master was transcoded to AAC with an overlapping transition for looping. The song and recording are separate from the code's GPL and the model licenses. No permission for separate redistribution of the track is asserted.
- `public/bubbles.m4a` is an original stereo effect by AIB Inc. The resonances of small air pockets were synthesized offline in `tools/audio.mjs`. No room recording or constant noise layer plays.
- `public/kuroshio.mp4` and `public/poster.jpg` are captures of this live renderer. The silent film is the labelled playback option when WebGL 2 is unavailable.

## Visual research

The [exhibit photography](https://churaumi.okinawa/area/the-kuroshio/kuroshio/), [official film](https://www.youtube.com/watch?v=zWFREsmkljk), [Kuroshio Sea photographs](https://commons.wikimedia.org/wiki/Category:Kuroshio_Sea_Tank) and [spotted eagle ray footage](https://commons.wikimedia.org/wiki/File:Spotted_eagle_rays_swimming_by.webm) by Masahiko Ohkubo were viewed to study scale, behaviour and illumination. They remain at their original sources. The eye shape references [Tomita et al., Armored eyes of the whale shark](https://doi.org/10.1371/journal.pone.0235342). Additional measurements and study notes are in the [project guide](../../docs/kuroshio/README.md).
