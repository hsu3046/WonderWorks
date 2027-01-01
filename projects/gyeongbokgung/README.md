# Gyeongbokgung in 1889

## Interactive gallery

The Wonderworks gallery renders the palace in Three.js and WebGL 2. START begins a 60-second tour, synchronized to the original soundtrack. There is no timeline. The play button in the toolbar, or Space, switches between the tour and a walk. Settings holds the ten scenes with their photographs and history, in English, Korean and Japanese (`archive-text.js`), and starts the tour from any of them.

Drag or use the arrow keys to look around. Walk with WASD or a right-button drag. Shift toggles a faster walk. On touchscreens, drag with one finger to look and two to walk. Scroll, pinch or press +/− to zoom. Play resumes the tour from the moment it was left.

On a walk, the map button or V lifts the camera above the palace. Drag or use WASD to move over it, right-drag or use the arrow keys to turn and tilt, and scroll or pinch to change the height. Click a place to come down and walk there. A click on a roof leads to the front of that building. V or Esc returns to where the walk was left. `realtime/survey.js` reads the position of every visible point from the depth of the last picture. Only floors where a visitor would be in full view are offered, so the straight way down never crosses a roof. Under a roof, or with reduced motion, the two views dissolve instead.

Exploration holds the current lighting and camera across cuts and loops while the soundtrack, water and figures continue. Pausing, or any gesture on the picture, ends the tour and brings the visitor down to the nearest floor, with the eyes 1.6 m above it. From there the view rises and leans slightly with each step, unless the system asks for reduced motion. The gate, court, terraces, throne hall, bridges and pavilion connect on foot. Walls, posts, balustrades, the pond and standing officials block the way.

`tools/walkmap.mjs` finds the floors in `palace.bin` and writes `realtime/walk.bin`. Run it again after exporting the palace, then run `node --test projects/gyeongbokgung/tests/ground.mjs`. `realtime/ground.js` reads the map and slides the visitor along obstacles. `realtime/explore.js` holds the eye height, speeds and gait. The mountain backdrop wraps around the set using mirrored scenery beyond the original shots.

Web Audio mixes sparrows, ripples, fabric and resonating wood according to camera position. Opening Settings freezes the animation and fades all sound out over 0.55 seconds. Closing it resumes both, on the tour or on foot.

The gallery uses the checked-in files in `realtime/`. It loads the MP4 only if WebGL 2, floating-point render targets or gzip decompression are unavailable, or if scene initialization fails. Append `?film=1` to test the recording. While it loads, the tour pictures the lit throne hall once so that the gold leaf and the clay floor mirror the room (`reflections.js`). Outdoors the gold mirrors a plain sky. The original offline viewer still works without a server.

The real-time renderer uses three repeating WebP maps from the packed Blender scene. Rock Face 03 supplies the mineral grain of the court, walls and clay floor. Wood Table 001 supplies the grain under the paint. Woven yarns follows each official’s local coordinates so the robe, cap and badges move with the bow. Adjust repeat scale, contrast, relief and roughness in `realtime/surfaces.js`. The MP4 fallback uses its own offline materials.

The six heads in `realtime/portraits.glb` share one colour atlas. They attach to the existing animated head pivots in `model.js`. Each mesh uses local palace coordinates in metres, with +Y forward and +Z up. The GLB is an independent gallery asset and survives a fresh export of the palace.

At load time `realtime/regalia.js` fits a two-tiered samo to each portrait. Its dimensions use the temples and vertex 9 between the eyebrows. The upper robes, sleeves, hands and tablets use the shoulder pivot and the original belt and badge measurements from `figures.py`. Preserve the portrait vertex order, sash levels and body group names when replacing those assets. The gallery keeps the original embroidered badges, belt fittings, neck and lower robe animation.

On foot, the near plane follows the distance to the nearest obstacle, because lettering 7 mm in front of its board needs fine depth from across the court. The shadow map reaches 110 m, moves with the visitor by whole texels and thins out at its edge. The light of the throne hall rises gradually on the way through a door (`tour.js`).

