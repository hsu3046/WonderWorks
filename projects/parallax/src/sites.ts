// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {Matrix4,Quaternion,Vector3 as V} from 'three';
import {attitude,begin,end,rad,sun,type Sky} from './solar.ts';
import {positionOn,vertical,type Terrain} from './terrain.ts';
import type {Contact} from './objects.ts';

export type Site={
  name:string,body:number,lat:number,lon:number,course:number,
  height:number,dip:number,source:string,query:string,
  entry?:[latitude:number,longitude:number,heading:number]
};
// Courses are degrees east of north. Heights are kilometres above the DEM.
// Four launch states over the Earth ellipsoid. Their ground tracks pass
// each site on a neutral stick. They never constrain subsequent steering.
export const entryHeight=155;
export const sites:Site[]=[
  {name:'에베레스트',body:399,lat:27.953,lon:86.79,course:64,height:.88,dip:4,source:'SRTM · 1″',query:'everest 히말라야',entry:[26.107300,82.742874,62.101335]},
  {name:'설악산',body:399,lat:38.1,lon:128.415,course:92,height:.33,dip:5,source:'SRTM · 1″',query:'seoraksan 한국',entry:[38.124502,123.175608,88.721299]},
  {name:'한라산',body:399,lat:33.349,lon:126.517,course:49,height:.15,dip:9,source:'SRTM · 1″',query:'제주 jeju hallasan 한국',entry:[30.575634,122.902897,47.061994]},
  {name:'그랜드캐니언',body:399,lat:36.172,lon:-112.27,course:185,height:.21,dip:6,source:'3DEP · 1″',query:'grand canyon 콜로라도',entry:[40.277191,-111.801019,185.295621]},
  {name:'코페르니쿠스 충돌구',body:301,lat:9.78,lon:-20.48,course:121,height:.135,dip:4,source:'SLDEM2015 · 512 px/°',query:'copernicus 달 크레이터'},
  {name:'코프라테스 협곡',body:4,lat:-12.7,lon:-65.3,course:290,height:.5,dip:7,source:'MOLA · 128 px/°',query:'coprates chasma 마리네리스'},
  {name:'올림푸스산',body:4,lat:18.58,lon:-133.42,course:284,height:.5,dip:7,source:'MOLA · 128 px/°',query:'olympus mons 화산'},
  {name:'예제로 충돌구',body:4,lat:18.444,lon:77.45,course:286,height:.105,dip:8,source:'MRO CTX · 20 m',query:'jezero 퍼서비어런스 화성 착륙지'},
  {name:'서귀포 해안',body:399,lat:33.240,lon:126.574,course:109,height:.124,dip:13,source:'SRTM · 모의 시가지',query:'제주 바다 숲 도시 seogwipo coast'}
];

export function siteStart(site:Site,c:Contact,now:number,sky:Sky,terrain:Terrain,entry=false){
  const b=c.body!,up=vertical(site.lat,site.lon);
  const east=new V(0,1,0).cross(up).normalize();
  const forward=up.clone().cross(east).applyAxisAngle(up,-site.course*rad);
  // A deliberate preset, with a labelled observation-time change. Regular
  // flight/approach never changes the position of the Sun for a better shot.
  const day=86400000*360/Math.abs(b.spin);
  let ms=now,best=Infinity;
  for(let i=-96;i<=96;i++){
    const t=Math.round(now+day*i/96);
    if(t<begin||t>end)continue;
    const light=sky.pos(sun,t).sub(sky.pos(b,t)).normalize().applyQuaternion(attitude(b,t).invert());
    const score=Math.abs(light.dot(up)-.48)+.22*Math.abs(light.dot(forward)+.18)+.00015*Math.abs(i);
    if(score<best){ms=t;best=score}
  }
  const q=attitude(b,ms);
  if(entry&&site.entry){
    const [latitude,longitude,heading]=site.entry;
    up.copy(vertical(latitude,longitude));
    east.set(0,1,0).cross(up).normalize();
    forward.crossVectors(up,east).applyAxisAngle(up,-heading*rad);
  }
  const ground=terrain.elevation(b,site.lon,site.lat);
  const at=positionOn(b,up,entry&&site.entry?entryHeight:ground+site.height).applyQuaternion(q).add(sky.pos(b,ms));
  const line=forward.addScaledVector(up,-Math.tan((entry&&site.entry?19:site.dip)*rad));
  const rot=q.multiply(new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(new V(),line,up)));
  return {ms,at,rot};
}
