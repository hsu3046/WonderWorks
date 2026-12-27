// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { dice } from './loop.ts';
import { foundationCount, trayCount } from './bay.ts';

export const kinds = ['rabbit', 'bear', 'cat', 'penguin', 'frog', 'puppy', 'chick', 'seal'] as const;
export type Kind = typeof kinds[number];
export type Part = [x: number, y: number, z: number, rx: number, ry: number, rz: number, weight: number];
export interface Prize {
  label: string;
  mass: number;
  grip: number;
  length: number;
  color: string;
  parts: Part[];
}

// Measurements of the compressed cores, in mm, in the same local axes used by the pattern maker.
// Padding overhangs these volumes by a few mm. The last value allocates the stuffing by mass.
function seated(width: number, chin: number, deep: number, extra: Part[]): Part[] {
  const parts: Part[] = [
    [0, 27, 0, width, chin, deep, 54], [0, -35, 1, 44, 43, 39, 31],
  ];
  for (const s of [-1, 1]) {
    parts.push([s*28, -64, 23, 20, 17, 24, 5], [s*43, -29, 10, 14, 23, 16, 2]);
  }
  return parts.concat(extra);
}
export const prizes: Record<Kind, Prize> = {
  rabbit: { label:'모모 토끼', color:'#ffabc1', length:225, mass:.098, grip:.82,
    parts:seated(64, 54, 52, [[-29,102,0,16,35,13,1],[32,100,2,16,34,14,1]]) },
  bear: { label:'단풍 곰', color:'#f3b872', length:175, mass:.105, grip:.74,
    parts:seated(66, 55, 54, [[-49,69,-3,19,19,13,1],[49,69,-3,19,19,13,1]]) },
  cat: { label:'삼색 고양이', color:'#ffd797', length:179, mass:.089, grip:.68,
    parts:seated(67, 52, 51, [[-44,69,0,16,21,14,1],[44,69,0,16,21,14,1],[32,-55,-32,15,15,24,2]]) },
  penguin: { label:'소다 펭귄', color:'#8bcbef', length:171, mass:.091, grip:.60,
    parts:[[0,23,0,62,56,53,49],[0,-29,1,57,49,49,40],[-27,-70,21,24,11,24,4],[27,-70,21,24,11,24,4],
      [-55,-23,5,15,27,15,1],[55,-23,5,15,27,15,1]] },
  frog: { label:'멜론 개구리', color:'#a6df9a', length:180, mass:.083, grip:.75,
    parts:seated(68, 47, 52, [[-39,69,2,22,22,18,2],[39,69,2,22,22,18,2]]) },
  puppy: { label:'라일락 강아지', color:'#c7b0f5', length:174, mass:.094, grip:.92,
    parts:seated(63, 53, 51, [[-64,21,2,16,41,21,3],[64,21,2,16,41,21,3]]) },
  chick: { label:'망고 병아리', color:'#ffda75', length:127, mass:.061, grip:.64,
    parts:[[0,8,0,60,47,54,55],[0,-19,1,56,34,50,34],
      [-54,-11,3,15,20,23,2],[54,-11,3,15,20,23,2],[-23,-47,18,16,9,19,3],[23,-47,18,16,9,19,3],[0,-10,-44,16,14,14,1]] },
  seal: { label:'우유 물범', color:'#dfd7c9', length:228, mass:.133, grip:.70,
    parts:[[-48,3,10,58,52,50,46],[20,-5,-8,75,46,48,44],
      [-32,-36,40,27,14,25,3],[-32,-36,-24,26,14,25,3],[94,11,9,25,10,17,2],[94,11,-23,25,10,17,2]] },
};