The first eight shots use low morning sun from the east-southeast. The gallery approximates light reflected from the courtyard with a warm fill light. The last two shots keep the evening lighting.

To refresh the web assets after editing the master, run this command from the repository root with Blender 5.2 and cwebp on PATH.

```sh
blender --background --factory-startup --disable-autoexec projects/gyeongbokgung/watch/Gyeongbokgung.blend --python-exit-code 1 -P projects/gyeongbokgung/export_web.py
node projects/gallery/scripts/prepare-works.mjs
npm run build --prefix projects/gallery
```

`steps.py` carves the two flights of royal steps before the throne hall. The exporter runs it on the open master and does not save the result, so the master and the offline film keep plain steps. cwebp may write `pine.webp` and `stone.webp` at other sizes than the checked-in ones. Restore those two after an export.

The exporter stores quantized mesh data, shared geometry, per-object transforms and the camera path in a gzip stream. Textures come from the packed master. The runtime interpolates camera poses between cuts, uses a reflection pass for the pond and shades contact shadows from depth. Materials, lighting, water and cloth simulation differ from the offline render. The gallery supplies the local Three.js modules and shared transport.

## Offline film

Open index.html in this directory after cloning the repository, or open the top-level index.html after extracting the offline ZIP. The repository includes a smaller 1080p encode in watch/ with the original audio, along with the packed Blender scene, stereo mix and research plates. The build below creates the higher-bitrate master and a self-contained archive in a fresh output directory.

The film plays locally in a browser with H.264 and AAC support. Select a chapter to jump to its first shot. Select a reference image to pause playback and open the full resolution plate, then press Escape to return.

The master runs for 60 seconds at 1920 × 1080 and 24 fps. It contains 1,440 independently rendered frames. Ten chapter markers correspond to ten camera moves. The gallery contains seven stills before the color grade and final dissolve.

## Scene and music

Gyeongbokgung.blend has a 24 fps camera, animated lights, four layered landscape views and packed textures. The viewer loops after playback starts. During the last two seconds, dusk dissolves into 48 extra frames that lead directly into the morning camera move. The wind, opening resonance and tail of the room reverb continue across the join. The music and dissolve are applied in postproduction. To repeat the standalone MP4, enable repeat in your player. Soundtrack.wav contains the 48 kHz stereo mix. Courtyard.wav contains the ambience alone. The instrument recordings and Hong Chang-nam’s (홍창남) voice are in [music](music/).

See the [research notes](../../docs/gyeongbokgung/REFERENCE.md), [artwork prompts](PROMPTS.md) and [source credits](SOURCE_NOTICE.md).

## The crossing

At 00:37–00:43 four officials walk west toward Gyeonghoeru Pavilion (경회루). The bridge camera descends to reveal the steps between the stone balusters. Each walker has a separate stride length and cadence. The shoulders turn against the hips, the head balances above them and the robe follows the stepping leg. Each shoe stays on its slab during the planted part of the stride.

In the Blender project, frames 889–1032 contain the walk. The four root objects are Official 56 through Official 59. Their head, shoulder and boot transforms are keyed. The shin and hem deformations use shape keys. The walks are authored for these six seconds only. The court scene uses individual head and shoulder poses with a staggered bow. The source file figures.py controls both sequences.

## Rebuild the master

Run the commands from the source directory. Set OUT to the absolute path of a new, empty directory outside the source tree. Use Blender 5.2.2, Python with Pillow and NumPy, FFmpeg with libx264, FFprobe and TypeScript. The geometry build also uses AppleMyungjo on macOS to prepare the inscription atlas. The first two commands can be skipped when using the supplied Blender scene, cached inputs and research files.

```sh
python3 fetch.py "$OUT"
python3 prepare.py "$OUT"
blender -b --factory-startup --python-exit-code 1 -P build.py -- "$OUT"
blender -b --factory-startup "$OUT/Gyeongbokgung.blend" --python-exit-code 1 -P verify.py
python3 master.py "$OUT"
python3 sound.py "$OUT"
python3 score.py "$OUT"
python3 finish.py "$OUT"
tsc --strict --target ES2021 --lib ES2021,DOM --module preserve --moduleDetection legacy --outDir "$OUT/release" chapters.ts viewer.ts
python3 bundle.py "$OUT"
```

