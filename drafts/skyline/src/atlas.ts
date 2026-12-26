// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
export interface Landmark {
  id: string
  name: string
  en: string
  city: string
  country: string
  height: number
  width: number // clearance for laying out the scene, not a surveyed dimension
  detail: string
  method: string
  ref: string
  levels: [number, string][]
  bearing: number
}

const database = 'https://www.skyscrapercenter.com/building/'
const building = (slug: string) => database + slug
const entries: [string, string, string, string, string, number, number, number, string, string, string, ...[number,string][]][] = [
 ['rio','리우 예수상','Christ the Redeemer','리우데자네이루','브라질',38,30,-.1,
  '두 팔을 펼친 조각상의 높이는 30m입니다. 코르코바두산의 고도를 빼고 8m 받침대를 포함했습니다.',
  'JuanG3D · 조각과 받침대 비율 보정','https://www.riotur.rio/o-que-fazer/cristoredentor',[8,'받침대 상단']],
 ['liberty','자유의 여신상','Statue of Liberty','뉴욕','미국',92.99,86,.03,
  '받침대 위에서 횃불 끝까지는 46.05m입니다. 받침대와 기초를 합친 46.94m가 조각상보다 89cm 높습니다.',
  'GoMeasure3D · 스캔 수평 보정, 포트 우드와 받침대 복원','https://www.nps.gov/stli/learn/historyculture/statue-statistics.htm',[46.94,'받침대 상단']],
 ['ben','엘리자베스 타워','Elizabeth Tower','런던','영국',96,19,-.24,
  '빅벤은 이 시계탑의 가장 큰 종을 부르는 이름입니다. 네 방향을 향한 시계판 위로 뾰족한 지붕이 이어집니다.',
  'ManySince910 · 시계탑 표면과 기하 모델','https://www.parliament.uk/about/living-heritage/building/palace/big-ben/facts-figures/'],
 ['giza','쿠푸왕의 대피라미드','Great Pyramid of Giza','기자','이집트',138.8,270,-.28,
  '한 변이 약 230m인 정사각형 위에 쌓았습니다. 처음에는 약 146.5m였고 현재 높이는 약 139m로 추정합니다.',
  'ianicolo · 사진측량 모델과 페트리의 석층 실측 기록을 토대로 재구성','https://digitalcommons.usf.edu/saskia/54/',[17,'북쪽 입구']],
 ['nseoul','남산서울타워','N Seoul Tower','서울','대한민국',236.7,46,.1,
  '남산의 해발고도를 빼고 구조물만 세웠습니다. 135.7m 높이의 탑신 위에 101m 철탑이 올라갑니다.',
  '서울시 제원 · 사진과 단면 비례로 재구성','https://futureheritage.seoul.go.kr/futureHeritageMeet/futureHeritage/view.do?htNo=3084',[135.7,'탑신 상단']],
 ['santiago','그란 토레 산티아고','Gran Torre Santiago','산티아고','칠레',300,65,-.25,
  '모서리를 깎은 유리 외벽이 위로 가며 좁아집니다. 건축가는 오벨리스크의 실루엣에서 형태를 가져왔습니다.',
  'Pelli Clarke & Partners · 입면과 사진 재구성','https://pcparch.com/work/gran-torre-santiago'],
 ['auckland','스카이 타워','Sky Tower','오클랜드','뉴질랜드',328,45,-.27,
  '지름 12m의 콘크리트 기둥을 여러 다리가 받칩니다. 주 전망대보다 위에 회전 레스토랑과 스카이덱이 있습니다.',
  'Engineering New Zealand · 단면과 시공 기록 재구성','https://www.engineeringnz.org/programmes/heritage/engineering-heritage-records/buildings/auckland-sky-tower/',[186,'주 전망대'],[220,'스카이덱']],
 ['eiffel','에펠탑','Eiffel Tower','파리','프랑스',330,145,-.21,
  '네 다리가 이루는 정사각형의 한 변은 125m입니다. 2022년에 방송 안테나를 추가해 전체 높이가 330m가 됐습니다.',
  'Johnson Martin · 철골 모델과 현대식 안테나','https://www.toureiffel.paris/fr/le-monument/chiffres-cle',[57,'1층'],[115,'2층'],[276,'3층']],
 ['tokyo','도쿄 타워','Tokyo Tower','도쿄','일본',333,104,-.19,
  '네 개의 다리를 잇는 격자 구조와 주황색·흰색 구간이 특징입니다. 두 전망대는 150m와 250m에 있습니다.',
  '일본 문화청 · 철골과 전망대 재구성','https://kunishitei.bunka.go.jp/bsys/maindetails/101/00009591',[150,'메인 데크'],[250,'톱 데크']],
 ['empire','엠파이어 스테이트 빌딩','Empire State Building','뉴욕','미국',443.2,145,-.41,
  '단계적으로 폭을 좁힌 석재 외벽과 금속 첨탑이 아르데코 양식의 윤곽을 만듭니다. 안테나가 62.2m를 더합니다.',
  'NanoRay · 지면 부속물 분리, 유리와 금속판 복원',building('empire-state-building/261'),[381,'건축 높이']],
 ['petronas','페트로나스 트윈 타워','Petronas Twin Towers','쿠알라룸푸르','말레이시아',451.9,150,.04,
  '두 동을 연결하는 2층 스카이브리지 아래로 대각선 지지대가 뻗습니다. 각각의 탑은 별 모양 평면을 기반으로 합니다.',
  'NanoRay · 쌍탑과 연결교 높이 보정','https://www.petronastwintowers.com.my/the-towers/the-stories/',[170,'스카이브리지']],
 ['taipei','타이베이 101','Taipei 101','타이베이','대만',508,93,.26,
  '대나무 마디를 닮은 여덟 단이 반복됩니다. 위로 갈수록 벌어지는 각 마디에 유리와 금속이 겹쳐 보입니다.',
  'Amyyu · 수직축 정렬과 외벽 분리',building('taipei-101/117'),[438,'최고 사용층']],
 ['one','원 월드 트레이드 센터','One World Trade Center','뉴욕','미국',546.2,88,-.37,
  '건축 높이는 미국 독립 선언 연도와 같은 1,776피트입니다. 삼각형 유리벽 여덟 면이 기단과 꼭대기를 연결합니다.',
  'NanoRay · 유리 외벽과 첨탑 분리',building('one-world-trade-center/98'),[386.5,'최고 사용층'],[541.3,'건축 높이']],
 ['cn','CN 타워','CN Tower','토론토','캐나다',553.33,62,.32,
  '콘크리트 다리 세 개가 한 줄기로 모입니다. 맨 위 방송 안테나까지 재면 롯데월드타워와 2.37m 차이입니다.',
  'zayshaa · 지형 분리, 안테나와 전망대 재질 복원','https://www.cntower.ca/plan-your-visit/at-the-tower/common-questions',[346,'주 전망대'],[447,'최상단 전망대']],
 ['lotte','롯데월드타워','Lotte World Tower','서울','대한민국',555.7,83,.286,
  '541m 지점에서 길이 11m의 스카이브리지가 양쪽을 잇습니다. 건축 높이는 554.5m, 맨 끝까지는 555.7m입니다.',
  'NanoRay · KPF 자료로 외장 핀, 상부와 스카이브리지 재구성',building('lotte-world-tower/88'),[497.6,'최고 사용층'],[541,'스카이브리지'],[554.5,'건축 높이']],
 ['makkah','메카 로열 클록 타워','Makkah Royal Clock Tower','메카','사우디아라비아',601,126,-.12,
  '아브라즈 알바이트 단지의 중앙 시계탑입니다. 시계판의 폭은 남북면 43m, 동서면 37m입니다. 금빛 초승달은 23m 크기입니다.',
  'Tripo HD 3.1 · SL Rasch 자료로 시계판과 호텔 외벽 재구성','https://www.sl-rasch.com/en/projects/the-makkah-royal-clock-tower/',[450,'시계판 중심 부근']],
 ['shanghai','상하이 타워','Shanghai Tower','상하이','중국',632,132,-.45,
  '외벽이 나선형으로 감기며 평면의 방향이 달라집니다. 철골로 짜인 도쿄 스카이트리보다 2m 낮습니다.',
  'NanoRay · 이중 외피와 층별 창호','https://www.gensler.com/projects/shanghai-tower',[583.4,'최고 사용층']],
 ['skytree','도쿄 스카이트리','Tokyo Skytree','도쿄','일본',634,86,.15,
  '한 변 약 68m의 삼각형에서 출발해 위로 갈수록 원에 가까워집니다. 나선형 전망 회랑 위로 방송 안테나가 이어집니다. 맨 위 피뢰침 끝이 634m입니다.',
  '도쿄 스카이트리·오바야시·IEICE · 강관, 회랑과 송신 안테나 재구성','https://www.tokyo-skytree.jp/group/pre-learning/skytree/construction/parts.php',[350,'덴보 데크'],[451.2,'소라카라 포인트'],[497,'게인 타워 시작'],[614,'방송 안테나 중심']],
 ['merdeka','메르데카 118','Merdeka 118','쿠알라룸푸르','말레이시아',680.5,108,.42,
  '접힌 듯한 유리 면을 따라 한쪽으로 치우친 첨탑이 올라갑니다. 사람이 사용하는 가장 높은 층은 502.8m입니다.',
  'NanoRay · 단면 비례와 유리 패널 재구성',building('menara-merdeka-maybank/10115'),[502.8,'최고 사용층'],[678.9,'건축 높이']],
 ['burj','부르즈 할리파','Burj Khalifa','두바이','아랍에미리트',829.8,180,.47,
  'Y자 평면을 이루는 세 날개가 위로 가면서 차례로 끝납니다. 건축 높이는 828m이며 최고점은 829.8m입니다.',
  'SDC PERFORMANCE · 커튼월과 층별 테두리 분리',building('burj-khalifa/3'),[584.5,'최고 사용층'],[828,'건축 높이']]
]

