// SPDX-License-Identifier: GPL-3.0-only


// A single transparent layer, composited behind the WebGL surface. Pan and
// zoom reuse the layer. Resize and chair decode are the only painting work.
export const daylight = document.createElement('canvas')
const portrait = document.querySelector<HTMLCanvasElement>('#face')!
daylight.id = 'daylight'
daylight.setAttribute('aria-hidden','true')
portrait.before(daylight)
const chair = document.querySelector<HTMLImageElement>('#cafe-chair')!
chair.addEventListener('load', paint, {once:true})
new ResizeObserver(paint).observe(portrait)
paint()

function paint() {
  const w = portrait.clientWidth, h = portrait.clientHeight
  if (!w || !h) return
  const scale = Math.min(1, 1600 / w, 1200 / h)
  daylight.width = Math.round(w * scale)
  daylight.height = Math.round(h * scale)
  const ctx = daylight.getContext('2d')!
  ctx.scale(scale,scale)

  // A tall window fills the left of the room. Two broad overlapping
  // pools soften the transition from skylight to warmer light off the wood.
  function spill(x: number, y: number, rx: number, ry: number, colour: string, opacity: number) {
    ctx.save()
    ctx.translate(x,y)
    ctx.scale(rx,ry)
    const glow = ctx.createRadialGradient(0,0,0,0,0,1)
    for (const t of [0,.15,.32,.5,.68,.85,1]) {
      const fade = 1 - t*t*(3 - 2*t)
      glow.addColorStop(t, 'rgba('+colour+','+opacity*fade+')')
    }
    ctx.fillStyle = glow
    ctx.fillRect(-1,-1,2,2)
    ctx.restore()
  }
  // On a portrait crop the window sits partly outside the visible frame.
  const left = w*.5 - Math.max(w,.75*h)*.41
  spill(left, h*.28, w*.62, h*.91, '255,245,221', .235)
  spill(left+w*.115, h*.64, w*.53, h*.64, '255,222,168', .135)

  if (!chair.naturalWidth) return
  const width = Math.min(1.04*h,1.83*w)
  // In portrait orientation the shoulders reach the screen edges higher.
  const top = h * (.575 + .16 * Math.min(1, Math.max(0, (w/h - .47) / .61)))
  ctx.filter = 'blur(' + Math.max(1, h*scale*.0028) + 'px) saturate(.68) brightness(.83)'
  ctx.drawImage(chair,(w-width)/2,top,width,Math.max(width*chair.height/chair.width,h-top+10))
}
