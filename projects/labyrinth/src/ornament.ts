// SPDX-License-Identifier: GPL-3.0-only
import { CanvasTexture, SRGBColorSpace } from 'three'

// This small drawing is stamped on the fabric, the map and the controls.
export const bullSign = `<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 64 64" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">
  <path fill="currentColor" stroke="none" d="M3 6Q1 23 21 19L25 25C8 28-1 19 3 6M61 6Q63 23 43 19L39 25C56 28 65 19 61 6"/>
  <g stroke-width="2.3"><path d="M16 24L24 31 28 46 32 49 36 46 40 31 48 24M23 22L32 14 41 22 32 38Z"/>
  <path d="M24 31L14 29 20 35 25 36M40 31L50 29 44 35 39 36M28 43L25 49 28.5 54H35.5L39 49 36 43"/>
  <path d="M29 55Q32 61 35 55"/></g><path d="M32 19L35 24 32 30 29 24Z" fill="currentColor"/>
  <path stroke-width="1.5" d="M19 37L23 42M45 37L41 42M32 4V9M24 9L26 12M40 9L38 12"/>
</svg>`

type Ink = CanvasRenderingContext2D
function key(ctx: Ink, x: number, y: number, count: number, size: number) {
  ctx.save()
  ctx.translate(x,y)
  ctx.scale(size/6,size/6)
  ctx.lineWidth = .68
  for(let i = 0;i<count;i++) {
    ctx.beginPath()
    ctx.moveTo(0,0)
    for (const [a,b] of [[5,0],[5,4],[2,4],[2,2],[3,2],[3,3],[4,3],[4,1],[1,1],[1,5],[6,5],[6,0]]) ctx.lineTo(a,b)
    ctx.stroke()
    ctx.translate(6,0)
  }
  ctx.restore()
}
function ring(ctx: Ink, x: number, y: number, radius: number, width: number) {
  ctx.lineWidth = width
  ctx.beginPath(); ctx.arc(x,y,radius,0,Math.PI*2); ctx.stroke()
}
function star(ctx: Ink, x: number,y: number,r: number) {
  ctx.save()
  ctx.translate(x,y)
  for(let i=0;i<8;i++){
    ctx.rotate(Math.PI/4)
    ctx.beginPath()
    ctx.moveTo(0,-r)
    ctx.lineTo(r*.125,-r*.26)
    ctx.lineTo(0,0)
    ctx.lineTo(-r*.125,-r*.26)
    ctx.fill()
  }
  ctx.restore()
}

export function ornament() {
  // Left half of the atlas is a wool hanging, right half a band of fired slip.
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1024
  const c = canvas.getContext('2d')!
  const gold = '#e6ae54'
  c.fillStyle = '#8a1c16'; c.fillRect(0,0,512,1024)
  c.fillStyle = c.strokeStyle = gold
  for(const side of [0,1]) {
    c.save()
    if (side) { c.translate(512,0); c.scale(-1,1) }
    c.fillRect(13,0,5,1024); c.fillRect(56,0,2,1024)
    c.rotate(Math.PI*.5)
    key(c,0,-49,35,30)
    c.restore()
  }
  key(c,64,96,8,48)
  key(c,64,782,8,48)
  for (const y of [74,157,760,843]) c.fillRect(64,y,384,6)
  for (const r of [177,163,159]) ring(c,256,450,r,r===177?6:3)
  for (const y of [218,695]) star(c,256,y,36)
  c.save(); c.translate(106,285); c.scale(4.69,5.02)
  c.fill(new Path2D('M2 5Q6 23 24 17L32 12 40 17Q58 23 62 5Q66 28 43 25L39 43 36 51H28L25 43 21 25Q-2 28 2 5'))
  c.strokeStyle = '#8a1c16'; c.lineWidth=2.4
  c.stroke(new Path2D('M25 19L32 28 39 19M22 26L28 30 30 41M42 26L36 30 34 41M27 46H29M35 46H37'))
  c.strokeStyle = gold; c.lineWidth=1.25
  c.stroke(new Path2D('M18 29L24 34M46 29L40 34'))
  ring(c,32,53,4,1.3)
  c.restore()
  c.fillStyle = '#bd6434'; c.fillRect(512,0,512,1024)
  const black = '#231c17'
  c.fillStyle = c.strokeStyle = black
  for(const [y,h] of [[0,81],[87,9],[110,80],[191,5],[210,17],[329,7],[352,141],[505,6],
    [693,16],[746,12],[777,40],[823,13],[951,73]]) c.fillRect(512,y,512,h)
  c.fillStyle = c.strokeStyle = '#d5914a'
  key(c,512,131,12,512/12)
  for(let x = 544;x < 1024;x+=64) {
    c.save();c.translate(x,423);c.scale(1,1.63)
    star(c,0,0,26);ring(c,0,0,30,2.3)
    c.restore()
  }
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  return map
}
