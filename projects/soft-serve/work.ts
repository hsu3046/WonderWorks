// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
export default {
  id: 'soft-serve', number: '39', title: 'Soft Serve', state: 'published', standalone: true,
  year: '2026', color: '#ff9aa8', subtitle: 'Summer, stacked by hand.',
  description: 'Pull the lever and steer the cone while the ice cream falls. A careless swirl really leans. Shake toppings that tumble into the ridges, drizzle sauce that runs down the grooves, then print a poster of a cone you can turn, melt and bite.',
  aliases: ['ice cream', 'soft serve', 'gelato', 'cone', 'dessert', 'poster', '아이스크림', '소프트아이스크림', '콘', '토핑', 'ソフトクリーム', 'アイス'],
  tags: {
    theme: ['Food', 'Materials'],
    experience: ['Create', 'Interact', 'Physics'],
    technology: ['Three.js', 'GLSL', 'Web Audio'], environment: ['WebGL 2'],
  },
  specs: [
    ['Menu', '9 flavors · 3 cones and a cup · 8 toppings · 4 sauces'],
    ['Controls', 'Hold to pour · Slide down for more, sideways to move the cone · Drag a jar over the cone and shake'],
    ['Keys', 'Space to pour · ↓ ↑ for more or less · ← → to move or turn the cone · 1–9 to choose · Enter to serve'],
    ['Poster', '5 papers · Your own title · Melting · Bites · PNG export'],
  ],
  attribution: {label: 'Inspired by', name: 'Hakan Ertan (@hakan_ertann)', url: 'https://x.com/hakan_ertann'},
  license: 'Original code and models © 2026 AIB Inc. · GNU GPL v3',
} as const;
