// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import type {BufferGeometry} from 'three'
import {asset} from './skyline/files'

export async function exposed(g:BufferGeometry,file:string){
  const r=await fetch(asset('light/'+file+'.bin'))
  if(!r.ok||!r.body)throw Error(file+' · '+r.status)
  const stream=r.body.pipeThrough(new DecompressionStream('deflate'))
  const bytes=new Uint8Array(await new Response(stream).arrayBuffer())
  const target=g.attributes.access
  if(bytes.length!==target.count)throw Error('조명 자료를 다시 계산해 주세요. '+file)
  target.array.set(bytes)
  target.needsUpdate=true
}
