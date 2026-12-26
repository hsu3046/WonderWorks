// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
export default {
  id:'world-tree',title:'The World Tree',state:'draft',standalone:true,
  year:'2026',color:'#86dfcf',
  subtitle:'On the longest night, the forest lights its own Christmas tree.',
  description:'Follow a stream through falling snow to a 154-metre fir. A white stag waits among its roots. Fly past rowan berries, carved ash and drops of frozen sap to a star above the canopy. Touch a branch and watch the fireflies wake.',
  aliases:['한겨울의 세계수','세계수','크리스마스 트리','눈','오로라','반딧불이','요정','Yule','Christmas','aurora','fireflies','fairies'],
  tags:{
    theme:['Nature','Snow','Light','Night','Living things','Water'],
    experience:['Observe','Explore','Inspect','Interact','Flight'],
    technology:['Three.js','GLSL','Web Audio'],
    environment:['WebGL 2'],
  },
  specs:[
    ['Tree','154 m tall · 32 tiers of boughs · 157 ornaments'],
    ['Explore','Drag or use arrow keys · Pinch, scroll or press + and − to zoom'],
    ['Light','Tap a branch or press Enter to call the keepers'],
    ['Camera','Five views on 1–5 · T for the 80-second flight · R for the stream'],
    ['Time','Space pauses and resumes both the scene and the forest sounds'],
    ['Sound','M for water, wind and ice · Off at first'],
    ['Display','WebGL 2 with a floating-point colour buffer · 30-second recording available'],
  ],
  attribution:{label:'Textures',name:'Poly Haven',url:'https://polyhaven.com/'},
  license:'Original code © 2026 AIB Inc. · GNU GPL v3 · Textures by Poly Haven (CC0) and NASA SVS',
} as const;
