// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.

// In a single-file build each payload is inert text, not part of the JS module.
// Dropping a consumed element also frees the browser's base64 copy.
const payload=(path:string)=>document.getElementById('pisa-file-'+path)
const cached=new Map<string,string>()
const types:Record<string,string>={wav:"audio/wav",mp3:"audio/mpeg",png:"image/png",webp:"image/webp",mp4:"video/mp4",jpg:"image/jpeg"}
function decode(el:HTMLElement):Uint8Array<ArrayBuffer>{
  const text=el.textContent!
  const Bytes=Uint8Array as Uint8ArrayConstructor&{fromBase64?:(s:string)=>Uint8Array<ArrayBuffer>}
  if(Bytes.fromBase64)return Bytes.fromBase64(text)
  const raw=atob(text),bytes=new Uint8Array(raw.length)
  for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i)
  return bytes
}
export function asset(path:string){
  const known=cached.get(path)
  if(known)return known
  const el=payload(path)
  if(!el)return './'+path
  const type=types[path.split('.').at(-1)!]??'application/octet-stream'
  const url=URL.createObjectURL(new Blob([decode(el)],{type}))
  cached.set(path,url)
  el.remove()
  return url
}
