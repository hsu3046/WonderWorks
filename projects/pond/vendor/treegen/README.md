# TreeGen flowers

Source: [SamG-Coder/ProcThreeTree v2.12.1](https://github.com/SamG-Coder/ProcThreeTree/tree/v2.12.1). Copyright (c) 2026 SamG-Coder and contributors. [MIT license](../../public/TreeGen-LICENSE.txt). Keep this notice and the license with copies of this directory. The text file also ships at the root of the Stillwater build.

This is a subset of the 3D wildflower generator for Three.js. The upstream editor, photographs, atlas baker, billboard LODs, tree and scenery tools are outside this copy.

- From upstream `src/plants/` verbatim: `field-flowers.js`, `inflorescences.js`, `wildflowers.js`.
- `flowers.js` drops the projected atlas import and painter. `surfaces.js` adds vertex pigments for the signal and throat of both irises. Lighting, markings and petal textures can differ from the [Studio close-ups](https://github.com/SamG-Coder/ProcThreeTree/blob/v2.12.1/docs/flowers.md).
- `catalog.js` contains 92 flower recipes with scientific names and habitat tags extracted from the catalog, regions, landscapes, field and country plant tables. Habitat tags are source labels for art direction.
- `index.js` combines Batch from `src/grow.js`, random from `src/rules.js`, and a local geometry factory. The default seed is the country recipe seed where supplied and 42 elsewhere. The factory returns a new indexed BufferGeometry. Each caller owns its geometry. The local TypeScript declarations describe the options.

```js
import * as THREE from 'three';
import {createFlowerGeometry} from './index.js';

const geometry = createFlowerGeometry('Japanese Primrose', {seed: 37, density: 0.75});
const material = new THREE.MeshStandardMaterial({vertexColors: true, side: THREE.DoubleSide});
const patch = new THREE.Mesh(geometry, material);
```

Use one InstancedMesh per repeated patch. The exported GLBs contain static meshes with vertex colours. The wind in Stillwater is applied by its own shader.
