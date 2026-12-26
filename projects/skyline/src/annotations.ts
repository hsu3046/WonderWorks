// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {metres} from './atlas'
import {get,icon} from './icons'
import type {World} from './world'

interface Label {
  el: HTMLButtonElement
  width: number
  height: number
  stem: HTMLElement
}
interface Rect {x:number;y:number;w:number;h:number}
const overlaps=(p:Rect,r:Rect)=>p.x+p.w+6>r.x&&p.x<r.x+r.w+6&&p.y+p.h+5>r.y&&p.y<r.y+r.h+5
const clamp=(value:number,min:number,max:number)=>Math.max(min,Math.min(max,value))
const labels=get('labels'),guides=get('measurements'),diff=get('difference')
const ruler=document.createElementNS('http://www.w3.org/2000/svg','svg')
guides.append(ruler)
export class Annotations{
  private handles:Label[]=[]
  private signature=''
  private show=true
  private comparing=false
  private prevRuler=''
  private diffText=''
  constructor(private w:World){}
  toggle(){
    if(!this.w.rig.surveyMode)return
    this.show=!this.show
    this.prevRuler=''
    get('tag').setAttribute('aria-pressed',String(this.show))
    this.refresh()
    this.w.wake()
  }
  refresh(){
    const w=this.w
    const survey=w.rig.surveyMode
    if(survey!==this.comparing){
      this.comparing=survey
      this.show=true
      this.prevRuler=''
      if(!survey)ruler.replaceChildren()
    }
    get('tag').hidden=!survey
    get('tag').setAttribute('aria-pressed',String(survey&&this.show))
    const n=w.visible.length,mobile=w.width<670,active=survey&&this.show&&!w.focus
    const sig=[w.width,w.height,w.focus?.meta.id,active,w.ids.join('/')].join(',')
    if(this.signature!==sig){
      this.signature=sig
      const condensed=n>8||w.width/n<95
      labels.replaceChildren()
      labels.classList.toggle('compact',condensed)
      labels.classList.toggle('named',condensed&&w.width/n>=70&&w.height>=600)
      labels.classList.toggle('tiny',w.width/n<51)
      labels.hidden=!active
      this.handles=active?w.visible.map(b=>{
        const el=document.createElement('button')
        const {id,name,height,city}=b.meta
        el.className='marker'
        el.dataset.id=id
        el.setAttribute('aria-label',name+' '+metres(height)+'m 자세히 보기')
        el.title=name+' · '+city+' · '+metres(height)+'m'
        el.innerHTML='<span class="mark-text"><strong>'+name+'</strong><b>'+metres(height)+'<small> m</small></b></span><i></i>'
        el.onclick=()=>w.inspect(id)
        labels.append(el)
        return {el,width:0,height:0,stem:el.querySelector('i')!}
      }):[]
      for(const item of this.handles){
        item.width=item.el.offsetWidth;item.height=item.el.offsetHeight
        item.el.style.setProperty('--label-width',item.width+'px')
        item.el.style.setProperty('--label-height',item.height+'px')
      }
    }
    guides.hidden=!survey
    diff.hidden=!survey||n!==2||(!active&&!w.peaks)
    if(n===2&&survey){
      const [a,b]=w.visible.map(m=>m.meta)
      const value=metres(b.height-a.height)
      const action=w.peaks?'전체 높이로 돌아가기':'두 꼭대기 확대 비교'
      const text='<span>높이 차이</span> <b>'+value+'<small> m</small></b>'+icon(w.peaks?'zoomOut':'zoomIn')
      diff.title=action
      diff.setAttribute('aria-pressed',String(w.peaks))
      diff.setAttribute('aria-label','높이 차이 '+value+'m · '+action)
      if(this.diffText!==text)diff.innerHTML=this.diffText=text
    }
    diff.classList.toggle('mobile',mobile)
  }
  draw(){
    const w=this.w,{rig,width,height}=w
    const tiny=width<=670&&height>=width,short=height<=520||width<=670&&!tiny
    const topMargin=short?52:tiny?63:height<765?75:91,bottomMargin=short?65:tiny?148:96
    const leftMargin=rig.surveyMode?(tiny?35:57):8
    if(this.handles.length){
      const used:Rect[]=[]
      const points=w.visible.map(({tip,origin})=>rig.point(tip.x+origin.value,tip.y,tip.z))
      for(let i=points.length-1;i>=0;i--){
        const p=points[i],item=this.handles[i],el=item.el
        const x=clamp(p.x-item.width*.5,leftMargin,width-7-item.width)
        const edge=p.x<width*.19||p.x>width-(tiny||short?187:270)
        const floor=edge?topMargin:7
        let y=Math.round(p.y-item.height-(tiny||short?19:26))
        const r={x,y,w:item.width,h:item.height}
        const bad=p.behind||p.x<0||p.y<floor||p.x>width||p.y>height-bottomMargin
        if(!bad)for(let k=0;k<6;k++){
          const blocker=used.find(other=>overlaps(r,other))
          if(!blocker)break
          r.y=blocker.y-r.h-6
        }
        y=Math.max(floor,r.y)
        r.y=y
        const length=p.y-y-r.h
        const hide=bad||length<6||length>Math.min(255,height*.34)||used.some(other=>overlaps(r,other))
        el.hidden=hide
        if(hide)continue
        used.push(r)
        // Paint lower labels over any long leaders coming down from above.
        el.style.setProperty('--layer',String(Math.round(y)))
        el.style.transform='translate3d('+x.toFixed(1)+'px,'+y.toFixed(1)+'px,0)'
        item.stem.style.height=(length-3).toFixed(1)+'px'
        item.stem.style.left=(p.x-x).toFixed(1)+'px'
        el.classList.toggle('on-dark',w.phaseIndex===2||w.peaks||rig.surveyMode&&rig.point(0,0).y>height*1.25||y/height<(rig.surveyMode?.281:.182)||(y+.64*r.h)/height>.635&&w.phaseIndex===1)
      }
    }
    if(!rig.surveyMode)return
    const base=rig.point(0,0).y
    const px=height/rig.span
    const pair=this.show&&w.visible.length===2?w.visible.map(b=>rig.point(b.origin.value+b.tip.x,b.meta.height,b.tip.z)):null
    const stamp=[width,height,base.toFixed(2),px.toFixed(6),rig.point(0,0).x.toFixed(2),w.ids.join('/'),w.focus?.meta.id,w.peaks].join(',')
    guides.classList.toggle('peaks',w.peaks||base>height*1.25)
    if(stamp===this.prevRuler)return
    this.prevRuler=stamp
    const spacing=(short?31:tiny&&w.visible.length>8?30:58)/px
    const scale=10**Math.floor(Math.log10(spacing))
    const major=([1,2,5,10].find(m=>m*scale>=spacing)??10)*scale
    const x=tiny?36:60,end=width-(tiny?9:34)
    const first=Math.max(0,Math.floor((base-height+bottomMargin)/px/major)*major)
    const last=Math.min(w.visible.at(-1)!.meta.height,(base-topMargin-16)/px)
    let markup=''
    for(let i=0;i<100;i++){
      const val=first+i*major/5,y=base-val*px
      if(val>last+.001)break
      if(y>height-bottomMargin)continue
      if(i%5===0){
        markup+='<path class="'+(val<.001?'ground':'level')+'" d="M'+x+' '+y+'H'+end+'"/>'
        markup+='<text x="'+(x-6)+'" y="'+(y+4)+'">'+metres(val)+'</text>'
      }else markup+='<path class="tick" d="M'+x+' '+y+'h5"/>'
    }
    markup+='<text x="'+(x-6)+'" y="'+Math.max(topMargin-2,Math.min(base-22,base-Math.floor(last/major)*major*px-25))+'">m</text>'
    markup+='<path class="axis" d="M'+x+' '+(topMargin-5)+'V'+Math.min(base,height-bottomMargin)+'"/>'
    if(pair){
      // Project endpoints independently. The bracket may be smaller than a pixel.
      const [a,b]=pair,c=(a.x+b.x)*.5
      if(a.x>x+8&&b.x<end&&a.y<=height-bottomMargin&&b.y>topMargin-5&&b.x-a.x>38){
        const arm=(point:typeof a,side:number)=>'M'+(point.x+side*6)+' '+point.y+'H'+c
        const caps='M'+(c-5)+' '+a.y+'h10M'+(c-5)+' '+b.y+'h10'
        markup+='<path class="extension" d="'+arm(a,1)+arm(b,-1)+'"/>'
        markup+='<path class="delta" d="M'+c+' '+a.y+'V'+b.y+caps+'"/>'
      }
    }
    if(w.focus&&this.show){
      const b=w.focus.meta,c=rig.point(0,0).x
      const dx=Math.max(18,w.focus.size.x*px*.47)
      let prev=-80
      const marks:[number,string][]=[[b.height,'최고점'],...b.levels.slice().reverse()]
      for(const [h,caption] of marks){
        const p=rig.point(0,h),y=p.y
        if(y<topMargin-5||y>height-bottomMargin||y<prev+26||c+dx>width-90)continue
        const line=Math.min(width-30,c+dx+(tiny?9:35))
        markup+='<path class="tick" d="M'+(c+dx*.55)+' '+y+'H'+line+'"/><text class="level-name" x="'+(line+5)+'" y="'+(y+4)+'">'+(tiny?'':caption+' ')+metres(h)+'m</text>'
        prev=y
      }
    }
    ruler.innerHTML=markup
  }
  reset(){this.prevRuler='';this.signature='';this.refresh()}
}
