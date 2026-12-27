// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Periodic directional spectrum. RG = cross/along-wind slopes, B = height.
// Bake the stationary spectral bands once and advect them at different speeds.
import {execFileSync} from 'node:child_process'
const n=512, mask=n-1, tau=Math.PI*2
let seed=89552
function next(){seed=Math.imul(seed,1664525)+1013904223|0;return (seed>>>0)/4294967296}
const bands=Array.from({length:3},()=>new Float32Array(n*n))
const table=Array.from({length:n},(_,i)=>Math.sin(i/n*tau))
for(let i=0;i<980;i++){
  const radius=Math.exp(Math.log(2.1)+next()*Math.log(59))
  const angle=((next()+next()+next()-1.5)*1.24)
  const k=Math.round(radius*Math.cos(angle)), l=Math.round(radius*Math.sin(angle))
  const p=Math.floor(next()*n)
  const amp=(.35+next())*Math.pow(radius,-.21)
  for(let y=0;y<n;y++){
    let j=p+l*y
    for(let x=0,a=y*n;x<n;x++,a++,j+=k){
      const slope=table[j&mask]*amp
      bands[0][a]+=slope*k/radius
      bands[1][a]+=slope*l/radius
      bands[2][a]+=table[(j+128)&mask]*amp/Math.pow(radius,.72)
    }
  }
}
const pixels=Buffer.alloc(n*n*3)
for(const [c,band] of bands.entries()){
  const scale=40/Math.sqrt(band.reduce((s,v)=>s+v*v,0)/band.length)
  band.forEach((v,i)=>pixels[i*3+c]=Math.max(0,Math.min(255,Math.round(127.5+v*scale))))
}
execFileSync('ffmpeg',['-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',n+'x'+n,'-i','-','-frames:v','1','public/slope.png'],{input:pixels})
