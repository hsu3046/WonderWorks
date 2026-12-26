// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {unzlibSync} from 'three/addons/libs/fflate.module.js'

// In a single-file build each payload is inert text, not part of the JS module.
// Dropping a consumed element also frees the browser's base64 copy.
const payload=(path:string)=>document.getElementById('skyline-file-'+path)
const cached=new Map<string,string>()
const types:Record<string,string>={png:'image/png',webp:'image/webp',mp4:'video/mp4',jpg:'image/jpeg'}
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

// A failed GLB parse must leave the embedded bytes available for retry.
// The native path can decompress in parallel with assembly of another model.
export async function binary<T>(path:string,consume:(data:ArrayBuffer)=>T|Promise<T>,signal?:AbortSignal){
  const el=payload(path)
  if(!el){
    const response=await fetch('./'+path,{signal})
    if(!response.ok)throw Error(path+' · '+response.status)
    return consume(await response.arrayBuffer())
  }
  const bytes=decode(el),size=Number(el.dataset.size)
  let data:ArrayBuffer
  if(typeof DecompressionStream!=='undefined'){
    const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'))
    data=await new Response(stream).arrayBuffer()
  }else{
    const out=new Uint8Array(size)
    if(unzlibSync(bytes,{out}).byteLength!==size)throw Error(path+' · 압축 해제 실패')
    data=out.buffer
  }
  signal?.throwIfAborted()
  if(data.byteLength!==size)throw Error(path+' · 파일 크기 오류')
  const result=await consume(data)
  el.remove()
  return result
}
