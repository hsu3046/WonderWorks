// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
export default {
  id: 'gacha-yokocho', title: 'Gacha Yokocho', state: 'published', standalone: true,
  subtitle: 'A pocket-sized surprise from a three-storey wall of capsule toys.',
  description: 'Follow the tiled aisles to a machine, feed the coin slot and feel the dial catch on each tooth. Open your capsule, switch on a tiny lamp or spin a second machine small enough to fit in your palm.',
  aliases: ['가챠 요코초', '카푸세루 요코초', 'カプセル横丁', '가챠가챠', '가샤폰', 'カプセルトイ'],
  year: '2026', color: '#ffba37',
  tags: {
    theme: ['Architecture', 'Materials', 'Print'],
    experience: ['Explore', 'Interact', 'Browse', 'Inspect', 'Play'],
    technology: ['Three.js', 'GLSL', 'Blender', 'glTF', 'Web Audio'],
    environment: ['WebGL 2', 'HTML Video']
  },
  specs: [
    ['Shop', '357 machines · 21 series · 107 miniatures · 18 display samples'],
    ['Explore', 'Drag to look · Tap a floor tile or walk with WASD · C opens the catalogue'],
    ['Draw', 'Insert ¥100 coins · Click six times, scroll or drag clockwise · Collect the capsule'],
    ['Inspect', 'Drag to turn · Scroll or pinch to zoom · Tap the toy or press F to operate it'],
    ['Controls', 'E to interact · M for change or returns · P to pause · Esc to step back'],
    ['Renderer', 'WebGL 2 · A 30-second silent recording is available for other devices']
  ],
  attribution: {label: 'Sound effects from', name: 'BigSoundBank', url: 'https://bigsoundbank.com/'},
  license: 'Original work © 2026 AIB Inc. · https://www.aib.vote · GNU GPL v3 · See SOURCE_NOTICE.md for asset terms'
} as const
