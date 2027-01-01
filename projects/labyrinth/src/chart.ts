// SPDX-License-Identifier: GPL-3.0-only
import { CELL, CLEAR, ENTRY, HALL, HALF, LANDING, offset, random, type Point } from './maze.ts'
import { type Game } from './game.ts'
import { chalkIcon } from './interface'

export function drawChart(canvas: HTMLCanvasElement, g: Game, atlas:HTMLCanvasElement) {
  const ink = canvas.getContext('2d')!, rng = random(g.plan.seed)
  const {plan} = g, rooms = Array.from(g.seen,id=>plan.rooms[id])
  const points:Point[] = [...rooms]
  const landing=offset(plan.gate,plan.gate.dir,LANDING)
  if (g.seen.has(plan.finish)) points.push(landing)
  const west = Math.min(...points.map(p=>p.x)), east = Math.max(...points.map(p=>p.x))
  const north = Math.min(...points.map(p=>p.z)), south = ENTRY*.5
  const w = 1080, h = 790
  canvas.width = w; canvas.height = h
  const unit = Math.min(42, (w-132)/(east-west+CELL*1.8),(h-122)/(south-north+CELL*1.84))
  const x = (v:number)=>w/2 + (v-(east+west)/2)*unit
  const y = (v:number)=>h/2 + (v-(south+north)/2)*unit
  const paper = ink.createRadialGradient(w*.48,h*.5,.09*w,w*.5,h*.5,w*.635)
  paper.addColorStop(0,'#e6cf9d'); paper.addColorStop(.63,'#d4b985'); paper.addColorStop(1,'#936639')
  ink.fillStyle=paper; ink.fillRect(0,0,w,h)
  for(let k=0;k<31300;k++) {
    ink.fillStyle = rng()>.54 ? '#36210e12' : '#ffefa925'
    ink.fillRect(w*rng(),h*rng(),rng()*4.75,1+rng()*2)
  }
  ink.strokeStyle='#63462027'; ink.lineWidth=1.45
  for(let j=-plan.size-1;j<3;j++) {
    ink.beginPath(); ink.moveTo(0,y(CELL*j)); ink.lineTo(w,y(CELL*j)); ink.stroke()
  }
  for(let i=-plan.size;i<plan.size;i++) {
    ink.beginPath(); ink.moveTo(x(CELL*i-HALF),0); ink.lineTo(x(CELL*i-HALF),h); ink.stroke()
  }
  ink.strokeStyle='#5c3d2782';ink.lineWidth=3
  ink.strokeRect(19,19,w-38,h-38)
  ink.strokeRect(25,25,w-50,h-50)
  ink.lineCap=ink.lineJoin='round'

  function line(a:Point,b:Point,color:string,width:number) {
    ink.beginPath()
    ink.moveTo(x(a.x),y(a.z)); ink.lineTo(x(b.x),y(b.z))
    ink.strokeStyle=color; ink.lineWidth=width; ink.stroke()
  }
  function dot(p:Point,size:number,color:string) {
    ink.beginPath(); ink.arc(x(p.x),y(p.z),size,0,Math.PI*2)
    ink.fillStyle=color; ink.fill()
  }
  for(const r of rooms) {
    const hall = r.id===plan.entry
    const depth = hall ? ENTRY/2 : HALF, width = hall ? HALL : HALF
    ink.fillStyle='#fff0b296'
    ink.fillRect(x(r.x-width),y(r.z-depth),width*unit*2,depth*unit*2)
    for(let d=0;d<4;d++) {
      const next = r.links[d]
      const p = offset(r,d,d%2?width:depth)
      const span = d%2?depth:width
      if(next<0 && !(r.id===plan.finish && d===plan.gate.dir)) {
        line(offset(p,d,0,-span),offset(p,d,0,span),'#4e3626',Math.max(4,.154*unit))
      } else if(next>=0 && !g.seen.has(next)) {
        line(p,offset(p,d,.57),'#926744',4.2)
        dot(offset(p,d,.7),4,'#926744')
      }
    }
  }
  if(g.seen.has(plan.finish)) {
    const gate=plan.gate
    line(gate,landing,'#ffe7a887',unit*2.6)
    for(let i=0;i<10;i++) line(offset(gate,gate.dir,i*.45+.65,-1.3),offset(gate,gate.dir,i*.45+.65,1.3),'#846536',2)
  }
  for (const thread of g.trails) {
    ink.beginPath()
    for (const pt of thread) ink.lineTo(x(pt.x),y(pt.z))
    ink.lineWidth=3.35; ink.strokeStyle='#ad281c'; ink.stroke()
  }
  for (const p of g.drops) {
    dot(p,9,'#6c3616'); dot(p,6.2,'#ffba23')
  }
  // A chest left shut is worth coming back for.
  for(const c of g.chests) if(c.opened<0) {
    const u=x(c.x),v=y(c.z)
    ink.fillStyle='#5b3416';ink.fillRect(u-12,v-9,24,18)
    ink.fillStyle='#f0b93a';ink.fillRect(u-12,v-2,24,3);ink.fillRect(u-3,v-4,6,8)
  }
  const sample=g.marks.at(-1)
  const symbol=document.getElementById('chalk-symbol') as HTMLCanvasElement
  const preview=chalkIcon(atlas,sample?.hand??g.inscriptions,sample?.glyph??g.glyph)
  symbol.width=symbol.height=preview.width
  symbol.getContext('2d')!.drawImage(preview,0,0)
  symbol.style.transform='rotate('+(sample?.angle!==undefined?sample.angle*180/Math.PI:(sample?.dir??0)*90)+'deg)'
  // Keep the stroke visible even on small screens without covering the
  // passage. A right arrow on an eastern wall points south on this map.
  const radius=Math.min(unit*CELL*.36,innerWidth<560 || innerHeight<410 ? 26 : 18)
  for(const p of g.marks) {
    // The plan collapses two stone faces to the shared edge of a cell.
    // The entrance hall is drawn at its full walking width.
    const wall=p.pillar || p.z>0 ? p : offset(p,p.dir,HALF-CLEAR)
    dot(wall,radius,'#604328')
    ink.save()
    ink.translate(x(wall.x),y(wall.z))
    ink.rotate(p.angle??p.dir*Math.PI/2)
    ink.drawImage(chalkIcon(atlas,p.hand,p.glyph),-radius,-radius,2*radius,2*radius)
    ink.restore()
  }
  function pointer(p: Point, a: number, color: string, radius: number) {
    ink.save();ink.translate(x(p.x),y(p.z));ink.rotate(a)
    ink.beginPath()
    ink.moveTo(0,-radius);ink.lineTo(radius*.67,radius*.81)
    ink.lineTo(0,radius*.493);ink.lineTo(-radius*.67,radius*.81)
    ink.closePath()
    ink.fillStyle=color;ink.fill();ink.lineWidth=3;ink.strokeStyle='#ffefc7';ink.stroke()
    ink.restore()
  }
  if(g.seen.has(plan.finish)) {
    dot(landing,19,'#663d20')
    dot(landing,7,'#ffdfa6')
    ink.save()
    ink.translate(x(landing.x),y(landing.z))
    ink.fillStyle='#ffdfa6'
    for(let i=0;i<8;i++) {
      ink.fillRect(-1.4,-15,2.8,5)
      ink.rotate(Math.PI/4)
    }
    ink.restore()
  }
  ink.textAlign='center'; ink.textBaseline='middle'
  ink.fillStyle='#5e3a21'; ink.font='bold 24px Minos,serif'
  ink.fillText('입구',x(0),y(ENTRY)+27,120)
  ink.font='bold 28px Georgia';ink.fillText('N',w-83,62)
  ink.save()
  ink.translate(w-83,114)
  for(let i=0;i<4;i++) {
    ink.beginPath();ink.moveTo(-9,0);ink.lineTo(0,i===0?-36:-23);ink.lineTo(9,0)
    ink.fillStyle=i===0?'#a0381e':'#734e30';ink.fill()
    ink.rotate(Math.PI/2)
  }
  ink.restore()
  dot(g,27,'#eac689b0')
  pointer(g,g.yaw,'#922017',24)
  const heading = (Math.round(g.yaw/(Math.PI/2))+4)%4
  canvas.setAttribute('aria-label', '북쪽이 위인 탐사 지도. 현재 '+['북','동','남','서'][heading]+'쪽을 바라보고 있습니다. '+
    '열린 방향은 '+plan.rooms[g.room].links.map((j,i)=>j>=0 ? ['북','동','남','서'][i] : '').filter(Boolean).join(', ')+'쪽입니다.')
}
