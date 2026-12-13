# Rendering and motion in the first 16 studies

The gallery links to 27 works. This note covers the first 15 plus ORI, with both Fruit Jelly variants. The comparison point is `c9caedb`. The changes keep the original simulation steps, input bindings, export sizes and credited source material.

| Work | Rendering change | What to check |
| --- | --- | --- |
| Bubble Day | Sort reusable bubble records by cached distance and write their instance data directly. Refresh reflections immediately when bubbles return. | Blow bubbles after an empty interval and watch their first reflection. |
| Ocean Shoal | Move the common neighbour index outside the loop and skip forces outside their support radii. Scale banking by elapsed simulation time. | Toggle the tour, drag and send a shock through the school. |
| Fruit Jelly | Citrus evaluates rind and pulp noise only where each contributes. Watermelon stores each seed's axes once and rejects distant pixels before evaluating the oval. | Pull and release the fruit, then cut across seeds. Check the seed pattern stays attached to the flesh. |
| Chroma Motion | Cache quaternion hemisphere choices until a transition or a deformation setting changes. A directional highlight reveals curved edges. | Scrub both ways across the loop and change twist during a transition. |
| Tidelight Harbor | Precompute the 14 wave directions. Integrate wave phase across wind edits and filter the normal map at shallow angles. Animate 1,600 raindrops in the vertex shader. | Change wind while paused, resume in rain and steer the boat. |
| Through the Seasons | Drive camera orbit with elapsed time, vary the sideways path of falling snow, reuse sky colours and schedule audio gain changes only when the target changes. | Compare orbit speed at different refresh rates and switch from snow to rain. |
| Stillwater | Keep daylight and backdrop updates tied to changes in hour, rain and glow. Integrate petal drift over time and use elapsed time for the garden orbit. | Change breeze after a long idle period, dive and come back up. |
| Fulgur | Reject cloud samples outside the density ellipsoid before texture work. Delay the fine noise lookup until there can be optical density. | Orbit during an active strike and inspect the edge of the cloud from below. |
| Web Crawler | Draw silk from successive tail positions at regular spatial intervals. Skip offscreen silk and compact word fragments in place. | Watch a spider turn, scroll the page and toggle silk. |
| Skyglider | Drive the 18 distant birds from a clock uniform and instance IDs. Wings alternate between glides and strokes. Reuse the chase-camera vector. | Fly towards the valley, bank and land. |
| Foil Studio | Reuse same-size print textures and hinge geometry. Request high-quality image resampling for the cover. | Change paper or foil, rotate the open card and change aspect ratio. |
| Bloom Studio | Draw only visible blossoms at rest and upload the active matrix ranges. Move stems with petals. Keep the vase during template changes. | Switch between all four bouquets, change palettes and wind, then scan the completed QR. |
| Prism Studio | Reuse the ray and cursor coordinates. Rank facets by squared distance and attenuate grooves that are too fine to resolve at an angle. | Hover at a grazing angle and switch between diffraction, swirl and facets. |
| Dearly | Measure the shared envelope dimensions and pitch once per frame. Compute the other positions from their index, including reduced-motion spacing. | Scroll a populated letterbox and select the centred letter on desktop and mobile. |
| Cassette | Integrate rotational damping over the full frame and derive the contact shadow from the projected body axes, including sway. | Spin, release, stop and reset the cassette. |
| ORI | Reuse the directional shadow map while orbiting a paused fold. Refresh it when folding, flying or returning to the sheet. | Rotate at a paused step, scrub the final fold, launch and land. |

## Local refinements in December 2026

- **Gallery** — A single prefiltered studio environment supplies broad and narrow light strips for the chrome, glass and copper-orange ring. Check the moving reflections with the pointer and with reduced motion enabled.
- **Bubble Day** — Up to four module workers compute independent height bands while the main thread prepares sky lighting. The synchronous path handles unavailable workers and low core counts. Verify that both paths produce 42,961 trees. The nine texture buffers for the terrain and cloud volume matched the previous implementation byte for byte in a local comparison.
- **Ocean Shoal** — The seabed and open water use the same view-dependent scattering colour. Projected light, rocks and scales share one sun direction. A single-channel texture stores contact shadows under rocks and grass. Orbit near the horizon, look up through the shoal and then back down at the ripples.
- **Watermelon Jelly** — The page, status messages, work guide and search metadata use English. Slice through the fruit and adjust both sliders to check the live readouts.
- **Skyglider** — The head is reshaped before fitting the eyes, whiskers and fur. Paws follow the curvature of the starting branch. The wing fur and skin use matching wrist-to-ankle curves. Check the resting pose in the valley, then inspect the landing and the tree shadows, cliff ledges and shoreline during the flight.

## Local measurements

Node 24.11.1 on macOS arm64. These isolated CPU measurements exclude browser rendering, GPU time, display refresh, battery life and network latency.

- **Bloom Studio.** The default link has 442 dark QR modules. The four resting bouquets now submit 32, 38, 22 and 30 flowers respectively. During the morph, all 442 flower positions are available. Compared the active flower, centre and QR matrix prefixes and colours against the baseline at 11 progress values in both directions for each template. All matched. With the default roses in wind, the median for 120 calls to `writeInstances` was 51.89 ms before and 3.17 ms after in seven alternating runs, using Three.js instance buffers without a renderer.
- **Tidelight Harbor.** Compared all 262,144 bytes of the generated water normal map. Zero changed. Median map generation in nine alternating runs was 35.97 ms before and 26.59 ms after. The rain position buffer is 38,400 bytes and stays unchanged as the camera moves.
- **Dearly.** For a stack of N cards the previous loop read N slot rectangles and N envelope heights. The new loop reads at most two slot rectangles and one height per frame.

## Rechecking

Run these from the repository root with project dependencies already prepared.

```sh
for p in fish chroma harbor foliage pond lightning crawler skyglider foil bloom prism dearly cassette origami
do
  projects/fish/node_modules/.bin/tsc --noEmit -p "projects/$p" || exit 1
done
node --test projects/{bloom,cassette,chroma,crawler,dearly,foil,foliage,harbor,origami,prism}/tests/*.test.mjs projects/jelly/{citrus,melon,jelly-shared}/*.test.mjs projects/{pond,lightning,skyglider}/tests/*.test.ts
```

The browser checks in the table cover rendering and visual continuity that unit tests cannot establish. Use WebGPU for Ocean Shoal.
