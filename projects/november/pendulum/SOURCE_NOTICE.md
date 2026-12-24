# Cathedral Pendulums

Reference by [mrdoob on X](https://x.com/mrdoob/status/2126203332708721102).

The runtime in `public/pendulum-runtime` is the [upstream program](https://github.com/mrdoob/codevember-2026/tree/1734037193f4383c0478cf0f5d84955de599e9b1/18), pinned to `1734037193f4383c0478cf0f5d84955de599e9b1`. Original implementation © 2026 mrdoob, MIT. The upstream LICENSE and README accompany the source. The original import map loads its pinned Three.js and three-mesh-bvh modules from jsDelivr, so first use needs a network connection and a WebGPU-capable browser.

The gallery adds adaptive drawing-buffer resolution and lower-cost lighting defaults, splits the vertex bake into smaller dispatches, skips empty stone meshes and stops drawing unchanged paused views. The touch panel retains the original lighting controls and adds Adaptive, Performance and Native resolution modes. For the upstream quality settings, select Native and set the sun shadow map to 8192, reflection resolution to 1 and rays per point to 16. The original geometry and pendulum simulation are preserved. The gallery also adds the balls' shadows in the sunlight and in the baked light (`ball-shade.js`), computed from the spheres rather than drawn into a map.

The gallery adds a separate [soundtrack](../../gallery/SOURCE_NOTICE.md#music-and-sound). The upstream import map also references [three-mesh-bvh 0.9.18](https://cdn.jsdelivr.net/npm/three-mesh-bvh@0.9.18/LICENSE).

Gallery integration © 2026 [AIB Inc.](https://www.aib.vote), GNU GPL v3. External code and artwork retain their accompanying licenses. The gallery poster and silent preview are recordings of the locally running scene.

The opening frame and indirect light data are derived from this local runtime. The default view uses a compressed snapshot of the indirect light. Edits and incompatible snapshots use the live solver. To regenerate after geometry, material or lighting changes, increment the model version in `lightKey` if needed and open `/pendulum-runtime/index.html?bake=live` on the November development server. Leave the settings unchanged. Once the progress indicator disappears, run this in the page console and replace the runtime's `nave-light.bin` with the download.

```js
const { exportLight } = await import('./light-cache.js');
const link = document.createElement('a');
link.href = URL.createObjectURL(await exportLight(window.cathedral.bake));
link.download = 'nave-light.bin';
link.click();
setTimeout(() => URL.revokeObjectURL(link.href), 10000);
console.log(window.cathedral.bake.stats);
```

Update the fixture count and key in `pendulum/resolution.test.mjs` from the printed stats. Capture `opening.webp` at the start of the tour with reduced motion enabled, controls hidden (H), and a 1920 × 1080 viewport.
