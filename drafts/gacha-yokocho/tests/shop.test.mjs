// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import test from 'node:test'
import assert from 'node:assert/strict'
import {catalog,total,itemKey} from '../src/catalog.ts'
import {machines,targets,allowed,clear,distance,walk,stop,spawn,route,local,samples,casework} from '../src/layout.ts'
import {settle,radius} from '../src/stock.ts'
import {Shop,restore} from '../src/shop.ts'
import {Ratchet,strokes} from '../src/ratchet.ts'
const equal=(a,b,error=1e-6)=>assert(Math.abs(a-b)<error,a+' vs '+b)
const paid=(id=0)=>{
 const s=new Shop()
 s.select(machines[id])
 while(s.due)assert(s.insert())
 return s
}
test('21 distinct Japanese release entries with stable keys for every prize',()=>{
 assert.equal(catalog.length,21);assert.equal(total,107)
 for(const key of ['url','id','ko'])assert.equal(new Set(catalog.map(m=>m[key])).size,catalog.length)
 assert.equal(new Set(catalog.flatMap((l,i)=>l.items.map((_,j)=>itemKey(i,j)))).size,total)
 for(const l of catalog){
   assert([200,300,400,500].includes(l.price))
   assert(l.items.length>=4&&l.items.length<=6)
   assert(l.url.startsWith('https://'))
   assert(l.items.every(Boolean))
 }
})
test('two cases, eighteen nameplates and one of each public colourway',()=>{
 assert.equal(samples.length,18)
 assert.equal(new Set(samples.map(b=>b.line)).size,18)
 assert.equal(samples.flatMap(b=>b.toys).length,91)
 for(const bay of samples){
   const line=catalog[bay.line]
   assert(line)
   const shown=bay.toys.map(t=>t.v).sort()
   assert.deepEqual(shown,line.items.flatMap((name,v)=>name==='시크릿'?[]:[v]))
   for(const toy of bay.toys){
     assert(toy.length>=.02&&toy.length<=.104)
     assert(toy.y>=bay.y&&toy.y+toy.length<bay.y+casework.pitchY-.022)
     assert(Math.abs(toy.x-bay.x)<casework.pitchX/2)
     assert(toy.z>bay.z&&toy.z<bay.z+.2)
   }
 }
})
test('the mould size does not depend on the display compartment',()=>{
 for(const [id,mm] of [['vintage',65],['mushroom',55],['soda',40],['cone',104]]){
   const set=samples.find(b=>catalog[b.line].id===id)
   for(const t of set.toys)equal(t.length,.001*mm)
 }
})
test('all 357 machines and four service stations have centred, reachable approaches',()=>{
 assert.equal(machines.length,357);assert.equal(targets.length,361)
 assert.equal(new Set(machines.map(m=>m.line)).size,21)
 const starts=[spawn,...targets.filter((_,i)=>i%45===0).map(stop)]
 for(const t of targets){
   const dest=stop(t)
   assert(allowed(dest))
   equal(distance(dest,local(t,0,t.kind==='machine'?.63:t.kind==='exchange'?.74:1)),0)
   for(const from of starts){
     const path=route(from,dest)
     assert.deepEqual(path.at(-1),dest)
     let last=from
     for(const p of path){assert(allowed(p));assert(clear(last,p));last=p}
   }
 }
})
test('motion cannot tunnel through either island on long frames',()=>{
 for(const side of [-1,1]){
   const p={x:0,z:0}
   walk(p,side*5,.19)
   assert(allowed(p));assert(Math.abs(p.x)<.71)
   walk(p,0,14);assert(allowed(p));assert(p.z<3.42)
 }
})
test('hopper packs remain inside the case without intersecting at every capacity',()=>{
 for(let n=18;n<=29;n++){
   const pack=settle(n,n*73+1)
   assert.equal(pack.length,n)
   assert.deepEqual(pack,settle(n,n*73+1))
   pack.forEach((p,i)=>{
     assert(Math.abs(p.x)<=.107&&p.z>=-.122&&p.z<=-.031)
     assert(p.y>=.33+radius&&p.y<=.579-radius)
     for(const q of pack.slice(0,i))assert(Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z)>=radius*2)
   })
 }
})
test('one press engages two teeth and a full turn takes six deliberate presses',()=>{
 const r=new Ratchet()
 r.push();r.advance(.06)
 assert(r.angle>0&&r.angle<1/12)
 const loaded=r.angle
 r.advance(.013)
 assert(r.angle-loaded<.006)
 r.advance(.035)
 assert(r.angle-loaded>.032)
 r.advance(1)
 equal(r.angle,1/6);assert.equal(r.tooth,2)
 for(let i=2;i<=strokes;i++){
   r.push();r.advance(.975)
   equal(r.angle,i/6);assert.equal(r.done,i===6)
 }
})
test('wheel units, partial strokes and reduced motion use the same ratchet',()=>{
 const r=new Ratchet()
 r.wheel(100,0);r.wheel(-3,1);r.wheel(1,2)
 for(let i=0;i<10;i++)r.wheel(-5,0)
 r.advance(0,true);equal(r.angle,3.5/6)
 r.push(-1);r.push(NaN);r.push(Infinity);equal(r.requested,3.5/6)
 r.push(2.42/6);r.release()
 assert(r.ending);assert(!r.done)
 r.advance(.016,true);assert(r.done)
})
test('input queues are rate-limited and independent of frame rate',()=>{
 const r=new Ratchet(),q=new Ratchet()
 r.push(400);q.push(1)
 for(let i=0;i<30;i++)r.advance(1/60)
 q.advance(.5);equal(r.angle,q.angle)
 assert(r.angle<.5&&!r.done);assert(r.ending)
 r.advance(1);assert(!r.done);r.advance(.3);assert(r.done)
})
test('a locked handle recoils without charge',()=>{
 const s=new Shop()
 s.select(machines[0]);assert(s.insert());s.crank.blocked()
 assert(!s.advance(.04,false,Math.random))
 assert(Math.abs(s.turn)<.01&&s.turn!==0)
 s.advance(.2,false,Math.random);equal(s.turn,0)
 assert(!s.wallet.pending);assert.equal(s.coins,9)
})
test('refund or switch before release returns all escrow, including partial winding',()=>{
 const s=paid()
 assert(!s.insert())
 s.crank.push(.73);s.advance(.5,false,Math.random)
 assert(s.turn>0)
 assert(!s.exchange())
 assert.equal(new Shop(restore(s.wallet)).coins,10)
 assert(s.select(machines[1]));assert.equal(s.coins,10);equal(s.turn,0)
 s.insert();assert.equal(s.refund(),1);assert.equal(s.refund(),0)
})
test('a full queue charges once, survives reload and opens once',()=>{
 const s=paid(),m=machines[0]
 for(let i=0;i<80;i++)s.crank.push()
 assert(!s.advance(.3,false,Math.random))
 assert.equal(s.wallet.coins,10);assert.equal(s.wallet.used[m.id],undefined)
 assert(s.advance(1.6,false,()=>.9999999))
 assert.equal(s.wallet.coins,6);assert.equal(s.wallet.used[m.id],1)
 assert(!s.insert());assert(!s.exchange());assert(!s.select(machines[4]))
 assert(!s.advance(10,false,Math.random))
 const t=new Shop(restore(JSON.parse(JSON.stringify(s.wallet))))
 assert.deepEqual(t.wallet.pending,{machine:0,kind:5,shell:5})
 assert.equal(t.machine,m);assert(t.open());assert(!t.open())
 assert.equal(t.wallet.counts['soda-5'],1)
 assert.equal(t.recycle(),1);assert.equal(t.recycle(),0)
 assert.equal(t.wallet.counts['soda-5'],1)
 assert(t.exchange());assert.equal(t.coins,16)
})
test('each price, its last stocked capsule, and duplicate collections',()=>{
 for(const [i,line] of catalog.entries()){
   const m=machines.find(m=>m.line===i),s=paid(m.id)
   s.wallet.used[m.id]=m.capacity-2
   for(let j=1;j<=2;j++){
     while(s.due)assert(s.insert())
     s.crank.push(1);assert(s.advance(0,true,()=>0));assert(s.open())
     assert.equal(s.coins,10-j*line.price/100);assert.equal(s.remaining(m),2-j)
     assert.equal(s.wallet.counts[itemKey(i,0)],j)
   }
   assert(!s.insert());assert(!s.wallet.pending)
 }
})
test('invalid persistence cannot overspend, open a phantom prize or overflow a wallet',()=>{
 const s=new Shop(restore({coins:999,empty:-1,counts:{'soda-1':-5,'unknown':8},used:{0:500},pending:{machine:0,kind:7,shell:1}}))
 assert(!s.exchange());assert.equal(s.wallet.empty,0)
 assert(!s.open());assert.equal(Object.keys(s.wallet.counts).length,0)
 assert.equal(s.remaining(machines[0]),machines[0].capacity)
 assert.deepEqual(restore(null),restore({coins:1e10}))
})
