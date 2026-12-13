// SPDX-License-Identifier: GPL-3.0-only
import { ease } from './time.ts'
export const captions: [number, number, string, string][] = [
  [2.47, 7.43, '눈이 소복소복, 온 마을이 잠들었어요.', 'Snow fell softly, the village slept tight.'],
  [7.46, 12.91, '그날 밤 지붕 위에서, 타닥, 타닥, 타닥!', 'And tap, tap, tap on the roof that night!'],
  [13.05, 18.04, '지붕을 넘어, 둥근 달을 가로질러,', 'Over the rooftops, across the moon,'],
  [18.09, 23.55, '딸랑딸랑 종을 울리며 산타가 날아왔어요.', 'Santa flew by with a jingling tune.'],
  [23.68, 28.53, '선물을 손에 든 산타가 내려왔어요.', 'Down came Santa, a gift in his hand.'],
  [28.58, 34.08, '“쉿, 아기 고양아. 꿈나라로 가렴.”', '“Hush, little kitten, off to dreamland.”'],
  [34.22, 39.36, '트리 꼭대기 작은 별 하나가 환히 빛났어요.', 'One little star on the tree shone bright.'],
  [
    39.42,
    44.99,
    '“모두 메리 크리스마스! 그리고 좋은 꿈 꾸렴!”',
    '“Merry Christmas to all, and to all a good night!”',
  ],
]
export function caption(g: CanvasRenderingContext2D, t: number, english = true, controls = false) {
  const { width: w, height: h } = g.canvas
  const cue = captions.find(([a, b]) => a < t && t < b)
  if (!cue) return
  const message = cue[english ? 3 : 2]
  const size = Math.max(15 * devicePixelRatio, Math.min(h * 0.044, w * 0.044))
  const y = w / h < 0.96 ? h * 0.81 : h * (controls ? 0.835 : 0.917)
  const shade = g.createLinearGradient(0, y - size * 3.7, 0, y + size * 2.4)
  shade.addColorStop(0, '#08122200')
  shade.addColorStop(0.64, '#081222ba')
  shade.addColorStop(1, '#081222cc')
  g.save()
  g.globalAlpha = ease(0, 0.31, t - cue[0]) * ease(0, 0.27, cue[1] - t)
  g.fillStyle = shade
  g.fillRect(0, y - size * 3.7, w, h)
  g.font =
    '500 ' +
    size +
    'px ' +
    (english ? 'Baskerville, Georgia, serif' : 'AppleMyungjo, "Nanum Myeongjo", Batang, serif')
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.shadowColor = '#000e1a'
  g.shadowBlur = 6
  g.shadowOffsetY = 2
  g.fillStyle = '#fff6df'
  if (g.measureText(message).width < w * 0.9) g.fillText(message, w / 2, y)
  else {
    const words = message.split(' ')
    let split = 1
    for (let j = 1; j < words.length; j++) {
      if (
        Math.abs(words.slice(0, j).join(' ').length - message.length / 2) <
        Math.abs(words.slice(0, split).join(' ').length - message.length / 2)
      )
        split = j
    }
    g.fillText(words.slice(0, split).join(' '), w / 2, y - size * 0.7, w * 0.94)
    g.fillText(words.slice(split).join(' '), w / 2, y + size * 0.7, w * 0.94)
  }
  g.restore()
}
