// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Controls for the settings panel and trick tutorial. Trick names stay as the score shows them.
import { flips, grabs, grinds } from './tricks.ts';

const english = {
  ride: 'Basic controls',
  keyboard: 'Keyboard shortcuts',
  slow: 'Jump slow motion',
  tutorial: 'Trick tutorial',
  ollie: 'Ollie',
  steer: 'Steer',
  push: 'Push',
  brake: 'Brake',
  pause: 'Pause',
  drag: 'Drag sideways',
  tap: 'Tap',
  flips: 'Flips',
  pressed: 'Jump first for a two-key flip. Wait for the catch before the next trick.',
  miss: { sequence: 'One trick at a time', height: 'Jump higher first', late: 'Start the trick earlier', balance: 'Level the board' },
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
  ground: 'Ride toward either end to hop into a Boardslide automatically. Hold a direction as you land to choose a grind.',
  straight: 'Straight on',
  score: 'Score',
  sound: 'Sound',
  timing: {
    now: 'Go now', hold: 'Keep holding', release: 'Release now', wait: 'Wait for the catch',
    land: 'Prepare to land', higher: 'Jump higher next time', earlier: 'Start earlier next time', done: 'Got it',
  },
  hold: 'Hold',
  swipe: 'Swipe',
  swipeHold: 'Swipe and hold',
};
export type Text = typeof english;
const korean: Text = {
  ride: '기본 조작',
  keyboard: '키보드 단축키',
  slow: '슬로 모션',
  tutorial: '튜토리얼',
  ollie: '올리',
  steer: '방향 전환',
  push: '가속',
  brake: '제동',
  pause: '일시 정지',
  drag: '좌우로 드래그',
  tap: '화면 누르기',
  flips: '플립',
  pressed: '복합 플립은 높이 점프한 뒤 두 키를 동시에 누르세요. 보드를 다시 잡으면 다음 기술을 입력할 수 있습니다.',
  miss: { sequence: '한 번에 한 기술씩', height: '먼저 높이 점프하세요', late: '조금 더 일찍 입력하세요', balance: '착지 균형을 잡으세요' },
  swiped: '점프한 뒤 화면을 밀어 보세요.',
  grabs: '그랩',
  grabbed: '공중에서 방향키를 먼저 누른 뒤 그랩 키를 길게 누르세요. 반대 발이 앞에 오면 Mute와 Melon의 방향이 바뀝니다.',
  swipedUp: '점프한 뒤 화면을 위로 밀고 손을 떼지 마세요. Mute와 Melon은 한 손가락으로 옆으로 드래그하면서 다른 손가락으로 위로 밉니다.',
  spins: '회전',
  spun: '공중에서 좌우 키를 누르면 반 바퀴, 높이 뛰어 길게 누르면 한 바퀴를 돕니다.',
  dragged: '한 손가락으로 옆으로 드래그하면서 다른 손가락으로 화면을 눌러 점프하세요.',
  tilt: '보드 각도',
  tilted: '공중에서 키를 길게 누르세요. 점프 전부터 누르던 키는 뗐다가 다시 누르세요.',
  noseUp: '앞쪽 들기',
  noseDown: '앞쪽 내리기',
  manual: '매뉴얼',
  balanced: '평지에서 매뉴얼 키를 길게 누르고 균형 표시를 가운데에 유지하세요.',
  balance: '균형',
  grinds: '그라인드',
  ground: '레일 끝으로 달리면 자동으로 보드슬라이드를 합니다. 직접 점프할 때는 레일에 착지하는 순간 방향을 선택하세요.',
  straight: '똑바로',
  score: '점수',
  sound: '소리',
  timing: {
    now: '지금 입력', hold: '계속 누르세요', release: '이제 떼세요', wait: '보드 회전 중',
    land: '착지 준비', higher: '다음엔 더 높이 점프', earlier: '다음엔 조금 더 일찍', done: '성공',
  },
  hold: '누르고 있기',
  swipe: '밀기',
  swipeHold: '밀고 떼지 않기',
};
const japanese: Text = {
  ride: '基本操作',
  keyboard: 'キーボード操作',
  slow: 'ジャンプ時のスロー再生',
  tutorial: 'トリックチュートリアル',
  ollie: 'オーリー',
  steer: '曲がる',
  push: 'こぐ',
  brake: '止まる',
  pause: '一時停止',
  drag: '横にドラッグ',
  tap: 'タップ',
  flips: 'フリップ',
  pressed: '2つのキーを使う技は先に高く跳びます。ボードをキャッチしてから次の技を入力します。',
  miss: { sequence: '技はひとつずつ', height: '先に高く跳ぼう', late: 'もう少し早く入力しよう', balance: '着地でバランスを取ろう' },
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
  ground: 'レールの端に向かって走ると、自動で軽く跳んでボードスライドに入ります。短いジャンプでレールに飛び乗るときは、着地時の方向入力でグラインドを選べます。',
  straight: 'まっすぐ',
  score: 'スコア',
  sound: 'サウンド',
  timing: {
    now: '今すぐ入力', hold: 'そのままキープ', release: '今離そう', wait: 'ボードの回転中',
    land: '着地の準備', higher: '次はもっと高く', earlier: '次はもう少し早く', done: '成功',
  },
  hold: '押し続ける',
  swipe: 'スワイプ',
  swipeHold: 'スワイプして離さない',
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
      [t.ollie, 'Space', 'Space'],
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
      [t.ollie, { say: t.tap }],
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
  groups.forEach(([title, note, rows]) => {
    const body = element('tbody', ...rows.map(([name, ...ways]) => {
      const head = element('th', name);
      head.scope = 'row';
      return element('tr', head, ...ways.map((w) => element('td', ...caps(w))));
    }));
    const keys = element('table', body);
    keys.setAttribute('aria-label', title);
    if (heads.length)
      keys.prepend(element('thead', element('tr', element('td'), ...heads.map((h) => {
        const head = element('th', h);
        head.scope = 'col';
        return head;
      }))));
    list.append(element('h3', title), ...(note ? [element('p', note)] : []), keys);
  });
  return list;
}

