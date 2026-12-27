# Plush Parlor

© 2026 [AIB Inc.](https://www.aib.vote) · GNU GPL v3 only. See [LICENSE](LICENSE).

AIB created the cabinet, original characters, sewing patterns, graphics and sound design for this work. The eight Blender meshes are generated from `models/sew.py`. The arcade aisle outside the glass was created with OpenAI ImageGen. [The retained prompt](docs/BACKDROP.md) describes that texture. The in-game signs are original artwork drawn in code. All video frames are from the playable simulation. References for the design are linked in [docs/DESIGN.md](docs/DESIGN.md).

The original instrumental in `public/sounds/parlor.m4a` was generated for this draft with ElevenLabs Music v2.5 through Higgsfield. OpenAI Sound generated the other 25 audio assets from descriptions of the room, games and coin mechanisms, button and motor sounds, fabric impacts and a prize effect. AIB edited these sounds, added procedural motor tones and a bell, and mixed the live game and its fallback video. See [audio notes](docs/AUDIO.md). No commercial game samples or existing songs were used. The software license does not grant independent rights to redistribute the generated media. Check the applicable provider terms before further distribution.

The launch code uses the shared Wonderworks runtime and the Wonderworks game loop, GLB packer and browser test helper by AIB Inc., under GNU GPL v3. Blender and FFmpeg are optional authoring tools and are not redistributed.

## Included third-party software

- [Three.js](https://threejs.org/) r186, including GLTFLoader and examples · © 2010–2026 three.js authors · [MIT](licenses/three.txt).
- [meshoptimizer](https://github.com/zeux/meshoptimizer) including the meshopt decoder distributed with Three.js · © 2016–2026 Arseny Kapoulkine · [MIT](licenses/meshoptimizer.txt).
- [Rapier](https://rapier.rs/) 3D compatibility package 0.12.0 including its WebAssembly runtime · Dimforge and contributors · [Apache License 2.0](licenses/rapier.txt).

The independent archive contains the corresponding application source and the scripts for model generation, recording and bundling. The dependency versions and package locations are in `package-lock.json`.
