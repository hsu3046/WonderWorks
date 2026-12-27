// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {feed} from './change'
import {createSound} from '../runtime/sound'
import {filePath} from './graphics'
export type Cue='quiz'|'right'|'wrong'|'step'|'stop'|'load'|'coin'|'ratchet'|'handle'|'return'|'landing'|'snap'|'change'|'recycle'|'take'
export function foley(button:HTMLButtonElement,inAisle:()=>boolean){
  const cues:Record<Cue,number>={quiz:0,right:0,wrong:0,step:0,stop:0,load:0,coin:0,ratchet:0,handle:0,return:0,landing:0,snap:0,change:0,recycle:0,take:0}
  const system=createSound<typeof cues>(button,m=>{
    const coin=m.takes(filePath('sounds/coin.m4a')),gear=m.takes(filePath('sounds/gear.m4a'))
    const lid=m.takes(filePath('sounds/lid.m4a')),change=m.takes(filePath('sounds/change.m4a'))
    // Play the sparse opening once. The same voice keeps time through every camera move.
    const music=m.track(filePath('sounds/yokocho.m4a'))
    music.play({from:0,loop:[27.8835,57.8837]})
    const room=m.noise({hz:450,filter:'lowpass'}),air=m.noise({hz:2190,q:.59})
    function impact(hz:number,level:number,delay=0){
      m.burst({level,hz:hz*3,q:3,length:.079,attack:.001,delay})
      m.strike({hz,to:hz*.74,length:.083,level:level*.45,attack:.001,echo:.11,delay})
    }
    return (now,before)=>{
      // Let the coin, ratchet and toy sounds come forward throughout a close-up.
      music.level(inAisle() ? .46 : .27,.24)
      room.level(.032);air.level(.006)
      const hit=(n:Cue)=>now[n]!==before[n]
      if(hit('quiz')||hit('right')||hit('wrong')){
        impact(421,.169)
        if(hit('wrong')){
          for(const hz of [121,132])m.strike({hz,to:hz*.87,length:.426,level:.097,wave:'sawtooth',delay:.037})
        }else if(hit('right')){
          m.strike({hz:1232,to:1187,length:.26,level:.203,delay:.034})
          m.strike({hz:924,to:908,length:.421,level:.198,delay:.166})
        }else m.strike({hz:1431,to:1132,length:.193,level:.156,delay:.034,wave:'triangle'})
      }
      if(hit('step')){
        m.burst({hz:321,length:.233,level:.166,pan:now.step%2?.14:-.14,echo:.13})
        m.burst({hz:1568,level:.063,length:.12,delay:.042})
      }
      if(hit('coin')){
        impact(731,.14,.276)
        if(!coin({level:.44,speed:1.27,pan:.13,echo:.17,delay:.341}))impact(2230,.22,.34)
      }
      if(hit('stop')){impact(232,.29);impact(495,.125,.054)}
      if(hit('load')){
        m.burst({hz:803,to:340,q:1.7,length:.16,level:.179,attack:.056})
        m.strike({wave:'triangle',hz:183,to:91,length:.21,attack:.118,level:.093})
      }
      if(hit('ratchet')){
        const low=now.ratchet%2===0
        impact((low?424:666)+Math.random()*43,low?.243:.181)
        impact(1026,.082,.012)
      }
      if(hit('handle'))gear({level:.445,speed:.96+Math.random()*.095,echo:.08})
      if(hit('return')||hit('change')){
        impact(341,.17)
        if(hit('change')){
          m.burst({hz:1170,to:618,length:.31,level:.073,delay:.173,q:.79})
          m.strike({wave:'triangle',hz:245,to:139,length:.397,level:.055,delay:feed.draw})
          m.burst({hz:810,to:425,length:.404,level:.104,delay:feed.draw})
        }
        const delay=hit('return')?.069:feed.release+.088
        if(!change({level:.68,delay,echo:.13}))impact(1434,.265,delay)
        coin({level:.208,speed:1.45,delay:delay+.185})
      }
      if(hit('landing')){
        impact(177,.355,.169);impact(349,.486,.349);impact(379,.19,.496)
        lid({level:.68,speed:.78,echo:.123,delay:.239})
      }
      if(hit('snap')||hit('take')){
        lid({level:hit('take')?.29:.951,speed:hit('take')?.8:1.334,delay:.062})
        impact(804,.22,.071)
        if(hit('snap'))m.burst({level:.14,hz:4100,length:.291,attack:.071,delay:.123})
      }
      if(hit('recycle'))for(let i=0;i<4;i++)impact(219+71*i,.26,.138*i+.17)
    }
  },{room:.483,onDemand:true})
  return {cue:(cue:Cue)=>{cues[cue]++},update:(active:boolean)=>system.update(active,()=>({...cues}))}
}
