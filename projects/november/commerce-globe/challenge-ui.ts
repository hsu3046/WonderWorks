// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import { Challenge, clock, recordKey, reward, target } from './challenge';
import type { Rider } from './physics';
import './challenge.css';

const copy = {
  ko: {
    mode: '모드 선택', free: '자유 모드', challenge: '챌린지 모드', start: '챌린지 시작', retry: '다시 도전', exit: '자유 모드로',
    rule: '2분 안에 미션 3개 중 2개를 달성하세요. 바다에 빠지면 하트가 하나 줄어듭니다.',
    goals: [target.toLocaleString('en') + '점', '링 통과', '플립'], key: '점프 후 J, K, L 중 하나로 플립', swipe: '점프 후 좌우로 밀어 플립',
    bonus: '미션당', best: '최고 기록', clear: '챌린지 성공', over: '게임 오버', time: '시간 종료', out: '하트 소진', lives: '남은 하트',
  },
  en: {
    mode: 'Choose a mode', free: 'Free skate', challenge: 'Challenge mode', start: 'Start challenge', retry: 'Try again', exit: 'Free skate',
    rule: 'Complete two of three goals in 2 minutes. Each splash costs one heart.',
    goals: [target.toLocaleString('en') + ' pts', 'Sky Ring', 'Flips'], key: 'Jump, then press J, K or L', swipe: 'Swipe sideways in the air to flip',
    bonus: 'Each goal', best: 'Personal best', clear: 'Challenge cleared', over: 'Game over', time: 'Time up', out: 'Out of hearts', lives: 'Hearts left',
  },
  ja: {
    mode: 'モード選択', free: 'フリーモード', challenge: 'チャレンジモード', start: 'スタート', retry: 'もう一度', exit: 'フリーに戻る',
    rule: '2分以内に3つの目標のうち2つを達成しよう。海に落ちるとハートが1つ減ります。',
    goals: [target.toLocaleString('en') + '点', 'リング通過', 'フリップ'], key: 'ジャンプ後にJ、K、Lのどれかでフリップ', swipe: '空中で左右にスワイプしてフリップ',
    bonus: '目標ごとに', best: '自己ベスト', clear: 'チャレンジ成功', over: 'ゲームオーバー', time: '時間切れ', out: 'ハート切れ', lives: '残りハート',
  },
};

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, text = '') {
  const node = document.createElement(tag);
  node.className = cls;
  node.textContent = text;
  return node;
}

const icons = {
  free: 'M12 12C10 9 8 7 6.5 7a5 5 0 0 0 0 10C10 17 14 7 17.5 7a5 5 0 0 1 0 10C16 17 14 15 12 12Z',
  challenge: 'M6 3h12v5a6 6 0 0 1-12 0ZM6 5H2v2a5 5 0 0 0 5 5m11-7h4v2a5 5 0 0 1-5 5M12 14v4m-4 3h8M10 18h4l2 3H8Z',
};

function modeButton(mode: keyof typeof icons, label: string) {
  const button = el('button', 'sk-' + mode);
  button.type = 'button';
  button.innerHTML = `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[mode]}"/></svg>`;
  button.append(label);
  return button;
}

function storedBest() {
  try {
    const n = Number(localStorage.getItem(recordKey));
    return Number.isSafeInteger(n) && n > 0 ? n : 0;
  } catch {
    return 0;
  }
}