function settingSwitch(id: string, setting: string, initial: boolean) {
  const toggle = element('input');
  toggle.type = 'checkbox';
  toggle.id = id;
  toggle.setAttribute('role', 'switch');
  const key = 'wonderworks.seaside-skate.' + setting;
  toggle.checked = initial;
  try {
    const saved = localStorage.getItem(key);
    if (saved === 'on' || saved === 'off') toggle.checked = saved === 'on';
  } catch {
    // Storage can be disabled in an embedded player.
  }
  toggle.addEventListener('keydown', (e) => {
    if (e.code === 'Space') e.stopPropagation();
  });
  toggle.addEventListener('change', () => {
    try {
      localStorage.setItem(key, toggle.checked ? 'on' : 'off');
    } catch {
      // The live switch still works for this session.
    }
  });
  return toggle;
}

function guide(slowMotion: HTMLInputElement, tutorial: HTMLInputElement) {
  const t = words();
  const moves = element(
    'div',
    element('label', t.slow, slowMotion),
    element('label', t.tutorial, tutorial),
  );
  const keyboard = table('typed', typed(t), ['WASD', '← ↑ ↓ →']);
  const gestures = table('touched', touched(t), []);
  const heading = element('h3', t.keyboard);
  heading.className = 'keyboard-title';
  moves.append(gestures, heading, keyboard);
  moves.id = 'moves';
  moves.lang = tongue();
  return moves;
}

/**
 * Puts the guide behind the gear in the bottom right corner. In the gallery that
 * is the frame's own gear. The bare page gets one, and `reading` pauses the ride.
 */
export function explain(host: HTMLElement, reading: (open: boolean) => void) {
  const slowMotion = settingSwitch('jump-slow', 'slow-motion', false),
    tutorial = settingSwitch('jump-tutorial', 'tutorial', true);
  const settings = { slowMotion, tutorial };
  const moves = guide(slowMotion, tutorial);
  const frame = document.querySelector('#ww-content');
  if (frame) {
    frame.append(moves);
    return settings;
  }
  const close = element('button', '×');
  close.type = 'button';
  close.className = 'close';
  close.ariaLabel = 'Close the controls';
  const panel = element('dialog', close, moves);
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
  return settings;
}
