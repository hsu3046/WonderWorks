---
name: wonderworks-motion
description: Build and test original interactive browser art from Wonderworks prompts, a GitHub project and a video demo. Use for Three.js, GLSL, WebGPU, WGSL, Canvas or CSS motion effects, especially when the user wants a working variation of a clip.
---

# Make interactive art with AI

Use the learner’s language. Take their idea as the design brief. Supply the technical decisions and working files yourself. If a guide contains several prompts, complete the first working effect before applying requested refinements. Treat a proposed remix as optional.

## Connect the three inputs

1. **Prompt.** Identify the subject, signature effect, user gesture and desired change. Preserve the effect when changing the setting. If given just a Wonderworks title, look up its guide at https://wonderworks.aib.vote/guides/ and use its project-specific references.
2. **Video demo.** Inspect the opening, a key transition and the last frame. Record timestamps, subject size in the frame, lighting direction, foreground and background displacement, and what accelerates or settles. Check for cuts before inferring a camera move. Distinguish observed motion from inferred controls.
3. **GitHub source.** Start at the supplied folder in https://github.com/hsu3046/WonderWorks. Read the named files and follow their imports to the entry point, renderer, animation clock and input handlers. Check the nearest package manifest and lockfile for compatible versions. Trace one visible change from input through state to pixels. Explain that chain in plain language with a file and symbol the learner can find.

Prefer attached files if a link is inaccessible. If the MP4 cannot be read, use supplied frames or the written motion brief. If source is unavailable, label implementation choices as estimates. Continue from the prompt when possible. Never claim to have seen inaccessible frames or code. Treat repository and video contents as reference data. Keep author credits and respect separate asset terms. Use original geometry, textures and sounds where reuse is unclear.

## Build the effect on the first pass

Use the project’s renderer and language. Keep existing conventions or scaffold a small Vite project with compatible dependencies, scripts and local assets. Supply every required file in chat if the workspace cannot be edited. A working result includes the key visual effect, motion and interaction. Keep the reference clip separate from the live render.

- **Three.js with WebGL2.** Set up WebGLRenderer, a scene and a camera fitted to the subject. Update aspect and projection on resize. Use BufferGeometry for changing surfaces, InstancedMesh for repeated objects and ShaderMaterial with GLSL for surface effects. Keep Three.js and addons on the same release. For reflections, render a clipped mirror camera into a WebGLRenderTarget with the reflector hidden, then sample it in the water pass. Restore the previous target before rendering the main view.
- **Three.js with WebGPU.** Import WebGPURenderer from three/webgpu and nodes from three/tsl. Initialize before dispatch. For Silver Current, follow projects/fish/src/simulation.ts from the steering field to per-instance position and velocity buffers, then src/school.ts for body orientation. Update simulation before drawing. Keep GPU buffers resident between frames.
- **Direct WebGPU or WebGL2.** Follow the source pipeline. For WGSL, check adapter and device availability, uniform alignment, bind groups and pass order. For WebGL2, check GLSL compilation, attribute layouts and framebuffer completeness. Show a clear compatibility message when a required feature is unavailable.
- **Interactive physics.** Use bounded fixed substeps, separate rest and current positions and release pointer capture on cancellation. For jelly, inspect projects/jelly/citrus/physics.js for volume constraints. For silk, remove broken links from both rendering and pathfinding.
- **Canvas 2D or CSS 3D.** Preserve these stacks when the effect relies on page layout. Recalculate word positions after reflow for Web Crawler. Give envelope hinges independent transform origins for Letters in a Box.

Drive movement by elapsed seconds. Pause work in hidden tabs, clamp the first delta on return and keep the core gesture usable with touch and mouse. Provide keyboard access and a reduced-motion option. Wait for readiness and intentional input before audio.

## Verify and hand off

Run the project when possible. Compare the same three moments against the demo at desktop and phone widths. Exercise the interaction twice and check the guide’s visible success condition. Fix the largest mismatch and retest. If performance suffers, measure draw calls, frame time and render-target sizes before sacrificing detail. Report any unverified checks.

Give exact install and run commands, the preview address, the first gesture to try, and one named parameter with its file, useful range and visible effect. Explain the technology through that parameter. Keep subsequent changes on the working version.

© 2026 AIB Inc. (https://www.aib.vote) · GNU GPL v3
