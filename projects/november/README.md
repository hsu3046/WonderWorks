# Wonderworks — November studies

Each folder containing an `index.html` is a standalone gallery entry. Its `SOURCE_NOTICE.md` identifies the reference, upstream material, local changes and controls. The homepage and publisher are [AIB Inc.](https://www.aib.vote).

With Node 24 or later, run `npm ci`, then `npm run dev`. Open the work's folder at `http://127.0.0.1:4190/<folder>/index.html`. In the Wonderworks checkout, `npm run dev --prefix projects/november` uses the existing shared toolchain. For static hosting, run `npm run build` and serve the resulting `dist` directory over HTTP. The relative directory layout matters for shared assets and for the cathedral.

Gallery links open individual folders on GitHub. Use the full checkout for shared rendering helpers, build configuration and notices. The locally authored code is distributed under GNU GPL v3. Third-party files retain their accompanying licenses.
