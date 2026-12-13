// A fixed clock for the same book rendered to a video or inspected at a crease.
import { caption } from './story.ts'
import { wav } from './music.ts'
export function film(paint: (t: number) => void, canvas: HTMLCanvasElement) {
  const output = document.createElement('canvas')
  const g = output.getContext('2d', { alpha: false })!
  return {
    frame(t: number) {
      if (output.width !== canvas.width || output.height !== canvas.height) {
        output.width = canvas.width
        output.height = canvas.height
      }
      paint(t)
      g.drawImage(canvas, 0, 0)
      caption(g, t)
      return output.toDataURL('image/jpeg', 0.956).split(',')[1]
    },
    async audio() {
      const bytes = await wav()
      let raw = ''
      for (let i = 0; i < bytes.length; i += 32768)
        raw += String.fromCharCode(...bytes.subarray(i, i + 32768))
      return btoa(raw)
    },
  }
}
