// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
const ko = {
  branch:'곁길 탐험', returnTrip:'곁길을 따라 천창 호수로', forward:'다시 천창 호수에서 출발합니다',
  title:'물이 잠든 곳', caption:'WHERE WATER SLEEPS', guide:'동굴 수첩', tools:'탐험 설정', close:'닫기',
  zones:['천창 호수','석주의 숲','낙수 협곡','별빛 수로','잠긴 회랑'],
  see:['물속 수초','석회 웅덩이','폭포 아래','발광 유충','물고기 떼'],
  notes:[
    '천창에서 내려온 햇살이 호수 바닥에 물결무늬를 만듭니다. 바위에 뿌리내린 고사리 아래, 물고기 떼가 얕은 물을 오갑니다. 가까운 수면을 눌러 보세요.',
    '석회질 물방울이 천장에 남긴 종유석과 바닥에서 자란 석순이 만나 석주가 됩니다. 고갯길에서 위를 올려다보면 낮은 천장을 지나 날아온 박쥐가 보입니다.',
    '돌고개를 넘으면 두 번째 호수로 쏟아지는 지하수가 보입니다. 큰 물줄기의 낙차는 약 18.5m입니다. 아래로 내려가며 폭포가 어느 쪽에서 들려오는지 따라가 보세요.',
    '높이가 낮아진 천장 아래로 발광 유충의 가느다란 포획실이 늘어져 있습니다. 손전등을 끄면 물 위에 비치는 작은 불빛이 더 또렷해집니다.',
    '두 번째 호수 아래로 약 3m 잠수합니다. 어두운 물길을 건너는 빛깔 옅은 물고기와 머리 위에서 흔들리는 반영을 찾아보세요. 마지막 석주 곁에서 다시 물 밖으로 나옵니다.',
  ],
  play:'재생', pause:'일시 정지', sound:'소리', photo:'사진 저장', reset:'처음으로', lamp:'손전등', pointer:'마우스 이동', aim:'손전등 비추기',
  full:'전체 화면', shrink:'전체 화면 종료', auto:'자동 탐험', stop:'직접 탐험', repeat:'다시 탐험', done:'탐험을 마쳤습니다',
  route:'탐험 경로', jump:'이곳으로 이동', next:'다음', back:'이전', controls:'조작법', settings:'설정',
  elevation:'첫 호수 기준', depth:'수심',
  move:'이동', look:'둘러보기', drag:'드래그', wheel:'휠', follow:'경로 따라 이동', dive:'하강 · 상승', fast:'빠른 이동', slow:'보통 이동',
  touchMove:'왼쪽을 밀어 이동', touchLook:'오른쪽을 밀어 둘러보기', touchDive:'화살표를 길게 눌러 하강 · 상승',
  up:'상승', down:'하강', splash:'물결 만들기', tap:'수면 터치', click:'수면 클릭', hide:'화면 정리', unhide:'조작부 표시',
  quality:'화질', adaptive:'자동', fine:'높음', smooth:'가볍게', speed:'자동 탐험 속도', language:'언어',
  intro:'천창의 빛을 따라 지하 호수에서 깊은 물길까지', loading:'동굴을 불러오는 중', prepare:'빛과 물결을 준비하는 중',
  retry:'다시 시도', longer:'처음 여는 기기에서는 조금 더 걸릴 수 있습니다.', fallback:'녹화 영상', failed:'실시간 탐험에는 WebGL 2가 필요합니다.',
  watch:'녹화 영상 · 30초 · 무음',
  credits:'제작에 쓰인 자료',collection:'원더웍스 소장 자료',minerals:'암석과 광물 스캔',wildlife:'물고기·수초·박쥐',recordings:'현장 녹음',sources:'전체 출처와 이용 조건 저장',
  noVideo:'녹화 영상을 불러오지 못했습니다.', broken:'사진을 저장하지 못했습니다.', shot:'사진을 저장했습니다',
  fictional:'실제 지형과 생태에서 영감을 얻어 구성한 가상의 동굴입니다.', lightOn:'손전등 켜짐', lightOff:'손전등 꺼짐',
  tip:'동굴 수첩에서 원하는 구간으로 이동할 수 있습니다.', heading:'경로로 복귀', tourPause:'탐험 일시 정지',
};
export type Copy=typeof ko;
const en:Copy = {
  branch:'Side path',returnTrip:'Following the other bank to Skylight Lake',forward:'A new circuit from Skylight Lake',
  title:'Where Water Sleeps', caption:'KARST CAVERN', guide:'Field notes', tools:'Exploration settings', close:'Close',
  zones:['Skylight Lake','Pillar Grove','The Cataract','Star Channel','Drowned Hall'],
  see:['Water grass','Rimstone pools','Plunge pool','Glowworms','Pale fish'],
  notes:[
    'Light from the sinkhole draws rippling patterns on the lake bed. Beneath the ferns on the banks, shoals of fish slip through the shallows. Tap the water nearby.',
    'A stalactite growing down from the ceiling can meet a stalagmite growing up from the floor. Look between these joined columns for bats sweeping over the pass.',
    'Over the saddle, groundwater plunges about 18.5 m into a second lake. As you descend, listen for the changing direction of the falls.',
    'Glowworm larvae suspend strands of sticky silk from the low ceiling. Switch off the lamp and watch small lights tremble in the current.',
    'Descend about three metres into the second lake. Follow the pale fish and look up at the reflections overhead. The path resurfaces beyond the last columns.',
  ],
  play:'Play',pause:'Pause',sound:'Sound',photo:'Save photo',reset:'Start over',lamp:'Headlamp',pointer:'Move mouse',aim:'Aim light',
  full:'Full screen',shrink:'Exit full screen',auto:'Guided tour',stop:'Free roam',repeat:'Tour again',done:'End of the passage',
  route:'Route',jump:'Go here',next:'Next',back:'Previous',controls:'Controls',settings:'Settings',
  elevation:'From lake 1',depth:'Depth',
  move:'Move',look:'Look',drag:'Drag',wheel:'Wheel',follow:'Follow route',dive:'Down · Up',fast:'Fast pace',slow:'Normal pace',
  touchMove:'Slide on the left to move',touchLook:'Drag on the right to look',touchDive:'Hold an arrow to ascend or descend',
  up:'Ascend',down:'Descend',splash:'Make ripples',tap:'Tap the water',click:'Click water',hide:'Hide interface',unhide:'Show interface',
  quality:'Quality',adaptive:'Auto',fine:'High',smooth:'Light',speed:'Tour speed',language:'Language',
  intro:'Follow the light from a sinkhole into a sunken passage',loading:'Loading the cave',prepare:'Preparing light and water',
  retry:'Try again',longer:'The first visit can take a little longer.',fallback:'Recorded tour',failed:'Live exploration needs a browser with WebGL 2.',
  watch:'Recorded tour · 30 s · Silent',
  credits:'Credits',collection:'From WonderWorks',minerals:'Rocks and mineral scans',wildlife:'Fish, aquatic plants and bats',recordings:'Field recordings',sources:'Save full credits and licences (Korean)',
  noVideo:'The recording could not be loaded.',broken:'Could not save the photo.',shot:'Photo saved',
  fictional:'An imaginary cave inspired by real geology and wildlife.',lightOn:'Lamp on',lightOff:'Lamp off',
  tip:'Choose a passage in the field notes to travel there.',heading:'Return to route',tourPause:'Pause tour',
};
const ja:Copy = {
  branch:'脇道を探る',returnTrip:'脇道を通って天窓の湖へ',forward:'天窓の湖からもう一周',
  title:'水の眠る場所',caption:'WHERE WATER SLEEPS',guide:'探検ノート',tools:'探検の設定',close:'閉じる',
  zones:['天窓の湖','石柱の森','地底の滝','星の水路','水没回廊'],
  see:['水草','石灰の池','滝つぼ','光る幼虫','魚の群れ'],
  notes:[
    '天窓からの光が湖底に波の模様を描きます。岸辺のシダの下には、小魚の群れが行き交います。近くの水面に触れてみましょう。',
    '天井から育った鍾乳石と地面から伸びた石筍がつながると石柱になります。峠で見上げると、コウモリが柱の間を飛んでいます。',
    '峠の先で、地下水が二つ目の湖に流れ落ちます。大きい滝の落差は約18.5m。下りながら滝の音が聞こえる方向を確かめてみましょう。',
    '低い天井からヒカリキノコバエの幼虫が、獲物を捕らえる糸を垂らしています。ライトを消すと、水面の小さな光が際立ちます。',
    '二つ目の湖で約3m潜ります。淡い色の魚と頭上でゆらめく水面を見ながら進むと、最後の石柱の先で再び水面に出ます。',
  ],
  play:'再生',pause:'一時停止',sound:'音',photo:'写真を保存',reset:'最初に戻る',lamp:'ライト',pointer:'マウス移動',aim:'ライトを向ける',
  full:'全画面',shrink:'全画面を終了',auto:'自動探検',stop:'自由探検',repeat:'再び探検',done:'探検が終わりました',
  route:'探検ルート',jump:'ここに移動',next:'次へ',back:'前へ',controls:'操作方法',settings:'設定',
  elevation:'最初の湖から',depth:'水深',
  move:'移動',look:'見回す',drag:'ドラッグ',wheel:'ホイール',follow:'ルートを進む',dive:'下降 · 上昇',fast:'速く移動',slow:'通常の速さ',
  touchMove:'左をスライドして移動',touchLook:'右をドラッグして見回す',touchDive:'矢印を長押しして下降・上昇',
  up:'上昇',down:'下降',splash:'波紋を作る',tap:'水面をタップ',click:'水面をクリック',hide:'操作表示を隠す',unhide:'操作部を表示',
  quality:'画質',adaptive:'自動',fine:'高画質',smooth:'軽量',speed:'自動探検の速度',language:'言語',
  intro:'天窓の光をたどり、地底湖から深い水路へ',loading:'洞窟を読み込み中',prepare:'光と水面を準備中',
  retry:'再試行',longer:'初回は時間がかかることがあります。',fallback:'録画映像',failed:'リアルタイムの探検にはWebGL 2対応のブラウザが必要です。',
  watch:'録画映像 · 30秒 · 音声なし',
  credits:'制作に使用した資料',collection:'WonderWorks の収蔵資料',minerals:'岩石と鉱物のスキャン',wildlife:'魚・水草・コウモリ',recordings:'現地の録音',sources:'出典と利用条件を保存（韓国語）',
  noVideo:'録画を読み込めませんでした。',broken:'写真を保存できませんでした。',shot:'写真を保存しました',
  fictional:'実際の地形と生態から着想を得た架空の洞窟です。',lightOn:'ライト点灯',lightOff:'ライト消灯',
  tip:'探検ノートから好きな場所へ移動できます。',heading:'ルートに戻る',tourPause:'探検を一時停止',
};

export type Lang='en'|'ja'|'ko';
export const copy:Record<Lang,Copy>={ko,en,ja};
export function locale():Lang {
  const value=new URLSearchParams(location.search).get('lang') ?? document.getElementById('ww-signature')?.lang;
  return value==='en'||value==='ja'?value:'ko';
}
