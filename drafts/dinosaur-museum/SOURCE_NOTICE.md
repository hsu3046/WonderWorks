# Fossil Valley · 공룡 발굴관

Original code, hall, procedural postcranial skeletons, diagrams, exhibition design, Korean text and animation © 2026 AIB Inc. (https://www.aib.vote) · GNU GPL v3. The museum is fictional. The film reference informed the premise of exhibits moving after dark. No film frames, sound, characters or scene layouts were used.

## Model sources

The following meshes come from the [Mint fossil collection](https://mint.gg/free-3d-models/collection/dinosaur-fossils-prehistoric) under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). The unmodified source files are available using the GLB download on each page. This draft distributes processed geometry incorporated into its reconstructions. The meshes are artistic models. None is represented as a scan of an individual museum specimen.

| Mount | Head source | Adaptations |
|---|---|---|
| Tyrannosaurus | [Tyrannosaurus Rex Skull](https://mint.gg/free-3d-models/tyrannosaurus-rex-skull) | Trim stand and isolate mandible |
| Triceratops | [Triceratops Skull Fossil](https://mint.gg/free-3d-models/triceratops-skull-fossil) | Deepen openings, model jaw and nasal horn |
| Stegosaurus | [Stegosaurus Skull](https://mint.gg/free-3d-models/stegosaurus-skull) | Resize and remount |
| Velociraptor | [Dinosaur Skull](https://mint.gg/free-3d-models/dinosaur-skull) | Small theropod interpretation using a generic skull and separate jaw |
| Brachiosaurus | [Brachiosaurus Skeleton](https://mint.gg/free-3d-models/brachiosaurus-skeleton) | Crop the head |
| Spinosaurus | [Spinosaurus Skull](https://mint.gg/free-3d-models/spinosaurus-skull) | Trim stand and isolate mandible |
| Ankylosaurus | [Ankylosaurus Skull](https://mint.gg/free-3d-models/ankylosaurus-skull) | Reproportion and remount |
| Allosaurus | [Allosaurus Skull](https://mint.gg/free-3d-models/allosaurus-skull) | Isolate jaw |
| Diplodocus | [Diplodocus Skeleton](https://mint.gg/free-3d-models/diplodocus-skeleton) | Crop the head |
| Carnotaurus | [Allosaurus Skull](https://mint.gg/free-3d-models/allosaurus-skull) | Short, deep skull and a pair of horns |
| Dilophosaurus | [Allosaurus Skull](https://mint.gg/free-3d-models/allosaurus-skull) | Sculpt paired crests and resize the jaws |
| Compsognathus | [Dinosaur Skull](https://mint.gg/free-3d-models/dinosaur-skull) | Resize skull and jaw for a small theropod |

Pteranodon, Pachycephalosaurus, Parasaurolophus, Styracosaurus and Gallimimus use original geometry throughout. All seventeen reconstructions are built by tools/fossils.py. The accompanying plates are orthographic projections of the same geometry. The anatomy, articulated poses, missing parts, proportions and placements are interpretations for this exhibit. No fossil accession numbers are assigned.

## Rock gardens and foliage

The four understory meshes in `models/ferns.glb` are adapted from [Fern 02](https://polyhaven.com/a/fern_02) by Rob Tuytel and Rico Cilliers. The exhibit removes the original grid offsets, packages the geometry locally and combines the leaf colour and transparency maps in `terrain/fern.webp`. The same atlas is used on original arched tree fern fronds. Other materials include [Palm Bark](https://polyhaven.com/a/palm_bark) by Charlotte Baglioni on the trunks and [Mossy Rock](https://polyhaven.com/a/mossy_rock) by Rob Tuytel on the lower faces of the rocks. These models and textures are [CC0 via Poly Haven](https://polyhaven.com/license). Surface maps have been resized or converted to WebP.

The cycad crowns, young coiled fronds, segmented stalks, and arrangement of these beds are original exhibit designs. They evoke ancient flora using modern plants as visual references.

## Field equipment

The field equipment in models/equipment.glb is adapted from [NVIDIA SimReady Assets](https://huggingface.co/datasets/nvidia/simready-assets) © NVIDIA Corporation, under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). We used the [GLB conversion by codepawl](https://huggingface.co/datasets/codepawl/simready-glb/tree/c8164c030c555b1fac02f4c4eebecb28e028d4d4/glb) at revision c8164c030c555b1fac02f4c4eebecb28e028d4d4. AIB Inc. simplified and combined meshes, removed physics, reduced and recompressed textures, and adjusted scale, surface finish and light colour in the scene. The modified equipment remains under CC BY 4.0. No endorsement is implied.

Source GLBs in the linked directory

- `bucket_utility_gray_a01.glb`
- `crate_plywood_a04.glb`
- `crate_plywood_b03.glb`
- `handTool_hammer_crossPeen_a01.glb`
- `handTool_hammer_rubberMallet_a01.glb`
- `handTool_pliers_long_nose_a01.glb`
- `instrument_caliper_a01.glb`
- `lighting_taskLight_tripodFlood_a01.glb`
- `measurement_ruler_speedsquare_a02.glb`
- `paint_supplies_brush_a01.glb`
- `paint_supplies_palletknife_a01.glb`
- `powerTool_drill_a01.glb`
- `ppe_gloves_leather_a01.glb`
- `ppe_helmet_hardHat_a01.glb`
- `storage_toolbox_carry_hardCase_c01.glb`

## Audio and exhibit images

The 13 cues in gallery.mp3 come from eight original effects generated for this project with Sound. The clash combines excerpts from the bone rattle, footstep and low impact recordings with a short decay. The tail sweep layers a slowed wing beat with the low impact and a bone scrape. The calls are imaginative effects. The installation layers the footfalls, impact tails, bone movement, wing beats and calls, and adds hall reflections. The short walkthrough mixes the same cues using the animation's contact times. The stills in plates/ were rendered from the seventeen in-scene reconstructions.

The seven water cues in `wade.mp3` were generated with Sound for this project, trimmed, filtered and levelled. Four splashes and three lifts play at the foot position with variations in rate and volume.

The bronze shell and etched glass in `src/portal.ts` are original drawings. The side panels reuse the four corresponding specimen silhouettes from this work.

## Surface maps

The original packed relief and pigment map `public/terrain/fossil_surface.jpg` is generated by `tools/fossil_surface.py` under the same license as this work. The placement of pores, mineral stains and fine cracks is artistic and does not document damage to a particular specimen.

The hall's 1K diffuse and OpenGL normal maps in public/terrain are from [Poly Haven](https://polyhaven.com/license), CC0.

- [Quarry Wall 02](https://polyhaven.com/a/quarry_wall_02) by Dimitrios Savva.
- [Rock Face 03](https://polyhaven.com/a/rock_face_03) by Dario Barresi and Rico Cilliers.
- [Dry Ground Rocks](https://polyhaven.com/a/dry_ground_rocks) by Rob Tuytel.
- [Wood Planks](https://polyhaven.com/a/wood_planks) by Amal Kumar.

## Curatorial sources

The placards and notes use approximate dates and representative sizes from the Natural History Museum, London, with the larger sauropod estimates documented below. The genus-level pages give broad ranges and estimates. The mounts do not depict a single fossil bed or a single period. No museum photos or museum text are included.

- [Tyrannosaurus](https://www.nhm.ac.uk/discover/dino-directory/tyrannosaurus.html), [Triceratops](https://www.nhm.ac.uk/discover/dino-directory/triceratops.html), [Stegosaurus](https://www.nhm.ac.uk/discover/dino-directory/stegosaurus.html), [Velociraptor](https://www.nhm.ac.uk/discover/dino-directory/velociraptor.html), [Brachiosaurus](https://www.nhm.ac.uk/discover/dino-directory/brachiosaurus.html), [Spinosaurus](https://www.nhm.ac.uk/discover/dino-directory/spinosaurus.html), [Ankylosaurus](https://www.nhm.ac.uk/discover/dino-directory/ankylosaurus.html), [Allosaurus](https://www.nhm.ac.uk/discover/dino-directory/allosaurus.html) and [Diplodocus](https://www.nhm.ac.uk/discover/dino-directory/diplodocus.html).
- [Pachycephalosaurus](https://www.nhm.ac.uk/discover/dino-directory/pachycephalosaurus.html), [Parasaurolophus](https://www.nhm.ac.uk/discover/dino-directory/parasaurolophus.html), [Carnotaurus](https://www.nhm.ac.uk/discover/dino-directory/carnotaurus.html), [Gallimimus](https://www.nhm.ac.uk/discover/dino-directory/gallimimus.html), [Dilophosaurus](https://www.nhm.ac.uk/discover/dino-directory/dilophosaurus.html), [Styracosaurus](https://www.nhm.ac.uk/discover/dino-directory/styracosaurus.html), [Compsognathus](https://www.nhm.ac.uk/discover/dino-directory/compsognathus.html). See also the French national museum’s [Compsognathus specimen](https://www.mnhn.fr/fr/compsognathus).
- Large mounts use estimates from the [British Council Brachiosaurus fact sheet](https://learnenglishkids.britishcouncil.org/sites/kids/files/attachment/flashcards-dinosaur-factsheets-v2.pdf) and the [US National Park Service Diplodocus account](https://www.nps.gov/places/diplodocus-longus.htm). The displayed height of 13.4 m is measured on the digital model in its daytime pose.
- The staged clash is one interpretation of the evidence reviewed in [Peterson et al., PLOS ONE (2013)](https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0068620). The two charges, timing and head poses are artistic choices. The club swing is inspired by [the study of Zuul by Arbour et al. (2022)](https://pmc.ncbi.nlm.nih.gov/articles/PMC9727678/).
- Sauropod footfall timing draws on [Lallensack and Falkingham, Current Biology (2022)](https://www.sciencedirect.com/science/article/pii/S0960982222002342). Timing, group sizes, paths, neck motion, cables and calls are staging choices.
- American Museum of Natural History, [Pteranodon longiceps](https://www.amnh.org/explore/ology/ology-cards/358-pteranodon-longiceps) and [evidence for Velociraptor feathers](https://www.amnh.org/explore/news-blogs/velociraptor-feather-evidence).
- Scale and staging references include [Berlin's central atrium](https://www.museumfuernaturkunde.berlin/en/plan-your-visit/exhibition/the-world-of-dinosaurs/), [Carnegie Museum of Natural History](https://carnegiemnh.org/explore/kamin-hall-of-dinosaurs/) and [Los Angeles Dinosaur Hall](https://nhm.org/learning-resource/dinosaur-hall-specimens).

Three.js and the meshoptimizer decoder are distributed under the MIT license. The included recording and entrance poster were rendered from this work.

## Mesozoic plains

The procedural outdoor models, scales, feathers, plumage colours, growth patterns, animation, island shapes, conifers, river and grass blades are original artistic reconstructions. They share the articulated bones and measurements of the exhibits. The scenario combines animals from different ages and regions.

The default outdoor Tyrannosaurus in `models/rex-life.glb` uses an original ChatGPT concept image converted to a 3D model by Tripo H3.1 via Higgsfield for this standalone draft. The runtime edition retains 94,986 triangles. It has a fitted stance, a 47-joint skin, regenerated normals and tangents, and WebP material textures. Skin colour, pattern and jaw motion are artistic interpretations. `tools/fit_rex.py` prepares that particular model. The scene supplies live motion. In the plains the material compresses baked light and dark values, reduces normal strength, and softens specular highlights. The original GLB textures are preserved for comparison. The comparison version uses the procedural reconstruction.

The local WebP textures were resized from [Poly Haven](https://polyhaven.com/license) CC0 assets. They include [Kloofendal 38d Partly Cloudy (Pure Sky)](https://polyhaven.com/a/kloofendal_38d_partly_cloudy_puresky) by Greg Zaal with sky edits by Jarod Guest, [Rocky Terrain 02](https://polyhaven.com/a/rocky_terrain_02) by Amal Kumar, and [Grass Path 2](https://polyhaven.com/a/grass_path_2) by Rob Tuytel. The sky uses the tone-mapped panorama and the terrain blends the diffuse channels with gravel relief. The outdoor loading image is a frame rendered in this project.

Outdoor models from Tripo Studio MCP

For this standalone draft, original ChatGPT concept art was converted to textured H3.1 models directly through Tripo Studio MCP. The runtime models use simplified meshes, newly fitted skeletons, skin weights, surface normals, tangents and WebP maps. Live joint motion is generated by the app.

Fitted files in public/models, each with the suffix -life.glb, include allo, anky, brachio, carno, compy, dilo, diplo, galli, pachy, para, pteranodon, raptor, spino, stego, styra, trike.

The application uses reduced triangle lists for distant animals. The compact GLB copies under models/fast use the same source art, with smaller maps. The added close-up scale relief uses the original local scutes texture created by tools/hide.py.


Outdoor horizon and lighting

Four original landscape views were created with ChatGPT image generation for this project and encoded as terrain/horizon-0.webp through terrain/horizon-3.webp. The views are artistic reconstructions. The sky above them uses Kloofendal 38d Partly Cloudy. Dry Ground Rocks by Rob Tuytel supplies the additional ground colour and normal maps (CC0, https://polyhaven.com/a/dry_ground_rocks).
The fitted and compact animals include locally computed vertex occlusion. Their cast shadows are rendered on the ground.

Background music

The project owner supplied The Triple Crown.m4a and indicated that the music was cleared for use under a paid Suno plan. The local MP3 conversion plays across all three modes. This recording is separate from the code license.
