// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
export default {
  id: 'fog-mountain', number: '40', title: 'Mountain Fog', state: 'published', standalone: true,
  year: '2026', color: '#b9c9d6', subtitle: 'Part the fog, and it finds its way back.',
  description: 'Early morning in a mountain glen. Cold fog fills the hollows, slips round the hills and closes again behind your hand, while the low sun throws the shadow of a ridge across it. Raise the fog, turn the wind, or let the day go by.',
  aliases: ['mist', 'mountains', 'valley', 'volumetric', 'fluid simulation', 'sunrise', 'wind', 'heather', '안개', '산', '바람', '아침', '운해'],
  tags: {
    theme: ['Nature'],
    experience: ['Interact', 'Observe', 'Explore'],
    technology: ['Three.js', 'GLSL', 'Blender', 'Web Audio'], environment: ['WebGL 2'],
  },
  specs: [
    ['Fog', 'Flows over 4 km² of land on a 512 × 512 grid'],
    ['Direct', 'Drag the fog to part it · Drag the hills to look around'],
    ['Change', 'Time of day · Fog amount and height · Wind and its direction'],
    ['Compare', 'Depth and speed of the fog, and wind, beside the finished picture'],
    ['Camera', 'Hilltop · Fog line · Pines · High'],
    ['Sound', 'Wind, needles and birds · Off at first'],
  ],
  attribution: {label: 'Inspired by', name: '@sunset_evm', url: 'https://x.com/sunset_evm'},
  license: 'Original code © 2026 AIB Inc. · GNU GPL v3 · Models and textures CC0 by Poly Haven',
} as const;
