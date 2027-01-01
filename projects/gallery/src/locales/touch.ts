// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import type {Language} from '../locale.ts';

type Hint = Record<Language,string>;
const film: Hint = {
  en:'Drag to look around. Tap pause at the top or drag the playhead to revisit a moment.',
  ko:'손가락으로 화면을 밀어 주위를 둘러보세요. 위쪽에서 잠시 멈추거나 재생 막대를 움직여 원하는 장면으로 돌아갈 수 있습니다.',
  ja:'画面をなぞって見回せます。上のボタンで一時停止したり、再生バーを動かして好きな場面に戻ったりできます。',
};
const drift: Hint = {
  en:'Drag to look around. Use the button at the top to pause and resume.',
  ko:'손가락으로 화면을 밀어 둘러보세요. 위쪽 버튼을 누르면 멈췄다가 다시 재생할 수 있습니다.',
  ja:'画面をなぞって辺りを見回しましょう。上のボタンで一時停止や再生ができます。',
};
const jelly: Hint = {
  en:'Drag to stretch the jelly. Choose another fruit in Settings.',
  ko:'젤리를 손가락으로 당겨 보세요. 설정에서 다른 과일을 고를 수 있습니다.',
  ja:'指でゼリーを引っ張ってみましょう。設定で別の果物を選べます。',
};

