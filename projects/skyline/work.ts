// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
export default {
  id: 'skyline', title: 'The World’s Tallest Structures', state: 'published', standalone: true,
  year: '2026', color: '#efa864',
  subtitle: 'Twenty landmarks share a single desert horizon.',
  description: 'Set the Eiffel Tower beside Tokyo Skytree, walk beneath Lotte World Tower at eye level, or compare all twenty silhouettes. Switch to a front elevation to measure the distance between their tips.',
  aliases: ["The World's Tallest Structures", '스카이라인 · 사막 위의 건축 도감', 'スカイライン · 砂漠の建築図鑑', '롯데월드타워', '도쿄 스카이트리', '에펠탑', '자유의 여신상'],
  tags: {
    theme: ['Architecture', 'Light', 'Night', 'Nature'],
    experience: ['Explore', 'Customize', 'Inspect', 'Interact', 'Observe'],
    technology: ['Three.js', 'GLSL', 'glTF', 'Web Audio'], environment: ['WebGL 2'],
  },
  specs: [
    ['Collection', '20 landmarks · 10 arrangements · Day, sunset and night'],
    ['Compare', 'One metre scale · Orthographic ruler · Compare two tips or inspect a height'],
    ['Street view', 'G for eye level · Drag to look · WASD or pinch to walk · T to look up'],
    ['View', 'Drag to orbit · Shift and drag to pan · Wheel or pinch to zoom · Space for automatic rotation'],
  ],
  attribution: {label: 'Selected models via', name: 'Objaverse 1.0', url: 'https://huggingface.co/datasets/allenai/objaverse'},
  license: 'Original code © 2026 AIB Inc. · https://www.aib.vote · GNU GPL v3 · See SOURCE_NOTICE.md for asset terms',
} as const
