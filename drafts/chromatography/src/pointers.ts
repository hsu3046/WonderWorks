// SPDX-License-Identifier: GPL-3.0-only · © 2026 AIB Inc.
// Both tools use the lower centre of their view box as the contact point.
// The barrel leans away from that point, even under pressure and at high zoom.
import {clamp,tip,type Setup} from './brush.ts';

const brass=`<linearGradient id="nib-gold">
  <stop stop-color="#67401d"/><stop offset=".07" stop-color="#e4b967"/>
  <stop offset=".21" stop-color="#fff4c7"/><stop offset=".38" stop-color="#f6d58a"/>
  <stop offset=".59" stop-color="#b4762e"/><stop offset=".75" stop-color="#754014"/>
  <stop offset=".92" stop-color="#f0c372"/><stop offset="1" stop-color="#724319"/>
</linearGradient>`;
export const fountainPointer=`<svg class="nib-pointer" viewBox="0 -36 48 226" preserveAspectRatio="none" fill="none">
 <defs>
  ${brass}
  <linearGradient id="nib-resin">
   <stop stop-color="#070f11"/><stop offset=".08" stop-color="#17312e"/><stop offset=".17" stop-color="#405954"/>
   <stop offset=".23" stop-color="#78908a"/><stop offset=".28" stop-color="#2c4844"/>
   <stop offset=".47" stop-color="#102d2a"/><stop offset=".76" stop-color="#071011"/>
   <stop offset=".94" stop-color="#203531"/><stop offset="1" stop-color="#101a18"/>
  </linearGradient>
  <linearGradient id="nib-gloss" x2=".3" y2="1">
   <stop stop-color="#fff6c4" stop-opacity="0"/><stop offset=".46" stop-color="#fff6d1" stop-opacity=".65"/>
   <stop offset=".55" stop-color="#855020" stop-opacity=".25"/><stop offset=".88" stop-color="#deb876" stop-opacity="0"/>
  </linearGradient>
 </defs>
 <path d="M2 -28C2 -36 46 -36 46 -28V57L43 63C40 84 38 98 41 110L42 116Q24 122 6 116L7 110C10 97 8 84 5 63L2 57Z" fill="url(#nib-resin)" stroke="#091510" stroke-width="1.1"/>
 <path d="M2 -28Q24 -34 46 -28V-24Q24 -30 2 -24ZM2 50Q24 55 46 50V57Q24 63 2 57ZM5 62Q24 67 43 62V64Q24 69 5 64Z" fill="url(#nib-gold)"/>
 <path d="M7 -22V46M11 69Q14 88 13 99" stroke="#fff" stroke-width="1.2" opacity=".6"/>
 <path d="M8 115C15 138 10 152 24 180C38 152 33 138 40 115Z" fill="#181914"/>
 <path d="M8 115C8 126 5 140 3 145Q16 159 22.4 188L24 190 25.6 188Q32 159 45 145C43 140 40 126 40 115Z" fill="url(#nib-gold)" stroke="#684319" stroke-width="1.2"/>
 <path d="M9 119 4 145Q18 163 24 188Q30 163 44 145L39 119Z" fill="url(#nib-gloss)"/>
 <path d="M11 123Q10 136 7 144L16 155M37 123Q38 136 41 144L32 155M14 123Q24 126 34 123M16 142Q12 135 18 133L24 128 30 133Q36 135 32 142M17 137 24 143 31 137" stroke="#805321" stroke-width="1.2"/>
 <path d="M14 125Q13 136 10 143L16 150M20 138 24 132 28 138 24 141Z" stroke="#fff2b5" stroke-width="1.1"/>
 <path d="M24 151V188" stroke="#251f14" stroke-width="1.7"/>
 <path d="M25.3 152V181" stroke="#ffefba" stroke-width=".9"/>
 <circle cx="24" cy="149" r="3.8" fill="#171611" stroke="#f9d58d" stroke-width="1"/>
 <circle cx="24" cy="149" r="2.3" fill="var(--ink)"/>
 <path d="M5 107Q24 112 43 107L44 115Q24 123 4 115Z" fill="url(#nib-gold)" stroke="#543314" stroke-width="1"/>
 <path d="M5 110Q24 116 43 110M10 119Q24 123 38 119" stroke="#734216"/>
 <path d="M21 183 24 190 27 183 26 189 24 191 22 189Z" fill="var(--ink)"/>
 <ellipse cx="24" cy="189" rx="2.55" ry="2.6" fill="#252d2a"/>
 <path d="M22.8 189L24 187.4" stroke="white" stroke-width="1.4"/>
</svg>`;

