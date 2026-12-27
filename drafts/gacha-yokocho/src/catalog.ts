// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Product facts transcribed from the linked Japanese releases. The headlines,
// translations, models and artwork are our own. Indices are stable save IDs.
export type Line = {
  id: string, ko: string, jp: string, headline: string, caption: string, date: string,
  maker: string, url: string, price: number, colors: string[], items: string[],
  group: '동물'|'간식'|'소품', light: boolean
}
function line(id:string, group:Line['group'], ko:string, jp:string, headline:string, caption:string, date:string,
              code:string, price:number, colors:string, items:string, light=false):Line {
  const bandai = /^\d+$/.test(code), arts = code.startsWith('Y')
  return {
    id, group, ko, jp, headline, caption, date, price, light,
    maker: bandai ? 'BANDAI' : arts ? 'TAKARA TOMY A.R.T.S' : 'KITAN CLUB',
    url:bandai ? 'https://gashapon.jp/products/detail.php?jan_code='+code :
      arts ? 'https://www.takaratomy-arts.co.jp/items/item.html?n='+code : 'https://kitan.jp/products/'+code+'/',
    colors:colors.split(' ').map(c=>'#'+c), items:items.split('|')
  }
}
export const catalog = [
  line('soda','간식','여행하는 찻집','旅する喫茶 ミニチュアチャーム','旅する喫茶','空をうつす、クリームソーダ','2023.12','4549660939399000',400,'a5e1eb dff6f1 134052 ff465a','추억의 초록|푸른 하늘|해 질 녘|노을빛|밤하늘|시크릿'),
  line('cat','동물','기다리는 고양이 3','まちぼうけ猫3','ねこの時間','ちょこんとおすわり、第三弾','2023.04','4549660939832000',300,'ffcf85 fff4db 663830 d7523c','고등어 태비 아기 고양이|샴 믹스 아기 고양이|치즈 태비|흰 고양이|랙돌'),
  line('station','소품','미니 가샤폰 기계','ガシャポンステーション ミニチュアチャーム','ミニステーション','小さなカプセルがいっぱい！','2024.12','4582769701528000',300,'26569b 78ccf0 fdf6d2 ff374f','화이트|핑크|라이트 블루|민트 그린|퍼플'),
  line('sushi','간식','기다리는 초밥','まちぼうけ お寿司の場合','すし日和','にぎりと巻き、お皿つき','2023.02','4549660792734000',300,'8a111d d3312c fff2c6 1b2c41','참치 대뱃살|참치|달걀|단새우|오이 김초밥'),
  line('camera','소품','캐논 미니어처 카메라','Canon ミニチュアカメラコレクション','名機の記憶','CAMERA  MINIATURES','2026.02','4582769742583000',500,'1d232a 645c56 f6f2dc d4342a','IV Sb · 50mm|7S · 50mm|F-1 · 55mm|EOS 5D Mark II · 24–70mm|EOS R1 · 70–200mm'),
  line('bird','동물','작은 새의 왕관','王様気鳥 -おうさまきどり-','小鳥の王様','今日はみんなが主役です','2025.07','Y093333',300,'aeda91 fff7d7 27463c e95c37','까마귀|흰머리오목눈이|초록 사랑앵무|파랑 사랑앵무'),
  line('deep','동물','빛나는 심해 친구들','光るまちぼうけ 深海のなかまの場合','深海のなかま','暗い海で、ふわっと光る','2026.06','4582770026818000',400,'081437 2346a9 89fcff e9447a','우무문어|대왕해파리|대왕쥐며느리|실러캔스|초롱아귀',true),
  line('bread','간식','불이 켜지는 빵집','光るまちぼうけ パンの場合','パンのあかり','こんがり焼けたミニライト','2024.10','4570118185204000',400,'fff2b7 f8b979 6f321a a9262d','식빵|토스트|멜론빵|초코 소라빵|크림빵',true),
  line('cafe','간식','쇼와 다방 미니어처','不純喫茶ドープ ミニチュアコレクション','昭和の喫茶店','夜ふかしのデザート','2023.11','4570117988394000',400,'f597bf ffe3c7 642450 008a8e','멜론 크림소다|블루 하와이 크림소다|딸기 크림소다|쇼와 푸딩|입간판|체리'),
  line('retro','소품','기다리는 레트로 가전','まちぼうけ レトロ家電の場合','レトロ家電','なつかしのわが家へ','2026.09','4582770054576000',300,'ffe484 f0934e 273958 2a8586','브라운관 TV|전기밥솥|다이얼 전화|토스터|라디오 카세트'),
  line('fish','동물','비 오는 날의 금붕어','めじるしアクセサリー 雨空金魚','雨空金魚','きらめく水の中で','2025.07','4582769842245000',300,'def0f4 55c0d3 143760 c1252d','사라사 유금|슈킨|툭눈금붕어|칼리코|옐로 코멧|유리 어항'),
  line('button','소품','자판기 버튼 자석','自動販売機ボタンマグネット','自販機ボタン','つめた～い？ あたたかい？','2022.10','4549660777359000',400,'095fad 39afd7 f9ffc1 ee2c30','차가운 음료 150엔|차가운 음료 품절|따뜻한 음료 120엔|따뜻한 음료 품절|판매 중 표지'),
  line('quiz','소품','퀴즈 버저','早稲田式クイズ早押し機 ミニチュアコレクション','早押しクイズ','ピンポン！ ひらめいた！','2024.09','4582769681486000',500,'d8342a f68d27 fff3bf 1a2965','빨강 버튼|파랑 버튼|초록 버튼|노랑 버튼|정답 판정기'),
  line('guitar','소품','펜더 기타 컬렉션','Fender Miniature Collection','GUITAR','ELECTRIC  •  BASS','2025.02','4570118143815000',500,'18182d 703a57 fff0bf ec4936','스트라토캐스터 블랙|스트라토캐스터 선버스트|텔레캐스터 버터스카치|프레시전 베이스 화이트|재즈 베이스 선버스트'),
  line('matcha','간식','녹차 디저트 참','ナナズグリーンティー ミニチュアチャーム','抹茶日和','ちいさな和のおやつ','2024.11','4582769682230000',400,'526938 96aa5c fff4d7 972039','말차 경단 파르페|말차 롤케이크|말차 크림 안미츠|흑임자 크림 안미츠|말차와 콩가루 생초콜릿'),
  line('cone','간식','불이 켜지는 슈거콘','ヨーロピアンシュガーコーンライト','光るアイス','パリッと、あまい時間','2024.06','europeanlight',500,'623123 ad705b fff1c7 d94054','바닐라|스트로베리|쇼콜라|행복한 캐러멜',true),
  line('fruit','간식','기다리는 과일','まちぼうけ　果物の場合','果物だより','とれたてフレッシュ！','2023.10','4549660726791000',300,'fff2b9 fce58a 8a1f37 259b80','딸기|체리|바나나|사과|파인애플'),
  line('mushroom','소품','보석빛 버섯','きれいなきのこ','きれいなきのこ','森の奥の小さな宝石','2019.06','kireina_kinoko',300,'163d41 44685c fff3d8 cf6571','블루|레드|핑크|옐로|그린|퍼플'),
  line('dog','동물','기다리는 강아지','まてぼうけ 犬','まて！ いぬ','ごほうびはまだかな？','2024.02','4570118149671000',300,'e7ddbf fffbe8 482820 258b79','골든 리트리버|검정 시바|빨강 시바|토이 푸들|포메라니안'),
  line('vintage','소품','가챠 속의 가챠','ガチャのガチャ。 ～わくわくサプライズ～','ガチャの中身','手のひらサイズの販売機','2023.09','Y074264',200,'ffdb45 ffea97 162b70 f02d3b','화이트 A|화이트 B|화이트 C|세월이 흐른 화이트|옐로'),
  line('bug','동물','공벌레 고리','だんごむし　まるまるスイング','だんごむし','ころんとまるまる','2019.06','4549660377412000',500,'223759 799fb4 eaf5ff 9f2633','검정|흰색|하늘색|분홍|보라')
]
export const total = catalog.reduce((n,l)=>n+l.items.length,0)
export const itemKey = (index:number,kind:number) => catalog[index]!.id+'-'+kind
export const offset = (index:number) => catalog.slice(0,index).reduce((n,l)=>n+l.items.length,0)
