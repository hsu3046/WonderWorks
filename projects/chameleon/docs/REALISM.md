# Chameleon field notes

Run `npm run dev --prefix projects/chameleon` from the repository root. The draft uses the shared Wonderworks runtime and local assets. See [source credits](../SOURCE_NOTICE.md).

## Using the scene

The two mode tabs share the same width. In Hide & Seek, aim with the centre of the magnifying glass. Dragging still shows the orbit or pan cursor.

| Input | Action |
| --- | --- |
| Right drag or Control-drag | Grab and move the view without changing its angle |
| W, A, S, D | Move the camera up, left, down and right relative to its current view |
| Left drag or arrow keys | Orbit horizontally and vertically |
| Wheel or pinch | Zoom |
| Two fingers moving together | Translate the view |
| R | Return to the current portrait or the original wide view for this round |
| H | Attract a moth. A second hint in Hide & Seek gives a clue about the surface |
| M | Toggle sound. The guide's Music slider can silence the score while the forest continues |
| F, P, Tab | Toggle fullscreen, save a picture, switch modes |

In Observe, rest the pointer on the supporting bough for about two thirds of a second to encourage a step. Slowly brush a flank to start a local colour wave, or approach the head quickly to see the display. A tap on wood, body or head works on a touch screen. Tap open space to release a moth.

In Hide & Seek, look for a moving eye or a coiled tail. The camera starts wide without a trail from the previous close-up. Each round samples curved branches, facing directions and viewpoints. The planner prefers partial cover, checks five sight lines and avoids the last three hiding places when there is sufficient room. Natural starts at 92% camouflage and adds one percentage point per find up to 99%. Master starts at 99%. Each find reduces the animal’s size in later searches, approaching a minimum scale of 0.43 in Natural or 0.37 in Master. Switching habitats or modes preserves the count until the page reloads. Observe always uses the full portrait size. The result card reports camouflage at the moment of discovery. Right-clicking cannot score a find.

## Rendering and motion

- Each habitat keeps the opening perch and trunk joints fixed while varying the bends of the other boughs. Each search redistributes 15 side shoots and 45 clusters of local foliage before checking sight lines. The three instance batches are reused across rounds and hidden for close observation.
- The baked model supplies the crest, skin folds and spine. The shader adds scale variation, markings and a moving colour response. The independent eyes converge on prey. A jaw lining hides the background at the lip seam.
- The gait solves for foot contacts along the curved branch. Planted wrists resist the breathing cycle. A free diagonal pair lifts for the next step. The tongue attaches the insect at contact and releases it after retraction.
- `src/tongue.ts` shades the stretched shaft and the rounded contact pad separately. Local textures follow the extension. The lighter, glossier pad takes its visual cue from [research on chameleon tongue adhesion](https://www.nature.com/articles/nphys3795). The colour gradient is an artistic choice.
- The depth pass in `src/lens.ts` separates pixels behind the focus plane before downsampling. Filtering colour together with its coverage keeps the body and crest out of the background blur. Hide & Seek disables the portrait blur.
- Camera translation lives separately from yaw and pitch. The offset is reset on reframing. Pointer capture, key release and focus loss cancel outstanding movement. Reduced motion disables automatic drift.

## Rebuilding the animal

The runtime uses the included GLB. These optional build steps need Blender 5.2.2 and the Wonder Blender Models reduction script. Run them from this directory. They write a candidate into the ignored `work/` directory for inspection.

```sh
BLENDER=/Applications/Blender.app/Contents/MacOS/Blender
REDUCE="$HOME/.codex/skills/wonder-blender-models/scripts/reduce_and_bake.py"
"$BLENDER" --background --factory-startup --python-exit-code 1 --python tools/sculpt_chameleon.py -- \
  work/macro.glb work/macro.json
"$BLENDER" --background --factory-startup --python-exit-code 1 --python "$REDUCE" -- \
  work/macro.glb --out work/macro-bake --near 56000 --region head sphere:0,-.56,.365,.18 1.5 1.35 \
  --texture 2048 --shade 32 --threads 6
"$BLENDER" --background --factory-startup --python-exit-code 1 --python tools/rig_chameleon.py -- \
  work/macro-bake/near.glb work/macro.json work/chameleon.glb
```

## Checks

Run `npm run build` and `node --test tests/*.test.mjs` in this directory with a Node version that can load TypeScript directly. Inspect the following in a browser.

1. At close range, check the jaw, eyelids, wrists and the gaps between the dorsal spines against a bright background. Repeat during a strike, a turn and a step.
2. In each mode, pan, orbit, zoom and reset. Confirm that insects continue moving while settings are open and no context menu, feeding or search hit follows a right drag.
3. Switch between all four habitats at both difficulty levels in landscape and portrait. Find the animal and inspect it. Check that a new round changes its hiding place.
4. Click, tap or press a key to start sound. Mute, change habitats and open the guide. Sound should stay muted until enabled again. The first frame, movement and orientation changes should also work with reduced motion.