// Place individual hairs on a curved tuft. The tips bunch together above
// the paper and spread into a fan on contact without sliding the hotspot.
function tuft(pressed:boolean){
  const fan=pressed?23:0;
  const hairs=Array.from({length:49},(_,i)=>{
    const s=i/24-1,dx=+(s+.021*Math.sin(i*17.23)*(1-s*s)).toFixed(3);
    const a=32+dx*16,b=32+dx*(pressed?39:34),c=30+dx*(pressed?34:19);
    const tip=32+dx*fan+Math.sin(i*9.31)*(pressed?.85:.46);
    const opacity=(.20+.10*Math.cos(i*7.31)).toFixed(2);
    const y=200-Math.abs(s)*(pressed?6:1)+Math.sin(i*13.1)*1.55;
    const shade=i%5===0?'#ffe3af':i%3===0?'#ffedc3':'#211612';
    return `<path d="M${a.toFixed(2)} 121C${b.toFixed(2)} 151 ${c.toFixed(2)} 173 ${tip.toFixed(2)} ${y.toFixed(2)}" stroke="${shade}" opacity="${opacity}" stroke-width="${i%4===0?.78:.48}"/>`;
  }).join('');
  const shape=pressed?'M15 120C2 142 2 162 8 191Q17 200 32 200Q49 199 56 191C61 171 62 143 49 120Z':
    'M15 120C-4 161 19 173 32 200C37 181 68 161 49 120Z';
  return `<g class="${pressed?'spread-hairs':'fine-hairs'}">
    <path d="${shape}" fill="url(#tuft-hair)" stroke="#3f2318" stroke-width=".8"/>
    <path d="${shape}" fill="url(#tuft-ink)"/>
    ${hairs}
    <path d="M11 151Q11 157 14 163M17 159L19 163" stroke="#fff8e8" opacity=".63" stroke-width="1.1"/>
  </g>`;
}
export const brushPointer=`<svg class="brush-pointer" viewBox="0 -64 64 264" preserveAspectRatio="none" fill="none">
 <defs>
  <linearGradient id="brush-wood">
   <stop stop-color="#492110"/><stop offset=".10" stop-color="#ac5022"/><stop offset=".26" stop-color="#f0ad59"/>
   <stop offset=".43" stop-color="#c97532"/><stop offset=".78" stop-color="#6c2810"/><stop offset="1" stop-color="#9b4e25"/>
  </linearGradient>
  <linearGradient id="brush-metal">
   <stop stop-color="#424541"/><stop offset=".08" stop-color="#b7b9af"/><stop offset=".19" stop-color="#fffef1"/>
   <stop offset=".32" stop-color="#babcb4"/><stop offset=".45" stop-color="#e7e6da"/>
   <stop offset=".63" stop-color="#76796f"/><stop offset=".78" stop-color="#343c37"/>
   <stop offset=".92" stop-color="#c7c8bc"/><stop offset="1" stop-color="#72716a"/>
  </linearGradient>
  <linearGradient id="tuft-hair">
   <stop stop-color="#452317"/><stop offset=".24" stop-color="#9b6039"/><stop offset=".38" stop-color="#c89554"/>
   <stop offset=".59" stop-color="#814123"/><stop offset=".9" stop-color="#391d15"/><stop offset="1" stop-color="#673d26"/>
  </linearGradient>
  <linearGradient id="tuft-ink" x1=".18" y1="0" x2=".26" y2=".91">
   <stop stop-color="#492d1a" stop-opacity=".32"/><stop offset=".27" stop-color="#392219" stop-opacity=".1"/>
   <stop offset=".54" stop-color="var(--ink)" stop-opacity=".8"/><stop offset=".84" stop-color="var(--ink)"/>
   <stop offset="1" stop-color="var(--ink)"/>
  </linearGradient>
 </defs>
 <path d="M25 -56Q32 -68 39 -56C41 -19 43 43 46 85H18C21 43 23 -19 25 -56Z" fill="url(#brush-wood)" stroke="#4a2818"/>
 <path d="M28 -51Q26 -3 23 76M30 -19 29 60" stroke="#ffd28a" stroke-width="1.2" opacity=".64"/>
 <path d="M42 67 37 -22M40 75 39 44M33 46 33 -50" stroke="#65311a" opacity=".7"/>
 <path d="M20 62Q32 67 44 62M20 66Q32 71 44 66" stroke="#f0cb7d" stroke-width="1.8"/>
 ${tuft(false)}${tuft(true)}
 <path d="M17 77Q32 82 47 77L50 121Q32 126 14 121Z" fill="url(#brush-metal)" stroke="#504d41" stroke-width="1"/>
 <path d="M17 81Q32 86 47 81M16 86Q32 91 48 86M15 115Q32 120 49 115M14 119Q32 124 50 119" stroke="#4e514b" stroke-width="1.6"/>
 <path d="M17 83Q32 88 47 83M16 88Q32 93 48 88M15 117Q32 122 49 117" stroke="#fffbee" stroke-width=".95"/>
</svg>`;

// Diameter follows the physical drawing scale. Limit the visible handle so
// that a large wash at 500% never covers the whole area being painted.
export function shapePointer(node:HTMLElement,setup:Setup,pixels:number,pressure:number,down:boolean){
  const {tool}=setup;
  if(node.dataset.pointer!==tool)node.dataset.pointer=tool;
  node.classList.toggle('pipette',tool==='drop');
  node.classList.toggle('writing',down);
  if(tool!=='brush'&&tool!=='nib')return;
  const nib=tool==='nib',width=2*tip(setup)*pixels;
  const size=clamp(Math.sqrt(pixels),.72,1.55);
  const breadth=nib?clamp(25*size+.8*width,17,55):clamp(13*size+.82*width,16,103);
  const length=nib?clamp(139*size+width,94,216):clamp(145*size+.78*width,120,268);
  node.style.setProperty('--breadth',breadth.toFixed(2)+'px');
  node.style.setProperty('--length',length.toFixed(2)+'px');
  node.style.setProperty('--pressure',String(down?clamp(pressure,.05,1):0));
}
