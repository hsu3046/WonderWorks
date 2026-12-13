// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
export default {
  id: 'aquarium', number: '36', title: 'Aquarium', state: 'published', standalone: true,
  year: '2026', color: '#8adbd1', subtitle: 'A world behind the glass.',
  description: 'Follow a single fish through the shoal or design a planted tank. Arrange stones and driftwood, add fish, and change the current and underwater light.',
  tags: {
    theme: ['Water', 'Living things', 'Nature'],
    experience: ['Create', 'Customize', 'Observe', 'Inspect'],
    technology: ['Three.js', 'glTF', 'GLSL'], environment: ['WebGL 2'],
  },
  specs: [
    ['Tank', '82 fish at launch · Up to 160 at once'],
    ['Library', '180 fish models · 27 objects · Four lighting presets'],
    ['Controls', 'Select a fish to follow · Drag to pan · Scroll or pinch to zoom'],
  ],
  attribution: {label:'Models and motion by', name:'Nachat Aquarium (@nachat_dayo)', url:'https://x.com/nachat_dayo'},
  license: 'Code © 2026 AIB Inc. · GNU GPL v3 · Nachat Aquarium assets and motion libraries · CC0 1.0',
} as const;
