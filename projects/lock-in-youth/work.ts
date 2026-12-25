// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
export default {
  id: 'lock-in-youth', number: '35', title: 'Night Pop-Up in Seongsu', state: 'published', standalone: true,
  aliases: ['SK2', 'SKII', 'SK-II', 'Seongsu'],
  year: '2026', color: '#ff9ea7', subtitle: 'An evening inside a pop-up store in Seoul.',
  description: 'Explore a pop-up store in Seongsu at dusk. Walk from the courtyard to the projection room, inspect the cast glass displays and watch the neighborhood change from day to night.',
  tags: {
    theme: ['Architecture', 'Materials', 'Light'],
    experience: ['Explore', 'Inspect'],
    technology: ['Three.js', 'GLSL', 'glTF'], environment: ['WebGL 2'],
  },
  specs: [
    ['Tour', '17 views · Day and night lighting · GLB export'],
    ['Move', 'Drag or arrow keys to look · Tap the ground or use WASD to walk · Shift for fast walk on or off · Scroll or pinch to zoom'],
    ['Shortcuts', 'Space to pause the moving light · L for day or night · R to reset the view · H to hide controls'],
  ],
  attribution: {label:'Exhibition design by', name:'ONE DIRECTION M&C', url:'https://onedirection.co.kr/portfolio/sk-ii-lock-in-youth-%ED%8C%9D%EC%97%85%EC%8A%A4%ED%86%A0%EC%96%B4/'},
  license: 'Reconstruction © 2026 AIB Inc. · GNU GPL v3 · Street photos adapted from Tjwlgns · CC BY 4.0 · SK-II retains its brand rights.',
} as const;
