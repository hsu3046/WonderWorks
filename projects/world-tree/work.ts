// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
export default {
  id:'world-tree',title:'Christmas Beneath the World Tree',state: 'published',standalone:true,
  year:'2026',color:'#86dfcf',
  subtitle:'Follow the snowy trail to the star above the forest.',
  description:'Walk through falling snow past an owl, a fox and a pair of winter hares. Between the old trunks, a 154-metre Christmas tree slowly comes into view. Follow the stream past the white stag. At the foot of the tree, look up through the glowing branches to the star at the top.',
  aliases:['真冬の世界樹','한겨울의 세계수','세계수','크리스마스 트리','눈','오로라','반딧불이','요정','눈올빼미','붉은여우','산토끼','청설모','흰 사슴','숲길','발자국','마가목','캐럴','썰매 방울','wildlife','winter walk','Yule','Christmas','aurora','fireflies','fairies'],
  tags:{
    theme:['Nature','Snow','Light','Night','Living things','Water'],
    experience:['Observe','Explore','Inspect','Interact','Flight'],
    technology:['Three.js','GLSL','Web Audio'],
    environment:['WebGL 2'],
  },
  specs:[
    ['Tree','154 m tall · 32 tiers of boughs · 201 ornaments'],
    ['Walk','228 m through the woods · G to stop or walk · WASD or wheel to move · End to look up'],
    ['Footprints','V to look back at the tracks in the snow · V or Esc to return'],
    ['Wildlife','45 animals · B for nine observations · Left and right to cycle · Esc to return'],
    ['Explore','Drag or use arrow keys while walking · Pinch or press + and − to zoom'],
    ['Light','Tap a branch or press Enter to call the keepers'],
    ['Camera','Five views on 1–5 · T for the 80-second flight · R for the trailhead'],
    ['Time','Space pauses and resumes both the scene and the forest sounds'],
    ['Sound','M toggles all sound · N toggles the carol · Off at first'],
    ['Display','WebGL 2 with a floating-point colour buffer · 30-second recording available'],
  ],
  attribution:{label:'Textures',name:'Poly Haven',url:'https://polyhaven.com/'},
  license:'Original code © 2026 AIB Inc. · GNU GPL v3 · Textures by Poly Haven (CC0) and NASA SVS · Stag by Tripo Studio MCP · Four earlier Tripo 3D models via Higgsfield · Original instrumental and bells via Higgsfield',
} as const;
