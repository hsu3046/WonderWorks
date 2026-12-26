---
name: wonderworks-create
description: Create a new Wonderworks simulation or add an existing draft to the local collection. Use for new artwork authoring and tag registration, not recording or deployment.
---

Read docs/COLLECTION.md. Check the active checkout for concurrent artwork sessions. Keep the work private unless listing is requested. Inspect projects/gallery/src/tags.ts for related work, then choose reusable components from projects/shared/runtime. Keep distinct physics, art direction and asset rights with the work. Preserve exhibition quality. Declare the live renderer requirements and use a labeled recording for unsupported devices instead of building a simplified scene.

- For a new slug, run npm run work:new -- slug "Display title". The command uses existing project dependencies, never a global runtime. If the folder already exists, edit the draft in place. Metadata-only drafts may have their scene in a different checkout. Verify identity and provenance before integrating.
- Develop with npm run dev --prefix drafts/slug and test with npm run build --prefix drafts/slug. Check touch, keyboard and reduced motion, and whether manual pause survives opening and closing the guide. Retire only your own test server.
- Record all relevant tags in work.ts. Use real rendering paths and tools. Choose multiple actions where appropriate and no primary genre. Add license and attribution to SOURCE_NOTICE.md.
- For an authorized listing, follow the registration steps in docs/COLLECTION.md. Validate independent source builds and gallery navigation. A local listing does not authorize a push or production deployment.

These steps cover where a work lives and how it is registered. For the craft, use the wonder- skills (https://github.com/hsu3046/wonderworks-skills) if they are installed: wonder-3d-web-studio for planning and checking, wonder-blender-models, wonder-3d-worlds, wonder-threejs-games and wonder-music-sfx for the parts. Where they differ, this repository's documents win.
