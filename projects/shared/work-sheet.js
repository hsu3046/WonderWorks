// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Some works carry their own settings and instructions. Move those original
// nodes into the gallery's settings window, so there is never a second one.
// A work asks for one of the parts with an ww-menu event on the document.
const settings=['Settings','설정','設定'];
const controls=['Controls','조작법','操作方法'];
const sheets={
  'dinosaur-museum':[
    {id:'settings',label:settings,nodes:['#museum-options']},
    {id:'help',label:controls,nodes:['#museum-controls'],hint:true},
  ],
  'jiwon-cafe':[
    {id:'settings',label:settings,nodes:['#room-settings','#music-settings','#caption-option','.tuning']},
    {id:'dialogue',label:['Dialogue','대화','会話'],nodes:['.person','.transport','#clips','#open','#notice','#reset']},
  ],
  paragliding:[{id:'settings',nodes:['#helpPanel .guideBody'],hint:'.keys'}],
  karst:[
    {id:'notes',label:['Field notes','동굴 수첩','探検ノート'],nodes:['#notes']},
    {id:'settings',label:settings,nodes:['#prefs']},
    {id:'help',label:controls,nodes:['#help'],hint:true},
  ],
  formicarium:[
    {id:'settings',label:settings,nodes:['#instructions>label','#instructions>.actions']},
    {id:'help',label:controls,nodes:['#instructions>section','#instructions>.short'],hint:true},
    {id:'about',label:['About','작품 정보','作品情報'],nodes:['#credits']},
  ],
  labyrinth:[
    {id:'generate',label:['New maze','새 미궁','新しい迷宮'],nodes:['#generate']},
    {id:'settings',label:settings,nodes:['#paused .code','#paused .settings']},
    {id:'help',label:controls,nodes:['#guide']},
  ],
};
export const sheetWorks=new Set(Object.keys(sheets));

export function mountSheet(work,guide,language,open){
  const sheet=sheets[work];
  if(!sheet || document.body.dataset.wwMode==='recording')return;
  guide.classList.add('ww-sheet');
  const content=guide.querySelector('#ww-content');
  const hint=guide.querySelector('#ww-description');
  const bar=document.createElement('div');
  bar.className='ww-tabs';
  bar.lang=['en','ko','ja'][language];
  bar.setAttribute('role','group');
  bar.ariaLabel=settings[language];
  if(sheet.length>1)content.before(bar);
  const parts=sheet.map(part=>{
    const panel=document.createElement('div');
    panel.id='ww-part-'+part.id;
    panel.className='ww-own';
    for(const selector of part.nodes){
      for(const node of document.querySelectorAll(selector)){
        node.hidden=false;
        panel.append(node);
      }
    }
    if(hint && part.hint){
      const before=part.hint===true?panel.firstChild:panel.querySelector(part.hint);
      if(before)before.before(hint);
    }
    content.before(panel);
    const button=document.createElement('button');
    button.type='button';
    button.dataset.part=part.id;
    button.textContent=part.label?.[language]??'';
    button.setAttribute('aria-controls',panel.id);
    button.addEventListener('click',()=>{select(part.id);guide.scrollTop=0;});
    bar.append(button);
    return {id:part.id,panel,button};
  });
  // One level for the whole work belongs with the other settings.
  const volume=guide.querySelector('#ww-volume-row');
  if(volume && sheet.length>1)(parts.find(part=>part.id==='settings')??parts[0]).panel.prepend(volume);
  function select(id){
    const chosen=parts.find(part=>part.id===id)??parts[0];
    for(const part of parts){
      part.panel.hidden=part!==chosen;
      part.button.ariaPressed=String(part===chosen);
    }
  }
  select();
  guide.addEventListener('ww-menu-open',event=>select(event.detail));
  document.addEventListener('ww-menu',event=>{
    if(guide.open)select(event.detail);
    else open(event.detail);
  });
}
