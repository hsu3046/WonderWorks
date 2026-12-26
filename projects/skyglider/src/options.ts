// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. https://www.aib.vote
// Everything that is not needed on the picture lives behind the gear in the bottom right corner.

type Phrase='takeoff'|'again'|'land'|'run'|'walk'|'keys'|'arrows';
type Words=Record<Phrase|'sound'|'night'|'pace'|'move'|'look'|'fly'|'hide'|'descent'|'drag'|'photo'|'full'|'credits',string>;
/** The gallery is read in three languages. */
const LANGUAGES:Readonly<Record<string,Words>>={
  ko:{takeoff:'날아오르기',again:'다시 날아오르기',walk:'걷기',keys:'WASD 키로 방향을 바꾸고 키를 놓으면 착지합니다',arrows:'방향키로 방향을 바꾸고 키를 놓으면 착지합니다',sound:'소리',night:'밤',run:'달리기',pace:'속도',move:'걷기 · 비행 중 방향 전환',look:'둘러보기',fly:'날아오르기 (땅에서도)',land:'내려앉기',hide:'버튼 숨기기',descent:'내려오는 동안에도 방향을 잡을 수 있습니다. 키를 놓으면 가장 가까운 빈터에 내려앉습니다.',drag:'드래그해 주위를 둘러보세요. 스크롤하거나 두 손가락으로 확대·축소할 수 있습니다.',photo:'사진 저장',full:'전체 화면',credits:'출처'},
  ja:{takeoff:'飛び立つ',again:'もう一度飛ぶ',walk:'歩く',keys:'WASDキーで向きを変え、キーを離すと着地します',arrows:'矢印キーで向きを変え、キーを離すと着地します',sound:'音',night:'夜',run:'走る',pace:'速さ',move:'歩く・空では向きを変える',look:'見回す',fly:'飛び立つ（地上からも）',land:'降りる',hide:'ボタンを隠す',descent:'降りる途中でも向きを変えられます。キーを離すと、いちばん近い空き地に降ります。',drag:'ドラッグで周囲を見回し、スクロールやピンチで拡大・縮小できます。',photo:'写真を保存',full:'全画面',credits:'クレジット'},
};
const ENGLISH:Record<Phrase,string>={takeoff:'Take flight',again:'Fly again',land:'Land',run:'Run',walk:'Walk',keys:'Steer with W A S D. Let go to land.',arrows:'Steer with the arrows. Let go to land.'};
/** The gallery's frame knows which language its visitor came with. */
const language=():string=>document.querySelector<HTMLElement>('#ww-signature')?.lang||document.documentElement.lang;
export const phrase=(key:Phrase):string=>(LANGUAGES[language()]??ENGLISH)[key];
const find=<E extends HTMLElement>(selector:string):E=>document.querySelector<E>(selector)!;

/**
 * Puts the options behind the gear. In the gallery that is the frame's own gear, which moves its full screen button inside as in the
 * other works; the bare page has a gear and a sheet of its own. `open` is told when either of them opens or closes.
 */
export function placeOptions(open:(isOpen:boolean)=>void):void{
  const options=find('#options'),sheet=find<HTMLDialogElement>('#sheet'),gear=find<HTMLButtonElement>('#gear'),frame=document.querySelector<HTMLElement>('#ww-content');
  if(frame){
    const guide=frame.closest('dialog')!,opener=find('#ww-open'),full=document.querySelector('#ww-fullscreen'),words=LANGUAGES[language()];
    if(words){options.lang=find('#ui').lang=find('#notice').lang=language();for(const part of options.querySelectorAll<HTMLElement>('[data-text]'))part.textContent=words[part.dataset.text as keyof Words];}
    find('#fullscreen').remove();sheet.remove();gear.remove();frame.append(options);
    if(full&&!guide.contains(full)){full.classList.remove('ww-compact');guide.querySelector('#ww-actions')?.prepend(full);}
    opener.hidden=false;new MutationObserver(()=>open(guide.open)).observe(guide,{attributes:true,attributeFilter:['open']});return;
  }
  const show=()=>{if(sheet.open)return;sheet.showModal();sheet.scrollTop=0;open(true);};
  gear.onclick=show;find('#sheet-close').onclick=()=>sheet.close();sheet.addEventListener('close',()=>{open(false);gear.blur();});
  // Older browsers do not close a dialog when the page behind it is pressed.
  sheet.addEventListener('click',event=>{if(event.target!==sheet)return;const r=sheet.getBoundingClientRect();if(event.clientX<r.left||event.clientY>r.bottom)sheet.close();});
  addEventListener('keydown',event=>{if(event.key==='?')show();});
  const full=find<HTMLButtonElement>('#fullscreen');full.hidden=!document.fullscreenEnabled;
  full.onclick=()=>{void (document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()).catch(()=>{full.hidden=true;});sheet.close();};
}
