# Source attribution

## Current lesson

The 52-step lesson uses resolved geometry from **FoldLab / fold-spec contributors**, MIT. Source revision `31027142ae06e99ddacbf8a6d65ea54a4b0ebff5`, https://raw.githubusercontent.com/FoldLab/fold-spec/31027142ae06e99ddacbf8a6d65ea54a4b0ebff5/examples/crane/crane.fold.json. Original raw JSON SHA-256: `a929fd12bac4d89bd050f643d66408cb8421d94842cf13dbc1e4bdde215c9995`. License preserved in `vendor/LICENSE-FoldLab.txt`.

`lesson.json` is an offline compact conversion by `scripts/import-foldlab.py`: retains geometry and material coordinates, resolves face IDs to array indices, omits unused prose and metadata. `instructions.json` contains locally written English guidance for the revised local sequence. Source diagrams/images are not included.

**Important local correction:** source `op-12` has transverse intersections at intermediate times (reproduced at t=0.36). Runtime replaces its positions with `square-base.ts`: an eight-sector analytic construction, symmetric side pockets, shared material coordinates and a closed-form sphere intersection. The original sampled positions remain in the imported asset for provenance but are never played for op-12.

Other sampled trajectories (including petal folds) remain bounded-strain source data, not a newly solved physical model. The final 14 steps use the locally authored geometry described below for the neck, tail, head, wings and back.

## Earlier engine retained for regression/reference

The superseded 15-fold engine uses polygon splits, layer selections and folds adapted from:

- **Origami Editor 3D**, Attila Bágyoni, GPL v3. Source revision `13b0a8cefe37b467ca2ada1e6dd83ab17cce8688`, https://github.com/bagyoni/origamieditor3d. `OrigamiGen1.java`, `OrigamiGen2.java`, `Geometry.java` informed the polygon splitting, connected selection and index-preserving cleanup in `src/crane/engine.ts`. Original licence preserved in `vendor/LICENSE-OrigamiEditor3D.txt`.
- **origami**, Georgios Kaleadis, MIT. Source revision `42e5e27fec997bb9d5d754fc5b3d3382bdb98704`, https://github.com/georgiee/origami. `src/playbooks/raw/crane.ori.decoded_commands.json` retained as `src/crane/commands.json`; this decodes the traditional crane example originally bundled with Origami Editor 3D. The TypeScript port was consulted alongside the Java original. MIT notice preserved in `vendor/LICENSE-georgiee.txt`.

Local changes © 2026 **AIB Inc. (https://www.aib.vote)**, GNU GPL v3: strict TypeScript implementation; source-space layer anchors replacing fragile polygon indices; exact crease construction replacing quantized coordinates; continuous hinge rotations; layer draw separation; original-sheet UVs; interactive UI; procedural textures; validation.

The traditional crane form is not claimed as an original design by AIB. The supplied film is retained locally for analysis only. No reference film or instructional diagram images are shipped. No dataset subject to noncommercial licensing was incorporated.

## 2026-11-11: replacement of the late folding sequence

The November revision retained source operations 01–32 (with the earlier square-base correction), then uses original `finishing.ts` geometry. Source operations 33–40 and the previous rigid-only finish adaptation are superseded. AIB authored the mesh refinement, connected-page selection, book turns, coupled inside-reverse construction, neck/tail/head instructions, wing selection and finishing presentation. The accepted state is maintained at the boundary; no alternate final mesh is substituted.

Instructional references: [おりがみの時間, steps 12–15](https://origaminojikan.com/21934), [Origami.me, page-turning approach and head reverse](https://origami.me/crane/). Only the procedural concepts were referenced; no photographs or diagrams are distributed. The source-fold dataset and its original MIT notice remain preserved.

## 2026-12-12 revision

`sequence.ts` reorients the material packets in the imported petal and narrowing data, pairs the side hinges with their inverse folds, and constructs the rigid turns. The original JSON stays intact. AIB authored the symmetric closure, updated connected layer selection, beak precrease and simultaneous wing motion. The lesson follows the direct inside reverses shown by [おりがみの時間](https://origaminojikan.com/21934) with the additional beak precrease shown in [Origami.me's step videos](https://origami.me/crane/).

## 2026-12-13 finishing review

The order of the neck, beak, tail and wings follows the supplied film at 14–21 seconds. The beak now uses one inside reverse without the earlier precrease. The symmetric page opening, local beak fold, second-side triangle folds, linked shoulder and back motion and English interface were authored by AIB. The supplied photograph informed the curved back. Its profile is a local approximation and does not simulate paper elasticity. The film and photograph are excluded from distribution.
