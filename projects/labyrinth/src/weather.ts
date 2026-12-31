// SPDX-License-Identifier: GPL-3.0-only
import { CanvasTexture, RepeatWrapping, type BufferGeometry } from 'three'
import { FIRST_RISER, TREAD, RISE, RISERS, random } from './maze.ts'

// Fracture lines taper from the point of impact, with side branches that
// break away as the stone yields. Red is depth, green the chipped lip.
export function fissures() {
  const canvas = document.createElement('canvas')
  const n = 1024
  canvas.width = canvas.height = n
  const c = canvas.getContext('2d')!, rng = random(38415)
  c.fillStyle = '#000'; c.fillRect(0,0,n,n)
  const lines: number[][] = []
  function split(x:number,y:number,a:number,len:number,w:number,generation:number) {
    const heading = a
    for (let t=0; t<len;) {
      const advance = 1.7 + 15*rng()**2
      a += (heading-a)*.29 + (rng()-.48)*1.73
      const u = x+advance*Math.cos(a), v = y+advance*Math.sin(a)
      const size = w*Math.sqrt(1-t/len)*(.45+rng()*.83)
      lines.push([x,y,u,v,size])
      if(generation && rng()<.178) split(u,v,a+(rng()<.5?1:-1)*(.537+rng()),(len-t)*(.15+.46*rng()),size*.6,generation-1)
      t+=advance
      x=u;y=v
    }
  }
  for (let i=0;i<10;i++) {
    const x=rng()*n,y=rng()*n,a=rng()*3.14,w=i<4 ? 4.2 : 1.94
    split(x,y,a,134+rng()*376,w,3)
    split(x,y,a+3.19,112+rng()*221,w*.72,3)
    split(x,y,a+1.39,66+rng()*161,w*.55,2)
  }
  c.lineCap = 'round'
  for(const [color,scale,dx,dy] of [['#350000',2.8,0,0],['#209900',1.22,1.5,1.4],['#ff0000',1,0,0]] as const) {
    c.strokeStyle=color
    for(const [x,y,u,v,w] of lines) {
      c.lineWidth=Math.max(.28,w*scale)
      for(let sy=-1;sy<=1;sy++) for(let sx=-1;sx<=1;sx++) {
        const tx=dx+n*sx,ty=dy+n*sy
        if(x+tx< -20||x+tx>n+20||y+ty< -20||y+ty>n+20) continue
        c.beginPath();c.moveTo(x+tx,y+ty);c.lineTo(u+tx,v+ty);c.stroke()
      }
    }
  }
  const map=new CanvasTexture(canvas)
  map.wrapS=map.wrapT=RepeatWrapping
  return map
}

// Move coincident vertices together, including both sides of hard seams.
// Individual stones keep their thickness but lose the factory-straight edges.
export function erode(g:BufferGeometry,key:string) {
  if (!/^(arch|entrance|exit|edge|post|column|stair|rubble|tablet)/.test(key)) return
  const {position:p,pigment} = g.attributes
  for(let i=0;i<p.count;i++) {
    if(pigment.getW(i)>.5) continue
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    const wind = Math.sin(x*4.8+y*8.1-z*2.1)*Math.sin(z*14.73+y*7.3+x*5.39)
    const loss = (.008+.043*Math.max(.0,wind))*(.69+.31*Math.cos(x*52+z*31.6+y*22))
    // Wear down the lip of a step without buckling the whole tread
    // above the physical surface where small crumbs and thread lie.
    const tread = key==='stair' && y<=RISE*RISERS+.01 && -z<FIRST_RISER+TREAD*RISERS+.05
    p.setXYZ(i,x+loss*Math.sin(y*11.28+z*41.61),
      tread?y:y+loss*Math.sin(x*13.7-z*22.84),z+loss*Math.sin(y*47+z*16+x*17.2))
  }
}
