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
export const fountainPointer=`<svg class="nib-pointer" viewBox="0 0 48 500" preserveAspectRatio="none" fill="none">
 <defs>
  ${brass}
  <linearGradient id="nib-resin">
   <stop stop-color="#050608"/><stop offset=".09" stop-color="#272729"/>
   <stop offset=".18" stop-color="#676465"/><stop offset=".23" stop-color="#17171a"/>
   <stop offset=".32" stop-color="#92908b"/><stop offset=".38" stop-color="#343235"/>
   <stop offset=".47" stop-color="#080708"/><stop offset=".82" stop-color="#141110"/>
   <stop offset=".93" stop-color="#373634"/><stop offset="1" stop-color="#080808"/>
  </linearGradient>
  <linearGradient id="nib-facet" x1="0" y1=".25" x2="1" y2=".46">
   <stop stop-color="#736035"/><stop offset=".19" stop-color="#e6cb80"/>
   <stop offset=".4" stop-color="#fffadb"/><stop offset=".54" stop-color="#caa15b"/>
   <stop offset=".6" stop-color="#fffcdb"/><stop offset=".68" stop-color="#574024"/>
   <stop offset=".92" stop-color="#211b11"/><stop offset="1" stop-color="#d9bc73"/>
  </linearGradient>
 </defs>
 <!-- Posted cap, clip, barrel, threaded joint and tapered grip. -->
 <path d="M5 191H43L42 355L40 377L37 443Q24 447 11 443L8 377L6 355Z" fill="url(#nib-resin)" stroke="#151312"/>
 <path d="M1 208Q1 110 7 27C8 9 13 1 24 1S40 8 41 27Q47 111 47 208Q24 213 1 208Z" fill="url(#nib-resin)" stroke="#10100e"/>
 <path d="M7 27Q24 23 41 27V32Q24 29 7 32ZM1 181Q24 184 47 181V184Q24 187 1 184ZM1 188Q24 191 47 188V197Q24 200 1 197ZM1 201Q24 204 47 201V204Q24 207 1 204Z" fill="url(#nib-gold)"/>
 <path d="M14 28Q19 26 26 28L24 154C24 164 12 164 12 154Z" stroke="#503617" stroke-width="1.4" fill="url(#nib-gold)"/>
 <path d="M16 31 14 153Q14 159 18 159M13 14Q17 4 24 4" stroke="#fffdf0" stroke-width="2"/>
 <path d="M6 354H42V374H6Z" fill="url(#nib-resin)"/>
 ${Array.from({length:6},(_,i)=>`<path d="M6 ${355+i*3}q18 2 36 0" stroke="#09090a" stroke-width="1.7"/>`).join('')}
 <path d="M7 373Q24 376 41 373V377Q24 380 7 377ZM10 430Q24 433 38 430V436Q24 439 10 436Z" fill="url(#nib-gold)"/>
 <!-- The off-axis slit and exposed feed show the roll of the pen. -->
 <path d="M14 443H36L37 467L27 495L23 498Z" fill="#171819"/>
 <path d="M12 443Q14 452 9 465Q17 476 23 499H25Q28 482 34 464L32 445Z" fill="url(#nib-facet)" stroke="#553f1e" stroke-width="1.1"/>
 <path d="M14 447Q16 455 12 464L18 472M29 447 31 463 27 477M14 459Q18 455 23 461L18 464Z" stroke="#98753a"/>
 <path d="M18 467Q20 480 24 499" stroke="#14120e" stroke-width="1.45"/>
 <ellipse cx="18" cy="467" rx="2.2" ry="2.8" fill="#171510"/>
 <path d="M24 472Q26 470 28 464M16 450L21 451" stroke="#fffce5" stroke-width="1.7"/>
 <ellipse cx="24" cy="498" rx="2" ry="2" fill="var(--ink)"/>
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

// The bulb centre (16, 26.8) anchors the translucent pointer to the wet spot.
export const waterPointer=`<svg class="water-pointer" viewBox="0 0 32 42" fill="none">
 <defs>
  <radialGradient id="water-body" cx=".34" cy=".37" r=".7">
   <stop stop-color="#e4fafa"/><stop offset=".39" stop-color="#a6dcdf"/>
   <stop offset=".78" stop-color="#579eab"/><stop offset="1" stop-color="#266478"/>
  </radialGradient>
 </defs>
 <path d="M16 1.6C13 10 2.5 17.9 2.5 26.8a13.5 13.5 0 0 0 27 0C29.5 17.9 19 10 16 1.6Z"
  fill="url(#water-body)" stroke="#204951" stroke-width="1.35" stroke-linejoin="round"/>
 <path d="M7 26Q7.4 22 11.6 16.8" stroke="#fff" stroke-width="3" stroke-linecap="round"/>
 <circle cx="7.8" cy="30.2" r="1.25" fill="#fff"/>
 <path d="M13 37Q21 39 25.5 31" stroke="#adedea" stroke-width="1.7" stroke-linecap="round"/>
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
  const breadth=nib?1.15*clamp(20*size+.37*width,17,32):clamp(13*size+.82*width,16,103);
  const length=nib?breadth*10.42:clamp(145*size+.78*width,120,268);
  node.style.setProperty('--breadth',breadth.toFixed(2)+'px');
  node.style.setProperty('--length',length.toFixed(2)+'px');
  node.style.setProperty('--pressure',String(down?clamp(pressure,.05,1):0));
}
