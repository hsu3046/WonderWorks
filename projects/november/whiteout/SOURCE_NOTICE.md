# Snowbound Pursuit

Reference by [fuzzwaa on X](https://x.com/fuzzwaa/status/2125844722510160135).

The yellow car, overhead view, winter city, pursuit, drift release and freezing hydrants follow the video and the [official iPhone listing](https://apps.apple.com/us/app/whiteout-snow-chase/id6831992442). The map, car models, scoring and driving code are local.

Local implementation and gallery integration © 2026 [AIB Inc.](https://www.aib.vote), GNU GPL v3. External code and artwork retain the licenses identified above. The gallery poster and silent preview are recordings of the locally running scene.

## Driving the study

Use the arrow keys or A/D to steer, Down or S to brake, and P to pause. Hold Space during a turn and release it after the rear tires slide to accelerate. On touchscreens, steer by dragging sideways while holding Drift with another finger.

The Sound button turns on the engine, tires, crashes and patrol sirens. `sound.ts` makes them in code; no recordings are used.

The simulation uses a 120 Hz local arcade model. Contact at the front and rear of each car changes its velocity and yaw. Patrol cars steer toward intersections and carry momentum onto ice. The road textures, window lights, vehicles, tire trails and snowfall are generated locally. The public film was used for visual comparison only.

## Standalone build

With Node 24 or later, run `npm ci`, `npm test` and `npm run build` from `projects/november/whiteout`. Serve `dist/` over HTTP or use `npm run dev` for development.

The rendering, input and reference viewer helpers come from `../shared/`, which every November study uses. The standalone build needs that folder and `projects/shared/`, and does not register a gallery entry.
