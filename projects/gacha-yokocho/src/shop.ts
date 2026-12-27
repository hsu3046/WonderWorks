// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { catalog, itemKey } from './catalog.ts'
import { Ratchet } from './ratchet.ts'
import { machines, type Machine } from './layout.ts'

export type Draw = { machine:number, kind:number, shell:number }
export type Wallet = {
  coins:number, empty:number, counts:Record<string,number>, used:Record<number,number>, pending:Draw|null
}
export const emptyWallet=():Wallet=>({coins:10,empty:0,counts:{},used:{},pending:null})
const integer=(n:unknown,max=1000000):n is number=>typeof n==='number'&&Number.isInteger(n)&&n>=0&&n<=max
export function restore(raw:unknown):Wallet {
  const s=emptyWallet()
  if(!raw||typeof raw!=='object')return s
  const data=raw as Partial<Wallet>
  if(integer(data.coins,999))s.coins=data.coins
  if(integer(data.empty))s.empty=data.empty
  for(const m of machines){
    const n=data.used?.[m.id]
    if(integer(n,m.capacity)&&n)s.used[m.id]=n
  }
  catalog.forEach((line,i)=>line.items.forEach((_,j)=>{
    const key=itemKey(i,j),n=data.counts?.[key]
    if(integer(n)&&n)s.counts[key]=n
  }))
  const p=data.pending
  if(p&&integer(p.machine,machines.length-1)&&integer(p.kind,catalog[machines[p.machine].line].items.length-1)
    &&integer(p.shell,5)&&s.used[p.machine])s.pending={machine:p.machine,kind:p.kind,shell:p.shell}
  return s
}

// Coins stay in escrow until the last ratchet. A reload before that refunds the
// deposit. A committed capsule travels with the wallet until its halves part.
export class Shop {
  wallet:Wallet
  machine:Machine|null=null
  escrow=0
  readonly crank=new Ratchet()
  get turn(){return this.crank.angle}
  constructor(s=emptyWallet()){
    this.wallet=s
    if(s.pending)this.machine=machines[s.pending.machine]
  }
  get coins(){return this.wallet.coins-this.escrow}
  get due(){return this.machine?catalog[this.machine.line].price/100-this.escrow:0}
  remaining(m:Machine){return m.capacity-(this.wallet.used[m.id]??0)}
  select(m:Machine|null){
    if(this.wallet.pending)return false
    this.refund()
    this.machine=m
    return true
  }
  insert(){
    if(!this.machine||!this.remaining(this.machine)||this.due<=0||this.coins<=0||this.wallet.pending)return false
    this.escrow++
    return true
  }
  refund(){
    const count=this.escrow
    this.escrow=0;this.crank.reset()
    return count
  }
  advance(dt:number,reduce:boolean,random:()=>number){
    const m=this.machine,w=this.wallet
    if(!m||!this.remaining(m)||w.pending||!this.crank.active)return false
    this.crank.advance(dt,reduce)
    if(this.due||!this.crank.done)return false
    w.pending={machine:m.id,kind:Math.floor(random()*catalog[m.line].items.length),shell:Math.floor(random()*6)}
    w.coins-=this.escrow
    w.used[m.id]=(w.used[m.id]??0)+1
    this.refund()
    return true
  }
  open(){
    const w=this.wallet,p=w.pending
    if(!p)return null
    const key=itemKey(machines[p.machine].line,p.kind)
    w.counts[key]=(w.counts[key]??0)+1
    w.empty++
    w.pending=null
    return p
  }
  exchange(){
    if(this.wallet.coins>989||this.escrow||this.wallet.pending)return false
    this.wallet.coins+=10
    return true
  }
  recycle(){
    const n=this.wallet.empty
    this.wallet.empty=0
    return n
  }
}
