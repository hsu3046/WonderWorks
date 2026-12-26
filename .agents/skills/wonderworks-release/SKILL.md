---
name: wonderworks-release
description: Verify a Wonderworks gallery release locally, checking tag data, ordering, routes, renderer fallbacks, guide controls, recordings, static metadata and source links. Use before shipping a gallery change.
---

Read docs/COLLECTION.md. In the intended checkout, compare the catalog with the known public ID order in scripts/check-site.mjs. Investigate unexpected deletions or renumbering. Do not regenerate the baseline from the same catalog.

- Run npm run check:release on a machine with Chrome and ffprobe. The runner owns its temporary loopback server. Use -- --built only if the code and output are already checked and identical. Inspect errors before retrying.
- Verify no draft metadata, local assets or source archives in public output. Download opens the GitHub folder of a work, so confirm that the folder is in the revision to be released. Check both desktop and touch search, variant selection, guide focus, fallback, pause and resume. Verify the authored renderer on supported hardware and the labeled recording when WebGPU is unavailable. Never count playback as a live rendering pass.
- Report remaining platform limitations, media issues or unavailable external resources precisely. Do not push, merge, deploy, create a second build or run production probes as part of this local check. For a separate authorized release, verify its target revision and existing deployment state first.
