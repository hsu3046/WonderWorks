# A Wish in Every Fold

A 52-step crane lesson: precreasing, connected square-base closure, petal folds and inside reverse folds for the neck, beak and tail. Same colour/pattern on both sides, reversible timeline, chapter jumps, 1/2/5/10× playback, orbit and PNG export.

After the last fold, the finished crane leads a flock of 15 into the sky. Choose **Land** to inspect the model immediately or **Take flight** to watch again. With reduced motion enabled the flight starts only on request.

Run from repository root: `npm run dev --prefix projects/origami`, then open http://127.0.0.1:4189. Existing fish toolchain via local symlink. Validate: `npm test --prefix projects/origami` and `npm run build --prefix projects/origami`.

The current sequence pairs the side pockets at the square base, creases the top triangle with both edges folded in, then opens the first petal. Keep that point upright while creasing the short top triangle on the other side and lifting the second petal. Narrow both faces, raise the neck, fold the beak inward once, then lift the tail. Turn the crane and pull the wings apart at the shoulders to puff up the back. English controls and instructions accompany the Japanese titles, seals and pattern names. The geometry tests cover the original material coordinates, stage continuity, edge strain and sampled transverse intersections. The model assumes zero thickness. Step 51 approximates the way the back opens while the neck and tail stay pinched. Edge strain checks cover the rigid folds. The shaped surface is checked separately for width, continuity and sampled intersections. See [the reference comparison](../../docs/origami/REFERENCE.md) and [implementation notes](../../docs/origami/ARCHITECTURE.md).

GNU GPL v3. Local work © 2026 AIB Inc. (https://www.aib.vote). Original source licenses and provenance: SOURCE_NOTICE.md and vendor/.
