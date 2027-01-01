// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
export default {
  id: 'good-dog',
  // 56 is reserved for a work that is still in preparation.
  number: '57',
  title: 'Good Dog',
  state: 'published',
  aliases: ['착한 강아지', 'いい子だね', '강아지', '子犬', 'puppy'],
  subtitle: 'A small white dog, a pond and low sun',
  description:
    'Take a fluffy little dog through a meadow late in the day. Walk, run or lie down, and watch the sun shine through its coat. The grass bends where it goes. In the pond it wades, swims, and shakes itself dry. Butterflies settle on the flowers, and sparrows peck along the shore until the dog comes too near.',
  year: '2026',
  color: '#c9a24f',
  tags: {
    theme: ['Living things', 'Nature', 'Light', 'Water'],
    experience: ['Observe', 'Interact', 'Explore'],
    technology: ['Three.js', 'Blender', 'glTF', 'GLSL', 'Skeletal animation', 'Web Audio'],
    environment: ['WebGL 2'],
  },
  specs: [
    ['Controls', 'WASD to walk · Shift to run · Space to lie down · B and a click to throw a ball · Point with the mouse to catch its eye · Drag or arrow keys to look · Wheel or pinch to come closer · P to pause'],
    ['Dog', 'About 32,000 curling ribbons of hair, lit through each strand · Walk, trot and gallop with every paw set on the ground · Swims and shakes itself dry'],
    ['Meadow', 'Separate blades of grass, bent by wind and paws · A pond with ripples, moving light on the pebbles and a mirror of the bank'],
    ['Company', 'Four kinds of butterfly that rest on the flowers · Two flocks of sparrows that hop, peck and fly up together'],
    ['Settings', 'Sun, wind, haze and soft focus'],
    ['Requirements', 'WebGL 2 · A recording is shown where it is missing'],
  ],
  attribution: {label: 'Inspired by', name: '@himanswhho', url: 'https://x.com/himanswhho'},
  license: 'GNU GPL v3 · © 2026 AIB Inc. · https://www.aib.vote · Textures CC0 by Poly Haven',
} as const;
