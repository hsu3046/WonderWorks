# The storybook valley — 2026-12-26

The valley was cold and dark: grey scanned cliffs, blue-black mountains, dark pines and houses that looked ruined. It is now a warm animated-film world with a golden afternoon and a lantern-lit dusk. **Terrain heights, walking obstacles, the oak contact path, flight, landing and controls did not change**; only surfaces, light, air, plants, buildings and atmosphere did.

This page describes the world as it is today. Where `ARCHITECTURE.md`, `LOCAL_ASSETS.md`, `REFERENCE_AND_ASSETS.md`, `ILLUSTRATION_ASSETS*.md` or older parts of `VALIDATION.md` describe scanned cliffs, the painted alpine panorama or the first houses, this page replaces them.

## Day and night

- One round button (sun or moon) in the row of scene controls, and the **N** key. Its accessible name is “Night” with a pressed state; the tooltip says what the next press does.
- `mood.ts` holds one shared set of uniforms. Every surface, the sky, the water, the lanterns and the fireflies read `uNight` from 0 (afternoon) to 1 (dusk), so nothing is swapped piece by piece. The cross-fade lasts about 3.6 seconds, also while the scene is paused. With reduced motion it is immediate.
- The choice is kept in `sessionStorage` (`skyglider-light`) for the visit. A visitor who last chose night loads night at once.
- `panorama-night.webp` (107 KB) is the only night asset. It is requested the first time night is chosen.
- A soft light travels with the animal on the camera's side in both modes, stronger at dusk, so a dark brown coat stays readable from behind. The key and fill never fall below a tested minimum.

## What draws the world

| File | Part |
|---|---|
| `mood.ts` | Light, haze and mist palettes; `inAir()` adds haze and lamplight to any built-in lit material; `bakeGlow()` spreads every lamp over one 256×272 ground map, so 314 lanterns cost one texture read instead of 314 lights |
| `sky.ts` | Painted panorama, moon, stars, and the light the surroundings give |
| `ground.ts` | Sandstone slabs with rolled moss on the unchanged terrain; sun and open sky baked per vertex; shore stones and shoulder stones |
| `forest.ts` | Firs built from drooping skirts, round blossom, apricot and olive crowns; near and far shapes that dissolve into each other |
| `shade.ts` | How cast shadows look: the animal's own shadow widens and fades with height, and the edge of the shadow map never shows |
| `hero-tree.ts` | The departure oak: same contact beams, new bark and leaf crowns |
| `meadows.ts` | Painted flower tufts, short grass near landing places. Plants rise one after another over the outer half of their range, so none appears at once |
| `water.ts` | Turquoise shallows, sparkles, shade under the cliffs, mist on the far shore; at dusk a moon road and stretched lantern reflections |
| `waterfall.ts`, `water-layout.ts` | The falls and the streams that feed them: water, foam and spray, all worked out from the seconds since the water left the lip |
| `streams.ts` | Where the streams run, how deep their beds are, and the stones at their lips, banks and springs |
| `local-scenery.ts`, `local-scenery-layout.ts`, `scenery-scale.ts` | Homes, castle, gazebos, stream bridge, cliff homes on ledges, glowing mushrooms |
| `lanterns.ts` | Rope bridge with bunting and lamps, strings down the cliffs, lamps in trees and on stones |
| `life.ts` | Balloons, boats, chimney smoke, butterflies by day, fireflies by night |
| `storybook-textures.ts` | Slab, grain, leaf and needle textures computed at start; nothing to download |

Tone mapping is Khronos Neutral instead of ACES, because ACES greys the honey and rose colours.

### Shadows, distance and falling water

- **The animal's shadow.** One shadow map follows the animal, which always stands at the same depth in it. Two comparisons just before and just behind that depth tell its shadow from every other one. In the air `valleyShade()` replaces that part by a wide, faint one: strength `exp(-metres / 20)`, width growing by 4.5 cm per metre. `shadowFall()` looks along the light for the ground: from 26 m on the shadow fades, and beyond 48 m the animal leaves the shadow pass and the extra lookups stop. On the ground nothing changes. `bodyShade()` halves the shade that the airborne body and membranes throw on themselves, and it fades in the same way.
- **Trees.** A tree between 66 and 92 m (round crowns 64–90 m) is drawn in both shapes, and a screen pattern gives each pixel to one of them. Its shadow thins out in the same way. The far shape keeps the outline of the near one: same tiers and hem, without the folded underside. Only trees in that band pay for the dissolve.
- **The far shore.** The sea takes the averaged colour of the painted shore, and one bank of mist lies over the line where the sea meets the painting. Before, single painted pixels were stretched into rays.
- **Falls.** `fallTimes()` gives every row of a fall the seconds that water needs to reach it (3 m/s at the lip, then 5.4 m/s² — gentler than nature). Strands, clumps and torn banks are drawn in that time, minus the clock, so they fall, speed up and stretch, and never repeat. Patterns fade out before they become finer than a pixel. Foam is carried outwards in two overlapping spells; drops leap and fall back; mist rolls out. The method was worked out for this piece; no code comes from another project.

### Why the obstacles did not move

Walking, landing and the flight path were tuned against the first buildings. `scenery-scale.ts` keeps those measured extents as `SOLID` and derives every obstacle from them. New buildings must fit inside, and a test checks that no wall reaches past its disc. The forest keeps its random stream, including draws for scenery that no longer exists, so every trunk stands where it stood. The list of 1,311 obstacles was compared with the previous version entry by entry and is identical. Balloons, boats and cliff homes are placed where nobody can walk, and a test keeps them clear of the guided flight and the shore.

## Generated assets

