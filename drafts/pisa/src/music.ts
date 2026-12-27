// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {asset} from './skyline/files'
import {Shuffle} from './shuffle'

// Source and recording credits are embedded in the portable page. The
// first two MP3s are the original G90 masters, including their lead-in.
export const programme=[
  {file:'bach-aria',title:'골드베르크 변주곡 · 아리아',author:'바흐',no:'BWV 988',duration:'5:00',lead:1.11,tail:0},
  {file:'chopin-nocturne',title:'녹턴 2번 내림마장조',author:'쇼팽',no:'Op. 9 No. 2',duration:'4:00',lead:.23,tail:4.2},
  {file:'scarlatti-sonata',title:'소나타 바단조',author:'스카를라티',no:'K. 466',duration:'3:15',lead:0,tail:0},
  {file:'bach-prelude',title:'평균율 1권 · 전주곡 1번',author:'바흐',no:'BWV 846',duration:'2:42',lead:0,tail:0},
] as const

// Some browsers disable storage for file URLs. Shuffling works either
// way. Remember just the last audible track in this tab when available.
const lastKey='vote.aib.pisa.lastTrack'
function lastTrack(){
  try{
    const file=sessionStorage.getItem(lastKey)
    return programme.findIndex(t=>t.file===file)
  }catch{return -1}
}

// Only one compressed recording is streamed at a time. Decoding a whole
// piano recital into stereo AudioBuffers costs hundreds of MB on a phone.
export class Music {
  private shuffle=new Shuffle(programme.length)
  index=this.shuffle.next(lastTrack())
  enabled=true
  volume=34
  error=''
  change=()=>{}
  private audio:HTMLAudioElement
  private bus?:GainNode
  private generation=0
  private loaded=-1
  private timer=0
  private hidden=document.hidden
  get track(){return programme[this.index]}
  get waiting(){return this.enabled&&this.loaded<0}
  constructor(audio:HTMLAudioElement,signal:AbortSignal){
    this.audio=audio
    const options={signal}
    audio.addEventListener('loadedmetadata',()=>{
      if(this.track.lead&&audio.currentTime<this.track.lead)audio.currentTime=this.track.lead
    },options)
    const advance=()=>{
      if(!this.enabled||this.loaded!==this.index)return
      this.index=this.shuffle.next(this.index)
      this.sync()
    }
    audio.addEventListener('ended',advance,options)
    audio.addEventListener('timeupdate',()=>{
      if(!this.enabled||audio.paused||this.loaded!==this.index)return
      const remaining=audio.duration-audio.currentTime-this.track.tail
      if(this.track.tail&&remaining<=0)advance()
      else if(remaining<1.2)this.fade(0,Math.max(.02,remaining))
    },options)
    const visibility=(hidden:boolean)=>{
      if(hidden===this.hidden)return
      this.hidden=hidden
      if(this.enabled&&!this.waiting)this.sync(true)
    }
    document.addEventListener('visibilitychange',()=>visibility(document.hidden),options)
    window.addEventListener('pagehide',()=>visibility(true),options)
    window.addEventListener('pageshow',()=>visibility(document.hidden),options)
    signal.addEventListener('abort',()=>{
      ++this.generation;clearTimeout(this.timer)
      audio.pause();audio.removeAttribute('src');audio.load()
      if(this.bus)void (this.bus.context as AudioContext).close()
    },{once:true})
  }
  unlock(){
    if(this.waiting)this.sync()
  }
  toggle(){
    this.enabled=!this.enabled
    this.error=''
    this.sync()
  }
  choose(index:number){
    if(!programme[index])return
    this.shuffle.take(index)
    this.enabled=this.waiting||this.index!==index||!this.enabled
    this.index=index
    this.error=''
    this.sync()
  }
  setVolume(percent:number){
    this.volume=Math.min(100,Math.max(0,percent))
    if(this.enabled)this.fade(this.volume/100,.04)
  }
  // A short dip leaves the latch and first impact distinct from the piano.
  accent(){
    if(!this.enabled||!this.bus||this.audio.paused||this.hidden)return
    this.fade(this.volume*.006,.034)
    const now=this.bus.context.currentTime
    this.bus.gain.setTargetAtTime(this.volume*.01,now+.19,.17)
  }
  private fade(level:number,duration:number){
    if(!this.bus)return
    const {gain,context}=this.bus
    gain.cancelScheduledValues(context.currentTime)
    gain.setTargetAtTime(level,context.currentTime,duration/3)
  }
  private sync(immediate=false){
    const token=++this.generation
    const el=this.audio
    clearTimeout(this.timer)
    this.change()
    if(this.hidden||!this.enabled){
      this.fade(0,.045)
      if(immediate)el.pause()
      else this.timer=window.setTimeout(()=>el.pause(),90)
    }else if(this.loaded!==this.index&&!el.paused&&!el.ended){
      this.fade(0,.06)
      this.timer=window.setTimeout(()=>void this.start(token),105)
    }else void this.start(token)
  }
  private async start(token:number){
    const el=this.audio
    try{
      if(!this.bus){
        const context=new AudioContext()
        this.bus=context.createGain()
        this.bus.gain.value=0
        context.createMediaElementSource(el).connect(this.bus).connect(context.destination)
      }
      if(this.loaded!==this.index||el.error){
        el.src=asset('music/'+this.track.file+'.mp3')
        this.loaded=this.index
        this.change()
      }
      // Both calls must start during the enabling gesture on mobile.
      await Promise.all([(this.bus.context as AudioContext).resume(),el.play()])
      if(token!==this.generation)return
      this.fade(this.volume*.01,.25)
      try{sessionStorage.setItem(lastKey,this.track.file)}catch{/* File storage is optional. */}
    }catch(error){
      // A later track selection or a background tab may cancel play().
      if(token!==this.generation)return
      el.pause()
      this.enabled=false
      this.error=error instanceof DOMException&&error.name==='NotAllowedError'
        ?'음악을 다시 눌러 재생하세요.':'곡을 재생할 수 없습니다. 다른 곡을 선택해 주세요.'
      this.change()
    }
  }
}
