---
name: wonderworks-create
description: Create a Wonderworks work or register and update it in both the gallery and Prompts & Skills. Use for authorized artwork listings, uploads, and guide updates.
---

For a new work, apply [wonderworks-loading](../wonderworks-loading/SKILL.md) to replace the draft favicon. On listing, select a separate loading scene for each variant and verify both screen orientations.

For every work with a toolbar or camera input, apply [wonderworks-controls](../wonderworks-controls/SKILL.md) before implementation and during verification.

Read docs/COLLECTION.md. Check the active checkout for concurrent artwork sessions. Keep the work private unless listing is requested. Inspect projects/gallery/src/tags.ts for related work, then choose reusable components from projects/shared/runtime. Keep distinct physics, art direction and asset rights with the work. Preserve exhibition quality. Declare the live renderer requirements and use a labeled recording for unsupported devices instead of building a simplified scene.

- For a new slug, run npm run work:new -- slug "Display title". The command uses existing project dependencies, never a global runtime. If the folder already exists, edit the draft in place. Metadata-only drafts may have their scene in a different checkout. Verify identity and provenance before integrating.
- Develop with npm run dev --prefix drafts/slug and test with npm run build --prefix drafts/slug. Check touch, keyboard and reduced motion, and whether manual pause survives opening and closing the guide. Retire only your own test server.
- Record all relevant tags in work.ts. Use real rendering paths and tools. Choose multiple actions where appropriate and no primary genre. Add license and attribution to SOURCE_NOTICE.md.
- For an authorized listing, follow the registration steps in docs/COLLECTION.md. Validate independent source builds and gallery navigation. A local listing does not authorize a push or production deployment.

These steps cover where a work lives and how it is registered. For the craft, use the wonder- skills (https://github.com/hsu3046/wonderworks-skills) if they are installed: wonder-3d-web-studio for planning and checking, wonder-blender-models, wonder-3d-worlds, wonder-threejs-games and wonder-music-sfx for the parts. Where they differ, this repository's documents win.

## Register the home card and guide together

For each authorized listing or update, compare the target branch’s published IDs with this checkout before editing. Check the latest available target revision, not just the work count. If the checkout omits recent releases, use the intended revision in an isolated worktree and preserve concurrent edits.

1. Follow docs/COLLECTION.md for the index registration, preview media, attribution and independent release baseline. Keep drafts off both pages.
2. In the same change, add or refresh the matching ID in projects/gallery/src/lessons.ts and its Korean and Japanese lessons and card text under src/locales. Ground the three prompts, two source paths and symbols, demo and visual check in the actual work. Recheck those references after changes to code, assets or controls.
3. Generate both pages from the shared catalog. Verify the home card, /guides/ listing, /guides/{id}.html, /guides/{id}.md and /guides/prompts.md in English and under /ko/ and /ja/. Use wonderworks-release to check the same build before reporting completion.