All pictures and models below were generated on 2026-12-26 for this piece on a paid Higgsfield plan, using the two chosen concept paintings of this valley as style reference. **© 2026 AIB Inc. (https://www.aib.vote), GPL-3.0-only.** Sizes, triangle counts and checksums: `public/assets/storybook/manifest.json`.

| Asset | Made with | Runtime |
|---|---|---|
| `local/cottage`, `mushroom-house`, `treehouse`, `balloon`, `boat`, `mushrooms` | Picture: Nano Banana 3. Model: Hyper3D Rodin Gen-2.5 Fast | 1,300–7,200 triangles each |
| `local/castle` | Picture: Nano Banana 3. Model: Tripo H3.1 (inside Higgsfield) | 9,500 triangles |
| `storybook/panorama-day`, `panorama-night` | Nano Banana 3, 4:1, 4K | 4096×1024 WebP |
| `storybook/wildflowers` | Nano Banana 3 on a magenta ground, cut out in Blender | 2048 px WebP with alpha |
| `storybook/bark`, `bark-normal` | Nano Banana 3; normals computed from the picture | 1024 and 512 px |
| `local/bridge`, `local/gazebo` | The supplied refined models, reduced from 23,982 and 22,000 to 7,000 triangles and warmed | same rights as before, see `ATTRIBUTION.md` |

The alpha channel of each building's colour picture marks its window panes. They glow softly by day and amber at dusk without a separate map.

Cost: Higgsfield 36.25 credits (pictures 9.25, Rodin models 18, castle 9). Seven models were also generated in Tripo Studio from the same pictures; none is used here. Its cottage and castle were compared side by side with the ones above: the castle walls were flatter with one grey tower and an uneven base, and thin strands stuck out of the cottage roof. The other five were not reviewed.

### Prompts

Every object picture ended with: *on a completely plain light grey background. Soft even studio light, no cast shadow, no ground, no other objects, no text.* The openings were:

- **Cottage:** a single small storybook cottage, rounded cream plaster walls with a few honey-coloured stones at the base, a thick soft thatched roof that hangs low, a round-topped wooden door, two round-topped windows glowing warm amber, one short crooked brick chimney, a tiny flower box. Chunky, simple, rounded shapes that read well from far away.
- **Mushroom house:** one plump cream stem as the wall, a wide domed apricot-orange cap with cream spots as the roof, a round-topped door, two small round windows, one little crooked chimney.
- **Treehouse:** one thick rounded trunk with flared roots holds a round deck with a solid railing and a round cabin with a cone-shaped shingle roof, a small chimney and two big round-topped windows. No thin ropes, no swing, no ladder.
- **Castle:** pale honey-cream stone, one tall central tower, four rounded side towers of different heights, plump cone roofs in rose pink, apricot and soft teal, rows of small round-topped windows, a big round-topped gate, little flags. Clean, intact, cheerful.
- **Balloon:** a plump round envelope with vertical gores and a patchwork of apricot, coral red, honey yellow, soft teal and cream, a small wicker basket on four short thick ropes.
- **Boat:** a plump rounded wooden hull, one short thick mast, one curved cream mainsail and one small front sail, thick enough to read as solid cloth.
- **Mushrooms:** three glowing mushrooms from one small mound of moss, coral-orange caps with cream spots.
- **Panoramas:** a very wide seamless panorama of only the far distance of the reference: a level strip of calm sea in the lowest tenth, soft layers of wooded hills and islands in haze, rounded snowy mountains to the middle, sky above; no sun, moon, stars, castle, balloons or foreground. One in late golden afternoon light, one in lavender and rose dusk light.
- **Wildflowers:** four separate tufts in one row on flat magenta: white daisies, red and orange poppies, purple lavender, a green fern with two tiny pink flowers.
- **Bark:** seamless stylised oak bark, broad soft vertical ridges, honey brown and cinnamon, small patches of olive moss, flat lighting.

## Rebuilding

Models: put each generated file in its own folder as `<name>/m.glb`, then

```
node scripts/prepare-storybook.mjs <folder> [cottage castle …]
```

It needs Blender (`BLENDER=path` if it is not in the usual place) and `cwebp`. It joins and reduces the mesh, bakes one colour picture with the window mask in its alpha channel, and writes `public/assets/local/<name>.glb`. Then run `node --experimental-strip-types scripts/audit-scenery-scale.mjs`: it stops when `MODEL_EXTENTS` no longer matches a model, and rewrites `SCENERY_SCALE_AUDIT.json`.

Pictures: `scripts/prepare-storybook-pictures.py` cuts out the flowers and computes the bark normals. The WebP files were written with `cwebp -q 80` (`-alpha_q 90` for the flowers, `-q 84` for the normals).

`asset-review.html` shows one model at a time in the development server.

## Files removed on 2026-12-26

The scenery files of the earlier versions were deleted once nothing loaded them: 53 files, 32 MB. They are the scanned textures (`bark-*`, `castle-*`, `cliff-*`, `ground-*`, `pine-*`, `stone-*`), `fern_02/`, `island_tree_02/`, `rock_moss_set_01/`, `illustrations/`, and `house`, `cherry`, `hydrangea`, `azalea`, `butterfly`, `meadow` and `leaf-floor` in `local/`. `sky.hdr` stays because the character page uses it.

The painted `storybook/waterfall-veil` followed when the falls became procedural. To look at one again, take it from commit `72ceebd`, for example `git show 72ceebd:projects/skyglider/public/assets/illustrations/waterfall-veil-v1.webp > veil.webp`. The inputs for today's `bridge` and `gazebo` (`old-bridge/m.glb`, `old-gazebo/m.glb`) are `local/bridge.glb` and `local/gazebo.glb` of the same commit.
