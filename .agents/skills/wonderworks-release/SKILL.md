---
name: wonderworks-release
description: Verify Wonderworks uploads and gallery releases locally. Check the home index and Prompts & Skills together, including multilingual guides, downloads, recordings and artwork controls.
---

Read docs/COLLECTION.md. In the intended checkout, compare the catalog with the known public ID order in scripts/check-site.mjs. Investigate unexpected deletions or renumbering. Do not regenerate the baseline from the same catalog.

- Use [wonderworks-loading](../wonderworks-loading/SKILL.md) to inspect the built SVG on light and dark tabs and each variant’s separate loading scene on desktop and mobile. Check that the first frame replaces it and a failed load offers a way out.
- Run npm run check:release on a machine with Chrome and ffprobe. The runner owns its temporary loopback server. Use -- --built only if the code and output are already checked and identical. Inspect errors before retrying.
- Verify no draft metadata, local assets or source archives in public output. Download opens the GitHub folder of a work, so confirm that the folder is in the revision to be released. Check both desktop and touch search, variant selection, guide focus, fallback, pause and resume. Verify the authored renderer on supported hardware and the labeled recording when WebGPU is unavailable. Never count playback as a live rendering pass.
- Report remaining platform limitations, media issues or unavailable external resources precisely. Do not push, merge, deploy, create a second build or run production probes as part of this local check. For a separate authorized release, verify its target revision and existing deployment state first.

## Check both public listings for every upload

- Compare the checkout and the intended release revision with the latest available target branch. Check projects/gallery/src/published.ts and the independent ID baseline in scripts/check-site.mjs. A stale checkout can show matching counts on both pages and still omit recent works. Resolve unexpected omissions before release.
- Build the gallery and guides from that same revision. The release runner calls scripts/check-site.mjs and scripts/check-workshop.mjs. Verify home card IDs, card destinations and /guides/ entries match one for one in exhibition order across English, Korean and Japanese. Include /ko/guides/ and /ja/guides/. Do not report success from the home page alone.
- For each added or changed ID, check the guide detail, poster, playable demo, source links, three prompts, individual Markdown and combined prompts.md. Verify the Prompts & Skills link and skills download remain reachable. Fix missing or outdated entries in the catalog, lessons or translations and regenerate both pages. Never patch built HTML.
- Report the tested revision, per-language home and guide counts, affected IDs and any gaps. After a separately authorized deployment, check both pages in the user’s browser within the permitted verification scope.
