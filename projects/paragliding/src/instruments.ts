// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import chartUrl from '../assets/chart.webp?url';
import {courses,Flight,meadowCentre,runs,sites,type End} from './flight';
import {clamp,radians,type Ground} from './relief';

export function element<E extends HTMLElement=HTMLElement>(id:string){return document.getElementById(id) as E}
export function label(id:string,value:string){
  const field=element(id);
  if(field.textContent!==value)field.textContent=value;
}
let message=0;
export function notify(text:string) {
  label('toast',text);
  element('toast').hidden=false;
  clearTimeout(message);
  message=window.setTimeout(()=>element('toast').hidden=true,1900);
}
const elapsed=(t:number)=>{
  const seconds=Math.floor(t+1e-7);
  return [Math.floor(seconds/60),seconds%60].map(v=>String(v).padStart(2,'0')).join(':');
};
const number=new Intl.NumberFormat('en-US',{maximumFractionDigits:0});
const meters=(v:number)=>number.format(v)+' m';
const finish:Record<End,[string,string]>={
  landed:['착륙 성공','날개를 수평으로 유지하며 부드럽게 내려왔습니다.'],
  hard:['거친 착륙','완만한 들판을 찾아 날개를 수평으로 펴고, 땅에 가까워지면 짧게 제동해 보세요.'],
  trees:['숲에 닿았습니다','나무 위로 충분히 높이 지나가세요. 착륙 연습은 인터라켄 들판에서 할 수 있습니다.'],
  roof:['건물에 닿았습니다','마을을 벗어나 평평하고 넓은 들판 쪽으로 접근해 보세요.'],
  vessel:['배에 닿았습니다','낮게 날 때는 배의 진행 방향을 살피고 항로에서 벗어나 보세요.'],
  lake:['호수에 착수했습니다','실제 비행에서는 물에 빠지면 줄에 얽힐 위험이 있습니다.'],
  boundary:['비행 구역 끝에 도착했습니다','지도에서 다른 출발 지점을 골라 능선 안쪽으로 비행해 보세요.'],
};

export function logFlight(f:Flight){
  if(!f.end)return;
  const [title,advice]=finish[f.end];
  const {x,z}=f.contact??f;
  const range=Math.hypot(x-meadowCentre.x,z-meadowCentre.z);
  label('endTitle',title);
  label('advice',f.end==='landed'&&range<200?'인터라켄 착륙장 중심에서 '+meters(range)+' 떨어진 곳에 착륙했습니다.':
    advice);
  label('finalTime',elapsed(f.elapsed));
  label('finalDist',f.distance>1000?(f.distance/1000).toFixed(2)+' km':meters(f.distance));
  label('finalGain',meters(f.gain));
}

const compass=['N','NE','E','SE','S','SW','W','NW'];
function tape(ctx:CanvasRenderingContext2D,heading:number){
  const degrees=heading/radians;
  label('bearing',String((Math.round(degrees)%360+360)%360).padStart(3,'0')+'°');
  const width=ctx.canvas.width,mid=width/2;
  ctx.clearRect(0,0,width,72);
  ctx.textAlign='center';
  ctx.fillStyle='#fff';
  for(let j=-13;j<=13;j++){
    const d=Math.round(degrees/5)*5+j*5, x=mid+(d-degrees)*width/120;
    ctx.globalAlpha=clamp((mid-Math.abs(x-mid))/(width*.13));
    const major=d%15===0;
    const height=major?23:12;
    ctx.fillRect(x-1.3,70-height,major?3:2,height);
    if(!major)continue;
    const a=(d%360+360)%360;
    ctx.font=a%45?'500 23px Arial':'700 29px Arial';
    ctx.fillText(a%45?String(a):compass[a/45],x,35);
  }
  ctx.globalAlpha=1;
}

type Point={x:number;z:number};
function chart(ctx:CanvasRenderingContext2D,image:HTMLImageElement,f:Flight,trail:Point[],big=false){
  const size=ctx.canvas.width;
  let cx=f.x,cz=f.z,span=clamp((f.y-580)*2.87+2300,1950,6750);
  if(big){
    let east=7700,west=-7100,north=-13400,south=2300;
    for(const p of [...trail,f]){
      east=Math.max(east,p.x);west=Math.min(west,p.x);
      south=Math.max(south,p.z);north=Math.min(north,p.z);
    }
    span=Math.max(east-west,south-north)*1.23;
    const limit=25000-span*.5;
    cx=clamp((east+west)*.5,-limit,limit);
    cz=clamp((north+south)*.5,-limit,limit);
  }
  const x=(p:Point)=>size*(.5+(p.x-cx)/span),y=(p:Point)=>size*(.5+(p.z-cz)/span);
  const src=image.width/50000;
  ctx.drawImage(image,(25000+cx-span*.5)*src,(25000+cz-span*.5)*src,span*src,span*src,0,0,size,size);
  ctx.save();
  ctx.fillStyle=big?'#0c233230':'#0c23324a';
  ctx.fillRect(0,0,size,size);
  ctx.lineWidth=2;
  ctx.strokeStyle='#ffffff63';
  if(!big){
    for(const radius of [135,192]){
      ctx.beginPath();ctx.arc(size/2,size/2,radius,0,2*Math.PI);ctx.stroke();
    }
    for(let j=0;j<24;j++){
      const v=j*Math.PI/12;
      ctx.beginPath();
      ctx.moveTo(196+Math.sin(v)*191,196+Math.cos(v)*191);
      const r=j%3?185:176;
      ctx.lineTo(196+Math.sin(v)*r,196+Math.cos(v)*r);ctx.stroke();
    }
  }
  ctx.beginPath();
  ctx.arc(x(meadowCentre),y(meadowCentre),big?11:15,0,Math.PI*2);
  ctx.fillStyle='#f96038';ctx.fill();ctx.lineWidth=5;ctx.strokeStyle='#fff';ctx.stroke();
  ctx.beginPath();ctx.arc(x(meadowCentre),y(meadowCentre),3,0,Math.PI*2);ctx.fillStyle='#fff';ctx.fill();
  ctx.beginPath();
  for(const p of trail)ctx.lineTo(x(p),y(p));
  ctx.lineTo(x(f),y(f));
  ctx.lineWidth=big?7:8;ctx.strokeStyle='#002533b0';ctx.stroke();
  ctx.lineWidth=big?3:4;ctx.strokeStyle='#fff8e0';ctx.stroke();
  ctx.translate(x(f),y(f));ctx.rotate(f.heading);
  if(!big){
    const cone=ctx.createRadialGradient(0,0,10,0,0,175);
    cone.addColorStop(0,'#fffaca93');cone.addColorStop(1,'#fffaca00');
    ctx.fillStyle=cone;ctx.beginPath();ctx.moveTo(0,0);
    ctx.arc(0,0,176,-2.26,-.88);ctx.fill();
  }
  ctx.scale(big?.66:1,big?.66:1);
  ctx.beginPath();ctx.moveTo(0,-36);ctx.lineTo(25,25);ctx.lineTo(0,11);ctx.lineTo(-25,25);ctx.closePath();
  ctx.lineJoin='round';ctx.strokeStyle='#1c3145';ctx.lineWidth=7;ctx.stroke();ctx.fillStyle='#ffdb77';ctx.fill();
  ctx.restore();
  return {x:(p:Point)=>x(p)*100/size+'%',y:(p:Point)=>y(p)*100/size+'%'};
}