export interface Stock {
  kind: Kind; scale: number; x: number; y: number; z: number; pitch: number; yaw: number; roll: number;
}
export type Edition = 'mix' | 'mini' | 'big';
export const editions = {
  mix: { name:'모둠 인형', span:1, hint:'크기와 무게가 다른 인형이 섞여 있어요.' },
  mini: { name:'미니 마스코트', span:.58, hint:'작은 집게로 가벼운 마스코트를 노려 보세요.' },
  big: { name:'점보 인형', span:1.15, hint:'큰 인형의 무거운 머리 아래에 집게를 걸어 보세요.' },
};
export const initialSeed = 27;
export function stock(edition: Edition, seed: number): Stock[] {
  const rng = dice(seed);
  const list: Stock[] = [];
  const one = (kind:Kind, scale:number, x:number, y:number, z:number, pitch:number, yaw:number, roll:number) => {
    if (seed !== initialSeed) {
      // The extra-long seal needs its own bay in a large tray.
      if(kind!=='seal')kind=rng.pick(kinds.slice(0,7));
      yaw += rng.between(-.45,.45);
      roll += rng.between(-.27,.27);
      scale *= rng.between(.93,1.03);
    }
    list.push({ kind, scale, x, y, z, pitch, yaw, roll });
  };
  if (edition==='mix') {
    // Loose prizes face the window. Little mascots fill the gaps in front of their feet.
    one('cat',.94,-.250,.077,.171,.004,.12,-.012);
    one('penguin',1.09,-.038,.094,.165,-.06,-.22,.012);
    one('frog',.81,.156,.101,.186,-.46,-.60,-.8);
    one('rabbit',.56,-.351,.061,.257,-.22,.53,-.62);
    one('bear',.47,-.156,.052,.267,-.48,-.53,.37);
    one('puppy',.60,.043,.095,.253,-.97,-.56,.81);
    one('cat',.48,.145,.059,.267,-.17,.35,.52);
    // Three large mascots and a side sleeper form a backstop against the acrylic.
    one('rabbit',1.48,-.551,.128,-.301,-.14,.34,.07);
    one('bear',1.19,-.344,.104,-.321,-.08,-.13,-.07);
    one('puppy',1.44,-.089,.13,-.321,-.12,.04,-.19);
    one('cat',1.31,.119,.124,-.320,-.22,-.41,.21);
    one('bear',1.08,-.560,.102,-.021,-.27,.43,-.05);
    one('puppy',.82,-.412,.094,-.001,-.84,-.44,.27);
    one('penguin',.70,-.282,.069,-.025,-.89,-.12,.41);
    one('rabbit',.97,-.140,.084,-.015,-.07,.14,-.07);
    one('frog',.83,.004,.092,.013,-1.24,.4,-.42);
    one('bear',.91,.145,.087,.013,-.73,-.23,.23);
    // The pockets between the rows take keychain-size prizes. Vary the lean and the amount of fill.
    const tuck=(kind:Kind,scale:number,x:number,y:number,z:number,pitch:number)=>{
      one(kind,scale,x,y,z,pitch,rng.between(-.84,.84),rng.between(-.83,.83));
    };
    tuck('frog',.52,-.618,.228,-.229,-.55);
    tuck('rabbit',.52,-.455,.241,-.212,-1.43);
    tuck('puppy',.54,-.327,.218,-.212,-.02);
    tuck('cat',.57,-.211,.242,-.231,-.65);
    tuck('penguin',.46,-.025,.237,-.224,-.81);
    tuck('bear',.59,.057,.265,-.215,-1.28);
    tuck('frog',.46,.153,.242,-.227,-.4);
    tuck('rabbit',.48,-.350,.075,.097,-.42);
    tuck('cat',.51,-.146,.068,.098,-1.26);
    tuck('puppy',.58,.068,.068,.106,-.44);
    tuck('penguin',.71,-.626,.303,-.015,-.27);
    tuck('cat',.74,-.455,.369,-.004,-.52);
    tuck('bear',.69,-.293,.324,-.010,-1.19);
    tuck('frog',.62,-.173,.321,.025,-.57);
    tuck('rabbit',.7,-.049,.36,-.006,-.94);
    tuck('puppy',.65,.095,.33,.011,-.38);
    tuck('penguin',.55,.176,.331,.081,-1.16);
    // Top layer is loose, so a misaligned arm can push a toy down to the lip.
    one('frog',1.04,-.444,.416,-.310,-.45,.26,.31);
    one('seal',1.14,-.243,.417,-.235,-.23,.015,-.10);
    one('rabbit',.91,.020,.442,-.268,-.56,-.52,.14);
    one('chick',1.10,.113,.444,-.231,-.26,-.58,.17);
    tuck('cat',.48,-.108,.49,-.226,-.75);
    tuck('puppy',.49,-.555,.51,-.245,-.64);
    tuck('frog',.51,-.351,.485,-.227,-1.13);
    one('chick',.65,-.058,.082,.261,-.45,.32,-.48);
    one('seal',.51,.043,.335,-.286,-.30,.16,.31);
    // A second loose group alongside the front seats. Leave room between the
    // heads for the paddles to actually get under a cheek or hook a collar.
    one('bear',1.18,.335,.119,.15,-.27,-.35,.33);
    one('puppy',1.06,.555,.113,.171,-.5,.57,-.57);
    one('penguin',.51,.249,.087,.258,-.25,.92,1.3);
    one('frog',.53,.382,.051,.262,-1.16,.27,.58);
    one('rabbit',.47,.479,.094,.26,-.2,-.34,-1.04);
    one('chick',.73,.598,.106,.256,-.48,-.69,.34);
    one('penguin',1.43,.335,.13,-.318,-.11,.11,-.08);
    one('bear',1.54,.557,.13,-.305,-.11,-.36,.08);
    one('cat',.91,.292,.082,.011,-.67,.46,-.26);
    one('puppy',.86,.445,.082,-.019,-.18,-.04,-.11);
    one('bear',.93,.591,.095,.016,-.35,-.31,.16);
    // The extra depth accommodates a whole row, some lying on their backs.
    const middle:Kind[]=['frog','chick','cat','penguin','rabbit','bear','frog','rabbit'];
    middle.forEach((kind,i)=>{
      one(kind,[.86,1.24,.92,.93,.86,.98,.9,.95][i],-.575+i*.165,.098,-.147+(i%2)*.008,
        [-.29,-.61,-1.15,-.12,-.61,-.39,-.88,-.36][i],rng.between(-.33,.29),rng.between(-.22,.21));
    });
    for(let i=0;i<9;i++){
      tuck(kinds[(i*3+1)%7],rng.between(.48,.75),-.592+i*.147,.255+(i%3)*.017,-.077,rng.between(-1.36,-.12));
    }
    tuck('penguin',.51,.263,.254,-.212,-1.13);
    tuck('frog',.61,.409,.24,-.223,-.39);
    tuck('cat',.54,.574,.259,-.207,-.51);
    tuck('chick',.96,.214,.346,-.035,-.28);
    tuck('rabbit',.71,.372,.371,.02,-.75);
    tuck('cat',.86,.518,.361,-.029,-.27);
    tuck('bear',.56,.256,.069,.098,-.71);
    tuck('puppy',.51,.467,.082,.081,-.3);
    // Several broad silhouettes break up the finer pile of keychain prizes.
    one('rabbit',1.17,.339,.476,-.254,-.48,.18,.28);
    one('frog',1.11,.538,.456,-.212,-.42,-.29,-.34);
    one('seal',.94,.382,.546,-.101,-.06,-.53,.11);
    one('puppy',.91,-.49,.48,-.104,-.24,.37,.23);
    tuck('penguin',.75,-.299,.438,-.081,-.84);
    tuck('chick',1.12,-.093,.436,-.072,-.59);
    tuck('bear',.82,.108,.423,-.084,-.22);
  } else if (edition==='mini') {
    // Keep the exit clear on the first two rows. The remaining three rows
    // extend all the way across the wider floor, with two looser layers on top.
    for(let i=0;i<7;i++)one(kinds[(i+1)%6],rng.between(.62,.72),-.317+i*.152,.065,.184,-.06,rng.between(-.32,.31),rng.between(-.07,.07));
    for(let row=1;row<=4;row++)for(let col=0;col<(row===1?10:12);col++){
      const x=row===1?-.335+col*.105:-.604+col*.11;
      one(kinds[(row*3+col)%6],rng.between(.54,.72),x,.109,.203-row*.136,rng.between(-1.2,.15),rng.between(-.72,.72),rng.between(-.39,.39));
    }
    for(let i=0;i<12;i++)one(kinds[(i+1)%7],.62,-.603+i*.109,.266,-.182,rng.between(-1.2,-.4),rng.between(-.3,.3),rng.between(-.48,.48));
    for(let i=0;i<10;i++)one(kinds[(i+2)%7],rng.between(.46,.56),-.335+i*.105,.054,.279,-.33,.18-i*.055,rng.between(-.36,.36));
    for(let i=0;i<10;i++)one(i===5?'seal':kinds[(i+3)%7],rng.between(.49,.65),-.60+i*.131,.29,-.021,-.49,rng.between(-.51,.51),rng.between(-.46,.46));
    for(let i=0;i<10;i++)one(kinds[i%6],rng.between(.59,.77),-.6+i*.133,.31,-.333,-.09,rng.between(-.45,.39),rng.between(-.31,.31));
    for(let i=0;i<8;i++)one(i===2?'seal':kinds[(i+4)%7],rng.between(.49,.63),-.55+i*.156,.423,-.242,-.17,rng.between(-.24,.25),rng.between(-.43,.35));
    for(let i=0;i<9;i++)one(kinds[(i+4)%7],rng.between(.54,.72),-.58+i*.142,.415,-.101,-.69,rng.between(-.56,.58),rng.between(-.38,.33));
  } else {
    one('penguin',1.28,-.226,.106,.149,-.06,.2,-.04);
    one('bear',1.38,.053,.116,.163,-.09,-.48,.08);
    one('puppy',1.37,-.528,.152,-.285,-.31,.50,.18);
    one('rabbit',1.3,-.275,.163,-.317,-.31,.1,.2);
    one('cat',1.47,-.015,.16,-.305,-.53,-.23,-.21);
    // Clear the ears of the two larger prizes underneath, including restocks
    // where a tall rabbit replaces the chick. Let gravity seat the upper row.
    one('frog',1.20,-.405,.436,-.152,-.49,.47,.31);
    one('seal',1.36,-.055,.373,-.196,-.25,-.07,-.16);
    one('chick',1.28,.096,.407,-.008,-.52,-.45,.21);
    one('puppy',.92,.549,.354,.095,-.16,-.61,.28);
    one('rabbit',.85,-.333,.08,.252,-.58,.43,-.36);
    one('bear',.72,-.087,.09,.259,-.55,-.2,.23);
    one('frog',1.36,.303,.128,.156,-.13,-.23,.09);
    one('cat',1.39,.54,.127,.151,-.14,-.34,.05);
    one('bear',1.5,.246,.152,-.302,-.33,.14,.21);
    one('penguin',1.49,.502,.146,-.299,-.12,-.19,-.08);
    one('rabbit',1.23,-.552,.118,-.073,-.26,.54,-.17);
    one('chick',1.45,-.313,.108,-.084,-.44,.29,.06);
    one('puppy',1.34,-.052,.116,-.071,-.47,-.18,.21);
    one('cat',1.24,.206,.127,-.081,-.22,-.36,-.23);
    one('rabbit',1.34,.483,.168,-.078,-.41,-.41,-.18);
    one('seal',1.27,.384,.366,-.19,-.08,-.36,.11);
    one('bear',1.11,.21,.355,.055,-.39,.04,.25);
  }
  const baseLength=list.length;
  if(baseLength!==foundationCount[edition])throw Error('Incomplete base layer');

  // Vary the way the toys land as well as the patterns. A separate stream
  // keeps the lower tray reproducible when adding or changing the top layer.
  const scatter=dice(seed*7919+({mix:4,mini:6,big:13})[edition]);
  const vary=(amount:number)=>scatter.between(-amount,amount);
  if(edition!=='mix')for(const item of list){
    const little=edition==='mini';
    item.x+=vary(little?.011:.006);
    item.z+=vary(.009);
    item.yaw+=vary(.42);
    item.pitch+=vary(little?.48:.16);
    item.roll+=vary(little?.72:.26);
  }
  // Centimetres along the two rails. Stagger alternate drops in height
  // so that the heavier bodies can nestle between neighbouring ears.
  const toss=(kind:Kind,scale:number,x:number,z:number,angle:number,roll:number,yaw:number,y:number)=>{
    one(kind,scale,x*.01+vary(.012),y,z*.01+vary(.012),angle+vary(.11),yaw+vary(.15),roll+vary(.13));
  };
  if(edition==='mix'){
    // Mixed pairs of seated plush, side sleepers, a couple facing away,
    // and a loose shoulder by the chute where an arm can reach the lower layer.
    const upper:[Kind,number,number,number,number,number,number,number][]=[
      ['puppy',1.07,-56,-30,-.39,.61,.51,.54],
      ['penguin',1.19,-37,-31,-.16,-.24,.61,.67],
      ['bear',.80,-18,-33,-.79,1.56,.09,.48],
      ['rabbit',1.18,1,-30,-.44,.51,-.31,.61],
      ['chick',1.23,21,-32,-.27,-1.06,.41,.51],
      ['cat',1.16,39,-31,-.23,-.7,-.39,.66],
      ['frog',.91,56,-32,.13,.46,-.74,.49],
      ['bear',1.12,-58,-13,-.07,-.49,.51,.67],
      ['cat',.94,-42,-14,-.69,.26,-.38,.49],
      ['chick',1.11,-25,-14,-1.2,-.82,.12,.64],
      ['frog',1.01,-8,-15,-.62,-1.05,.54,.45],
      ['puppy',1.18,9,-12,-.51,.38,.15,.68],
      ['rabbit',.9,26,-16,-.83,1.14,2.21,.48],
      ['penguin',.88,44,-13,-.36,-.6,-.43,.53],
      ['bear',.97,59,-12,-.32,.83,-.27,.64],
      ['chick',.81,-34,1,-.55,.66,.73,.47],
      ['rabbit',.87,-18,1,-.76,-.53,-.11,.63],
      ['penguin',.86,-4,2,-1.19,.45,2.72,.45],
      ['bear',1.00,11,3,-.27,-.75,-.51,.52],
      ['frog',.92,28,1,-.5,.42,.49,.66],
      ['cat',.99,43,4,-.24,-.71,-.59,.44],
      ['chick',.90,59,4,-.32,.1,-1.18,.54],
      ['chick',.66,1,17,-.8,.58,-.23,.39],
      ['rabbit',.84,15,17,-.45,1.23,-.18,.57],
      ['puppy',.79,30,19,-.28,-.29,.46,.44],
      ['cat',.71,44,19,-.72,-.59,-.48,.6],
      ['penguin',.89,56,17,-.26,.47,-.28,.38],
      ['seal',1.03,-47,-23,-.16,.04,-.42,.821],
      ['rabbit',.81,-28,-19,-1.12,.48,.72,.81],
      ['frog',.87,-11,-27,-.31,-.22,.44,.76],
      ['chick',.89,11,-24,-.49,.72,-.54,.81],
      ['bear',1.12,32,-11,-.24,.35,-.42,.84],
      ['puppy',.88,53,-4,-.35,-1.18,-.7,.78],
      ['penguin',.74,21,12,-.45,.32,.22,.758],
    ];
    for(const [kind,scale,x,z,pitch,roll,yaw,y] of upper){
      // The tiny mascots underneath occupy crevices. Broad bodies bridge
      // them, with a lower shoulder toward the player and taller back corners.
      const bulk=z<0?1.26:z<10?1.16:1.10;
      toss(kind,scale*bulk,x,z,pitch,roll,yaw,y);
    }
  }else{
    const small=edition==='mini';
    // Keep the forward left corner clear of the temporary refill gate.
    const pockets=small
      ? [[12,-60,60,-34],[11,-59,58,-22],[12,-60,60,-10],[8,-31,58,2],[7,-32,58,13],[6,-29,57,24]]
      : [[5,-53,53,-29],[5,-55,54,-7],[4,-26,52,15]];
    for(const [count,left,right,z] of pockets){
      for(let i=0;i<count;i++){
        const x=left+(right-left)*i/(count-1);
        const scale=small?scatter.between(.64,.88):scatter.between(1.32,1.56);
        const kind=scatter.pick(kinds.slice(0,7));
        const height=(small?.365:.51)+((i+Math.round(z))&1)*(small?.109:.157)+vary(.041);
        toss(kind,scale,x,z,scatter.between(-1.31,.25),vary(1.42),vary(1.12),height);
      }
    }
  }
  if(list.length!==trayCount[edition])throw Error('Incomplete prize tray');
  return list;
}
