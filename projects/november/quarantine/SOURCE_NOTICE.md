# Zombie Ward

Reference by [BlendiByl on X](https://x.com/BlendiByl/status/2123000842848793034).

The early body-camera film and the released web game informed the local corridor and waves. The author’s [source release](https://git.patch.gg/blendi/quarantine) at `cff0f6d97f61903ac59d8284161ab0faeef808e0` documents separately licensed Megascans, Mixamo and audio files. The local scene builds its own surfaces and movement. The pistol, the shotgun, their flash, the wall writing and bullet marks are generated in Three.js and Canvas. Web Audio plays the [sound effects](#sound-effects) after a player gesture. `foley.ts` computes the corridor echo, material impacts and fallback sounds while the recordings load. This version is single-player.

## The original four infected (`people/*.glb`)

The patient, the guard, the nurse and the maintenance worker are original characters made for this scene in December 2026. They portray no real person, and their badges and patches carry no words or real insignia.

1. **Design and turnaround sheets.** Seedream 5.5 on Higgsfield (paid plan) drew the front, left, back and right of each person from the concept picture chosen for this scene and a written description.
2. **Raw shape.** Tripo H3.1 on Higgsfield (paid plan) turned the four views of each sheet into a mesh, with a generated texture for everyone but the guard. The raw files are not published here.
3. **Bodies in this folder.** Our own Blender 5.2 scripts repainted the raw shape from the sheets (the generated texture only fills places that no view reaches), cleaned and unwrapped it, reduced it to a close body (about 19,000 to 20,000 triangles) and a distant one (about 3,800 to 3,900), baked colour and normal maps, and added an 18-joint skeleton with skin weights. The files use quantized, meshopt-compressed geometry and WebP pictures.
4. **Movement.** `infected.ts` computes every pose in the browser. There is no motion capture and no downloaded animation.

The generated output was used under the terms of the paid Higgsfield plan. The finished files are © 2026 [AIB Inc.](https://www.aib.vote) and are published with this scene under GNU GPL v3, as far as rights exist in generated material.

## The hound, doctor and isolation worker

AIB Inc. designed these three original characters for Zombie Ward in December 2026. OpenAI ImageGen made the turnaround sheets from text descriptions of a large infected shepherd, a physician in a torn lab coat with a stethoscope, and an isolation worker wearing a hooded suit and respirator. Tripo Studio HD v3.5 generated the three meshes and detailed textures from multiple views through the official Tripo 3D MCP.

Blender reduced each body to 22,500 triangles for close views and 4,500 for distant views and reflections. The game files include baked colour and normal maps, quantized geometry and weights for 18 joints. The two staff members use the ward's human gait and ragdoll solver. The hound has a separate skeleton. `hound.ts` computes walking, trotting, galloping and leaping, and tracks the head, body and legs for aiming. `hound-fall.ts` passes the last pose and velocity to the shared ragdoll solver with canine joint limits and contact shapes.

The generated material is subject to the respective service terms. The local adaptation and movement code are © 2026 [AIB Inc.](https://www.aib.vote), GNU GPL v3, to the extent applicable.

## The hands on the pistol (`people/hand.glb`, `people/left.glb`)

The gloved right hand and its sleeve were made around the pistol of this scene in December 2026.

1. **Views.** Seedream 5.5 on Higgsfield (paid plan) drew the hand onto our own renders of the pistol, seen from the front, the left and the back. No photograph was used.
2. **Raw shape.** Tripo HD v3.5 in Tripo Studio (paid plan) turned the three views into a textured mesh. The raw file is not published here.
3. **The file in this folder.** Our own Blender 5.2 scripts cut the pistol out of the mesh, fitted the hand to the pistol of the scene, reduced it to about 7,400 triangles, gave it a new layout and baked colour, normals and the shade of the pistol. Our own script toned the leather and worked out the roughness. The file uses quantized, meshopt-compressed geometry and WebP pictures.

The gloved left hand, which pulls the slide after the last round, was made the same way in the same month: Seedream 5.5 drew it onto our own render of a plain bar that stands for the slide, Tripo HD v3.5 used the front, left and right views, and our own Blender scripts cut the bar out, took away a second thumb and a loose finger tip that the raw mesh had, bent the wrist, made the sleeve longer and reduced the hand to about 6,100 triangles.

The generated output was used under the terms of the paid Higgsfield and Tripo plans. The finished files are © 2026 [AIB Inc.](https://www.aib.vote) and are published with this scene under GNU GPL v3, as far as rights exist in generated material.

## The furniture (`fittings/ward.glb`, `fittings/shade.webp`)

The bed, wheelchair, drip stand, emergency trolley, bedside table, patient monitor, examination lamp, defibrillator and curtain are adapted from the [SimReady assets](https://huggingface.co/datasets/nvidia/simready-assets) © NVIDIA Corporation, licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The starting point was the lightest level of detail in the web version by codepawl, [SimReady GLB](https://huggingface.co/datasets/codepawl/simready-glb) at `c8164c030c555b1fac02f4c4eebecb28e028d4d4`, checked on 28 December 2026:

`bed_hospital_standard_a01`, `wheelChair_c01`, `IV_pole_a03`, `trolley_emergency_a01`, `table_bedside_b01`, `monitor_patient_a01`, `light_surgical_ceiling_arm_b01`, `defibrillator_a01`, `screen_hospital_b01`.

Changes by AIB Inc.: our own scripts merged the parts, took out all pictures and moving parts, repainted the things in plain colours, replaced two thin poles, cut one side out of the curtain, made the wheelchair larger, reduced everything to a lighter shape and worked out the shade in the corners and on the floor. `fittings.ts` adds dust, rust and stains in the browser. The adapted files stay under CC BY 4.0. NVIDIA and codepawl have not endorsed this work.

## The surfaces of the building (`finishes/*.webp`)

Five flat pictures of materials (peeling paint, old brick, damp concrete, a tiled floor and rusted steel) were made for this scene in December 2026 with Seedream 5.5 on Higgsfield (paid plan) from written descriptions only. No photograph or texture library was used. Our own script evened out their light, cut them so that they repeat without a seam, and worked out slope and roughness from them: `*-relief.webp` holds the slope in red and green and the roughness in blue. `room.ts` mixes them in the browser and adds stains, dirt, runs of water and edges.

The generated output was used under the terms of the paid Higgsfield plan. The finished files are © 2026 [AIB Inc.](https://www.aib.vote) and are published with this scene under GNU GPL v3, as far as rights exist in generated material.

## The music (`siege.mp3`)

An original instrumental generated for this scene in December 2026 with ElevenLabs Music v2.5 via Higgsfield (paid plan) from a written description only. No artist, film or existing piece was named. AIB Inc. cut it to whole bars so that its two parts can follow the fight.

It is a separate recording subject to the service terms. The code license does not extend to it. See [music and sound](../../gallery/SOURCE_NOTICE.md#music-and-sound).

## Sound effects

- `sounds/pursuit.m4a` contains 19 cues cut and levelled by AIB Inc. from four OpenAI Sound (AudioGen) effects generated from text on 29 December 2026. Eight shoe scuffs, six claw taps, two rattling breaths and three canine vocalisations share one mono file. The generated audio is subject to the service terms, separate from the code license.
- `sounds/actions.m4a` contains 36 effects generated for this scene with OpenAI Sound (AudioGen) on 27 December 2026 from text prompts. AIB Inc. edited, levelled and packed eight takes of weapon handling, equipment, movement, impacts, attacks and nonverbal reactions. `actions.ts` separates the individual sounds at playback. The file contains no music or reference recordings. The generated audio is subject to the service terms, separate from the code license.
- `sounds/shot.m4a` is cut from [Freesound 402789](https://freesound.org/s/402789/) by acidsnowflake and `sounds/groan-2.m4a` from [Freesound 196723](https://freesound.org/s/196723/) by PaulMorek, both released under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Checked on 26 December 2026.
- `sounds/shell.m4a` and `sounds/glass.m4a` were generated for this work with Mirelo SFX 2.0, and `sounds/groan-1.m4a` with Seed Audio 1.5, via Higgsfield on a paid plan in December 2026, from written descriptions only. AIB Inc. cut and levelled them. They are separate recordings subject to the service terms. The code license does not extend to them. They are here to be played inside this work. Do not offer them as standalone files or use them to train AI models.

Local implementation and gallery integration © 2026 [AIB Inc.](https://www.aib.vote), GNU GPL v3. External code and artwork retain the licenses identified above. The gallery poster and silent preview are recordings of the locally running scene.
