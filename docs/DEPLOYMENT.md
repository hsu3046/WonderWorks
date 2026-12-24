# Deployment

Wonderworks deploys as one static Vercel site at https://wonderworks.aib.vote. Source repository: https://github.com/hsu3046/WonderWorks.

## Reproducible build

Use Node.js 24 or newer. Run `npm run setup` to install pinned dependencies under fish, bloom and golden-temple and link the shared toolchain.

`npm run build` builds the projects in `scripts/link-tools.mjs`, compiles and verifies Kyoto, copies the standalone works and palace film, and generates the gallery. The build checks the order of artwork links and cards against the published work IDs in `scripts/check-site.mjs`. Add new works to both the catalog and the expected list. The gallery has 40 works and 41 destinations including both Fruit Jelly variants.

Vercel settings are in the root `vercel.json`:

- Root directory: repository root.
- Install command: `npm run setup`.
- Build command: `npm run build`.
- Output: `projects/gallery/dist`.
- Node: 24.x.
- Set `PUBLIC_SITE_URL=https://wonderworks.aib.vote` at build time to keep canonical URLs and the sitemap on the public domain.

## Publication boundaries

The gallery links directly to project folders on GitHub main. Remove old generated *-source.zip files from projects/gallery/public/downloads before building an older checkout. Original reference videos, captured validation footage, local agent notes and raw supplied asset files stay local. Runtime models, normalized authored Blender scenes, actual gallery preview clips and attribution notices are included.

A CLI deployment publishes the selected local snapshot. Check that the revision contains the complete catalog before redeploying from another branch.

## Credits and rights

Run `node scripts/credits.mjs --write` after a catalog change and review the generated project index. Run `npm run check:release` to verify the sources, gallery and built `/experiments/licenses.txt` together. The build reads notices from the installed dependencies and the project folders.

The checks verify attribution data and links in the checkout. They cannot confirm permission to publish supplied material. Review the [exceptions](../SOURCE_NOTICE.md) and [music terms](../projects/gallery/SOURCE_NOTICE.md#music-and-sound) for both public playback and GitHub redistribution. Match the GitHub main revision to the deployed work.

## Validation

Every pull request and every push to `main` runs `.github/workflows/ci.yml`: registry, credits, types, tests, the full build, the site check and the preview film check. It does not deploy. The browser checks need a GPU, so run `npm run check:release` on a computer before a release.

Run `npm run check` and `npm run build`. Both run independent works side by side, print output only for the ones that fail and list every failure. `scripts/check-site.mjs` verifies static catalog coverage, each declared image/video/source asset, metadata, structured data and sitemap URLs. Verify the deployed site in a browser; avoid repeated scripted requests that could trigger production firewall protection.

## Caching and limits

`vercel.json` caches files with a content hash in `assets/` for a year. Files in `/media` are cached for a day. Everything else, including models and textures with fixed names, is revalidated on each visit and is not downloaded again when unchanged. The build fails if the year-long rule matches a file whose name is written by hand.

`/api/crawl` stops after 40 seconds, answers only this site and limits each visitor within one function instance. For a limit shared by every instance, add a rate limit rule for the path in the Vercel Firewall. That is a dashboard setting and is not part of this repository.

Pond source models live in `projects/pond/assets/models`. Files in a project's `public` folder are always deployed, so keep originals and unused studies out of it.

## Preserving published studies

A production deployment from a feature branch can include work that is absent from `main`. Before replacing production, integrate that already-published work into the release alongside the new feature. On 2026-10-03, rebuilding crawler-only `main` removed Fulgur because the published lightning/gallery changes were on `feat/pond-monarch-butterfly`. The restoration combines that committed branch with Webcrawler: nine studies, Fulgur 08 and Webcrawler 09, both previews, credits, source downloads and standalone routes.

The static release check now requires both `lightning` and `crawler` in the catalog and unique study numbers. This catches their omission before a deployment can replace the live collection.

Restoration validation: root type checks and 48 unit tests passed; the full build generated nine study downloads and validated 11 canonical pages. The local compiled gallery contains both creator credits; Fulgur's detail, source link and live scene opened successfully with no browser errors.


## Skyglider publication — 2026-10-03

Integrated `origin/main` at `0c09367` before adding Skyglider as study10. Fulgur08, Webcrawler09 and all existing creator credits are retained. The root toolchain/build list, copied experiment routes, source packaging and static catalog checks all include `skyglider`. Ten standalone archives and12canonical pages pass validation. The gallery has an actual14.42-second scene recording, poster and native same-origin ready/play/pause adapter for the live iframe. Private reference clips, screenshots, authoring asset library and validation captures remain ignored.

Validation before upload: root strict checks plus79unit tests pass (65scene tests and14crawler tests); full root production build and static SEO/asset checks pass. Runtime supplied-asset rights remain separate from GPL/CC0 in the scene and gallery notices. The reference creator was not supplied; the implementation credit identifies AIB Inc. without inventing an inspiration identity.
