// SPDX-License-Identifier: GPL-3.0-only · © 2026 AIB Inc.
// Observations, fitted colours and coefficients are distinguished in docs/INK.md.
// Colour targets are relative to white paper. No review photographs ship in the work.
export type Kind = 'dye' | 'pigment' | 'gall';
export type Mica = 'gold' | 'silver' | 'blue' | 'green';
export type Resistance = 'low' | 'medium' | 'high';
export type Shade = 0 | 1 | 2 | 3;
export type Sheen = 1 | 2 | 3 | 4 | 5; // swab only, low, medium, high, monster
export type Flow = 'dry' | 'light' | 'regular' | 'slightlyWet' | 'wet' | 'veryWet' | 'estimate';
// Review conditions differ. These are ordinal observations on the stated
// copy paper, not a guarantee about a particular printer stock or pen.
export type CopyRating='none'|'trace'|'broad'|'some'|'all'|'broadHeavy'|'heavy'|'unrated';
export type CopyTest=readonly [weight:20|24|32, feather:CopyRating, bleed:CopyRating];
export interface Ink {
  id: string;
  maker: string;
  name: string;
  ko: string;
  hex: string;
  flow: Flow;
  dry: number;
  resistance: Resistance;
  shade: Shade;
  review: string;
  kind: Kind;
  /** Faster component in the wash, distinct from angle-dependent sheen. */
  split?: string;
  sheen?: [Sheen, string];
  mica?: [Mica, number];
  dryNote?: string;
  copy?: CopyTest;
}
const JH = 'J. Herbin', DI = 'Diamine', PI = 'Pilot Iroshizuku', RO = 'Robert Oster',
  SL = 'Sailor', RK = 'Rohrer & Klingner', OS = 'Organics Studio', TM = 'Troublemaker';
