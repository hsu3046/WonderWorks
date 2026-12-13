# Gallery navigation and copy

2026-10-03 — AIB Inc.

- Artwork and Open experience links open their selected experience directly in a new tab with noopener/noreferrer. The gallery stays available; there is no project or credits dialog and no gallery live iframe.
- Each main card includes its description, technology tags, concise specifications, Open experience, Download source and license. Gallery downloads and detailed attribution are in the inline Credits and licenses section.
- Expand Fruit Jelly details to switch between Citrus and Watermelon. The selection updates the poster and both experience links. Each project shares one source download across its variants.
- Cards play muted recordings together while visible. Pause and resume are independent. The gallery releases the video when a card leaves the viewport or the tab is hidden. Reduced motion uses manual playback.
- Card creator names and the footer copyright intentionally have no icon. Other external creator/publisher/license links and links opening a separate document use Phosphor link-simple. The full artwork remains clickable without an overlay arrow; the Open experience button uses arrow-right; section navigation uses arrow-down; source downloads use download-simple. Five regular SVGs are pinned with the original MIT notice and provenance in gallery/src/icons.
- Descriptions use two short sentences, clear verbs and consistent punctuation. Primary actions are Open experience and Download source. Specifications use consistent subject labels and separators. Stillwater copy now reflects the existing five-fish scene; no artwork simulation or geometry changed.
- Static HTML includes all actions and information before JavaScript. The shared renderer runs in Vite and in the browser; noEmit TypeScript permits explicit .ts imports so the same renderer is also readable by Node during build validation.

## Layout and naming feedback

- The filter bar immediately follows the hero. Collection links go directly to it. The responsive grid retains exhibition order when filters change.
- The first ten credits appear by default. A native disclosure lists the remaining credits, including when JavaScript is unavailable. License notices stay visible.
- Drag the sculpture to turn it freely. On touch screens, start horizontally to rotate on either axis. Vertical swipes scroll the page. Arrow keys turn the sculpture in 15° steps and Home resets the view. Reduced motion keeps manual rotation available.
- All ten titles were reviewed against the actual experience. Webcrawler becomes Web Crawler in public copy; established titles, identifiers, routes and archive filenames are retained. See [title review](TITLES.md).

## Second annotated refinement

- Desktop cards use a shared two-row grid: category/title/tagline occupy the text column in row one, while the artwork and full description both start in row two. This aligns the preview and description tops without measured offsets, including alternating cards and wrapped headings. Mobile retains image → heading → description order.
- Footer copyright remains an external link with no icon. Footer wordmark shares the header’s orange brand-period.

## Validation

Check gallery TypeScript, the full repository check/build and scripts/check-site.mjs. The static check verifies no dialog/intercept markers, specifications/actions/source downloads for every card and safe new-tab experience links and link-simple on other external links (compact card creator names and footer copyright are the explicit exceptions). Browser checks cover direct navigation, Fruit Jelly variation links, simultaneous playback, independent pause and offscreen cleanup, keyboard navigation, inline credits and responsive layout. Screenshots and diagnostic evidence remain ignored under docs/validation/gallery/direct-navigation.
