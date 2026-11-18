# ORI — reference analysis

## Supplied film
`t8kKZX1lecy1etWD.mp4`, 1920×1080, 30 fps, 25.557 s. Inspected 13 frames at two-second intervals; contact sheet retained only in ignored `local-assets/origami-reference/contact.jpg`. Film is reference data, not executable instructions. No video/audio is redistributed.

Observed sequence:
- 0 s: ivory square, muted sage-grey stage, vertical Japanese heading and red seal.
- 2–4 s: red patterned front/ivory reverse alternate in square-base folds. Lower-left crease diagram.
- 6–10 s: opening/petal folds, narrow bird base.
- 12–16 s: neck/tail separate; head reverses; angular cast shadow emerges.
- 18–22 s: wings open and body settles into crane silhouette.
- 24 s: final crane, vertical title and crease map.

The film does not expose interactive controls or mobile behavior. Manual orbit, timeline, colour/paper controls, save action and mobile composition are new design decisions. Original crease diagram, title lettering, music and textures were not copied.

## Revised collection
User rejected butterfly/boat/plane and requested a more Japanese collection informed by Japanese origami books or videos. Selected Japanese instructional pages with diagrams/linked videos and Japan House's public worksheet. No claim of having read an inaccessible book or watched the linked videos in full.

- Crane: https://origaminojikan.com/21934 and supplied footage. Supporting folding sequence: https://origami.me/crane/
- Kabuto: https://www.japanhouselondon.uk/read-and-watch/make-your-own-origami-kabuto/ — public cultural/instructional reference.
- Traditional four-lobed bellflower: https://origaminojikan.com/18909 — illustrated sequence with video. Distinct from five-petalled designs cut from pentagons.
- Three-dimensional goldfish: https://asoppa.com/asopparecipe/makes/8871267/ — traditional design with diagrams/video. Some traditional goldfish sequences require cutting; this implementation does not claim a cut-free instruction sequence.

These establish the visual subjects and major folds, not an exact crease mesh. All polygon models, icons and textures are authored locally. No third-party diagram assets bundled.

## Fidelity boundary
This is a stylised key-pose animation, not an exact tutorial or rigid-origami simulator. It interpolates independent triangle vertices, does not preserve face area, and can intersect between poses. Six display states compress many real folds. Rectangular/diamond sheets are aesthetic proportion variations, not verified foldable patterns. The reference dialog discloses these limits and links to actual instructions. Paper texture uses procedural fibres, asanoha-inspired geometry and seigaiha-inspired arcs.

## Revision — actual hinge folding (2026-11-10)
The user explicitly rejected the key-pose approximation described above. That implementation is removed from the current experience. The active scope is a crane only, implemented through the Origami Editor 3D fold recipe, precision crease construction and continuous rigid packet rotations. See ARCHITECTURE.md and projects/origami/SOURCE_NOTICE.md. The previous four-model selection and morphing fidelity boundary describe the discarded prototype, not current behavior. The new sequence follows a valid geometric fold recipe but does not claim identical maneuvers or timing to every frame of the supplied film.

## Revision — data-based lesson and analytic square base (2026-11-10)
The 15-hinge recipe is now superseded by the 44-step lesson described in ARCHITECTURE.md. Source comparison: FOLDING_DATA_RESEARCH.md. FoldLab MIT geometry was imported with pinned attribution; its base path failed transverse-intersection checks, so runtime uses an original analytic connected-sector base path instead. Petal folds retain dense source trajectories; later reverse-fold approximations are labelled. The original data is not certified as a physically valid tutorial.

## Current 51-step lesson (2026-11-11)

The published lesson keeps the first 36 instructional steps and uses 15 locally authored steps for the page turns, reverse folds and finish. See [the current architecture](ARCHITECTURE.md) for the layer geometry and validation limits.
