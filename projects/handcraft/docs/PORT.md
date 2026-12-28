# Handcraft in Wonderworks

Run `npm run dev` in this directory with the Wonderworks toolchain linked.
Try `/#Toss` for the paired hands, `/#Stylus` for the pen or `/#Line` for rope contact.
Press Space to pause, scrub the timeline and choose Settings → Rig, export and controls → Export clip in the gallery, or Settings → Export clip in standalone mode → Full interaction.
Run `node --test tests/*.test.mjs` and `npm run build` before sharing a build.

The [upstream web build](https://github.com/kevintngo/handcraft/blob/af2c578e6489afe88bf5dcc092a5da5cac11be68/tools/build.mjs)
inlines a GLB in a single HTML file. Here Vite resolves the bank relative to the
page and loads it alongside the player. Serve dist over HTTP. The bank holds
both sides of 64 actions sampled at 60 Hz. The viewer combines these tracks
with object paths, pressure and seating data. Frame rate on screen depends on
the device. The recovery sequence chains existing actions.

The original preview uses Three.js 0.187.0. This work uses the collection's
0.186.0. The tests cover contact timing, object loads and export round trips.
Retargeting a new character still requires checking its bone names and proportions.
Blender sources, the Unreal plugin and offline baking tools remain upstream.
See [source and distribution terms](../SOURCE_NOTICE.md).
