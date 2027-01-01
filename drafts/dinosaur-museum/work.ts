// SPDX-License-Identifier: GPL-3.0-only
export default {
  id: 'dinosaur-museum',
  title: 'Fossil Valley',
  state: 'draft',
  standalone: true,
  aliases: ['공룡 발굴관', '공룡 박물관', '타임슬립', '중생대 평원'],
  subtitle: 'After dark at the dinosaur dig',
  description:
    'Follow branching trails among 16 dinosaur species and a flying reptile. Read the evidence behind each mount, then switch to night to watch them walk and hear their footsteps and calls. Travel back in time to see 40 animals, including three circling pterosaurs and nine young herbivores in five herds. Watch two long-necked giants drink at the river.',
  year: '2027',
  color: '#e1a560',
  tags: {
    theme: ['Nature', 'Living things', 'Night', 'Architecture'],
    experience: ['Explore', 'Observe', 'Inspect', 'Interact'],
    technology: ['Three.js', 'GLSL', 'glTF', 'Skeletal animation'],
    environment: ['WebGL 2'],
  },
  specs: [
    ['Walk', 'WASD or left thumb · Shift toggles speed · R returns to the entrance'],
    ['View', 'Drag, use arrow keys or slide the right thumb'],
    ['Read', 'By day, tap a skeleton or sign · G opens the guide and map · Escape closes it'],
    ['Sound', 'Click or press a key to enable music and effects · M toggles sound'],
    ['Time slip', 'P travels between the present and the Mesozoic'],
    ['Time', 'N switches day and night'],
    ['Settings', 'H opens graphics and controls · V toggles camera motion'],
    ['Capture', 'C saves the current view as a PNG without the controls'],
  ],
  attribution: {
    label: 'Selected skull meshes via',
    name: 'Mint (CC0)',
    url: 'https://mint.gg/free-3d-models/collection/dinosaur-fossils-prehistoric',
  },
  license: 'GNU GPL v3 · © 2026 AIB Inc. · https://www.aib.vote',
} as const;
