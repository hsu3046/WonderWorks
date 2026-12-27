// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Every control and trick, for the settings panel. Trick names stay as the score shows them.
import { flips, grabs, grinds } from './tricks.ts';

const english = {
  ride: 'Ride',
  steer: 'Steer',
  push: 'Push',
  brake: 'Brake',
  pause: 'Pause',
  drag: 'Drag sideways',
  tap: 'Tap',
  flips: 'Flips',
  pressed: 'On the ground or in the air. Two keys together make one trick.',
  swiped: 'Swipe in the air.',
  grabs: 'Grabs',
  grabbed: 'Hold in the air, with the direction pressed first. When you ride switch, Mute and Melon trade sides.',
  swipedUp: 'Swipe up in the air and hold. For Mute or Melon, keep dragging sideways with the first finger.',
  spins: 'Spins',
  spun: 'Hold in the air. Keep holding on a high jump for a full turn.',
  dragged: 'Keep dragging sideways and tap with another finger to jump.',
  tilt: 'Board angle',
  tilted: 'Hold in the air. If you were already holding the key to push or brake, let go and press it again.',
  noseUp: 'Nose up',
  noseDown: 'Nose down',
  manual: 'Manual',
  balanced: 'Hold on flat ground and keep the marker in the middle.',
  balance: 'Balance',
  grinds: 'Grinds',
  ground: 'Land on a rail. The direction you hold picks the grind, and coming in at an angle makes a Boardslide.',
  straight: 'Straight on',
  score: 'Score',
  ask: 'Try this',
  done: 'Got it',
  hold: 'Hold',
  swipe: 'Swipe',
  swipeHold: 'Swipe and hold',
  scored:
    'Land the next trick within two seconds to keep a combo going and multiply its points, up to eight times. A trick repeated in the same combo scores half. Land before the board has turned all the way and you stumble or fall.',
};
export type Text = typeof english;
const korean: Text = {
  ride: '이동',
  steer: '방향',
  push: '밀기',
  brake: '멈추기',
  pause: '일시 정지',
  drag: '좌우로 드래그',
  tap: '화면 누르기',
  flips: '플립',
  pressed: '지상과 공중에서 모두 쓸 수 있습니다. 두 키를 동시에 누르면 두 동작을 조합한 트릭이 나옵니다.',
  swiped: '점프한 뒤 화면을 밀어 보세요.',
  grabs: '그랩',
  grabbed: '점프한 뒤 그랩 키를 길게 누르세요. 방향키를 먼저 누르면 동작이 달라집니다. 스위치 자세에서는 Mute와 Melon의 방향이 서로 바뀝니다.',
  swipedUp: '점프한 뒤 화면을 위로 밀고 손을 떼지 마세요. Mute와 Melon은 한 손가락으로 옆으로 드래그하면서 다른 손가락으로 위로 밉니다.',
  spins: '회전',
  spun: '공중에서 회전 키를 길게 누르세요. 높이 뛴 상태로 계속 누르면 한 바퀴를 돕니다.',
  dragged: '한 손가락으로 옆으로 드래그하면서 다른 손가락으로 화면을 눌러 점프하세요.',
  tilt: '보드 각도',
  tilted: '공중에서 키를 길게 누르세요. 가속이나 제동을 위해 이미 누르고 있던 키는 뗐다가 다시 누르세요.',
  noseUp: '앞쪽 들기',
  noseDown: '앞쪽 내리기',
  manual: '매뉴얼',
  balanced: '평지에서 키를 길게 누르고 표시가 가운데에 오도록 균형을 잡으세요.',
  balance: '균형',
  grinds: '그라인드',
  ground: '난간 위에 내려앉습니다. 이때 누른 방향에 따라 그라인드가 달라지고, 비스듬히 들어가면 Boardslide가 됩니다.',
  straight: '똑바로',
  score: '점수',
  ask: '따라 해 보세요',
  done: '성공',
  hold: '누르고 있기',
  swipe: '밀기',
  swipeHold: '밀고 떼지 않기',
  scored:
    '착지한 뒤 2초 안에 다음 트릭을 성공하면 콤보가 이어지고 점수가 최대 8배까지 오릅니다. 같은 콤보에서 같은 트릭을 반복하면 점수가 절반으로 줄어듭니다. 보드가 다 돌기 전에 착지하면 비틀거리거나 넘어집니다.',
};
const japanese: Text = {
  ride: '走る',
  steer: '曲がる',
  push: 'こぐ',
  brake: '止まる',
  pause: '一時停止',
  drag: '横にドラッグ',
  tap: 'タップ',
  flips: 'フリップ',
  pressed: '地上でも空中でも使えます。2つのキーを同時に押すと、動きを組み合わせた技が出ます。',
  swiped: '空中でスワイプします。',
  grabs: 'グラブ',
  grabbed: '空中で押し続けます。方向キーはグラブのキーより先に押します。スイッチで滑るときは、Mute と Melon の向きが入れ替わります。',
  swipedUp: '空中で上にスワイプしたまま、指を離しません。MuteとMelonでは、指を1本横に滑らせたまま、もう1本の指で上にスワイプします。',
  spins: 'スピン',
  spun: '空中で押し続けます。高く跳んだときに押し続けると、1回転します。',
  dragged: '横にドラッグしたまま、別の指でタップしてジャンプします。',
  tilt: 'ボードの角度',
  tilted: '空中で押し続けます。こぐときや止まるときから押したままのキーは、一度離してからもう一度押します。',
  noseUp: '前を上げる',
  noseDown: '前を下げる',
  manual: 'マニュアル',
  balanced: '平らな地面で押し続け、印が中央にとどまるようにバランスを取ります。',
  balance: 'バランス',
  grinds: 'グラインド',
  ground: 'レールの上に着地します。そのとき押している方向でグラインドが変わり、斜めに入ると Boardslide になります。',
  straight: 'まっすぐ',
  score: 'スコア',
  ask: 'やってみよう',
  done: '成功',
  hold: '押し続ける',
  swipe: 'スワイプ',
  swipeHold: 'スワイプして離さない',
  scored:
    '着地から2秒以内に次の技を決めると、コンボが続き、点数が最大8倍まで上がります。同じコンボで繰り返した技は、点数が半分になります。ボードが回りきる前に着地すると、よろけたり転んだりします。',
};
export const languages: Readonly<Record<string, Text>> = { en: english, ko: korean, ja: japanese };

