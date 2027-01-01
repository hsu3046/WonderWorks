// SPDX-License-Identifier: GPL-3.0-only
export default {
  id: 'dinosaur-museum',
  title: 'Fossil Valley',
  state: 'published',
  number: '64',
  aliases: ['공룡 발굴관', '공룡 박물관', '타임슬립', '중생대 평원', '恐竜博物館', '化石の谷', 'Dinosaur Museum', 'Brachiosaurus', 'Tyrannosaurus', '브라키오사우루스', '티라노사우루스'],
  subtitle: 'From the fossil hall to a Mesozoic riverbank',
  description:
    'Follow branching trails among 16 dinosaur species and a flying reptile. Read the evidence behind each mount, then switch to night to watch them walk and hear their footsteps and calls. Travel back in time to see 40 animals, including three circling pterosaurs and nine young herbivores in five herds. Watch two long-necked giants drink at the river.',
  year: '2027',
  color: '#e1a560',
  tags: {
    theme: ['Nature', 'Living things', 'Night', 'Architecture'],
    experience: ['Explore', 'Observe', 'Inspect', 'Interact'],
    technology: ['Three.js', 'GLSL', 'glTF', 'Skeletal animation', 'Web Audio'],
    environment: ['WebGL 2'],
  },
  specs: [
    ['Move', 'Walk with WASD · Shift toggles speed · Drag or use arrow keys to look around'],
    ['Explore', 'By day, select a skeleton or sign · G opens the guide and map'],
    ['Time', 'N switches day and night · P travels between the present and the Mesozoic'],
    ['Controls', 'M toggles sound · C saves a photo · H opens settings · R returns to the start'],
  ],
  attribution: {
    label: 'Selected models via',
    name: 'Mint (CC0)',
    url: 'https://mint.gg/free-3d-models/collection/dinosaur-fossils-prehistoric',
  },
  license: 'Code © AIB Inc. · GPL v3 · See source notices',
} as const;
