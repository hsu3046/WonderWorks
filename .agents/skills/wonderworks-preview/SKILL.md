---
name: wonderworks-preview
description: Plan, capture or validate 30-second gallery previews for Wonderworks works, including variants and high-motion simulations. Use for new recordings or review of existing clips.
---

Read docs/VIDEO-PREVIEWS.md and inspect scripts/preview-actions.mjs and scripts/record-previews.mjs. Identify the variant ID, not only the project ID. Citrus and Melon have separate movies. Preserve film, model and audio rights.

1. Look for a repeatable 30-second segment with an immediate visual hook, a recognizable interaction and a clean ending. Wait for assets and first animation before capture. For advanced works, confirm the full renderer is active before recording. Never capture a loading screen, compatibility notice, or guide.
2. Add a timed plan in direct() when needed. Use an isolated output folder outside the repository and a local preview. Run node scripts/record-previews.mjs PORT OUTPUT_DIR VARIANT_ID. For an existing film, extract the selected interval using the project's source workflow. Do not fabricate missing frames or replace unrelated movies.
3. Inspect opening, midpoint, fastest action and final frames, temporal holds and crop before promoting only the selected MP4 and poster. Check the gallery on touch and keyboard. Run npm run check:previews and confirm one silent 1200×800 H.264 fast-start movie per variant, 900 frames at 30 fps.
