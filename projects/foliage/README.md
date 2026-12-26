# Through the Seasons

A procedural tree and weather study inspired by [Pete (@_re_pete)](https://x.com/_re_pete). © 2026 [AIB Inc.](https://www.aib.vote). GNU GPL v3; see LICENSE.

## Run

Node.js 24 or newer. `npm install`, then `npm run dev` (http://127.0.0.1:4178). `npm run build` produces a standalone relative-path Vite build. `npm test` runs deterministic seasonal-state tests. The gallery uses the shared toolchain from the root setup.

## Controls

Drag to orbit; wheel/pinch to zoom. Choose tree foliage, season, weather, wind and time of day. Season drift runs a 150-second year; Day drift moves the sun through a five-minute day. Space pauses, H hides the UI. Sound is opt-in. The rain is a recording and the wind and thunder are made in code; see the [music and sound notice](../gallery/SOURCE_NOTICE.md#music-and-sound). Save frame downloads a PNG.

URL presets: `?year=.79&hour=17&weather=rain&wind=.6&tree=maple&auto=0`. Trees: maple, ginkgo, cherry, aspen, japanese. Weather: clear, cloudy, rain, storm, snow. `speed=1` through `speed=4` accelerates season drift. Preview mode accepts same-origin parent play/pause messages.

Geometry, leaf silhouettes, bark detail, the forest atlas and weather are generated locally. An original AIB painted meadow texture fills the terrain beneath 32,000 nearby grass blades; 240 image cards provide the distant woodland. Both respond to seasons and lighting. A painted mountain panorama adds distant depth. Ground changes from spring shoots and summer meadow to autumn maple litter and winter snow. See `public/landscape/README.md` and `SEASONS.md` for image provenance. The five foliage varieties share one branching scaffold; this is an artistic simulation, not a species-accurate botanical model. Leaves follow deterministic seasonal flight paths, not rigid-body physics. Google Fonts supplies Italiana and DM Sans with local serif/sans-serif fallback.

Autumn drifts more slowly so leaves can detach individually, flutter in different directions, and settle. Holding an autumn date continues natural leaf shedding; summer foliage stays attached.
