// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
export default {
  id: 'chameleon',
  title: 'Chameleon',
  aliases: ['카멜레온', 'カメレオン', 'Hide & Seek', '숨바꼭질', 'かくれんぼ'],
  state: 'published',
  subtitle: 'Hide in plain sight.',
  description:
    'Follow a veiled chameleon along a branch. Watch its eyes scan the forest, brush its scales to set off a flush of colour, or release a moth and watch both eyes lock onto it. In Hide & Seek, a turn of the eye or a slow breath may give away the next hiding place.',
  year: '2026',
  color: '#6fb876',
  tags: {
    theme: ['Living things', 'Nature', 'Light'],
    experience: ['Observe', 'Interact', 'Play', 'Inspect'],
    technology: ['Three.js', 'Blender', 'glTF', 'GLSL', 'Skeletal animation', 'Web Audio'],
    environment: ['WebGL 2'],
  },
  specs: [
    ['Model', '56,000 body triangles · 38 bones · 2K normal map · 1K surface and pigment maps'],
    ['Modes', 'Observe · Hide & Seek with randomized hiding places'],
    ['Habitats', 'Rainforest Canopy · Autumn Timber · Red Sandstone · Night Conservatory'],
    ['Camera', 'Left drag or arrows to orbit · Right drag or WASD to pan · Wheel or pinch to zoom · R to reset'],
    ['Sound', 'Beneath the Moving Leaf · Stereo forest ambience and leaf foley · Click, tap or press a key to listen · M to mute'],
  ],
  attribution: {label: 'Textures', name: 'Poly Haven', url: 'https://polyhaven.com/'},
  license: 'GNU GPL v3 · © 2026 AIB Inc. · https://www.aib.vote',
} as const;