export function challengeUI(startRide: (round?: Challenge) => void) {
  const moves = document.querySelector<HTMLElement>('#moves')!;
  const settings = moves.closest('dialog')!;
  const t = moves.lang === 'ko' ? copy.ko : moves.lang === 'ja' ? copy.ja : copy.en;
  const launch = document.createElement('div');
  launch.id = 'sk-launch';
  launch.lang = moves.lang;
  launch.setAttribute('role', 'group');
  launch.ariaLabel = t.mode;
  const practice = modeButton('free', t.free);
  const timed = modeButton('challenge', t.challenge);
  const options = el('div', 'sk-options');
  const bindings = new AbortController();
  // The settings switches own persistence and the live game handlers.
  for (const source of moves.querySelectorAll<HTMLInputElement>('input[role="switch"]')) {
    const toggle = source.cloneNode() as HTMLInputElement;
    toggle.id = 'launch-' + source.id;
    toggle.checked = source.checked;
    toggle.onkeydown = e => { if (e.code === 'Space') e.stopPropagation(); };
    toggle.onchange = () => {
      source.checked = toggle.checked;
      source.dispatchEvent(new Event('change', { bubbles: true }));
    };
    source.addEventListener('change', () => { toggle.checked = source.checked; }, { signal: bindings.signal });
    const label = el('label', '', source.labels![0]!.textContent ?? '');
    label.append(toggle);
    options.append(label);
  }
  launch.append(practice, timed, options);
  document.body.append(launch);

  const controls = el('div', 'sk-modes');
  const free = modeButton('free', t.free);
  const challenge = modeButton('challenge', t.challenge);
  const preview = el('div', 'sk-preview');
  const start = el('button', 'sk-start', t.start);
  const tip = el('small', 'sk-tip');
  const goals = () => t.goals.map(label => el('span', 'sk-goal', label));
  const list = el('div', 'sk-goals');
  list.append(...goals());
  list.lastElementChild!.append(' ×2');
  preview.append(el('p', '', t.rule), list, tip, start);
  controls.append(free, challenge);
  moves.prepend(controls);
  moves.querySelector('label:last-of-type')!.after(preview);

  const hud = el('div', 'sk-hud');
  hud.lang = moves.lang;
  const row = el('div', 'sk-row');
  const time = el('strong', 'sk-timer');
  const hearts = el('span', 'sk-hearts');
  const progress = el('span', 'sk-progress');
  progress.setAttribute('role', 'status');
  const missions = el('div', 'sk-goals');
  const items = goals();
  const bonus = el('strong', 'sk-bonus');
  missions.append(...items);
  row.append(time, hearts, progress);
  hud.append(row, missions, bonus);
  document.getElementById('chrome')!.append(hud);

  const result = el('dialog', 'sk-result');
  result.lang = moves.lang;
  const title = el('h2', '');
  title.id = 'sk-result-title';
  result.setAttribute('aria-labelledby', title.id);
  const score = el('strong', 'sk-total');
  const details = el('p', 'sk-summary');
  const record = el('p', 'sk-record');
  const retry = el('button', 'sk-retry', t.retry);
  const exit = el('button', 'sk-exit', t.exit);
  result.append(details, title, score, record, retry, exit);
  result.addEventListener('cancel', e => e.preventDefault());
  result.addEventListener('keydown', e => e.stopPropagation());
  document.body.append(result);

  let round: Challenge | undefined, best = storedBest(), bonusLeft = 0;
  function select(active: boolean) {
    free.ariaPressed = String(!active);
    challenge.ariaPressed = String(active);
    preview.hidden = !active;
    start.textContent = round ? t.retry : t.start;
    tip.textContent = (matchMedia('(pointer: coarse)').matches ? t.swipe : t.key) + ' · ' + t.bonus + ' +' + reward;
  }
  function begin(next?: Challenge) {
    bindings.abort();
    launch.remove();
    round = next;
    bonusLeft = 0;
    hud.hidden = !round;
    bonus.hidden = true;
    if (result.open) result.close();
    if (settings.open) settings.close();
    select(!!round);
    startRide(round);
  }
  select(false);
  hud.hidden = true;
  challenge.onclick = () => select(true);
  free.onclick = () => round || launch.isConnected ? begin() : select(false);
  timed.onclick = start.onclick = retry.onclick = () => begin(new Challenge());
  practice.onclick = exit.onclick = () => begin();
  settings.addEventListener('close', () => select(!!round));

  function update(rider: Rider, gain: number, elapsed: number) {
    if (!round) return;
    if (rider.score > best) {
      best = Math.max(storedBest(), rider.score);
      try {
        localStorage.setItem(recordKey, String(best));
      } catch {
        // In private or embedded contexts the record still lasts for this visit.
      }
    }
    const label = clock(round.remaining);
    if (time.textContent !== label) {
      time.textContent = label;
      time.classList.toggle('urgent', round.remaining <= 15);
    }
    const life = '♥'.repeat(round.lives) + '♡'.repeat(3 - round.lives);
    if (hearts.textContent !== life) {
      hearts.textContent = life;
      hearts.ariaLabel = t.lives + ' ' + round.lives;
    }
    const done = round.cleared ? t.clear : round.completed + ' / 2';
    if (progress.textContent !== done) progress.textContent = done;
    const { goals } = round;
    items.forEach((item, i) => {
      const text = t.goals[i] + (i === 2 ? ' ' + Math.min(2, rider.landedFlips) + '/2' : '');
      if (item.textContent !== text) item.textContent = text;
      item.classList.toggle('done', goals[i]);
    });
    bonusLeft = gain ? 1.8 : Math.max(0, bonusLeft - elapsed);
    if (gain) bonus.textContent = '+' + gain;
    if (bonus.hidden !== !bonusLeft) bonus.hidden = !bonusLeft;
    if (round.ended && !result.open) {
      title.textContent = round.cleared ? t.clear : t.over;
      details.textContent = [t.challenge, round.lives ? t.time : t.out, round.completed + ' / 3'].join('  ·  ');
      score.textContent = rider.score.toLocaleString('en');
      record.textContent = t.best + '   ' + best.toLocaleString('en');
      result.showModal();
    }
  }
  return { update, get best() { return best; } };
}
