// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
export default {
  id: 'labyrinth', title: 'The Labyrinth of Minos', number: '61', state: 'published', standalone: true,
  year: '2026', color: '#56b9ac', subtitle: 'Leave a trail through a temple of luminous stone.',
  description: 'Water drips through the grilles of a forgotten sanctuary. The passages change with each new labyrinth. Break jars and crates for gold, and hope for a chest. Look for a way out by daylight, mark a turn in chalk or follow your red thread back to the last junction.',
  aliases: ['미노스의 미궁', '미로', '미노타우루스', '아리아드네의 실', 'ミノスの迷宮', '迷路', 'ミノタウロス', 'Minotaur', 'Ariadne', 'maze'],
  tags: {
    theme: ['Architecture', 'Light', 'Materials'],
    experience: ['Explore', 'Play', 'Interact'],
    technology: ['Three.js', 'GLSL', 'Blender', 'Web Audio'],
    environment: ['WebGL 2', 'HTML Video'],
  },
  specs: [
    ['Walk', 'WASD or left thumb · Shift toggles running'],
    ['Look', 'Drag the mouse or turn with the arrow keys · Right thumb on touch screens'],
    ['Mark', 'Select a tool and click a surface · 2 crumbs · 3 chalk · Q changes the sign · X selects the eraser'],
    ['Thread', '100 m · 4 lay or cut · R wind or pause · Cut thread stays on the ground'],
    ['Explore', '5 for a map of visited rooms and your markings'],
    ['Treasure', 'Click a jar or crate up close to break it · Some hold gold · A rare chest opens with another click'],
    ['New maze', '10, 16 or 24 rooms per side · Enter a number such as 16-903981 to repeat a layout'],
    ['Light', '1 toggles the lantern, on at the start · Amber and turquoise stones · Optional torchlight'],
    ['Sound', 'Music and spatial effects start on first input'],
  ],
  attribution: {label: 'Textures', name: 'Poly Haven', url: 'https://polyhaven.com/'},
  license: 'Original code © 2026 AIB Inc. · GNU GPL v3 · See SOURCE_NOTICE.md for asset credits',
} as const