/** Keys are spaced; `+` joins two and `/` offers either. Anything else is said in words. */
export type Way = string | { say: string };
/** A trick, then the ways to do it. */
export type Row = readonly [name: string, ...ways: Way[]];
type Group = readonly [title: string, note: string, rows: readonly Row[]];

/** The keys beside WASD, then the ones beside the arrows. */
export const typed = (t: Text): Group[] => [
  [
    t.ride,
    '',
    [
      [t.steer, 'A / D', '← / →'],
      [t.push, 'W', '↑'],
      [t.brake, 'S', '↓'],
      ['Ollie', 'Space', 'Space'],
      [t.pause, 'P / Esc', 'P / Esc'],
    ],
  ],
  [
    t.flips,
    t.pressed,
    [
      [flips.kickflip.name, 'J', 'Z'],
      [flips.shove.name, 'K', 'X'],
      [flips.heelflip.name, 'L', 'C'],
      [flips.tre.name, 'J + K', 'Z + X'],
      [flips.varial.name, 'K + L', 'X + C'],
      [flips.hardflip.name, 'J + L', 'Z + C'],
    ],
  ],
  [
    t.grabs,
    t.grabbed,
    [
      [grabs.indy.name, 'I', 'V'],
      [grabs.mute.name, 'A + I', '← + V'],
      [grabs.melon.name, 'D + I', '→ + V'],
      [grabs.nose.name, 'W + I', '↑ + V'],
      [grabs.tail.name, 'S + I', '↓ + V'],
    ],
  ],
  [t.spins, t.spun, [['180 · 360', 'A / D', '← / →']]],
  [
    t.tilt,
    t.tilted,
    [
      [t.noseUp, 'S', '↓'],
      [t.noseDown, 'W', '↑'],
    ],
  ],
  [
    t.grinds,
    t.ground,
    [
      [grinds.fifty.name, { say: t.straight }, { say: t.straight }],
      [grinds.boardslide.name, 'A / D', '← / →'],
      [grinds.nosegrind.name, 'W', '↑'],
      [grinds.fiveO.name, 'S', '↓'],
    ],
  ],
  [
    t.manual,
    t.balanced,
    [
      ['Manual', 'U', 'B'],
      [t.balance, 'W / S', '↑ / ↓'],
    ],
  ],
];
export const touched = (t: Text): Group[] => [
  [
    t.ride,
    '',
    [
      [t.steer, { say: t.drag }],
      ['Ollie', { say: t.tap }],
    ],
  ],
  [
    t.flips,
    t.swiped,
    [
      [flips.kickflip.name, '←'],
      [flips.shove.name, '↓'],
      [flips.heelflip.name, '→'],
      [flips.tre.name, '↙'],
      [flips.varial.name, '↘'],
    ],
  ],
  [
    t.grabs,
    t.swipedUp,
    [
      [grabs.indy.name, '↑'],
      [grabs.mute.name, '← + ↑'],
      [grabs.melon.name, '→ + ↑'],
    ],
  ],
  [t.spins, t.dragged, [['180 · 360', '← / →']]],
  [
    t.grinds,
    t.ground,
    [
      [grinds.fifty.name, { say: t.straight }],
      [grinds.boardslide.name, '← / →'],
    ],
  ],
];

