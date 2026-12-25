// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
export default {
  id: 'moonlit-river', number: '40', title: 'Moonlit River', state: 'published', standalone: true,
  year: '2026', color: '#ff9f8c', subtitle: 'Move a rock, and the river finds another way.',
  description: 'A rainforest river at night, under a low red moon. The water is calculated as it flows, so it piles up against each rock, breaks into foam and carries the foam away. Stir it with a finger, slide a boulder into the rapids, or turn the moon and the wind.',
  aliases: ['water', 'rapids', 'fluid simulation', 'moonlight', 'jungle', 'rainforest', 'foam', '강', '달빛', '바람', '물살', '여울'],
  tags: {
    theme: ['Water', 'Night', 'Nature'],
    experience: ['Interact', 'Observe', 'Explore'],
    technology: ['Three.js', 'GLSL', 'Blender', 'Web Audio'], environment: ['WebGL 2'],
  },
  specs: [
    ['Water', 'Solved 240 times a second on a 1024 × 512 grid'],
    ['Direct', 'Drag the water to stir it · Drag a rock to move it'],
    ['Change', 'Wind · Current · Moon height, direction and phase'],
    ['Compare', 'Speed of the water, foam and wind, beside the finished picture'],
    ['Camera', 'Overlook · Riverbank · Rapids · Moon'],
    ['Sound', 'Rapids, leaves and splashes · Off at first'],
  ],
  attribution: {label: 'Inspired by', name: '@sunset_evm', url: 'https://x.com/sunset_evm'},
  license: 'Original code © 2026 AIB Inc. · GNU GPL v3 · Models and textures CC0 by Poly Haven · Moon map by NASA',
} as const;