Use `python3 master.py "$OUT" --blender "/path/to/blender"` to specify the executable. For a picture-only rerender, copy the supplied Blender scene to OUT and run master.py directly. For a score-only revision, prepare the new mix then pass `--picture "/path/to/previous.mp4"` to finish.py to copy the encoded picture. Use a new release directory for each version.

## Preview film

The gallery preview is played live in WebGL, as a visitor would: through the gate, up the royal steps, above the court, down to the throne hall, then the tour at the pond in the evening. It lasts 30 seconds at 1200×800, 60 fps, with no sound or controls. The shot list is in `scripts/preview-actions.mjs`. The poster uses the opening frame.

To record it again, serve the [built gallery](../../docs/SETUP.md) on port 4175. From the repository root, run the following commands with OUT set to a temporary directory. The card encoder also refreshes the 720×480 grid copy and its source fingerprint.

```sh
node scripts/record-previews.mjs 4175 "$OUT" gyeongbokgung --seconds 30 --fps 60
preview=projects/gallery/public/media/previews/gyeongbokgung
cp "$OUT/gyeongbokgung.mp4" "$preview.mp4"
ffmpeg -y -i "$preview.mp4" -frames:v 1 -q:v 2 "$preview.jpg"
node projects/gallery/scripts/encode-cards.mjs
npm run check:previews
```

### Offline Blender preview

The original Blender preview shows the same interval. `--60` renders the animation between its keys, and lets each shot carry on by itself until the next cut. Set OUT as above. It took about 30 minutes on an M1 Pro.

```sh
for part in "457 600 9" "601 888 11" "889 1176 8"; do
  set -- $part
  blender -b --factory-startup watch/Gyeongbokgung.blend --python-exit-code 1 -P animation.py -- "$OUT/card" 100 $3 $1 $2 --60
done
ffmpeg -framerate 60 -start_number 1143 -i "$OUT/card/f%04d.jpg" -an -vf "scale=1920:1080:in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p,eq=contrast=1.035:saturation=1.055,vignette=PI/6.7,crop=1620:1080,scale=1200:800:flags=lanczos,setparams=colorspace=bt709:color_primaries=bt709:color_trc=bt709" -c:v libx264 -preset slow -crf 20 -maxrate 5M -bufsize 8M -movflags +faststart "$OUT/gyeongbokgung.mp4"
```

This command uses the grade in finish.py and produces the offline render. Use the WebGL recording above for the gallery.

## Performance

The camera travels between fully modeled buildings and trees. The landscape uses eight image files. Only one pair of meshes is active for a given direction. The nearer foothills and more distant granite ridges have different depths, so they shift against one another as the camera moves. The four textile materials share one 512 × 512 weave map. Its object coordinates move with the officials as they bow.

The render driver uses four master ranges and one short pass for the loop. Each process keeps its scene data resident and exits before the next loads. The same camera time and image size apply across cuts.

| Frames | Samples | Work saved |
| --- | ---: | --- |
| 1–144 | 9 | Skip the reflection plane, water, internal lights and throne decor |
| 145–600 | 9 | Skip the pond, western boundary and ray tracing |
| 601–888 | 11 | Omit exterior galleries, attendance and landscape passes, limit rough reflections |
| 889–1440 | 8 | Keep the animated water and mirror while skipping court, gate and throne details |

The extra pass writes lead/f0001.jpg through lead/f0048.jpg. Keep these files alongside frames when re-encoding.

Restart master.py after an interruption to render missing frames. It checks existing image dimensions and JPEG end markers. Move incomplete files aside before resuming. Use a clean output directory after any change to lighting, camera or geometry.

The viewer uses native video playback. The MP4 index comes first, with a keyframe at every chapter and a maximum two-second gap between keyframes. Reference previews fit within 800 × 540. Only opening a plate or the research page requests its original.

© 2026 [AIB Inc.](https://www.aib.vote) · Original code under GNU GPL v3.
