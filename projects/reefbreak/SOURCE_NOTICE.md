# Reefbreak

© 2026 [AIB Inc.](https://www.aib.vote) · Original program, board, wave solver, shaders, environment geometry, kit, animation and interface under [GNU GPL v3 only](LICENSE). There are no remote runtime dependencies. The following items retain their respective terms.

## Human model

The base mesh in `public/athlete.bin` and joint centres in `src/joints.ts` were derived from [MakeHuman Community MPFB2](https://github.com/makehumancommunity/mpfb2/tree/30c159e4632ce72a6c0c6ec9650987cf432608cc/src/mpfb/data). The data are dedicated to the public domain under [CC0 1.0](licenses/MPFB-CC0.md). The original mesh header lists Copyright (C) 2020 Data Collection AB, Joel Palmius and Jonas Hauquier. No Blender add-on code is bundled.

The inputs to `tools/athlete.mjs` are `3dobjs/base.obj`, `rigs/standard/rig.game_engine.json`, `rigs/standard/weights.game_engine.json` and four files in `targets/macrodetails/` named `african-male-young.target.gz`, `asian-male-young.target.gz`, `caucasian-male-young.target.gz` and `universal-male-young-maxmuscle-averageweight.target.gz`. Put the seven files together in one directory to regenerate the packed mesh. The tool blends adult body targets, reshapes the shorts, retains the body triangles, merges fine finger and toe influences, normalizes weights and quantizes geometry. It computes smooth normals before splitting the mesh along the original OBJ texture seams. The game poses the resulting rig at runtime.

The skin textures use the [MakeHuman Community Skins 02 pack](https://static.makehumancommunity.org/assets/assetpacks/skins02.html) under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). `public/skin.webp` blends Mindfront’s `skin_male_african_middleage.png` with Toigo’s `young_lightskinned_male_diffuse_Freckles.png` at 38% opacity. `public/skin-normal.webp` uses Mindfront’s `skin_male_african_middleage_NRM.png`. Both 2048 × 2048 maps retain the exposed skin regions with padding around the UV islands. The race kit, eyebrows, eyes and hair are drawn separately at runtime.

## Marine models

The five GLBs in `public/marine/` are based on [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) models. Source pages and output filenames are listed below.

| Source | Game asset |
| --- | --- |
| [Grab3D · Bottlenose Dolphin](https://grab3d.com/models/animals/dolphin/) | `dolphin.glb` |
| [Grab3D · Humpback Whale](https://grab3d.com/models/animals/humpback-whale/) | `humpback.glb` |
| [Grab3D · Orca](https://grab3d.com/models/animals/orca/) | `orca.glb` |
| [Grab3D · Sailboat](https://grab3d.com/models/vehicles/sailboat/) | `sailboat.glb` |
| [Grab3D · Motor Yacht](https://grab3d.com/models/vehicles/yacht/) | `yacht.glb` |

The three cetacean meshes were simplified with meshoptimizer via glTF Transform. They embed 2048 px base colour maps and 1024 px normal and metallic-roughness maps in WebP. The two vessel GLBs retain Grab3D's original dimensions and separate fittings. Reefbreak sets the waterlines, lights the glass and cloth, and animates the models at runtime.

The selected lengths of the [humpback](https://www.fisheries.noaa.gov/national/outreach-and-education/fun-facts-about-wonderful-whales) and [orca](https://media.fisheries.noaa.gov/2020-11/Economic-Analysis-Whale-Watching-Tourism-Alaska.pdf#page=36) represent large adults. The game uses the longitudinal extent of each rest mesh in metres. Encounter timing, distances and behaviour are fictional.

## Field recordings

Joseph SARDIN, BigSoundBank · [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). The three cuts below are local AAC files. Both ambient tracks crossfade at the loop point. Filtered procedural noise adds wind, rail spray and a low rumble.

- [Cliff #1](https://bigsoundbank.com/cliff-1-s2570.html) supplies `sounds/breaker.m4a`. A 24 s section starting at 32 s has a 3 s overlap.
- [Small waves and beach #1](https://bigsoundbank.com/small-waves-and-beach-1-s1446.html) supplies `sounds/swash.m4a`. A 17 s section starting at 19 s has a 2 s overlap.
- [Splash, big #1](https://bigsoundbank.com/splash-big-1-s1519.html) supplies `sounds/impact.m4a` for landings and falls.

## Original music and generated water effects

“Aloha · Trade Wind Ride” is an original instrumental generated for Reefbreak in Higgsfield with ElevenLabs Music v2.5. The arrangement uses a single 64-bar take at 128 BPM. The edited loop starts 26.25 seconds into that performance and overlaps the boundary just before the downbeat. The game uses the middle 120 seconds of `sounds/aloha.m4a`. The first and last 250 ms are matching guard audio for the decoder.

Six stereo effects were created with OpenAI Sound for the game. They were cut into four crossfaded beds (offshore reef, gliding board, barrel resonance and submerged bubbles) and nine single events (three breaker sizes, three rail turns, a takeoff, immersion and resurfacing). These assets are included in `public/sounds`. The generated audio has separate provenance from the three CC0 recordings above.

## Imagery and type

The distant coast and sky panoramas `oahu.webp`, `waimea.webp`, `waikiki.webp`, `sunset.webp` and monochrome foam texture `foam.webp` were created for this work with OpenAI ImageGen. The five prompts are in [tools/sky.txt](tools/sky.txt). They depict fictionalized scenery. The shore, palm trees, rocks, ocean, spray and board are generated by code. `slope.png` is a periodic directional wave spectrum baked by `tools/spectrum.mjs`. The silent compatibility movie and poster were captured from the real-time renderer.

- [Racing Sans One](https://fonts.gstatic.com/s/racingsansone/v17/sykr-yRtm7EvTrXNxkv5jfKKyDCwLw.ttf) © 2012 Pablo Impallari and Rodrigo Fuenzalida, [SIL OFL 1.1](licenses/racingsansone.txt).
- [Kaushan Script](https://fonts.gstatic.com/s/kaushanscript/v19/vm8vdRfvXFLG3OLnsO15WYS5DF7_.ttf) © 2011 Pablo Impallari and Igino Marini, [SIL OFL 1.1](licenses/kaushanscript.txt).
- [Three.js](https://threejs.org/) © 2010–2026 three.js authors, [MIT](licenses/three-MIT.txt).

## Setting

[Go Hawaiʻi on surfing on Oʻahu](https://www.gohawaii.com/islands/oahu/things-to-do/water-activities/Surfing) and [Surfline on Pipeline](https://www.surfline.com/surf-news/mechanics-how-pipeline-breaks-oahu-surf/40481) informed the choice of breaks. All wave parameters, coastline layout and ride rules were authored for the game. The heights shown in the interface are simulation values. No field measurements, forecasts or bathymetric data are used.
