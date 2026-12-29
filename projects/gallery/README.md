# Wonderworks gallery

Run `npm run setup`, `npm run build` and `npm run preview` from the repository root using Node.js 24 or later. The full build compiles the works, prepares gallery copies and assembles license notices. A gallery-only rebuild requires those files to exist already.

Search, filters and card previews load independently of the WebGL sculpture. The footer switches languages without losing a search. The gallery renders cards and creator credits from [the catalog](src/catalog.ts). Launch opens the work in the same tab. Code opens its GitHub source directory. The site hosts no per-work ZIP archives. Prompts opens a static [guide](src/lessons.ts) with an MP4, code references, a build prompt and two optional follow-ups. The [workshop](src/workshop.ts) also publishes individual Markdown files, a combined prompt set and the [Wonderworks Skills archive](https://github.com/hsu3046/wonderworks-skills/archive/refs/heads/main.zip). Visible previews play muted unless reduced motion is enabled.

See [creator credits](CREDITS.md), [media and library notices](SOURCE_NOTICE.md) and [shared controls](../../docs/CONTROLS.md). After a catalog change, run `node scripts/credits.mjs --write` from the repository root and check the generated index before committing.
