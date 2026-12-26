// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Shared finish schedule. Texture maps are stored at their original 1K resolution.
import {RepeatWrapping,TextureLoader,type Texture} from 'three'
import {asset} from './files'
import sources from '../tools/surfaces.json'

type Name='concrete'|'granite'|'alloy'|'blocks'|'pavers'
export type Surfaces=Record<string,Texture>
export async function surfaces():Promise<Surfaces>{
  const loader=new TextureLoader()
  const paths=Object.keys(sources)
  const maps=await Promise.allSettled(paths.map(path=>loader.loadAsync(asset('surfaces/'+path))))
  const failed=maps.find(r=>r.status==='rejected')
  const tiles:Surfaces={}
  for(const [i,t] of maps.entries()){
    if(t.status!=='fulfilled')continue
    if(failed){t.value.dispose();continue}
    t.value.wrapS=t.value.wrapT=RepeatWrapping
    t.value.name=paths[i]
    tiles[paths[i]]=t.value
  }
  if(failed)throw failed.reason
  return tiles
}

export interface Finish {
  metal:number
  rough:number
  map?:Name
  metres:number
  bump:number
}
const finish=(metal:number,rough:number,map?:Name,metres=1,bump=0):Finish=>({metal,rough,map,metres,bump})
const register:Record<string,Finish>={}
function specify(keys:string,spec:Finish){
  for(const key of keys.split(' '))register[key]=spec
}
// Perceptual roughness. The channel of the scan supplies local variation.
specify('silver',finish(.89,.245,'alloy',2.4,.23))
specify('pale trim',finish(.81,.285,'alloy',2.4,.28))
specify('steel pewter spandrel',finish(.84,.34,'alloy',2.4,.34))
specify('bronze',finish(.79,.31,'alloy',1.3,.32))
specify('gilt gold',finish(.96,.184,'alloy',1.72,.16))
specify('iron ironDark',finish(.46,.52,'alloy',1.8,.49))
specify('orange red antenna porcelain',finish(.18,.346,'alloy',2.6,.13))
specify('stone',finish(.01,.71,'concrete',4,.55))
specify('blown',finish(0,.97,'concrete',2.1,.564))
specify('khufu core outcrop recess',finish(.002,.929,'concrete',2.85,1.38))
specify('limestone travertine',finish(.03,.63,'blocks',3,.44))
specify('sandstone ashlar',finish(0,.81,'blocks',3.96,1.41))
specify('granite kerb',finish(.026,.49,'granite',2.3,.57))
specify('basalt bedrock',finish(.025,.415,'granite',2.3,.68))
specify('marble',finish(.023,.61,'granite',3.71,.24))
specify('paving',finish(.01,.545,'pavers',3.11,.63))
specify('soil bark',finish(0,.946,'concrete',1.58,1.48))
specify('copper',finish(.27,.565,'alloy',2,.47))
specify('leaf leafSun',finish(0,.48))
specify('pool',finish(.11,.083))
specify('enamel dial',finish(.18,.24))
specify('clockHand',finish(.62,.368))
const fallback=finish(0,.66)
const vision=finish(.37,.134)
export const glazed=(type:number)=>[1,2,6,16,21].includes(type)
export const schedule=(key:string,type:number)=>register[key]??(glazed(type)?vision:fallback)
export const family=(v:Finish)=>!v.map?0:v.map==='concrete'?1:v.map==='granite'?2:v.map==='alloy'?3:v.map==='blocks'?4:5

