// SPDX-License-Identifier: GPL-3.0-only © 2026 AIB Inc.
const shots = palaceChapters
function element<T extends HTMLElement>(id: string): T {
  const target = document.getElementById(id)
  if (!target) throw new Error('Missing element ' + id)
  return target as T
}
const video = element<HTMLVideoElement>('film')
const dialog = element<HTMLDialogElement>('zoom')
const errorText = element('error')
const pad = (i: number) => String(i).padStart(2,'0')
const rows = shots.map(([t, label], i) => {
  const b = document.createElement('button')
  const thumb = document.createElement('img')
  thumb.src = 'plates/' + pad(i+1) + '.jpg'
  thumb.alt = ''
  const time = document.createElement('time')
  time.textContent = '00∶' + pad(t)
  time.dateTime = 'PT'+t+'S'
  const title = document.createElement('b')
  title.textContent = label
  b.append(thumb, time, title)
  b.onclick = () => {
    if (video.error) {errorText.hidden = false; return}
    video.currentTime = t+.042
    show(i)
    video.play().catch(report)
    if(video.getBoundingClientRect().top<0) video.scrollIntoView({block:'start'})
  }
  element('chapters').append(b)
  return b
})
function report(e: unknown) {
  if (e instanceof DOMException && e.name === 'AbortError') return
  errorText.hidden = false
}
let active = -1
function show(i: number) {
  if (i===active) return
  active=i
  const [, label, place, description, image, title, href] = shots[i]
  rows.forEach((row, index) => row.setAttribute('aria-current',String(i===index)))
  element('count').textContent=pad(i+1)+' / 10  ·  '+label
  element('place').textContent=place
  element('description').textContent=description
  const ref=element<HTMLImageElement>('source')
  ref.decoding='async'
  ref.src='plates/small/'+image.split('.')[0]+'.jpg'
  ref.alt=title
  const source=element<HTMLAnchorElement>('origin')
  source.href=href
  source.textContent=title
}
const update=()=>show(shots.reduce((prev,s,i)=>video.currentTime>=s[0]?i:prev,0))
video.addEventListener('timeupdate', update)
video.addEventListener('seeked', update)
video.addEventListener('error', report)
if (video.error) errorText.hidden=false
update()
let wasPlaying=false
element('plate').onclick=()=>{
  wasPlaying=!video.paused
  video.pause()
  element('zoom-label').textContent=shots[active][5]
  const detail=element<HTMLImageElement>('detail')
  detail.src='plates/'+shots[active][4]
  detail.alt=shots[active][5]
  dialog.showModal()
}
element('close').onclick=()=>dialog.close()
dialog.addEventListener('close',()=>{
  element('detail').removeAttribute('src')
  if(wasPlaying) video.play().catch(report)
})