function ink(id: string, maker: string, name: string, ko: string, hex: string, flow: Flow, dry: number,
  resistance: Resistance, shade: Shade, review: string, options?: Partial<Pick<Ink, 'kind'|'split'|'sheen'|'mica'|'dryNote'|'copy'>>): Ink {
  return {id, maker, name, ko, hex, flow, dry, resistance, shade, review, kind: 'dye', ...options};
}
export const inks: Ink[] = [
  ink('chivor', JH, 'Emerald of Chivor', '에메랄드 오브 시버 시보르 에메로드 드 쉬보르', '096678', 'veryWet', 30, 'medium', 1, 'jherbin-1670-emerald-of-chivor', {copy:[32,'unrated','trace'],sheen:[3,'bf4935'], mica:['gold',.82]}),
  ink('rouge', JH, 'Rouge Hématite', '루즈 헤마타이트 적철석', 'cc3553', 'wet', 90, 'low', 0, 'jherbin-1670-rouge-hematite', {copy:[20,'trace','unrated'],sheen:[4,'aaa032'], mica:['gold',.55]}),
  ink('amethyste', 'Jacques Herbin', 'Améthyste de l’Oural', '우랄 자수정', '51326a', 'estimate', 35, 'medium', 1, 'jherbin-amethyste', {copy:[32,'broad','none'],sheen:[2,'b99652'], mica:['silver',.88]}),
  ink('lightning', DI, 'Blue Lightning', '블루 라이트닝', '109cd5', 'regular', 15, 'medium', 1, 'diamine-blue-lightning', {copy:[24,'some','unrated'],sheen:[1,'a73682'], mica:['silver',.82]}),
  ink('sands', DI, 'Golden Sands', '골든 샌즈', 'd49c2a', 'estimate', 50, 'low', 1, 'diamine-golden-sands', {copy:[32,'broad','none'],mica:['gold',1.2]}),
  ink('lustre', DI, 'Red Lustre', '레드 러스터', 'ba3e47', 'regular', 45, 'low', 1, 'diamine-red-lustre', {copy:[32,'trace','trace'],mica:['gold',.95]}),
  ink('warning', DI, 'Sailor’s Warning', '세일러스 워닝', 'd35362', 'dry', 50, 'low', 2, 'diamine-sailors-warning', {copy:[20,'broad','broad'],mica:['blue',.7]}),
  ink('frog', OS, 'Frog Green', '프로그 그린', '309247', 'dry', 20, 'low', 1, 'organics-studio-frog-green', {copy:[24,'some','broad'],mica:['gold',.91]}),
  ink('fairy', RO, 'Sparkle Fairy', '스파클 페어리', 'efb92c', 'dry', 40, 'low', 1, 'robert-oster-sparkle-fairy', {copy:[20,'trace','trace'],mica:['green',1]}),

  ink('nitrogen', OS, 'Nitrogen', '나이트로젠 로열 블루', '134fa2', 'estimate', 60, 'low', 0, 'organics-studio-nitrogen', {sheen:[5,'b02d73']}),
  ink('breakdown', DI, 'Communication Breakdown', '커뮤니케이션 브레이크다운', 'ad283c', 'light', 30, 'low', 1, 'diamine-communication-breakdown', {copy:[24,'all','broad'],sheen:[4,'9f9e37']}),
  ink('lilac', 'LAMY', 'Dark Lilac 2016', '다크 라일락', '542269', 'regular', 20, 'low', 2, 'lamy-dark-lilac', {copy:[20,'trace','none'],sheen:[3,'b49940']}),
  ink('kon', PI, 'Kon-peki', '콘페키 감벽', '1267c6', 'wet', 15, 'low', 1, 'pilot-iroshizuku-kon-peki', {copy:[24,'all','broad'],sheen:[2,'b4367e']}),
  ink('yama', PI, 'Yama-budo', '야마부도 산포도', '8b2b79', 'wet', 15, 'low', 2, 'pilot-iroshizuku-yama-budo', {copy:[24,'all','broad'],sheen:[3,'afa138']}),
  ink('tsutsuji', PI, 'Tsutsuji', '츠츠지 철쭉', 'd63180', 'wet', 30, 'low', 1, 'pilot-iroshizuku-tsutsuji', {copy:[24,'all','broad'],sheen:[3,'baaf3e']}),
  ink('momiji', PI, 'Momiji', '모미지 단풍', 'df2b55', 'wet', 15, 'low', 1, 'pilot-iroshizuku-momiji', {copy:[24,'all','broad'],sheen:[2,'e5a42d']}),
  ink('shin', PI, 'Shin-kai', '신카이 심해', '42599d', 'wet', 15, 'medium', 2, 'pilot-iroshizuku-shin-kai', {copy:[24,'all','trace'],sheen:[2,'b32d57']}),
  ink('fire', RO, 'Fire & Ice', '파이어 앤 아이스', '057fa5', 'regular', 30, 'low', 2, 'robert-oster-fire-and-ice', {sheen:[3,'bf3256'], dryNote:'≈30'}),
  ink('yomogi', SL, 'Manyo Yomogi', '만요 요모기', '047e96', 'wet', 15, 'medium', 2, 'sailor-manyo-yomogi', {copy:[24,'some','trace'],sheen:[3,'b53a76']}),

  ink('123', SL, 'Ink Studio 123', '잉크 스튜디오', '92889f', 'wet', 35, 'low', 3, 'sailor-ink-studio-set1', {copy:[24,'broadHeavy','broad'],split:'409387',dryNote:'20–50'}),
  ink('162', SL, 'Ink Studio 162', '잉크 스튜디오', '78a6a1', 'wet', 22, 'low', 2, 'sailor-ink-studio-set15', {copy:[24,'broadHeavy','broad'],split:'8d5683',dryNote:'15–30'}),
  ink('haha', SL, 'Manyo Haha', '만요 하하', '83a7d9', 'wet', 20, 'low', 3, 'sailor-haha', {copy:[24,'some','trace'],split:'1a9a74'}),
  ink('neko', SL, 'Manyo Nekoyanagi', '만요 네코야나기', 'a195df', 'wet', 30, 'low', 3, 'sailor-nekoyanagi', {copy:[24,'some','trace'],split:'288f99'}),
  ink('sirena', 'Vinta', 'Sirena', '시레나', '95b5ad', 'light', 15, 'low', 3, 'vinta-sirena', {copy:[24,'all','trace'],split:'ae646d'}),
  ink('kelp', TM, 'Kelp Tea', '켈프 티', '898875', 'regular', 30, 'low', 2, 'troublemaker-kelp-tea', {copy:[24,'some','none'],split:'a05370'}),
  ink('abalone', TM, 'Abalone', '아발론', '797fb6', 'regular', 30, 'low', 3, 'troublemaker-abalone', {copy:[24,'some','none'],split:'923d88'}),
  ink('milky', TM, 'Milky Ocean', '밀키 오션', '847cdb', 'regular', 20, 'low', 3, 'troublemaker-milky-ocean', {copy:[24,'some','trace'],split:'a539a4'}),

  ink('ina', PI, 'Ina-ho', '이나호 벼이삭', '978460', 'wet', 15, 'low', 2, 'pilot-iroshizuku-ina-ho', {copy:[24,'some','trace']}),
  ink('alt', RK, 'Alt-Goldgrün', '알트 골드그륀', '858945', 'regular', 40, 'low', 2, 'rohrer-and-klingner-alt-goldgrun', {copy:[24,'broad','broad']}),
  ink('honey', RO, 'Honey Bee', '허니 비', 'd69c56', 'regular', 30, 'low', 2, 'robert-oster-honey-bee', {copy:[24,'heavy','some']}),
  ink('caffe', RO, 'Caffè Crema', '카페 크레마', '956044', 'wet', 25, 'low', 2, 'robert-oster-caffe-crema', {sheen:[3,'423533']}),
  ink('sunset', 'Noodler’s', 'Apache Sunset', '아파치 선셋', 'fb8117', 'estimate', 35, 'low', 2, 'noodlers-apache-sunset', {copy:[32,'none','unrated']}),
  ink('copper', DI, 'Ancient Copper', '앤션트 카퍼 고대 구리', 'b44c29', 'slightlyWet', 30, 'low', 2, 'diamine-ancient-copper', {copy:[32,'broad','none'],sheen:[3,'603a30']}),
  ink('autumn', DI, 'Autumn Oak', '어텀 오크', 'ef8138', 'estimate', 30, 'low', 2, 'diamine-autumn-oak'),
  ink('blood', DI, 'Writer’s Blood', '라이터스 블러드', '612c42', 'wet', 60, 'medium', 1, 'diamine-writers-blood', {copy:[24,'heavy','all'],sheen:[2,'b87b51']}),
  ink('ox', DI, 'Oxblood', '옥스블러드', '792e3a', 'regular', 35, 'low', 0, 'diamine-oxblood', {copy:[32,'broad','none'],sheen:[2,'9aa14b']}),
  ink('grey', DI, 'Earl Grey', '얼 그레이', '807c8b', 'slightlyWet', 33, 'low', 2, 'diamine-earl-grey', {copy:[20,'trace','none'],sheen:[1,'b7b9c9']}),

  ink('salix', RK, 'Salix', '샐릭스 살릭스', '56679a', 'regular', 40, 'high', 3, 'rohrer-and-klingner-salix', {copy:[24,'broad','none'],kind:'gall'}),
  ink('scabiosa', RK, 'Scabiosa', '스카비오사', '79527c', 'dry', 40, 'medium', 2, 'rohrer-klingner-scabiosa', {copy:[20,'broad','unrated'],kind:'gall'}),
  ink('seiboku', SL, 'Sei-boku', '세이보쿠 청묵', '426692', 'wet', 40, 'high', 2, 'sailor-sei-boku', {copy:[20,'none','none'],kind:'pigment',sheen:[3,'653469']}),
  ink('kiwa', SL, 'Kiwa-guro', '키와구로 극흑', '322e34', 'wet', 40, 'high', 0, 'sailor-kiwa-guro', {copy:[24,'trace','none'],kind:'pigment',dryNote:'40 / 100'}),
  ink('black', SL, 'Jentle Black', '젠틀 블랙', '312828', 'wet', 30, 'medium', 0, 'sailor-jentle-black', {copy:[24,'trace','all'],sheen:[4,'655857']}),
];
export const bottles = new Map(inks.map(entry=>[entry.id,entry]));
export const reviewURL = (slug: string) => 'https://mountainofink.com/blog/' + slug;
export const quick = ['chivor','haha','kon','nitrogen','neko','yama','rouge','copper','sunset','sands','alt','kiwa'];
export interface Paper {
  name: string;
  label: string;
  hex: string;
  tooth: number;
  wick: number;
  retention: number;
  reflect: number;
  bleed: number;
  ghost: number;
  /** Same inks and nibs photographed on this specific 20 lb stock. */
  officeStudy?:true;
  /** How readily colour enters the sheet. Independent of lateral wicking. */
  uptake: number;
  /** Fixed formation pattern, local fibre scale, lay and unevenness of the sheet. */
  grain: {seed:number; length:number; angle:number; variation:number};
  note: string;
  review: string;
}
// Keep this order for saved pages. A profile represents the reviewed stock, not
// every paper of the same weight or brand. All coefficients are visual fits.
export const papers: Paper[] = [
  {name:'Tomoe River', label:'52 g/m²', hex:'faf9f4', tooth:.19, wick:.09, retention:1.26, reflect:1, bleed:.02, ghost:.65,
    uptake:.055, grain:{seed:0,length:1,angle:0,variation:1},
    note:'Thin and smooth. Rich sheen on the front, soft shadows on the back.',review:'notebook-review-nanami-crossfield'},
  {name:'Midori MD', label:'Cream', hex:'f9f2da', tooth:.45, wick:.14, retention:1.08, reflect:.87, bleed:.02, ghost:.38,
    uptake:.145, grain:{seed:31,length:1.34,angle:.79,variation:1.11},
    note:'Warm cream with a little tooth. Clear shading and a soft sheen.',review:'midori-md-notebook'},
  {name:'Leuchtturm1917', label:'A5', hex:'f8f4e7', tooth:.58, wick:.24, retention:.84, reflect:.58, bleed:.09, ghost:.51,
    uptake:.315, grain:{seed:68,length:.94,angle:-.53,variation:1.18},
    note:'A textured ivory sheet. Dark lines show through, with flecks of sheen in pools.',review:'notebook-review-leuchtturm-1917-notebook'},
  {name:'Rhodia Nº 18', label:'80 g/m²', hex:'f8f9f8', tooth:.24, wick:.12, retention:1, reflect:.28, bleed:.08, ghost:.22,
    uptake:.19, grain:{seed:103,length:.76,angle:1.18,variation:.76},
    note:'Smooth white vellum. Crisp fine lines with little sheen.',review:'copy-paper-conundrum'},
  {name:'Step Forward', label:'21 lb', hex:'f6f5ee', tooth:.37, wick:.19, retention:.75, reflect:.63, bleed:.02, ghost:.3,
    uptake:.235, grain:{seed:159,length:.81,angle:.37,variation:.98},
    note:'Wheat straw copy paper. Clean edges and some sheen in wet strokes.',review:'copy-paper-conundrum'},
  {name:'Wow Office Works', label:'20 lb', hex:'f0f1ed', tooth:.96, wick:.96, retention:.16, reflect:.025, bleed:.91, ghost:.25,
    officeStudy:true, uptake:.91, grain:{seed:228,length:1.5,angle:-1.08,variation:1.32},
    note:'Absorbs quickly. Dye follows the fibres and can reach the back.',review:'copy-paper-conundrum'},
];
