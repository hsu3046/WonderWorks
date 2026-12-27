// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
export default {
  id: 'plush-parlor',
  title: 'Plush Parlor',
  state: 'published', standalone: true,
  subtitle: 'A two-button prize machine',
  description: 'Slide the carriage across the glass, look through the side and let go. The scoops press into the padding. A cat can ride home on its paws or slip back between the other toys.',
  year: '2026',
  color: '#eb306b',
  tags: {
    theme: ['Materials', 'Motion', 'Light'],
    experience: ['Play', 'Physics', 'Interact', 'Inspect'],
    technology: ['Three.js', 'Blender', 'glTF', 'GLSL', 'Rapier', 'Web Audio'],
    environment: ['WebGL 2', 'WebAssembly'],
  },
  specs: [
    ['Move', 'Hold → or 1, release, hold ↑ or 2 and release to lower the claw'],
    ['Look', 'Walk with A and D or drag · C for the side · R for the front · Wheel or pinch to lean in'],
    ['Collect', 'B to inspect and squeeze eight original plush designs'],
    ['Cabinet', 'Space to pause · M for arcade sound and music · / for settings and volume'],
  ],
  attribution: { label: 'Created by', name: 'AIB Inc.', url: 'https://www.aib.vote/' },
  license: 'GNU GPL v3 · © 2026 AIB Inc. · https://www.aib.vote',
} as const;