/** The frame speaks the visitor's language. The bare page speaks its own. */
const tongue = () => {
  const lang = document.querySelector<HTMLElement>('#ww-signature')?.lang || document.documentElement.lang;
  return languages[lang] ? lang : 'en';
};
export const words = () => languages[tongue()]!;

function element<K extends keyof HTMLElementTagNameMap>(tag: K, ...inside: (Node | string)[]) {
  const e = document.createElement(tag);
  e.append(...inside);
  return e;
}
/** Draws the keys as keys. */
export const caps = (way: Way): (Node | string)[] =>
  typeof way === 'object'
    ? [way.say]
    : way.split(' ').map((s) => (s === '+' || s === '/' ? element('i', s) : element('kbd', s)));
function table(className: string, groups: readonly Group[], heads: readonly string[]) {
  const list = element('div');
  list.className = className;
  groups.forEach(([title, note, rows], i) => {
    const body = element('tbody', ...rows.map(([name, ...ways]) => {
      const head = element('th', name);
      head.scope = 'row';
      return element('tr', head, ...ways.map((w) => element('td', ...caps(w))));
    }));
    const keys = element('table', body);
    if (!i && heads.length)
      keys.prepend(element('thead', element('tr', element('td'), ...heads.map((h) => {
        const head = element('th', h);
        head.scope = 'col';
        return head;
      }))));
    list.append(element('h3', title), ...(note ? [element('p', note)] : []), keys);
  });
  return list;
}

function guide() {
  const t = words();
  const moves = element(
    'div',
    table('typed', typed(t), ['WASD', '← ↑ ↓ →']),
    table('touched', touched(t), []),
    element('h3', t.score),
    element('p', t.scored),
  );
  moves.id = 'moves';
  moves.lang = tongue();
  return moves;
}

/**
 * Puts the guide behind the gear in the bottom right corner. In the gallery that
 * is the frame's own gear. The bare page gets one, and `reading` pauses the ride.
 */
export function explain(host: HTMLElement, reading: (open: boolean) => void) {
  const frame = document.querySelector('#ww-content');
  if (frame) {
    frame.append(guide());
    return;
  }
  const close = element('button', '×');
  close.type = 'button';
  close.className = 'close';
  close.ariaLabel = 'Close the controls';
  const panel = element('dialog', close, guide());
  panel.id = 'help';
  panel.ariaLabel = 'Controls';
  panel.setAttribute('closedby', 'any');
  const open = element('button');
  open.type = 'button';
  open.id = 'gear';
  open.ariaLabel = open.title = 'Controls (?)';
  open.setAttribute('aria-haspopup', 'dialog');
  open.innerHTML =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="5.8"/><circle cx="12" cy="12" r="8.6" stroke-dasharray="3.3 3.454" stroke-dashoffset="1.65"/></svg>';
  const show = () => {
    if (panel.open) return;
    reading(true);
    panel.showModal();
    panel.scrollTop = 0;
  };
  open.addEventListener('click', show);
  close.addEventListener('click', () => panel.close());
  panel.addEventListener('close', () => reading(false));
  // Keys belong to the panel while it is open.
  panel.addEventListener('keydown', (e) => e.stopPropagation());
  window.addEventListener('keydown', (e) => {
    if (e.key === '?') show();
  });
  host.append(open);
  document.body.append(panel);
}
