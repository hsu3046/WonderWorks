# Skyglider setup

From the repository root, run `npm run dev --prefix projects/skyglider`, then open http://127.0.0.1:4182/.

For a fresh clone without dependencies, `npm ci --prefix projects/skyglider` uses the checked-in lockfile. The current worktree already has a physical APFS clone of the existing fish toolchain; this session did not run an installation.

Validation: `npm run build --prefix projects/skyglider` and `npm test --prefix projects/skyglider`. Preview a standalone production build with `npm run preview --prefix projects/skyglider` after stopping its dev server, as both use 4182.

The WebGL2 renderer requires hardware acceleration. Character and environment assets are local. Only Google Fonts needs an external request; serif/sans-serif fallback fonts keep the experience functional offline.

Open http://127.0.0.1:4182/character.html for close character inspection. Six views include **Side**, **Face**, **Back**, **Top** and **Belly**; the four poses are **Resting**, **Running**, **Climbing** and **Gliding**. Choose **Side → Running → Animate** to inspect the bounding gait, **Gliding → Top** for the upper wing coat, or **Resting → Face** for the nose. Drag/scroll/pinch controls the camera. The default pose is static. The same page is included in the production build.

The authored body asset is checked in. Rebuild it only when changing the sculpt/rest skeleton: `node --experimental-strip-types projects/skyglider/scripts/build-squirrel.mjs <generated.glb>` from the repository root. This needs Blender and the generated sculpt, which is not in the repository; see [HERO_MODEL.md](HERO_MODEL.md). Coat and detail changes are runtime TypeScript and do not require asset regeneration.

From the main page, **Space** runs up the branch, climbs to the highest bough and leaps into the valley over 10.5 seconds. **L** lands and **Space** flies again from there.

The switch in the settings, or **N**, switches between afternoon and dusk. The choice is remembered in the browser tab. In the development server `skygliderSeek(seconds)` jumps to a moment of the flight, and `skygliderSeek(seconds, eye, target)` holds the camera at two points for inspection.