// Only override instructions that depend on a physical keyboard or mouse.
// Leave authored control panels and their own shortcut lists in place.
export const touchHints: Partial<Record<string,Hint>> = {
  'gyeongbokgung':{
    en:'Pause to walk from where you are. Drag with one finger to look, two to walk. Tap the map to see from above, then tap where to land. Play resumes the tour.',
    ko:'일시 정지를 누르면 그 자리에서 걸을 수 있습니다. 한 손가락으로 둘러보고 두 손가락으로 밀어 걸어 보세요. 지도 버튼을 누르면 하늘에서 내려다보고, 누른 곳에 내려섭니다. 재생을 누르면 투어가 이어집니다.',
    ja:'一時停止すると、その場から歩けます。指1本で見回し、2本で歩きます。地図ボタンで上空から見下ろし、タップした場所に降ります。再生を押すとツアーの続きに戻ります。',
  },
  'golden-temple':{
    en:'Drag across the scene to change the view. Pause to look closer at the reflections on the pond.',
    ko:'화면을 밀어 시점을 바꿔 보세요. 잠시 멈추고 연못에 비친 풍경도 살펴보세요.',
    ja:'画面をなぞって視点を変えられます。一時停止して、池に映る景色も眺めてみましょう。',
  },
  watershed:drift, kyoto:drift, canopy:film, 'last-train':film, abduction:film, pendulum:drift,
  afterglow:{
    en:'Steer on the left and use the pedals on the right. Tap the map icon to see your position.',
    ko:'왼쪽 버튼으로 핸들을 돌리고 오른쪽 페달로 속도를 조절하세요. 지도 아이콘을 누르면 현재 위치가 보입니다.',
    ja:'左のボタンでハンドルを操作し、右のペダルで速度を調節します。地図アイコンをタップすると現在地がわかります。',
  },
  quarantine:{
    en:'Drag on the left to walk and on the right to aim. Tap to fire. Tap the round count to reload.',
    ko:'왼쪽을 밀어 걷고 오른쪽을 밀어 조준하세요. 화면을 누르면 발사하고, 남은 탄약 수를 누르면 재장전합니다.',
    ja:'左側をなぞって歩き、右側で狙いを定めます。タップで発射し、残弾数をタップすると再装填できます。',
  },
  whiteout:{
    en:'Drag to steer. Hold a turn to drift, then lift your finger to accelerate.',
    ko:'좌우로 밀어 방향을 바꾸세요. 회전할 때 길게 누르면 차가 미끄러지고 손을 떼면 속도가 붙습니다.',
    ja:'左右に指を動かしてハンドルを切ります。カーブで長押しするとドリフトし、指を離すと加速します。',
  },
  cocoon:{
    en:'Tap to release the cocoon, then drag to see it from another angle.',
    ko:'화면을 눌러 고치를 놓아 보세요. 손가락으로 화면을 밀면 다른 각도에서도 볼 수 있습니다.',
    ja:'タップして繭を放し、画面をなぞって別の角度から眺めてみましょう。',
  },
  'studio-8277':{
    en:'Tap a thumbnail to switch views. Tap the floor to walk there, then drag to look around.',
    ko:'아래 사진을 눌러 시점을 바꾸세요. 바닥을 누르면 그곳으로 이동하고, 화면을 밀면 주위를 둘러볼 수 있습니다.',
    ja:'下の写真をタップして視点を切り替えます。床をタップするとそこまで歩き、画面をなぞると辺りを見回せます。',
  },
  'quarks-to-cosmos':{
    en:'Pinch to change scale. Drag to rotate. Tap play at the top to begin the tour.',
    ko:'두 손가락을 벌리거나 오므려 배율을 바꾸고, 손가락 하나로 화면을 돌려 보세요. 위쪽 재생 버튼을 누르면 여행이 시작됩니다.',
    ja:'2本の指を広げたり閉じたりして倍率を変え、指1本で回転させます。上の再生ボタンで旅が始まります。',
  },
  'marble-post':{
    en:'Drag to orbit the marble. Pinch to zoom or double-tap to focus. The crosshair resumes tracking.',
    ko:'손가락 하나로 시점을 돌리고 두 손가락으로 확대해 보세요. 두 번 누르면 그곳에 초점이 맞고, 조준선 버튼을 누르면 다시 구슬을 따라갑니다.',
    ja:'指1本で視点を回し、2本の指で拡大できます。ダブルタップでピントを合わせ、照準ボタンでビー玉の追跡に戻ります。',
  },
  chromatography:{
    en:'Pick a tool and drag on the paper to draw. Hold still to let the ink pool.',
    ko:'도구를 고르고 종이 위에 손가락으로 선을 그어 보세요. 한곳을 꾹 누르면 잉크가 고입니다.',
    ja:'道具を選び、紙の上を指でなぞって描きます。同じ場所を押さえたままにすると、インクがたまります。',
  },
  skyline:{
    en:'Tap a building, drag to orbit or pinch to zoom. Tap Street view below to see it from the ground.',
    ko:'건물을 누른 뒤 손가락 하나로 시점을 돌리고 두 손가락을 벌려 확대하세요. 아래의 ‘눈높이’를 누르면 지상에서 건물을 올려다볼 수 있습니다.',
    ja:'建物を選び、指1本で視点を回したり、2本の指で拡大したりできます。下の「地上」を押すと、建物を見上げられます。',
  },
  'gacha-yokocho':{"en":"Tap the floor to walk. Tap a machine, feed it coins and swipe around the dial.","ko":"바닥을 눌러 걷고 기계를 골라 동전을 넣으세요. 손잡이를 시계 방향으로 밀어 보세요.","ja":"床をタップして進み、台を選びます。硬貨を入れ、指でハンドルを時計回りになぞります。"},
  'plush-parlor':{"en":"Hold the right button, then the up button. Lift your finger to drop the claw. Drag for a side view.","ko":"오른쪽 버튼과 위쪽 버튼을 차례로 꾹 눌렀다 놓으세요. 옆으로 밀어 집게 위치를 확인하세요.","ja":"右、上の順にボタンを長押しして離します。横にスワイプして位置を確かめましょう。"},
  'pisa':{"en":"Tap release, then tap an object to follow it. Drag the time slider back to compare the landings.","ko":"동시에 놓기를 누른 뒤 물체를 눌러 추적하세요. 시간 막대를 뒤로 끌어 착지 순간을 비교하세요.","ja":"落下ボタンを押し、物体をタップして追跡します。時間バーを戻して着地を比べます。"},
  'kuroshio': {
    en: "Drag to look around and pinch to move closer to the glass. Tap a paused scene to resume.",
    ko: "한 손가락으로 둘러보고 두 손가락을 벌려 수조에 다가가세요. 멈춘 화면을 탭하면 다시 움직입니다.",
    ja: "ドラッグで見回し、2本の指を広げて水槽に近づきます。一時停止中はタップで再開します。",
  },
  'good-dog': {
    en: 'Slide your left thumb to walk and push all the way to run. Drag on the right to look around and pinch to come closer. Press Throw ball and tap a place to send the dog after it.',
    ko: '화면 왼쪽을 엄지로 밀면 걷고, 끝까지 밀면 달립니다. 오른쪽을 밀어 둘러보고 두 손가락을 벌려 가까이 다가가세요. 공 던지기를 켜고 원하는 곳을 누르면 강아지가 공을 쫓아갑니다.',
    ja: '画面の左側を親指でなぞると歩き、いっぱいに動かすと走ります。右側をなぞって見回し、2本の指を広げて近づきます。「ボールを投げる」を押して場所をタップすると、子犬がボールを追いかけます。',
  },
  'chameleon': {
    "en": "Tap the branch to walk or open air to release a moth. Drag to orbit, slide two fingers to pan and pinch to zoom.",
    "ko": "가지를 누르면 걷고 빈 곳을 누르면 나방이 날아옵니다. 한 손가락으로 회전하고 두 손가락으로 이동하거나 확대하세요.",
    "ja": "枝をタップして歩かせ、空いた場所で蛾を飛ばします。指1本で回転、2本で移動、ピンチでズームします。"
  },
  'handcraft': {
    "en": "Open the motion list, then drag to orbit and pinch to zoom. Slide the timeline to inspect a grip.",
    "ko": "동작 목록에서 동작을 고르고 화면을 끌어 손을 돌려 보세요. 두 손가락으로 확대하고 시간 막대를 움직여 손끝을 살펴보세요.",
    "ja": "一覧から動きを選び、ドラッグで回転、ピンチで拡大します。時間バーを動かして指先を観察しましょう。"
},
  'parallax': {
    "en": "Drag to look around. Tap the target below the map to choose a moon, then tap the approach button.",
    "ko": "화면을 끌어 둘러보세요. 미니맵 아래 목표를 눌러 위성을 고르고 목표 접근을 누르세요.",
    "ja": "ドラッグして見回し、地図の下で衛星を選んで接近ボタンを押します。"
},
  'reefbreak':{"en":"Hold Crouch under the wave. Release and tap Jump on the open face. Follow the highlighted buttons.","ko":"숙이기를 길게 눌러 배럴을 통과하세요. 앞이 트이면 손을 떼고 점프한 뒤 표시된 버튼을 누르세요.","ja":"しゃがむボタンを長押しして波を抜けます。前が開いたら離してジャンプし、光るボタンを押します。"},
  'world-tree':{
    en:'Move along the trail using the scale below. Drag to look around. Tap the binoculars to watch the animals.',
    ko:'아래 눈금을 움직여 숲길을 따라가세요. 화면을 밀어 둘러보고, 쌍안경을 눌러 동물을 가까이에서 관찰해 보세요.',
    ja:'下の目盛りを動かして森の道を進みます。画面をなぞって見回し、双眼鏡をタップして動物を観察してみましょう。',
  },
  aquarium:{
    en:'Tap a fish to follow it. Spread two fingers to zoom in.',
    ko:'물고기를 누르면 카메라가 따라갑니다. 두 손가락을 벌려 가까이에서 살펴보세요.',
    ja:'魚をタップするとカメラが追いかけます。2本の指を広げて近くから観察しましょう。',
  },
  foliage:{
    en:'Drag to see the tree from different angles. Pause at the top to study a season.',
    ko:'화면을 밀어 나무를 여러 각도에서 살펴보세요. 마음에 드는 계절에 위쪽 일시 정지 버튼을 눌러 보세요.',
    ja:'画面をなぞって、いろいろな角度から木を眺めましょう。好きな季節になったら上のボタンで一時停止できます。',
  },
  citrus:jelly,
  melon:{
    en:'Drag to stretch or slice the jelly. Choose another fruit in Settings.',
    ko:'젤리를 손가락으로 당기거나 가로질러 잘라 보세요. 설정에서 다른 과일을 고를 수 있습니다.',
    ja:'指でゼリーを引っ張ったり、横切るようになぞって切ったりできます。設定で別の果物を選べます。',
  },
  prism:{
    en:'Tap for the next card. Drag to tilt it and catch the light.',
    ko:'카드를 누르면 다음 장으로 넘어갑니다. 손가락으로 기울여 빛이 어떻게 달라지는지 살펴보세요.',
    ja:'タップすると次のカードに進みます。指で傾けて光の変化を楽しみましょう。',
  },
  origami:{
    en:'Drag to rotate the paper. Spread two fingers to zoom in.',
    ko:'손가락 하나로 종이를 돌리고 두 손가락을 벌려 접힌 부분을 확대해 보세요.',
    ja:'指1本で紙を回し、2本の指を広げて折り目を拡大できます。',
  },
  'bukchon-alley':{
    en:'Tap the ground to walk there. Drag to look around the alley.',
    ko:'걸어갈 곳을 누르세요. 화면을 밀면 골목을 둘러볼 수 있습니다.',
    ja:'行きたい場所の地面をタップして歩きます。画面をなぞって路地を見回してみましょう。',
  },
  'dinosaur-museum': {
    en: 'Walk with your left thumb and turn with your right. Tap a sign by day. Switch to night or travel back in time at the top.',
    ko: '왼손으로 밀어 걷고 오른손으로 시선을 돌리세요. 낮에는 명패를 눌러 보세요. 위쪽에서 밤과 타임슬립을 고를 수 있습니다.',
    ja: '左手で歩き、右手で視点を動かします。昼は解説板をタップしてみましょう。上のボタンで夜や中生代に切り替えられます。',
  },
  'jiwon-cafe': {
    en: 'Tap play to hear Jiwon. Open Settings and select Dialogue to replay a line.',
    ko: '재생을 눌러 지원의 이야기를 들어보세요. 설정에서 대화를 열고 원하는 대사를 다시 들을 수 있습니다.',
    ja: '再生をタップしてジウォンの話を聞いてみましょう。設定の「会話」で好きなセリフをもう一度聞けます。',
  },
  formicarium: {
    en: 'Pinch to zoom and tap a worker to follow it. Switch to ant view and walk up a wall with the left stick.',
    ko: '두 손가락으로 확대하고 일개미를 눌러 따라가세요. 개미 시점에서 왼쪽 스틱을 밀면 벽을 타고 오를 수 있습니다.',
    ja: '指を広げて拡大し、働きアリをタップして追いかけます。アリの視点に切り替え、左のスティックで壁を登ってみましょう。',
  },
  paragliding: {
    en: 'Tap the yellow button to fly. Steer with the left stick and drag the view with your other hand.',
    ko: '노란 버튼으로 비행을 시작하세요. 왼쪽 스틱으로 조종하고 다른 손으로 화면을 밀어 둘러보세요.',
    ja: '黄色のボタンで飛行を始めます。左のスティックで操縦し、もう片方の手で画面をなぞって見回せます。',
  },
  'small-hours': {
    en: 'Once wound, the car runs by itself. Slide your left thumb to steer. When it stops, press the round key button to wind it again.',
    ko: '태엽을 감으면 저절로 달립니다. 왼쪽을 엄지로 밀어 방향을 잡고, 멈추면 둥근 열쇠 버튼을 눌러 다시 감으세요.',
    ja: '巻けばひとりでに走ります。左側を親指でなぞって曲がり、止まったら丸い鍵のボタンで巻き直しましょう。',
  },
  karst: {
    en: 'Slide on the left to walk and on the right to look around. Hold the down arrow to dive. Tap a name above the map to choose the next passage.',
    ko: '왼쪽을 밀어 걷고 오른쪽을 밀어 둘러보세요. 아래 화살표를 길게 누르면 잠수합니다. 지도 위 이름을 눌러 다음 길을 고르세요.',
    ja: '左側をなぞって歩き、右側で見回します。下矢印を長押しすると潜れます。地図の上で次の行き先を選びましょう。',
  },
};
