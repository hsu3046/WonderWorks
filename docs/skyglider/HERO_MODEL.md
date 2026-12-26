# Flying Squirrel hero: the mail carrier — 2026-12-26

The picked design is an adventurous mail carrier: chestnut fur with one caramel stripe along each side, cream face and chest, hazel-brown eyes, a grin with a small tooth, a huge ringed tail, a red neckerchief, a leather satchel and a soft, rounded gliding membrane.

## Origin and rights

| Part | Made with | Notes |
|---|---|---|
| Design picture | AI image generation on the project owner's account | Kept locally, not in the repository. |
| Four model views (front, left, back, right) | Nano Banana Pro inside Higgsfield | Generated from the design picture only. Not in the repository. |
| Raw sculpt | Tripo H3.1 multiview-to-3D inside Higgsfield, 300,000 faces, colour texture | Generated from the four views only. Not in the repository. |
| `public/assets/squirrel-v4.glb` | `scripts/squirrel-model.py` (Blender) and `scripts/build-squirrel.mjs` | Cleaned, rebaked, repainted, rigged and packed by AIB Inc. |
| Eyes, eyelids, whiskers, fur, membrane, tail, satchel, strap, neckerchief | `src/squirrel-*.ts`, `src/glider.ts` | Original code. No downloaded model. |

© 2026 AIB Inc. (https://www.aib.vote), GPL-3.0-only, for the authored work. The views and the sculpt came from a paid Higgsfield plan; the service terms continue to apply to generated output. No third-party character, brand or reference film was given to the generators.

A sibling sculpt from the same four views was generated in Tripo Studio (paid Pro plan) and run through the same build for comparison. Its fur relief was slightly finer, but that was not visible in the piece, while a pupil ring embossed in the eyeballs, pale scuffs under the upper eyelids and dark smudges on the chest were. It is not used here.

## Prompts

Turnaround sheet, with the design picture as reference (summary): the exact same squirrel in three orthographic views at one scale, four-legged neutral stance with clear gaps between the legs, undressed for modelling (no scarf, bag, straps, membrane or tail), short groomed fur, flat even light, plain light grey background, no text.

Single views, with the sheet and the design picture as references. Front:

> From the first image take ONLY the LEFT figure, the exact front view, and show it alone, large and centred. Keep its silhouette, pose, proportions, face and expression EXACTLY the same: orthographic, perfectly symmetrical front view, standing on four legs, looking straight ahead. Render it with sharper detail: crisp big glossy hazel-brown eyes, cream rings around the eyes, dark brown brows, soft pink-brown nose, cream muzzle, cheeks, chest and belly, short soft groomed chestnut-brown fur. No tail, no scarf, no bag, no whiskers. Flat even lighting, plain uniform light grey background, no floor, no shadow, no text.

The side view asks for a pure profile with one broad caramel stripe. The back view asks for exactly two stripes with plain chestnut between them. The right view is the mirrored left view.

## Build

```
node --experimental-strip-types projects/skyglider/scripts/build-squirrel.mjs <generated.glb> --keep <work folder>
```

Needs Blender (`BLENDER=<path>` when it is not in the default place). `--reuse` repacks an existing work folder without running Blender.

1. **Blender**: turns and scales the sculpt into game coordinates, welds it, reduces it with a denser face, splits long belly edges, unwraps it and bakes colour (2048 px) and relief (1024 px) from the dense surface. Holes in the bake and the outermost texel of every chart are regrown from the surrounding fur. Relief that turned inside out, where instep and shin or arm and chest nearly touch, is flattened. Texture charts that folded over each other are moved to a clean spot.
2. **Paint**: a position map drives one broad stripe per side, a deeper chestnut and the removal of baked smears.
3. **Weights**: Blender's bone heat, relaxed ten times over the surface. The belly centre belongs to the torso, so no triangle spans two legs.
4. **Pack**: 18 bones (14 for locomotion, two ears and the jaw under the head, and the hips, which let the back curl and stretch) and a `_COAT` map that tells the groom where fur grows.

Result: 1,409,856 bytes, 19,616 surface vertices (25,358 with texture seams), 39,228 triangles. SHA-256 `235177e2e939395460cad38af75b32fecc6667de834dd3cc586267a6370f93bd`. The previous body was 576,956 bytes and 20,456 triangles.

## Decisions

- **The generator made the body only.** A generated scarf, bag, membrane or tail would be fused to the skin and could not move. Each one is separate geometry with its own motion.
- **Eyes stay code.** Baked eyes cannot look around or blink. The sculpted eyeballs are pushed back and real ones sit in the sockets.
- **Limbs turn by the smallest rotation from their rest direction.** The earlier absolute rotation could twist a raised arm by half a turn.
- **The membrane is a rounded, furry blanket.** Its edge bulges outward and ends in loose hair, which removes the bat-like outline from behind. When folded it drapes along the flank.
- **Fur keeps about half a pixel of width at a distance.** Thinner strands broke up into glitter in the flight camera.
- **Fewer strands are drawn from afar.** Strands are stored in random order, so the flight camera draws 42% of them at 1280×800, evenly spread. Sharper screens and close views draw more, up to all of them.