export const atlas = entries.map<Landmark>(([id,name,en,city,country,height,width,bearing,detail,method,ref,...levels]) =>
  ({id,name,en,city,country,height,width,bearing,detail,method,ref,levels}))
export const find = (id: string) => atlas.find(b => b.id===id)!
export const metres = (n: number) => String(Math.round(n*100)/100)
export const presets = [
 {title:'세계의 랜드마크',ids:['liberty','eiffel','lotte','skytree','burj']},
 {title:'서울과 도쿄',ids:['nseoul','tokyo','lotte','skytree']},
 {title:'롯데월드타워와 스카이트리',ids:['lotte','skytree']},
 {title:'2미터 차이',ids:['shanghai','skytree']},
 {title:'두 개의 철탑',ids:['eiffel','tokyo']},
 {title:'대서양 양쪽의 두 상징',ids:['liberty','ben']},
 {title:'비슷한 높이, 다른 구조',ids:['cn','lotte']},
 {title:'여섯 대륙',ids:['rio','liberty','giza','auckland','eiffel','lotte']},
 {title:'600미터를 넘어서',ids:['makkah','shanghai','skytree','merdeka','burj']},
 {title:'전체 높이순',ids:atlas.map(b=>b.id)}
]

// Keep existing deep links stable. Present the complete skyline as the first view.
export const startScene=presets.findIndex(p=>p.ids.length===atlas.length)
export const sceneOrder=[startScene,...presets.map((_,i)=>i).filter(i=>i!==startScene)]
