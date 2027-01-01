# Gallery navigation and copy

2026-10-03 — AIB Inc.

- Artwork and Launch links open their selected experience in the same tab. Back to Collection returns to the gallery.
- Every work also links to the previous and next work in exhibition order. The last work leads back to the first. The links sit at the bottom of Settings. The top-left logo returns to the collection in one click or tap. Hover or focus it with the keyboard to reveal Back to Collection on its right. Browser Back returns through the works already visited.
- Each main card includes its description, technology tags, concise specifications, Launch, Download and license. The GitHub repository and detailed attribution are in the inline Credits and licenses section.
- Expand Fruit Jelly details to switch between Citrus and Watermelon. The selection updates the poster and both experience links. Each project shares one GitHub folder across its variants.
- Visible cards loop muted recordings without overlay buttons. The grid plays 720 × 480 copies from `media/cards`; run `node projects/gallery/scripts/encode-cards.mjs` after adding or replacing a recording in `media/previews`. Browsers in data saver mode show posters until a visitor starts a clip. Hold a thumbnail or focus its link and press Space to pause or resume just that card. The gallery releases the video when a card leaves the viewport or the tab is hidden. Reduced motion uses manual playback.
- Card creator names and the footer copyright intentionally have no icon. Other external creator/publisher/license links and links opening a separate document use Phosphor link-simple. The full artwork remains clickable without an overlay arrow; the Launch button uses rocket-launch; section navigation uses arrow-down; GitHub folders use download-simple. Five regular SVGs are pinned with the original MIT notice and provenance in gallery/src/icons.
- Descriptions use two short sentences, clear verbs and consistent punctuation. Launch and Download have equal widths. Download opens the work’s GitHub folder. Specifications use consistent subject labels and separators. Stillwater copy now reflects the existing five-fish scene; no artwork simulation or geometry changed.
- Static HTML includes all actions and information before JavaScript. The shared renderer runs in Vite and in the browser; noEmit TypeScript permits explicit .ts imports so the same renderer is also readable by Node during build validation.

## Layout and naming feedback

- The shared header contains Collection, Prompts & Skills and Credit. The middle link opens `/guides/` in the current language. Previous `make` links redirect to the matching pages and downloads. Credit opens `#credit`, which includes both `#about` and `#credits` so existing bookmarks still work.
- The filter bar immediately follows the hero. Collection links go directly to it. The responsive grid retains exhibition order when filters change.
- The first ten credits appear by default. A native disclosure lists the remaining credits, including when JavaScript is unavailable. License notices stay visible.
- Drag the sculpture to turn it freely. A fast flick spins it for up to about four seconds, even if you slow down just before letting go. Grab it again or hold it still for half a second before releasing to stop the spin. On touch screens, start horizontally to rotate on either axis. Vertical swipes scroll the page. Arrow keys turn the sculpture in 15° steps and Home resets the view. Reduced motion keeps manual rotation available and disables inertia.
- All ten titles were reviewed against the actual experience. Webcrawler becomes Web Crawler in public copy; established titles, identifiers, routes and archive filenames are retained. See [title review](TITLES.md).

## Second annotated refinement

- Desktop cards use a shared two-row grid: category/title/tagline occupy the text column in row one, while the artwork and full description both start in row two. This aligns the preview and description tops without measured offsets, including alternating cards and wrapped headings. Mobile retains image → heading → description order.
- Footer copyright remains an external link with no icon. Footer wordmark shares the header’s orange brand-period.

## Loading screens

- The shared loading screen preloads the variant’s own WebP from `media/loading`. Cards and social links keep the original preview poster. Works that read more than 5 MB in several files also fill a bar with the bytes that have arrived. The rest keep the spinner, because their files finish before a percentage can be read.
- Totals live in `projects/gallery/src/loads.json`. After changing a heavy work’s files, build the site, run `npm run preview` and then `node scripts/check-loading.mjs 4175 --write`. Without `--write` the command compares the recorded totals with what each work reads.
- `npm run build` copies the totals into each page, so build again after updating them.
- Large preloads need `fetchpriority="low"`. Without it they take the first connections and delay the style sheet that draws the loading screen.

## Unfinished work

- Foil, Bloom, Prism, Cassette, Origami and Dearly save changes in this browser and restore them on the next visit. Nothing is uploaded. **Start over** appears in the settings panel once there is something to clear.
- `projects/shared/runtime/draft.ts` owns saving. A studio supplies `read()` and `validate()`, calls `load()` once while opening and `save()` after each change. Validation treats stored text as untrusted. Pictures go to IndexedDB because they exceed the localStorage limit. They are reached only through the draft, so a page opened from a shared link or as a preview can neither replace nor delete them.
- Do not save while a studio opens. A visitor who changes nothing should leave nothing behind.
- Call `stop()` on pages opened from a shared link, so somebody else’s card or garden never replaces the visitor’s own.
- `npm run check:drafts` changes every studio in a browser, reloads it and expects the same work back.

## Validation

Check gallery TypeScript, the full repository check/build and scripts/check-site.mjs. The static check verifies no dialog/intercept markers, specifications/actions/GitHub folders for every card and same-tab experience links and link-simple on other external links (compact card creator names and footer copyright are the explicit exceptions). Browser checks cover direct navigation, Fruit Jelly variation links, simultaneous playback, independent pause and offscreen cleanup, keyboard navigation, inline credits and responsive layout. Screenshots and diagnostic evidence remain ignored under docs/validation/gallery/direct-navigation.
