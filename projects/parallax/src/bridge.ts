// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {Vector3 as V,type PerspectiveCamera} from 'three';
import {speedControls} from './speed-controls';
import {approachGear,type Pilot} from './pilot';
import {distance,altitudeKm,describe,isWorld,type Contact} from './objects';
import {normal} from './planet-nav';
import {planetColors,radar} from './radar';
import {velocityReading} from './throttle';
import {entryHeight,sites,type Site} from './sites';
import {altimeter} from './altimeter';
import {cloudTop} from './terrain';

const get=(id:string)=>document.getElementById(id)!;
const button=(id:string)=>get(id) as HTMLButtonElement;
function write(id:string,text:string){
  const el=get(id);
  if(el.textContent!==text)el.textContent=text;
}

const physicalRange=(d:number)=>d>=1e8?(d/1e8).toFixed(3)+'억 km':
  d>=1e6?Math.round(d/10000).toLocaleString('en-US')+'만 km':distance(d);
export function bridge(pilot:Pilot,camera:PerspectiveCamera,enable:()=>void,home:()=>void,clearInput:()=>void,isFree:()=>boolean,notice:(message:string)=>void,launch:(site:Site,entry:boolean)=>void){
  const measure=altimeter(pilot);
  const traffic=pilot.traffic,screen=get('cockpit'),panel=get('hud');
  const directory=get('directory') as HTMLDialogElement,query=get('query') as HTMLInputElement;
  let expanded=false,clear=false,chart=true;
  const show=()=>{
    panel.hidden=!expanded||clear;screen.hidden=clear;button('show').hidden=!clear;
    screen.classList.toggle('expanded',expanded);
    get('mapBox').classList.toggle('off',!chart);
    button('chart').setAttribute('aria-pressed',String(chart));
    button('instruments').setAttribute('aria-pressed',String(expanded));
    if(clear)get('notice').hidden=true;
  };
  const classic=(on:boolean)=>{expanded=on;clear=false;show()};
  const toggle=()=>{clear=!clear;show()};
  const {gear,set:setSpeed}=speedControls(pilot);
  const choose=(c:Contact)=>{
    until=0;
    clearInput();enable();pilot.choose(c);classic(false);directory.close();
    if(document.activeElement instanceof HTMLButtonElement)document.activeElement.blur();
    const d=c.p.distanceTo(pilot.at);
    map.focus(c);
    // Keep a pilot's custom cruise setting across long interplanetary legs.
    if(c.flyby&&d>.045)setSpeed(.18);
    else if(d<100000||pilot.setting<=3200)gear(approachGear(d));
  };
  const map=radar(get('scope') as HTMLCanvasElement,traffic,choose);
  const currentPlanet=()=>!pilot.tracking?pilot.guide.hint?.body:undefined;
  const approach=()=>{
    if(!isFree())return;
    const c=currentPlanet()??(isWorld(pilot.focus)?pilot.focus:undefined);
    if(!c){if(!clear)notice('미니맵에서 행성을 먼저 선택하세요.');return}
    if(pilot.tracking&&pilot.cruise)return;
    choose(c);pilot.cruise=true;
  };
  button('planetHint').onclick=approach;
  button('approachAid').onclick=()=>{
    pilot.assist(!pilot.guide.enabled);
    button('approachAid').setAttribute('aria-pressed',String(pilot.guide.enabled));
    if(!clear)notice('행성 접근 보조 '+(pilot.guide.enabled?'켜짐':'꺼짐'));
  };
  const skim=button('skim');
  skim.onclick=()=>{
    const s=pilot.low.here;if(!isFree()||!s||traffic.passage.drill)return;
    if(pilot.low.hold){
      pilot.low.release();pilot.low.manual=true;
      if(!clear)notice('지형 추종 해제 · E 또는 ＋로 상승');
      return;
    }
    enable();clearInput();until=0;
    // Keep an intentional airspeed for a slow atmospheric approach.
    // Give the initial docking preset enough power to descend from orbit.
    if(s.b.id!==399||pilot.gear===0){
      if(s.clearance>10&&pilot.setting<Math.min(3200,s.clearance*.3))gear(2);
      else if(pilot.setting<.055)setSpeed(.22);
    }
    pilot.skim();
    map.focus(s.c);
    if(!clear)notice(pilot.low.gliding?'지구 진입 · 드래그로 진입각 조절':(cloudTop(s.b)?'구름 위 비행':'지형 추종')+' · Q / E로 높이 조절');
  };
  let tab=0;
  const fromSpace=-1;
  const listCopy=get('listHelp').textContent!;
  function siteList(rows:HTMLElement,q:string){
    const entry=tab===fromSpace;
    for(const site of sites){
      if(entry&&!site.entry)continue;
      const body=traffic.planets.find(c=>c.id===site.body)!;
      if(!(site.name+' '+body.name+' '+site.query).toLowerCase().includes(q))continue;
      const b=document.createElement('button'),info=document.createElement('span');
      const label=document.createElement('small'),r=document.createElement('b');
      info.textContent=site.name;label.textContent=body.name+' · '+site.source;
      info.append(label);r.textContent=entry?entryHeight+' km  ↘':Math.round(site.height*1000)+' m  ↗';
      b.append(info,r);b.onclick=()=>{
        directory.close();clearInput();classic(false);
        until=0;launch(site,entry);setSpeed(entry?3200:.22);map.focus(body);
      };
      rows.append(b);
    }
    if(!rows.children.length)rows.textContent='검색 결과가 없습니다.';
    rows.scrollTop=0;
  }
  const named=[4,433,101955,25143,216,4179].map(id=>traffic.rocks.find(c=>c.id===20000000+id)!);
  const groups=[traffic.nearby,traffic.planets,[...named,traffic.cluster,...traffic.fragments.slice(1),...traffic.rocks.filter(c=>!named.includes(c))],traffic.spacecraft,[traffic.planets[4],...traffic.moons]];
  function list(){
    const rows=get('results');rows.replaceChildren();
    const q=query.value.trim().toLowerCase();
    Array.from(get('tabs').children).forEach((b,i)=>b.setAttribute('aria-pressed',String(i===tab)));
    const entering=tab===fromSpace;
    button('fromSpace').setAttribute('aria-pressed',String(entering));
    const landscapes=tab===groups.length||entering;
    write('listHelp',entering?'현지 낮에 지구 상공에서 출발합니다. 방향을 유지하면 선택한 장소로 내려갑니다. 드래그로 경로를, ↑↓로 속도를 바꿀 수 있습니다.':landscapes?'장소를 누르면 관측 시각을 현지 낮으로 맞추고 표시된 지상고에서 바로 비행합니다.':listCopy);
    query.placeholder=landscapes?'장소나 천체로 검색':'이름 또는 번호로 검색';
    if(landscapes){siteList(rows,q);return}
    let items=groups[tab].filter(c=>!q || (c.name+' '+c.id+' '+describe(c)+' '+(c.body?.key??'')+' '+(c.aliases??'')).toLowerCase().includes(q));
    if(tab===3){
      const priority=(c:Contact)=>c.vehicle==='iss'?0:c.vehicle==='hst'?1:2;
      items.sort((a,b)=>priority(a)-priority(b)||a.p.distanceToSquared(pilot.at)-b.p.distanceToSquared(pilot.at));
    }
    if(!items.length)rows.textContent='검색 결과가 없습니다.';
    let start=0;
    function more(){
      const end=Math.min(start+50,items.length);
      for(;start<end;start++){
        const c=items[start],b=document.createElement('button');
        const info=document.createElement('span'),label=document.createElement('small'),r=document.createElement('b');
        info.textContent=c.name;label.textContent=describe(c)+(c.solution?' · '+c.solution:'')+(c.orbit&&c.id>0?'  '+c.id:'')+(named.includes(c)||c.vehicle||c.natural?.parent===4?' · NASA 3D':'');
        info.append(label);r.textContent=distance(c.p.distanceTo(pilot.at));
        b.append(info,r);b.onclick=()=>choose(c);rows.append(b);
      }
      if(start<items.length){
        const b=document.createElement('button');b.textContent='더 보기 ('+start+' / '+items.length+')';
        b.onclick=()=>{b.remove();more()};rows.append(b);
      }
    }
    more();rows.scrollTop=0;
  }
  for(const [i,name] of ['출발지','태양계','소행성','위성·잔해','자연위성','저공비행'].entries()){
    const b=document.createElement('button');b.textContent=name;
    b.onclick=()=>{tab=i;query.value='';list()};get('tabs').append(b);
  }
  query.oninput=list;
  button('dismiss').onclick=()=>directory.close();
  button('contacts').onclick=()=>{query.value='';list();directory.showModal()};
  button('sitePicker').onclick=()=>{tab=groups.length;button('contacts').click()};
  button('fromSpace').onclick=()=>{tab=tab===fromSpace?groups.length:fromSpace;query.value='';list()};
  button('hangar').onclick=()=>{directory.close();home()};
  get('insignia').innerHTML=document.querySelector('header .brand')!.innerHTML;
  button('scan').innerHTML=button('labels').innerHTML;
  button('scan').onclick=()=>{
    get('echoes').hidden=!get('echoes').hidden;
    button('scan').setAttribute('aria-pressed',String(!get('echoes').hidden));
  };
  button('clean').innerHTML=button('show').innerHTML;
  button('handbook').innerHTML=button('help').innerHTML;
  button('dismiss').innerHTML=button('close').innerHTML;
  button('instruments').onclick=()=>classic(true);
  button('chart').onclick=()=>{chart=!chart;show()};
  button('clean').onclick=toggle;
  button('handbook').onclick=()=>button('help').click();
  const track=(on:boolean)=>{
    enable();
    const nearby=currentPlanet();
    if(on&&nearby)pilot.focus=nearby;
    pilot.track(on);until=0;
  };
  button('acquire').onclick=()=>track(!pilot.tracking);
  button('bearing').onclick=()=>track(true);
  const stop=()=>{
    clearInput();pilot.brake();until=performance.now()+1300;report='이동 정지';
  };
  const moving=()=>pilot.cruise||pilot.speed>0;
  button('go').onclick=()=>{
    if(!isFree()){enable();return}
    if(moving())stop();
    else if(pilot.canDescend){enable();pilot.track(false);pilot.cruise=true}
    else{enable();pilot.cruise=true}
  };
  const echoes=Array.from({length:7},()=>{
    const marker=document.createElement('button');marker.className='marker';marker.hidden=true;
    get('echoes').append(marker);return marker;
  });
  const blockers=[...traffic.worlds,traffic.cluster];
  const ray=new V();
  function obstruction(c:Contact,eye:V,line:V,d:number){
    return blockers.find(b=>{
      if(b===c)return false;
      ray.subVectors(b.p,eye);
      return ray.lengthSq()<d*d&&ray.dot(line)>0&&ray.cross(line).lengthSq()<b.r*b.r*d*d;
    });
  }
  function scan(eye:V,x?:number,y?:number){
    const inv=camera.quaternion.clone().invert();
    const line=new V(),to=new V();
    const f=innerHeight*.5/Math.tan(camera.fov*Math.PI/360);
    const candidates:{c:Contact,x:number,y:number,d:number,score:number}[]=[];
    const picking=x!==undefined&&y!==undefined;
    for(const c of [...traffic.all,...traffic.passage.visible.filter(v=>v.opacity>.35)]){

      if(pilot.low.here?.c===c&&(pilot.low.hold||pilot.entry.incoming||pilot.low.here.clearance<80))continue;
      line.subVectors(c.p,eye);
      const d=line.length(),size=f*c.r/d;
      if(picking&&size<1||c.flyby&&!picking&&size<3)continue;
      if(!isWorld(c) && (c.kind==='rock'?d>8e7&&!c.fragment:d>6000))continue;
      if((c.local&&d>3)||(c.fragment&&d>30))continue;
      const pt=to.copy(line).applyQuaternion(inv);
      if(pt.z>=0)continue;
      const sx=innerWidth*.5-f*pt.x/pt.z,sy=innerHeight*.5+f*pt.y/pt.z;
      if(sx<0||sx>innerWidth||sy<0||sy>innerHeight)continue;
      const diff=Math.hypot(sx-(x??innerWidth*.5),sy-(y??innerHeight*.5));
      if(picking&&diff>Math.max(size*1.1,13))continue;
      if(!picking&&(sx>innerWidth*.71&&sy<innerHeight*.48 || sy<80 || sy>innerHeight*.76 || sx>innerWidth-130))continue;
      if(obstruction(c,eye,line,d))continue;
      candidates.push({c,x:sx,y:sy,d,score:picking?diff/Math.max(13,size):Math.log1p(d)+diff/100});
    }
    candidates.sort((a,b)=>a.score-b.score);
    if(picking){if(candidates.length)choose(candidates[0].c);return}
    const used:{x:number,y:number}[]=[];
    for(const marker of echoes)marker.hidden=true;
    for(const item of candidates){
      if(used.length>=echoes.length)break;
      if(used.some(u=>Math.abs(u.x-item.x)<165&&Math.abs(u.y-item.y)<40))continue;
      const marker=echoes[used.length];marker.hidden=false;
      marker.style.left=item.x+'px';marker.style.top=item.y+'px';
      marker.textContent=(item.c.flyby?'모의 ':'')+item.c.name.slice(0,16)+' · '+distance(item.d);
      marker.onclick=()=>choose(item.c);used.push(item);
    }
  }
  function proximity(eye:V,free:boolean){
    const guard=pilot.guard,cue=guard.alert,drill=traffic.passage.drill;
    const card=get('conjunction'),marker=get('threat');
    marker.hidden=true;
    card.hidden=!free||!!guard.impact||!(cue||guard.cleared||drill);
    if(card.hidden)return;
    const burn=guard.burn;
    const danger=cue?.critical&&!burn;
    card.classList.toggle('danger',!!danger);
    const passed=!!drill&&guard.passed;
    card.classList.toggle('clear',!cue&&(!!guard.cleared||passed));
    const rel=cue?.c??guard.cleared??drill!;
    const course=burn?.offset.clone().applyQuaternion(camera.quaternion.clone().invert());
    const turn=course?Math.abs(course.x)>=Math.abs(course.y)?(course.x<0?'왼쪽':'오른쪽'):(course.y<0?'아래':'위'):'';
    const title=drill?'회피 훈련':rel.flyby?'모의 접근':'근접 경보';
    write('warningLabel',title+'  /  '+(drill&&cue?'상대속도 '+velocityReading(cue.speed).join(' '):rel.name));
    write('closestApproach',burn?turn+'으로 회피 중':cue?danger?'충돌 위험':'근접 통과':passed?'패널 통과':guard.cleared?'회피 기동 완료':'패널 접근 훈련');
    const predicted=burn?burn.offset.length()+burn.forecast.gap:cue?.gap??0;
    const gap=cue?predicted<=0?'충돌 예상':'예상 간격 '+distance(predicted):'';
    const time=cue?Math.max(0,cue.time-(burn?.age??0)):0;
    write('missReading',cue?'최근접 '+time.toFixed(1)+'초 후  ·  '+gap:
      passed?'최소 간격 '+distance(Math.max(0,guard.drillGap)):guard.cleared?'항로 다시 확인 중':'A · D 옆으로 이동');
    if(cue){
      const dir=rel.p.clone().sub(eye).applyQuaternion(camera.quaternion.clone().invert());
      if(dir.z<0){
        const zoom=innerHeight*.5/Math.tan(camera.fov*Math.PI/360)/-dir.z;
        const x=innerWidth*.5+dir.x*zoom,y=innerHeight*.5-dir.y*zoom;
        if(x>0&&x<innerWidth&&y>0&&y<innerHeight){
          marker.hidden=false;marker.style.left=x+'px';marker.style.top=y+'px';
          const diameter=Math.min(innerHeight*.4,Math.max(38,2.28*rel.r*zoom+12));
          marker.style.width=marker.style.height=diameter+'px';
          marker.classList.toggle('danger',!!danger);
        }
      }
    }
  }
  let last=-Infinity,report='',until=0;
  function display(eye:V,free:boolean,paused:boolean,ms:number,automatic:Contact,currentSpeed:number,transit:boolean){
    const now=performance.now();
    if(free&&pilot.text){report=pilot.text==='근접 정지'?'도착 · 자동 정지':pilot.text;until=now+1800}
    else if(!free||pilot.cruise||pilot.speed>.00005)until=0;
    if(free&&pilot.text==='근접 정지'&&pilot.setting>.009&&!isWorld(pilot.focus)){
      gear(pilot.focus.r>2?1:0);
    }
    if(clear)return;
    const s=free?pilot.low.here:undefined;
    const drill=!!traffic.passage.drill;
    const low=!!s&&(pilot.low.hold||pilot.entry.incoming||s.clearance<80)&&!pilot.tracking;
    const hint=free&&!pilot.tracking&&!low?pilot.guide.hint:undefined;
    const c=free?low?s.c:hint?.body??pilot.focus:automatic;
    if(!expanded&&now-last<16)return;
    if(chart)map.draw(eye,camera,c,now,!free||pilot.tracking,hint?.body);
    if(expanded)return;
    last=now;
    const hull=pilot.hull;
    get('hullState').hidden=!free||(!hull.isolated&&hull.integrity===100&&hull.flux<=.71&&hull.shield>=20);
    if(!get('hullState').hidden)write('hullState',hull.flux>.71?'과열 · 1 감속 / X 정지':
      '선체 '+Math.ceil(hull.integrity)+'% · '+(hull.isolated?'비상 운항':hull.shield<20?'열 차폐 부족':'열 손상'));
    measure(now,free);
    proximity(eye,free);
    get('lowBar').hidden=!s||drill;skim.hidden=!s||drill;
    if(s){
      const following=pilot.low.hold;
      skim.setAttribute('aria-pressed',String(following));
      write('skimText',following?'추종 해제':cloudTop(s.b)?'구름 위 비행':'저공비행');
    }
    if(!get('echoes').hidden)scan(eye);
    const planet=free&&isWorld(c);
    const dir=c.p.clone().sub(eye),dist=dir.length();
    // The guidance decision preceded this frame's movement. Sample the same
    // final world positions for both the range and the ecliptic height.
    const height=dir.dot(normal);
    const blocked=planet?obstruction(c,eye,dir,dist):undefined;
    dir.applyQuaternion(camera.quaternion.clone().invert());
    const f=innerHeight*.5/Math.tan(camera.fov*Math.PI/360);
    const x=f*dir.x/-dir.z,y=f*dir.y/dir.z;
    const visible=dir.z<0&&Math.abs(x)<innerWidth*.46&&Math.abs(y)<innerHeight*.43;
    const angle=Math.atan2(-dir.y,dir.x);
    // Keep bearings within the clear part of the windshield on short phones.
    const narrow=innerWidth<=700&&innerHeight>innerWidth;
    const ay=narrow?Math.max(43,Math.min(innerWidth*.33,innerHeight*.5-Math.min(innerWidth*.47,220)-111)):innerHeight*.24;
    const ax=Math.min(innerWidth*.235,innerHeight*.46);
    const px=innerWidth*.5+(visible?x:ax*Math.cos(angle));
    const py=innerHeight*.5+(visible?y:ay*Math.sin(angle));
    const marker=get('designation'),bearing=button('bearing');
    const tag=get('designationLabel'),point=get('planetPoint');
    const delta=dist-c.r,radius=f*c.r/dist;
    // Nearby bodies can be well outside the windshield even under the ship
    // symbol. Give their true bearing precedence over a stale launch target.
    const suggest=!!hint&&map.solar&&!hint.inside;
    button('planetHint').hidden=!suggest;
    if(suggest){
      write('planetRange',c.name+'까지 '+physicalRange(dist));
      write('planetHeight','황도 높이 차 '+(height>0?'+':height<0?'−':'')+physicalRange(Math.abs(height)));
    }
    // A colour cue on the HUD keeps subpixel targets distinct from stars.
    // Fade it away as the resolved disc appears. Never shine through a planet.
    point.hidden=!planet||!visible||!!blocked||radius>=4;
    if(!point.hidden){
      point.style.left=px+'px';point.style.top=py+'px';
      point.style.color=c.natural?'#'+c.natural.tint.toString(16).padStart(6,'0'):planetColors[traffic.planets.indexOf(c)];
      point.style.opacity=String(Math.min(1,(4-radius)/2.5));
    }
    tag.hidden=low||!planet||visible&&radius>24&&!blocked;
    if(!tag.hidden){
      write('designationLabel',c.name+' · '+(blocked?blocked.name+' 뒤 · ':'')+physicalRange(dist));
      const above=narrow&&py>innerHeight*.5&&py>innerHeight-247;
      tag.style.left=Math.max(70,Math.min(innerWidth-70,px))+'px';
      tag.style.top=Math.min(innerHeight-40,py+(above?-36:visible?29:19))+'px';
    }
    marker.hidden=low||drill||!visible||!free;
    bearing.hidden=low||drill||visible||!free;
    if(visible){
      marker.style.left=px+'px';marker.style.top=py+'px';
      const span=Math.max(32,Math.min(innerWidth*.49,innerHeight*.75,2.35*radius));
      marker.style.width=span+'px';marker.style.height=(span>80&&c.kind==='sat'?span*.65:span)+'px';
    }else{
      bearing.style.left=px+'px';bearing.style.top=py+'px';
      bearing.style.setProperty('--angle',(angle+Math.PI/2)+'rad');
    }
    const distanceTo=(site:Site)=>s?Math.hypot(site.lat-s.lat,site.lon-s.lon):Infinity;
    const place=low?sites.filter(site=>site.body===s.b.id&&distanceTo(site)<.2)
      .sort((a,b)=>distanceTo(a)-distanceTo(b))[0]:undefined;
    write('destination',place?.name??c.name);
    get('throttle').hidden=!free;
    button('acquire').hidden=!free;write('classification',low?s.c.name+'  /  '+(cloudTop(s.b)?'구름층':s.elevation===0&&s.b.id===399?'해수면':(s.b.id===399?'지표':'지형')+'  '+(s.elevation<0?'−':'')+distance(Math.abs(s.elevation))):describe(c)+(c.solution?' · '+c.solution:'')+(free&&pilot.tracking?'  /  추적 중':''));
    const coord=(n:number,a:string,b:string)=>Math.abs(n).toFixed(3)+'°'+(n>0?a:b);
    write('separation',low?coord(s.lat,'N','S')+'   '+coord(s.lon,'E','W'):planet&&dist<c.r*12?'고도 '+altitudeKm(Math.max(0,delta)):planet?physicalRange(dist):distance(dist));
    const v=free?pilot.speed:currentSpeed;
    const [value,unit]=velocityReading(v);
    const speed=value+' <small>'+unit+'</small>';
    if(get('velocity').innerHTML!==speed)get('velocity').innerHTML=speed;
    const tracking=free&&pilot.tracking;
    const aligning=tracking&&dir.z>-dist*.99;
    const entry=low&&pilot.entry.incoming;
    const phase=entry?(s.height>28?'대기권 진입':s.height>6.85?'대기권 감속':s.height>2.55?'구름층 통과':'저공비행 준비'):
      low&&pilot.low.gliding&&s.height>125&&pilot.cruise?'대기권 접근':'';
    write('drive',paused?'일시 정지':now<until?report:!free?(transit?'자동 항행':'궤도 비행'):
      drill?'파편 회피 훈련':pilot.guard.burn?'자동 회피 중':phase?phase:pilot.low.hold?(pilot.low.descending?(pilot.speed>.0001?'저공비행 · 하강 중':'하강 대기'):pilot.speed>.0001?'지형 추종 중':'지형 추종 대기'):pilot.low.limited?'고도별 속도 제한':
      tracking&&pilot.steering?'우회 중':aligning?'방향 맞추는 중':
      pilot.cruise?(pilot.guide.active?c.name+' 접근 보조 중':tracking?'목표 접근 중':'계속 전진 중'):tracking?'목표 추적 중':'자유 비행');
    const anchor=free?pilot.anchor??traffic.planets[3]:automatic;
    const range=anchor.p.distanceTo(eye)-anchor.r;
    const climb=s?pilot.velocity.dot(s.up):0;
    write('reference',low?(pilot.scale>1.01?'시간 '+pilot.scale.toFixed(1)+'×  ·  ':pilot.low.limited?'고도 감속  ·  ':'')+(Math.abs(climb)<.0005?'수평 비행':velocityReading(Math.abs(climb)).join(' ')+(climb>0?' 상승':' 하강')):anchor.name+'  '+(isWorld(anchor)?altitudeKm:distance)(Math.max(0,range))+'  ·  '+(pilot.scale>1.01?Math.round(pilot.scale)+'×':!pilot.anchor&&free?'궤도 7.49 km/s':new Date(ms).toISOString().slice(11,19)+' UTC'));
    const stopping=free&&moving();
    write('goText',!free?'직접 조종':stopping?'정지':tracking&&!pilot.canDescend?'목표 접근':'전진');
    get('goKey').hidden=!free;
    write('goKey',stopping?'X':'G');
    button('go').title=!free?'현재 지점에서 자유 비행 시작':stopping?'현재 기준에서 이동 정지 (X 또는 G)':tracking&&!pilot.canDescend?'목표 가까이 가서 자동으로 정지합니다':'바라보는 방향으로 계속 전진합니다';
    button('go').setAttribute('aria-pressed',String(stopping));
    write('trackText',tracking?'추적 해제':'목표 보기');
    button('acquire').title=tracking?'시선을 풀고 직접 조종합니다. 전진 중이면 그대로 날아갑니다':'목표가 화면 가운데 오도록 기수를 돌립니다';
    button('acquire').setAttribute('aria-pressed',String(tracking));
  }
  return {show,classic,toggle,gear,setSpeed,stop,approach,display,choose,directory,map,scan,reset:()=>{until=0;tab=0;map.reset()},get expanded(){return expanded},get clear(){return clear}};
}
