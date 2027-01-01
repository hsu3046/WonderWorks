// SPDX-License-Identifier: GPL-3.0-only
export default {
  id:'karst', title:'Where Water Sleeps', number:'60', state:'published', standalone:true,
  subtitle:'Follow an underground river from the sunlit lake to a flooded passage.',
  description:'Cross a turquoise lake under a natural skylight. Pass beneath the bats, climb beside a line of rimstone pools and look down a waterfall into a dark, lower river. A headlamp reveals the rock between patches of glowworm silk. Choose a passage at each of five forks. Swim among pale fish and round the last pool to explore the other chambers on the way back.',
  aliases:['cave','speleothems','stalactites','stalagmites','karst','groundwater','cenote','물이 잠든 곳','종유동굴','석회동굴','지하수','지하 호수','水の眠る場所','鍾乳洞'],
  year:'2026',color:'#83ded4',
  tags:{
    theme:['Water','Nature','Living things','Light'],
    experience:['Explore','Observe','Interact'],
    technology:['Three.js','GLSL','glTF','Skeletal animation','Web Audio'],
    environment:['WebGL 2'],
  },
  specs:[
    ['Passage','Five connected habitats · Two main water levels 16 m apart'],
    ['Move','WASD to move · Shift toggles pace · Q and E descend and ascend'],
    ['Look','Drag or use the arrow keys · L toggles the lamp'],
    ['Route','Scroll along the path · Play, Space or T toggles automatic walking · B switches the next fork · R returns to the path'],
    ['Observe','Click water to make ripples · Open field notes to visit a chamber'],
    ['Sound','First gesture enables sound · M toggles sound · Spatial falls, footsteps and wingbeats'],
  ],
  attribution:{label:'Created by',name:'AIB Inc.',url:'https://www.aib.vote/'},
  license:'Original code © 2026 AIB Inc. · GNU GPL v3 · See SOURCE_NOTICE.md for assets and their licenses',
} as const;
