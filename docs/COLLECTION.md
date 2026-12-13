# Wonderworks collection

The gallery presents one collection of simulations. Themes, actions, technologies and runtime environments are independent tag sets. One work can belong to many searches. The menu preserves the public order. Filters affect the collection below it. The credits, original links in the attribution list and licensed downloads stay available.

## Browse

- Each work receives four nonempty arrays. Use concise established labels from `projects/gallery/src/tags.ts`. Add a new tag only for a useful distinction. A tag describes a capability and never loads a module.
- Match all is an intersection across every selected tag, including tags from the same group. Match any is a union. Search narrows either result. Tag counts describe the searched collection before tag filtering.
- A local example is `/?tag=Water&tag=Observe&view=index#collection`. The URL also supports `q`, `match=any` and `group`. Grid cards use +N for inline detail. Index shows all details. Existing open and download actions remain direct links. The hero index always lists every published work.
- Pointer hover starts a single delayed preview. Touch and keyboard users activate the preview button. Reduced motion suppresses automatic playback. Filtering releases the current video. Fruit Jelly keeps two variants under one stable ID.

## Add a work

Use the repository tools on Node 24. Once dependencies are available, run `npm run work:new -- paper-sun "Paper Sun"`. This creates a private directory in `drafts/paper-sun` without installing packages. Existing destinations are refused. Use `npm run dev --prefix drafts/paper-sun` and `npm run build --prefix drafts/paper-sun`. Complete the artwork, metadata and source notice. A metadata-only draft does not contain scene code. Never overwrite a work in another checkout.

The starter uses TypeScript, Vite, Three.js and WebGL 2. It shares the gallery's installed toolchain via local links. Keep the entire work portable. Store models and textures under its public folder with relative paths. Use glTF/GLB for geometry, KTX2 for compressed maps when a Basis decoder is provided, and keep the Blender authoring project outside the delivery bundle unless its license allows redistribution.

1. Confirm the work is ready to list and the destination under `projects/` is unused. Move the finished directory there. The runtime and dependency links work under both parents. Mark the entry in `work.ts` as published and fill in subtitle, description, controls, license and attribution. The public ID is the folder name for new works.
2. Import the default entry in `projects/gallery/src/published.ts` from `../../paper-sun/work.ts` and append it to entries. Record the verified ID separately at the end of the release baseline in `scripts/check-site.mjs`. Do not reorder or renumber existing works.
3. Place the reviewed 3:2 JPEG poster and 30-second silent MP4 at `projects/gallery/public/media/previews/paper-sun.{jpg,mp4}`. Follow [recording instructions](VIDEO-PREVIEWS.md). A new recorded interaction needs its own shot plan in `scripts/preview-actions.mjs`.
4. Run `npm run check:registry` and `npm run check:release`. Build and source packaging, menu, guides, metadata, sitemap and search index consume the same registration. Extract the standalone ZIP and verify the runtime is present. The full source ZIP and deployment inputs exclude drafts. Changes in the gallery tree are local until separately released.

## Runtime

`projects/shared/runtime/stage.ts` owns the draw loop, adaptive resolution, pointer and keyboard input, speed, reset, reduced motion, visibility, guide suspension and resource cleanup. The artwork receives a scene, camera, renderer and abort signal. It returns an update function taking elapsed seconds, delta seconds and input. Listen for abort to release artwork-specific resources. The gallery supplies shared Phosphor controls, guide, fullscreen and focus restoration. Standalone pages keep accessible text labels. The optional assets and effects modules provide model and texture loading, scene-local caching, atmospheric light, fog and particles.

Ocean Shoal, Pendulum, Afterglow and Kyoto retain the full WebGPU version in their own source folders. The gallery entry loads a separate lightweight Three.js scene when WebGPU is unavailable or initialization fails. Append `?renderer=webgl2` to exercise that route. These simplified scenes share the stage controls. They use fewer objects and effects, without the full simulations' soundtracks and specialized tools. Kyoto decodes the original district mesh and flight track. Afterglow follows the original centerline. The work guide links to the original preview and the other renderer where available. Without WebGL 2 the gallery offers the recording.

The other legacy works retain their native rendering paths, including Canvas, CSS and film. The shared gallery control layer adapts their existing buttons. Do not move legacy solver code into the gallery or make WebGPU a requirement for a new template.

## Local checks

`npm run check:release` runs registry, type and unit checks, the full build, static metadata, source ZIP and ffprobe checks, then desktop and mobile Chrome checks on a temporary loopback server. Use `npm run check:release -- --built` to repeat the output checks after checking and building the same revision. The command does not upload or deploy. Project skills in `.agents/skills` document creation, preview and release checks.

© 2026 AIB Inc. (https://www.aib.vote) · GNU GPL v3. Retain third-party notices.