export async function instruments(ground:Ground,select:(i:number,run:boolean)=>void) {
  const image=new Image();
  image.src=chartUrl;
  await image.decode();
  const canvas=(id:string)=>element<HTMLCanvasElement>(id).getContext('2d')!;
  const mini=canvas('mini'),wide=canvas('wideMap'),dial=canvas('tape');
  let run=false;
  const starts=[...sites,Flight.besideFerry(ground)];
  const buttons=courses.map((site,i)=>{
    const button=document.createElement('button');
    button.innerHTML='<b>'+(i+1)+'</b>';
    const pin=button.cloneNode(true) as HTMLButtonElement;
    pin.setAttribute('aria-label',(i+1)+' · '+site.name+' · '+site.region);
    element('mapPins').append(pin);
    const name=document.createElement('span'),description=document.createElement('small'),elev=document.createElement('em');
    name.textContent=site.name;description.textContent=site.region;name.append(description);
    button.append(name,elev);
    button.onclick=pin.onclick=()=>select(i,run);
    element('places').append(button);
    return {button,pin,elev};
  });
  let current:Flight|undefined,sampled=-1,drawn=-1,mapped=-1;
  // Space the same 120° arc across the available width without stretching text.
  new ResizeObserver(([{contentRect:{width,height}}])=>{
    if(!width||!height)return;
    dial.canvas.width=Math.round(dial.canvas.height*width/height);
    if(current)tape(dial,current.heading);
  }).observe(dial.canvas);
  const trail:Point[]=[];
  function atlas(f:Flight,foot=f.fromGround){
    run=foot;
    for(const btn of document.querySelectorAll<HTMLButtonElement>('#starts button')){
      btn.setAttribute('aria-pressed',String(run===(btn.dataset.run==='1')));
      btn.onclick=()=>atlas(f,btn.dataset.run==='1');
    }
    const {x,y}=chart(wide,image,f,trail,true);
    buttons.forEach(({button,pin,elev},i)=>{
      const site=run&&runs[i]?runs[i]:starts[i];
      elev.textContent=meters(ground.height(site.x,site.z)+('clearance' in site?site.clearance:.878));
      pin.style.left=x(site);pin.style.top=y(site);
      pin.classList.toggle('active',i===f.course);
      button.classList.toggle('active',i===f.course);
      button.setAttribute('aria-current',String(i===f.course));
    });
  }
  function update(f:Flight,playing:boolean,force=false){
    if(current!==f){
      current=f;sampled=drawn=mapped=-1;
      trail.length=0;
      label('locationName',courses[f.course].name);
    }
    if(f.time-sampled>.45){
      trail.push({x:f.x,z:f.z});sampled=f.time;
      if(trail.length>16000)trail.splice(0,1000);
    }
    if(f.time-mapped>.112||force){chart(mini,image,f,trail);mapped=f.time}
    if(f.time-drawn<.041&&!force)return;
    drawn=f.time;
    tape(dial,f.heading);
    label('alt',number.format(f.y));
    label('agl','지상 '+meters(f.clearance));
    label('speedValue',String(Math.round(f.groundspeed*3.6)));
    label('climb',(f.vario>=.05?'+':f.vario<=-.05?'−':'')+Math.abs(f.vario).toFixed(1));
    element('variometer').classList.toggle('rising',f.vario>=.05);
    label('duration',elapsed(f.elapsed));
    label('windSpeed',Math.hypot(f.windX,f.windZ).toFixed(1));
    element('windHeading').style.transform='rotate('+Math.atan2(f.windX,-f.windZ)+'rad)';
    const msg=!playing||f.time-f.launchedAt<6?'':Math.max(Math.abs(f.x),Math.abs(f.z))>17600?'비행 구역 끝 · 안쪽으로 선회':
      f.clearance<38?'지상 '+meters(f.clearance):'';
    element('alert').hidden=!msg;
    label('alert',msg);
  }
  return {atlas,update};
}
