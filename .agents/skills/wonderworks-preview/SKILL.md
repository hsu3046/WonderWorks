---
name: wonderworks-preview
description: Record, replace or check the gallery preview film of a Wonderworks work, its poster and its card copy. Use for new recordings, variants and highlights, or to review existing clips.
---

Read docs/VIDEO-PREVIEWS.md and inspect scripts/preview-actions.mjs and scripts/record-previews.mjs. Identify the variant ID, not only the project ID. Citrus and Melon have separate movies. Preserve film, model and audio rights.

1. Settle the length. A new work gets 30 seconds. An existing film keeps its length. Every film is listed as [seconds, frames per second] in formats in scripts/check-previews.mjs. When a film is made again one frame at a time, make it 60 fps and change its line. Look for a segment with an immediate visual hook, a recognizable interaction and a clean ending. Wait for assets and first animation before capture. For advanced works, confirm the full renderer is active before recording. Never capture a loading screen, compatibility notice, or guide.
2. Choose how to film.
   - Smoothest is one frame at a time: advance the scene by exactly 1/60 second, take the picture, and repeat, however long each picture takes. Fruit Jelly and Bubble Day were filmed this way and edited in HyperFrames at 60 fps. Use it when the scene can be advanced by a given time, above all for fast motion.
   - Otherwise record in real time at 30 fps. Add a timed plan in direct() when needed, use a local preview and an output folder outside the repository, and run node scripts/record-previews.mjs PORT OUTPUT_DIR VARIANT_ID. It always films 30 seconds and prints the longest hold. If the picture holds while things move, close other heavy programs and record again.
   - For an existing film, extract the selected interval using the project's source workflow. Do not fabricate missing frames or replace unrelated movies.
3. Inspect opening, midpoint, fastest action and final frames, temporal holds and crop before promoting only the selected MP4 and poster.
4. Put it in place. Copy the silent 1200×800 H.264 fast-start MP4 and the 3:2 JPEG poster to projects/gallery/public/media/previews. Add or correct the line of the film in formats. Run node projects/gallery/scripts/encode-cards.mjs, which makes the 720×480 copy that the grid plays, then npm run update:dates and npm run check:previews. The check refuses a missing or outdated card copy and one of 4.5 MB or more.
5. Build, then check the gallery on touch and keyboard.
