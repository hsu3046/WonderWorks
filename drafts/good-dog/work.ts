// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
export default {
  id: 'good-dog',
  title: 'Good Dog',
  state: 'draft',
  subtitle: 'A small white dog, a pond and low sun.',
  description:
    'Take a fluffy little dog through a meadow late in the day. Walk, run or lie down, and watch the sun shine through its coat. The grass bends where it goes. In the pond it wades, swims, and shakes itself dry. Butterflies settle on the flowers, and sparrows peck along the shore until the dog comes too near.',
  year: '2026',
  color: '#c9a24f',
  tags: {
    theme: ['Living things', 'Nature', 'Light'],
    experience: ['Observe', 'Interact', 'Inspect'],
    technology: ['Three.js', 'Blender', 'glTF', 'GLSL', 'Skeletal animation'],
    environment: ['WebGL 2'],
  },
  specs: [
    ['Coat', 'About 27,000 curling ribbons of thin hair, lit through each strand'],
    ['Meadow', 'Separate 3D blades, bent by wind and paws'],
    ['Pond', 'Simulated ripples, moving light on the pebbles, live mirror of the dog and the bank'],
    ['Butterflies', 'Four kinds that fly from flower to flower and rest with closed wings'],
    ['Sparrows', 'Two flocks built feather by feather · Hop, peck, look about and fly up together'],
    ['Movement', 'Walk, trot and gallop with every paw set on the ground · Swim · Lie down, look, sniff, shake'],
    ['Controls', 'WASD to walk · Shift to run · Space to lie down · Drag or arrows to look · Wheel or pinch to zoom · P to pause'],
    ['Light', 'Sun, wind, haze and soft focus can be changed'],
  ],
  attribution: {label: 'Bark, soil and stone textures by', name: 'Poly Haven', url: 'https://polyhaven.com/'},
  license: 'GNU GPL v3 · © 2026 AIB Inc. · https://www.aib.vote',
} as const;
