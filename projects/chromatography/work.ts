// SPDX-License-Identifier: GPL-3.0-only · © 2026 AIB Inc.
export default {
  id:'chromatography', title:'Ink Flow Simulator', state: 'published', standalone:true,
  year:'2026', color:'#116c70', subtitle:'What happens where two drops meet?',
  description:'Lay a line of ink on six kinds of paper. Two dyes travel through damp fibres at different speeds. A sheen emerges as a pool dries, and flakes of mica catch the light one by one. Try the same colours mixed in a bottle, touching on wet paper and layered after drying.',
  aliases:['잉크 실험실 · 크로마토그래피','インクの実験室 · クロマトグラフィー','잉크 플로우 시뮬레이터','インクフローシミュレーター','ink','fountain pen','paper','capillary action','shading','shimmer','sheen','잉크','만년필','혼색','색 분리','펄'],
  tags:{
    theme:['Paper','Materials','Water','Light'], experience:['Create','Observe','Interact','Physics','Customize'],
    technology:['Three.js','GLSL', 'Web Audio'], environment:['WebGL 2'],
  },
  specs:[
    ['Inks','42 profiles · Dye, pigment and iron gall · Four mica colours'],
    ['Ink tests','27 plates and 6 recordings · Zoom to inspect the paper'],
    ['Paper','6 stocks · Lines, dots and grids · Turn the page over'],
    ['Mix','Adjust up to three ingredients · Compare wet and dry layering'],
    ['Draw','Hold the mouse button to pool ink · Stylus pressure · Touch · 1–4 select a tool'],
    ['Shimmer','Matching mica catches the light even after the ink dries'],
    ['Time','Normal, fast or instant drying · F to hide the tools'],
    ['Export','3600 × 2700 PNG · The last page is held in this browser'],
    ['Live renderer','WebGL 2 · Four simultaneous half-float colour attachments'],
  ],
  attribution:{label:'Ink and paper observations', name:'Kelli McCown · Mountain of Ink',url:'https://mountainofink.com/'},
  license:'Original code and images © 2026 AIB Inc. · https://www.aib.vote · GNU GPL v3',
} as const;
